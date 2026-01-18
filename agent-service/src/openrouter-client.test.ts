import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { OpenRouterClient } from './openrouter-client.js';

describe('OpenRouterClient', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  function mockFetch(response: object, status = 200) {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      json: () => Promise.resolve(response),
      text: () => Promise.resolve(JSON.stringify(response)),
    });
  }

  function mockFetchSequence(responses: Array<{ response?: object; status?: number; error?: Error }>) {
    const mockFn = vi.fn();
    for (let i = 0; i < responses.length; i++) {
      const r = responses[i];
      if (r.error) {
        mockFn.mockRejectedValueOnce(r.error);
      } else {
        const status = r.status ?? 200;
        mockFn.mockResolvedValueOnce({
          ok: status >= 200 && status < 300,
          status,
          json: () => Promise.resolve(r.response),
          text: () => Promise.resolve(JSON.stringify(r.response)),
        });
      }
    }
    globalThis.fetch = mockFn;
  }

  it('should send a request with correct headers and body', async () => {
    mockFetch({
      choices: [{ message: { content: 'Hello!' } }],
    });

    const client = new OpenRouterClient({ apiKey: 'test-key', model: 'test-model' });
    await client.chat([{ role: 'user', content: 'Hi' }]);

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://openrouter.ai/api/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Authorization': 'Bearer test-key',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'test-model',
          messages: [{ role: 'user', content: 'Hi' }],
        }),
      })
    );
  });

  it('should return the content from a successful response', async () => {
    mockFetch({
      choices: [{ message: { content: 'I choose to hit.' } }],
    });

    const client = new OpenRouterClient({ apiKey: 'test-key' });
    const result = await client.chat([{ role: 'user', content: 'What should I do?' }]);

    expect(result).toBe('I choose to hit.');
  });

  it('should use custom base URL when provided', async () => {
    mockFetch({
      choices: [{ message: { content: 'response' } }],
    });

    const client = new OpenRouterClient({
      apiKey: 'test-key',
      baseUrl: 'https://custom-api.example.com/v1',
    });
    await client.chat([{ role: 'user', content: 'test' }]);

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://custom-api.example.com/v1/chat/completions',
      expect.anything()
    );
  });

  it('should use default model when not specified', async () => {
    mockFetch({
      choices: [{ message: { content: 'response' } }],
    });

    const client = new OpenRouterClient({ apiKey: 'test-key' });
    await client.chat([{ role: 'user', content: 'test' }]);

    const callBody = JSON.parse((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body);
    expect(callBody.model).toBe('openai/gpt-3.5-turbo');
  });

  it('should retry on network error and succeed', async () => {
    mockFetchSequence([
      { error: new Error('Network error') },
      { response: { choices: [{ message: { content: 'Success after retry' } }] } },
    ]);

    const client = new OpenRouterClient({
      apiKey: 'test-key',
      maxRetries: 3,
      baseDelayMs: 10,
    });
    const result = await client.chat([{ role: 'user', content: 'test' }]);

    expect(result).toBe('Success after retry');
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  });

  it('should retry on HTTP error and succeed', async () => {
    mockFetchSequence([
      { response: { error: 'rate limited' }, status: 429 },
      { response: { choices: [{ message: { content: 'OK' } }] } },
    ]);

    const client = new OpenRouterClient({
      apiKey: 'test-key',
      maxRetries: 3,
      baseDelayMs: 10,
    });
    const result = await client.chat([{ role: 'user', content: 'test' }]);

    expect(result).toBe('OK');
    expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  });

  it('should throw after exhausting all retries', async () => {
    mockFetchSequence([
      { error: new Error('fail 1') },
      { error: new Error('fail 2') },
      { error: new Error('fail 3') },
    ]);

    const client = new OpenRouterClient({
      apiKey: 'test-key',
      maxRetries: 3,
      baseDelayMs: 10,
    });

    await expect(client.chat([{ role: 'user', content: 'test' }])).rejects.toThrow(
      /failed after 3 attempts/
    );
    expect(globalThis.fetch).toHaveBeenCalledTimes(3);
  });

  it('should throw for empty choices array', async () => {
    mockFetch({ choices: [] });

    const client = new OpenRouterClient({
      apiKey: 'test-key',
      maxRetries: 1,
      baseDelayMs: 10,
    });

    await expect(client.chat([{ role: 'user', content: 'test' }])).rejects.toThrow(
      /empty choices/
    );
  });

  it('should throw for empty content in response', async () => {
    mockFetch({ choices: [{ message: { content: '' } }] });

    const client = new OpenRouterClient({
      apiKey: 'test-key',
      maxRetries: 1,
      baseDelayMs: 10,
    });

    await expect(client.chat([{ role: 'user', content: 'test' }])).rejects.toThrow(
      /empty or invalid content/
    );
  });

  it('should trim whitespace from response content', async () => {
    mockFetch({
      choices: [{ message: { content: '  Hello World  \n' } }],
    });

    const client = new OpenRouterClient({ apiKey: 'test-key' });
    const result = await client.chat([{ role: 'user', content: 'test' }]);

    expect(result).toBe('Hello World');
  });
});
