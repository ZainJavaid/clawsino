/**
 * OpenRouter API client for $CLAWSINO AI Agent Service.
 *
 * Handles communication with the OpenRouter API for LLM-based decision making.
 * Includes retry logic with exponential backoff, credit tracking, and rate limiting.
 */

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface OpenRouterClientConfig {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  maxRetries?: number;
  baseDelayMs?: number;
  /** Maximum credit spend in USD. After exceeding, all calls throw. Default: Infinity */
  creditLimitUsd?: number;
  /** Minimum interval between API calls in ms. Prevents spamming. Default: 0 (no limit) */
  minCallIntervalMs?: number;
}

interface OpenRouterResponse {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
}

/**
 * Client for the OpenRouter API with retry logic, exponential backoff,
 * credit tracking, and rate limiting.
 */
export class OpenRouterClient {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly creditLimitUsd: number;
  private readonly minCallIntervalMs: number;

  /** Accumulated estimated spend in USD */
  private totalSpentUsd = 0;
  /** Timestamp of the last successful API call */
  private lastCallTimestamp = 0;

  constructor(config: OpenRouterClientConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model ?? 'openai/gpt-3.5-turbo';
    this.baseUrl = config.baseUrl ?? 'https://openrouter.ai/api/v1';
    this.maxRetries = config.maxRetries ?? 3;
    this.baseDelayMs = config.baseDelayMs ?? 1000;
    this.creditLimitUsd = config.creditLimitUsd ?? Infinity;
    this.minCallIntervalMs = config.minCallIntervalMs ?? 0;
  }

  /** Get the total estimated spend so far. */
  getTotalSpentUsd(): number {
    return this.totalSpentUsd;
  }

  /** Check if the credit limit has been exceeded. */
  isOverBudget(): boolean {
    return this.totalSpentUsd >= this.creditLimitUsd;
  }

  /**
   * Send a chat completion request to OpenRouter API.
   * Enforces credit limit and minimum call interval between requests.
   */
  async chat(messages: ChatMessage[]): Promise<string> {
    if (this.isOverBudget()) {
      throw new Error(
        `OpenRouter credit limit exceeded: spent $${this.totalSpentUsd.toFixed(4)} of $${this.creditLimitUsd} limit`
      );
    }

    // Rate limiting — enforce minimum interval between calls
    if (this.minCallIntervalMs > 0) {
      const elapsed = Date.now() - this.lastCallTimestamp;
      if (elapsed < this.minCallIntervalMs) {
        const waitMs = this.minCallIntervalMs - elapsed;
        await this.sleep(waitMs);
      }
    }

    let lastError: Error | null = null;

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      try {
        const response = await this.sendRequest(messages);
        this.lastCallTimestamp = Date.now();
        // Estimate cost: ~$0.0005 per call for gpt-3.5-turbo
        this.totalSpentUsd += 0.0005;
        return response;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        if (attempt < this.maxRetries - 1) {
          const delay = this.baseDelayMs * Math.pow(2, attempt);
          await this.sleep(delay);
        }
      }
    }

    throw new Error(
      `OpenRouter API request failed after ${this.maxRetries} attempts: ${lastError?.message ?? 'Unknown error'}`
    );
  }

  private async sendRequest(messages: ChatMessage[]): Promise<string> {
    const url = `${this.baseUrl}/chat/completions`;

    const body = JSON.stringify({
      model: this.model,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      throw new Error(`OpenRouter API error (${response.status}): ${errorText}`);
    }

    const data = (await response.json()) as OpenRouterResponse;

    if (!data.choices || data.choices.length === 0) {
      throw new Error('OpenRouter API returned empty choices');
    }

    const content = data.choices[0].message?.content;
    if (typeof content !== 'string' || content.trim().length === 0) {
      throw new Error('OpenRouter API returned empty or invalid content');
    }

    return content.trim();
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
