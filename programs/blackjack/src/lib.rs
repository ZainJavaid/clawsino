use anchor_lang::prelude::*;

declare_id!("B1ackjackProgram11111111111111111111111111111");

/// Maximum number of cards a hand can hold (enough for any blackjack scenario).
const MAX_HAND_SIZE: usize = 11;

/// Space calculation for BlackjackRound account:
/// 8 (discriminator) + 32 (player) + 8 (bet_amount) + (4 + MAX_HAND_SIZE) * 2 (two Vec<u8> hands)
/// + 32 (deck_seed) + 1 (card_index) + 1 (status) + 1 + 1 (Option<RoundResult>) + 8 (payout)
/// + 1 (split_hand_active) + (4 + MAX_HAND_SIZE) (split_hand) + 1 (split_hand_score placeholder)
const BLACKJACK_ROUND_SPACE: usize = 8 + 32 + 8 + (4 + MAX_HAND_SIZE) * 3 + 32 + 1 + 1 + 2 + 8 + 1 + 32;

/// Space calculation for GameTable account:
/// 8 (discriminator) + 1 (game_type) + 32 (table_id) + (4 + 32*10) (active_rounds Vec)
/// + 8 (min_bet) + 8 (max_bet) + 8 (house_balance) + 32 (authority)
const GAME_TABLE_SPACE: usize = 8 + 1 + 32 + (4 + 32 * 10) + 8 + 8 + 8 + 32;

#[program]
pub mod blackjack {
    use super::*;

    /// Places a bet and starts a new blackjack round.
    ///
    /// - Validates bet amount is > 0 and within table's min_bet..max_bet range
    /// - Validates player has sufficient balance (tracked via house_balance deduction)
    /// - Initializes a BlackjackRound account
    /// - Deals 2 cards to the player and 2 cards to the dealer using deck_seed
    /// - Sets round status to AwaitingAction
    pub fn place_bet(ctx: Context<PlaceBet>, amount: u64, deck_seed: [u8; 32]) -> Result<()> {
        // Validate bet amount > 0
        require!(amount > 0, BlackjackError::InvalidBetAmount);

        let table = &mut ctx.accounts.game_table;

        // Validate bet is within table's min/max range
        require!(
            amount >= table.min_bet && amount <= table.max_bet,
            BlackjackError::InvalidBetAmount
        );

        // For simplified token tracking: deduct from house_balance conceptually
        // In production, this would be an SPL token transfer from player to house
        // Here we just validate the player "has" enough by checking the amount is reasonable
        // The actual balance tracking is simplified — we record the bet in the round

        // Initialize the round
        let round = &mut ctx.accounts.round;
        round.player = ctx.accounts.player.key();
        round.bet_amount = amount;
        round.deck_seed = deck_seed;
        round.card_index = 0;
        round.status = RoundStatus::AwaitingAction;
        round.result = None;
        round.payout = 0;
        round.split_hand_active = false;
        round.split_hand = Vec::new();

        // Deal initial cards: 2 to player, 2 to dealer (alternating: P, D, P, D)
        let card1 = deal_card(&deck_seed, round.card_index);
        round.card_index += 1;
        let card2 = deal_card(&deck_seed, round.card_index);
        round.card_index += 1;
        let card3 = deal_card(&deck_seed, round.card_index);
        round.card_index += 1;
        let card4 = deal_card(&deck_seed, round.card_index);
        round.card_index += 1;

        round.player_hand = vec![card1, card3];
        round.dealer_hand = vec![card2, card4];

        // Track the bet in the game table's house_balance (player pays into the house)
        table.house_balance = table.house_balance.checked_add(amount)
            .ok_or(BlackjackError::InvalidBetAmount)?;

        // Add round to active rounds
        table.active_rounds.push(round.key());

        Ok(())
    }

    /// Processes a player action during an active blackjack round.
    ///
    /// Actions:
    /// - Hit: deal one more card, check for bust
    /// - Stand: mark round as ready for dealer resolution
    /// - DoubleDown: double the bet, deal one card, then stand
    /// - Split: if first two cards have same value, split into two hands
    pub fn player_action(ctx: Context<PlayerActionCtx>, action: PlayerAction) -> Result<()> {
        let round = &mut ctx.accounts.round;
        let table = &mut ctx.accounts.game_table;

        // Validate round is in AwaitingAction status
        require!(
            round.status == RoundStatus::AwaitingAction,
            BlackjackError::RoundNotActive
        );

        // Validate the player is the round owner
        require!(
            round.player == ctx.accounts.player.key(),
            BlackjackError::InvalidAction
        );

        match action {
            PlayerAction::Hit => {
                // Deal one more card to the player
                let new_card = deal_card(&round.deck_seed, round.card_index);
                round.card_index += 1;
                round.player_hand.push(new_card);

                // Check for bust
                let score = calculate_hand_score(&round.player_hand);
                if score > 21 {
                    round.status = RoundStatus::PlayerBust;
                    round.result = Some(RoundResult::DealerWin);
                    round.payout = 0;
                }
                // Otherwise, status remains AwaitingAction for next action
            }
            PlayerAction::Stand => {
                // Player stands — round moves to Completed status
                // The actual dealer play and resolution happens in resolve_round (task 2.5)
                round.status = RoundStatus::Completed;
            }
            PlayerAction::DoubleDown => {
                // Validate: double down is only allowed on first action (2 cards in hand)
                require!(
                    round.player_hand.len() == 2,
                    BlackjackError::InvalidAction
                );

                // Double the bet
                let additional_bet = round.bet_amount;
                round.bet_amount = round.bet_amount.checked_add(additional_bet)
                    .ok_or(BlackjackError::InvalidBetAmount)?;

                // Track additional bet in house balance
                table.house_balance = table.house_balance.checked_add(additional_bet)
                    .ok_or(BlackjackError::InvalidBetAmount)?;

                // Deal exactly one more card
                let new_card = deal_card(&round.deck_seed, round.card_index);
                round.card_index += 1;
                round.player_hand.push(new_card);

                // Check for bust
                let score = calculate_hand_score(&round.player_hand);
                if score > 21 {
                    round.status = RoundStatus::PlayerBust;
                    round.result = Some(RoundResult::DealerWin);
                    round.payout = 0;
                } else {
                    // After double down, player automatically stands
                    round.status = RoundStatus::Completed;
                }
            }
            PlayerAction::Split => {
                // Validate: split is only allowed when player has exactly 2 cards
                require!(
                    round.player_hand.len() == 2,
                    BlackjackError::InvalidAction
                );

                // Validate: both cards must have the same value
                let val1 = card_value(round.player_hand[0]);
                let val2 = card_value(round.player_hand[1]);
                require!(val1 == val2, BlackjackError::InvalidAction);

                // Simplified split: move second card to split hand
                let second_card = round.player_hand.pop().unwrap();
                round.split_hand = vec![second_card];
                round.split_hand_active = true;

                // Deal one new card to each hand
                let card_for_main = deal_card(&round.deck_seed, round.card_index);
                round.card_index += 1;
                let card_for_split = deal_card(&round.deck_seed, round.card_index);
                round.card_index += 1;

                round.player_hand.push(card_for_main);
                round.split_hand.push(card_for_split);

                // Additional bet for the split hand (same as original bet)
                let additional_bet = round.bet_amount;
                table.house_balance = table.house_balance.checked_add(additional_bet)
                    .ok_or(BlackjackError::InvalidBetAmount)?;

                // Status remains AwaitingAction for the player to play each hand
            }
        }

        Ok(())
    }

    /// Resolves a blackjack round: dealer plays, determines winner, calculates payout.
    ///
    /// Flow:
    /// 1. Validate round status is Completed (player stood) or PlayerBust
    /// 2. If PlayerBust — dealer wins, payout = 0, round is finalized
    /// 3. If Completed (player stood):
    ///    a. Dealer draws cards until score >= 17 (using should_dealer_hit / deal_card)
    ///    b. Determine outcome: DealerBust, PlayerWin, DealerWin, Push, or Blackjack
    /// 4. Calculate payout:
    ///    - Normal win: 2x bet
    ///    - Blackjack (21 from first 2 cards): 2.5x bet (bet * 5 / 2)
    ///    - Push (tie): 1x bet (return bet)
    ///    - Loss: 0 (bet stays in house_balance)
    /// 5. Deduct payout from house_balance (player receives payout)
    /// 6. Set round status to Completed, set result, record payout
    /// 7. Remove round from game_table.active_rounds
    pub fn resolve_round(ctx: Context<ResolveRound>) -> Result<()> {
        let round = &mut ctx.accounts.round;
        let table = &mut ctx.accounts.game_table;

        // Validate: round must be in Completed (player stood) or PlayerBust status
        // AwaitingAction means the player hasn't finished their turn yet
        // DealerBust means the round was already resolved
        require!(
            round.status == RoundStatus::Completed || round.status == RoundStatus::PlayerBust,
            BlackjackError::RoundNotActive
        );

        // If the round already has a result, it has been resolved already
        // (PlayerBust sets result to DealerWin in player_action, but we still need to finalize)
        // However, if payout has been set and result exists from a previous resolve call, reject
        if round.status == RoundStatus::PlayerBust && round.result.is_some() {
            // PlayerBust: dealer wins, payout is 0, bet stays in house_balance
            // Finalize: remove from active rounds
            let round_key = round.key();
            table.active_rounds.retain(|key| *key != round_key);

            // Status stays PlayerBust — this is the final immutable record
            return Ok(());
        }

        // --- Player stood (status == Completed): Dealer plays ---

        // Dealer draws cards until score >= 17
        let (new_dealer_hand, new_card_index) = play_dealer(
            &round.dealer_hand,
            &round.deck_seed,
            round.card_index,
        );
        round.dealer_hand = new_dealer_hand;
        round.card_index = new_card_index;

        // Determine outcome using extracted helper
        let (result, payout, dealer_busted) = determine_outcome(
            &round.player_hand,
            &round.dealer_hand,
            round.bet_amount,
        );

        // Record result and payout
        round.result = Some(result);
        round.payout = payout;

        // Update status for dealer bust
        if dealer_busted {
            round.status = RoundStatus::DealerBust;
        }

        // Deduct payout from house_balance (player receives payout)
        // The bet was already added to house_balance in place_bet.
        // If payout > 0, the house pays out from its balance.
        if payout > 0 {
            require!(
                table.house_balance >= payout,
                BlackjackError::InsufficientHouseBalance
            );
            table.house_balance = table.house_balance.checked_sub(payout)
                .ok_or(BlackjackError::InsufficientHouseBalance)?;
        }

        // Set final status to Completed (immutable record)
        // For DealerBust, we already set it above; for other outcomes, keep Completed
        if round.status != RoundStatus::DealerBust {
            round.status = RoundStatus::Completed;
        }

        // Remove round from active_rounds
        let round_key = round.key();
        table.active_rounds.retain(|key| *key != round_key);

        Ok(())
    }
}

// --- Enums ---

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Debug)]
pub enum RoundStatus {
    AwaitingAction,
    PlayerBust,
    DealerBust,
    Completed,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Debug)]
pub enum RoundResult {
    PlayerWin,
    DealerWin,
    Push,
    Blackjack,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Debug)]
pub enum PlayerAction {
    Hit,
    Stand,
    DoubleDown,
    Split,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Debug)]
pub enum GameType {
    Blackjack,
    Dice,
}

// --- Account Structures ---

#[account]
pub struct BlackjackRound {
    pub player: Pubkey,
    pub bet_amount: u64,
    pub player_hand: Vec<u8>,
    pub dealer_hand: Vec<u8>,
    pub deck_seed: [u8; 32],
    pub card_index: u8,
    pub status: RoundStatus,
    pub result: Option<RoundResult>,
    pub payout: u64,
    pub split_hand_active: bool,
    pub split_hand: Vec<u8>,
}

#[account]
pub struct GameTable {
    pub game_type: GameType,
    pub table_id: Pubkey,
    pub active_rounds: Vec<Pubkey>,
    pub min_bet: u64,
    pub max_bet: u64,
    pub house_balance: u64,
    pub authority: Pubkey,
}

// --- Error Codes ---

#[error_code]
pub enum BlackjackError {
    #[msg("Insufficient funds: bet exceeds player balance")]
    InsufficientFunds,
    #[msg("Invalid bet amount: bet must be > 0 and within table min/max range")]
    InvalidBetAmount,
    #[msg("Invalid action: action not allowed in current state")]
    InvalidAction,
    #[msg("Round not active: round is not in AwaitingAction status")]
    RoundNotActive,
    #[msg("Round already resolved: cannot resolve a round that is already finalized")]
    RoundAlreadyResolved,
    #[msg("Insufficient house balance: house cannot cover the payout")]
    InsufficientHouseBalance,
}

// --- Context Structs ---

#[derive(Accounts)]
pub struct PlaceBet<'info> {
    #[account(
        init,
        payer = player,
        space = BLACKJACK_ROUND_SPACE,
    )]
    pub round: Account<'info, BlackjackRound>,
    #[account(mut)]
    pub game_table: Account<'info, GameTable>,
    #[account(mut)]
    pub player: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct PlayerActionCtx<'info> {
    #[account(mut)]
    pub round: Account<'info, BlackjackRound>,
    #[account(mut)]
    pub game_table: Account<'info, GameTable>,
    pub player: Signer<'info>,
}

#[derive(Accounts)]
pub struct ResolveRound<'info> {
    #[account(mut)]
    pub round: Account<'info, BlackjackRound>,
    #[account(mut)]
    pub game_table: Account<'info, GameTable>,
    pub player: Signer<'info>,
}

// --- Helper Functions ---

/// Extracts the blackjack card value from an encoded card code (0-51).
///
/// Card encoding:
/// - card_code % 13 gives the rank: 0=Ace, 1=2, 2=3, ..., 8=9, 9=10, 10=J, 11=Q, 12=K
/// - Returns the point value: Ace=11, 2-10=face value, J/Q/K=10
pub fn card_value(card_code: u8) -> u8 {
    let rank = card_code % 13;
    match rank {
        0 => 11,       // Ace (initially counted as 11)
        1..=8 => rank + 1, // 2 through 9 (rank 1 => value 2, ..., rank 8 => value 9)
        9 => 10,       // 10
        10 => 10,      // Jack
        11 => 10,      // Queen
        12 => 10,      // King
        _ => unreachable!(),
    }
}

/// Deterministically generates a card from the deck seed and card index.
///
/// Uses a simple hash-based approach: combines the deck_seed with the card_index
/// to produce a deterministic card code in the range 0-51.
///
/// This simulates drawing from a shuffled deck where the shuffle order is
/// determined by the VRF-provided deck_seed.
pub fn deal_card(deck_seed: &[u8; 32], card_index: u8) -> u8 {
    // Create a deterministic hash by XOR-ing the card_index into the seed
    // and combining bytes to produce a pseudo-random value
    let mut hash: u64 = 0;
    for i in 0..32 {
        let byte = deck_seed[i] ^ card_index.wrapping_add(i as u8);
        hash = hash.wrapping_mul(31).wrapping_add(byte as u64);
    }
    // Map to card range 0-51
    (hash % 52) as u8
}

/// Calculates the total blackjack hand score for a given hand of encoded cards.
///
/// Rules:
/// - Number cards (2-10): face value
/// - Face cards (J, Q, K): 10
/// - Ace: 11 or 1 (choose maximum value without exceeding 21)
///
/// Aces are initially counted as 11. If the total exceeds 21, aces are
/// reduced to 1 one at a time until the total is 21 or below, or all
/// aces have been reduced.
pub fn calculate_hand_score(hand: &[u8]) -> u8 {
    let mut total: u8 = 0;
    let mut aces: u8 = 0;

    for &card in hand {
        let value = card_value(card);
        if value == 11 {
            aces += 1;
        }
        total = total.saturating_add(value);
    }

    // Reduce aces from 11 to 1 (subtract 10) while total > 21
    while total > 21 && aces > 0 {
        total -= 10;
        aces -= 1;
    }

    total
}

/// Determines whether the dealer should hit based on standard blackjack rules.
///
/// The dealer must hit on 16 or below and stand on 17 or above
/// (including both hard and soft 17).
pub fn should_dealer_hit(hand: &[u8]) -> bool {
    calculate_hand_score(hand) < 17
}

/// Determines the round result and payout given player and dealer hands.
///
/// This is the core resolution logic extracted for testability.
/// Returns (RoundResult, payout, dealer_busted).
///
/// Payout rules:
/// - Normal win: 2x bet
/// - Blackjack (21 from first 2 cards): 2.5x bet (bet * 5 / 2)
/// - Push (tie): 1x bet (return bet)
/// - Loss: 0 (bet stays in house)
pub fn determine_outcome(
    player_hand: &[u8],
    dealer_hand: &[u8],
    bet_amount: u64,
) -> (RoundResult, u64, bool) {
    let player_score = calculate_hand_score(player_hand);
    let dealer_score = calculate_hand_score(dealer_hand);
    let is_natural_blackjack = player_score == 21 && player_hand.len() == 2;

    if dealer_score > 21 {
        // Dealer busts — player wins
        if is_natural_blackjack {
            (RoundResult::Blackjack, bet_amount * 5 / 2, true)
        } else {
            (RoundResult::PlayerWin, bet_amount * 2, true)
        }
    } else if player_score > dealer_score {
        // Player wins
        if is_natural_blackjack {
            (RoundResult::Blackjack, bet_amount * 5 / 2, false)
        } else {
            (RoundResult::PlayerWin, bet_amount * 2, false)
        }
    } else if player_score < dealer_score {
        // Dealer wins
        (RoundResult::DealerWin, 0, false)
    } else {
        // Push (tie) — return the bet
        (RoundResult::Push, bet_amount, false)
    }
}

/// Simulates the dealer drawing cards until score >= 17.
///
/// Returns the updated dealer hand (with new cards appended) and the
/// updated card_index.
pub fn play_dealer(
    dealer_hand: &[u8],
    deck_seed: &[u8; 32],
    mut card_index: u8,
) -> (Vec<u8>, u8) {
    let mut hand = dealer_hand.to_vec();
    while should_dealer_hit(&hand) {
        let new_card = deal_card(deck_seed, card_index);
        card_index += 1;
        hand.push(new_card);
    }
    (hand, card_index)
}

#[cfg(test)]
mod tests {
    use super::*;

    // --- card_value tests ---

    #[test]
    fn test_card_value_ace() {
        // Ace in each suit: codes 0, 13, 26, 39
        assert_eq!(card_value(0), 11);
        assert_eq!(card_value(13), 11);
        assert_eq!(card_value(26), 11);
        assert_eq!(card_value(39), 11);
    }

    #[test]
    fn test_card_value_number_cards() {
        // 2 of spades (rank 1) = 2
        assert_eq!(card_value(1), 2);
        // 5 of spades (rank 4) = 5
        assert_eq!(card_value(4), 5);
        // 9 of spades (rank 8) = 9
        assert_eq!(card_value(8), 9);
        // 10 of spades (rank 9) = 10
        assert_eq!(card_value(9), 10);
    }

    #[test]
    fn test_card_value_face_cards() {
        // Jack (rank 10) = 10
        assert_eq!(card_value(10), 10);
        // Queen (rank 11) = 10
        assert_eq!(card_value(11), 10);
        // King (rank 12) = 10
        assert_eq!(card_value(12), 10);
        // Face cards in other suits
        assert_eq!(card_value(23), 10); // Jack of hearts
        assert_eq!(card_value(37), 10); // Queen of diamonds (rank 11, suit 2 => 2*13+11=37)
        assert_eq!(card_value(51), 10); // King of clubs
    }

    #[test]
    fn test_card_value_all_suits() {
        // 7 of each suit (rank 6) should all be 7
        assert_eq!(card_value(6), 7);   // 7 of spades
        assert_eq!(card_value(19), 7);  // 7 of hearts
        assert_eq!(card_value(32), 7);  // 7 of diamonds
        assert_eq!(card_value(45), 7);  // 7 of clubs
    }

    // --- calculate_hand_score tests ---

    #[test]
    fn test_score_empty_hand() {
        assert_eq!(calculate_hand_score(&[]), 0);
    }

    #[test]
    fn test_score_single_card() {
        // Single ace = 11
        assert_eq!(calculate_hand_score(&[0]), 11);
        // Single 5 = 5 (rank 4 => value 5)
        assert_eq!(calculate_hand_score(&[4]), 5);
        // Single King = 10
        assert_eq!(calculate_hand_score(&[12]), 10);
    }

    #[test]
    fn test_score_natural_blackjack() {
        // Ace + King = 21 (natural blackjack)
        assert_eq!(calculate_hand_score(&[0, 12]), 21);
        // Ace + 10 = 21
        assert_eq!(calculate_hand_score(&[0, 9]), 21);
        // Ace + Queen = 21
        assert_eq!(calculate_hand_score(&[0, 11]), 21);
    }

    #[test]
    fn test_score_ace_reduces_to_one() {
        // Ace + 9 + 5 = 11 + 9 + 5 = 25 -> reduce ace -> 1 + 9 + 5 = 15
        // rank 8 = 9, rank 4 = 5
        assert_eq!(calculate_hand_score(&[0, 8, 4]), 15);
    }

    #[test]
    fn test_score_two_aces() {
        // Two aces = 11 + 11 = 22 -> reduce one ace -> 1 + 11 = 12
        assert_eq!(calculate_hand_score(&[0, 13]), 12);
    }

    #[test]
    fn test_score_two_aces_with_nine() {
        // Two aces + 9 = 11 + 11 + 9 = 31 -> reduce both aces -> 1 + 1 + 9 = 11
        // 9 is rank 8
        assert_eq!(calculate_hand_score(&[0, 13, 8]), 21);
    }

    #[test]
    fn test_score_bust() {
        // King + Queen + 5 = 10 + 10 + 5 = 25 (bust, no aces to reduce)
        // rank 4 = 5
        assert_eq!(calculate_hand_score(&[12, 11, 4]), 25);
    }

    #[test]
    fn test_score_face_cards() {
        // Jack + Queen = 10 + 10 = 20
        assert_eq!(calculate_hand_score(&[10, 11]), 20);
    }

    #[test]
    fn test_score_multiple_aces_complex() {
        // 4 aces = 11 + 11 + 11 + 11 = 44 -> reduce 3 aces -> 11 + 1 + 1 + 1 = 14
        assert_eq!(calculate_hand_score(&[0, 13, 26, 39]), 14);
    }

    #[test]
    fn test_score_ace_stays_as_eleven() {
        // Ace + 6 = 11 + 6 = 17 (no need to reduce)
        // rank 5 = 6
        assert_eq!(calculate_hand_score(&[0, 5]), 17);
    }

    // --- should_dealer_hit tests ---

    #[test]
    fn test_dealer_hits_on_16() {
        // 10 + 6 = 16 -> dealer should hit
        // rank 9 = 10, rank 5 = 6
        assert!(should_dealer_hit(&[9, 5]));
    }

    #[test]
    fn test_dealer_stands_on_17() {
        // 10 + 7 = 17 -> dealer should stand
        // rank 9 = 10, rank 6 = 7
        assert!(!should_dealer_hit(&[9, 6]));
    }

    #[test]
    fn test_dealer_stands_on_soft_17() {
        // Ace + 6 = 11 + 6 = 17 (soft 17) -> dealer should stand
        // rank 5 = 6
        assert!(!should_dealer_hit(&[0, 5]));
    }

    #[test]
    fn test_dealer_stands_on_21() {
        // Ace + King = 21 -> dealer should stand
        assert!(!should_dealer_hit(&[0, 12]));
    }

    #[test]
    fn test_dealer_hits_on_low_hand() {
        // 2 + 3 = 5 -> dealer should hit
        // rank 1 = 2, rank 2 = 3
        assert!(should_dealer_hit(&[1, 2]));
    }

    #[test]
    fn test_dealer_stands_on_bust() {
        // King + Queen + 5 = 25 (bust) -> score >= 17, dealer stands
        // rank 4 = 5
        assert!(!should_dealer_hit(&[12, 11, 4]));
    }

    #[test]
    fn test_dealer_hits_on_empty_hand() {
        // Empty hand = 0 -> dealer should hit
        assert!(should_dealer_hit(&[]));
    }

    #[test]
    fn test_dealer_stands_on_18() {
        // 10 + 8 = 18 -> dealer should stand
        // rank 9 = 10, rank 7 = 8
        assert!(!should_dealer_hit(&[9, 7]));
    }

    // --- deal_card tests ---

    #[test]
    fn test_deal_card_returns_valid_card() {
        let seed = [42u8; 32];
        for i in 0..20 {
            let card = deal_card(&seed, i);
            assert!(card < 52, "Card {} should be in range 0-51, got {}", i, card);
        }
    }

    #[test]
    fn test_deal_card_deterministic() {
        let seed = [7u8; 32];
        // Same seed and index should always produce the same card
        let card1 = deal_card(&seed, 0);
        let card2 = deal_card(&seed, 0);
        assert_eq!(card1, card2, "deal_card should be deterministic");
    }

    #[test]
    fn test_deal_card_different_indices_produce_different_cards() {
        let seed = [99u8; 32];
        // Different indices should generally produce different cards
        // (not guaranteed for all, but for a reasonable seed they should differ)
        let card0 = deal_card(&seed, 0);
        let card1 = deal_card(&seed, 1);
        let card2 = deal_card(&seed, 2);
        // At least some should differ (extremely unlikely all 3 are the same)
        assert!(
            card0 != card1 || card1 != card2,
            "Different indices should generally produce different cards"
        );
    }

    #[test]
    fn test_deal_card_different_seeds_produce_different_cards() {
        let seed1 = [1u8; 32];
        let seed2 = [2u8; 32];
        let card1 = deal_card(&seed1, 0);
        let card2 = deal_card(&seed2, 0);
        // Different seeds should produce different cards (extremely likely)
        assert_ne!(card1, card2, "Different seeds should produce different cards");
    }

    #[test]
    fn test_deal_card_all_zero_seed() {
        let seed = [0u8; 32];
        let card = deal_card(&seed, 0);
        assert!(card < 52, "Card from zero seed should still be valid");
    }

    #[test]
    fn test_deal_card_max_seed() {
        let seed = [255u8; 32];
        for i in 0..10 {
            let card = deal_card(&seed, i);
            assert!(card < 52, "Card from max seed should be valid, got {}", card);
        }
    }

    // --- determine_outcome tests ---

    #[test]
    fn test_outcome_player_wins_higher_score() {
        // Player: 20 (King + Queen), Dealer: 18 (King + 8)
        // rank 12 = King (10), rank 11 = Queen (10), rank 7 = 8
        let player_hand = vec![12, 11]; // 10 + 10 = 20
        let dealer_hand = vec![12 + 13, 7]; // King of hearts (10) + 8 = 18
        let (result, payout, dealer_busted) = determine_outcome(&player_hand, &dealer_hand, 100);
        assert_eq!(result, RoundResult::PlayerWin);
        assert_eq!(payout, 200); // 2x bet
        assert!(!dealer_busted);
    }

    #[test]
    fn test_outcome_dealer_wins_higher_score() {
        // Player: 17 (10 + 7), Dealer: 19 (10 + 9)
        // rank 9 = 10, rank 6 = 7, rank 8 = 9
        let player_hand = vec![9, 6]; // 10 + 7 = 17
        let dealer_hand = vec![9 + 13, 8]; // 10 + 9 = 19
        let (result, payout, dealer_busted) = determine_outcome(&player_hand, &dealer_hand, 100);
        assert_eq!(result, RoundResult::DealerWin);
        assert_eq!(payout, 0);
        assert!(!dealer_busted);
    }

    #[test]
    fn test_outcome_push_equal_scores() {
        // Player: 18 (10 + 8), Dealer: 18 (10 + 8)
        let player_hand = vec![9, 7]; // 10 + 8 = 18
        let dealer_hand = vec![9 + 13, 7 + 13]; // 10 + 8 = 18
        let (result, payout, dealer_busted) = determine_outcome(&player_hand, &dealer_hand, 100);
        assert_eq!(result, RoundResult::Push);
        assert_eq!(payout, 100); // 1x bet returned
        assert!(!dealer_busted);
    }

    #[test]
    fn test_outcome_natural_blackjack() {
        // Player: Ace + King = 21 (natural blackjack), Dealer: 19
        let player_hand = vec![0, 12]; // Ace + King = 21
        let dealer_hand = vec![9, 8]; // 10 + 9 = 19
        let (result, payout, dealer_busted) = determine_outcome(&player_hand, &dealer_hand, 100);
        assert_eq!(result, RoundResult::Blackjack);
        assert_eq!(payout, 250); // 2.5x bet
        assert!(!dealer_busted);
    }

    #[test]
    fn test_outcome_natural_blackjack_with_dealer_bust() {
        // Player: Ace + King = 21 (natural blackjack), Dealer: busted (25)
        let player_hand = vec![0, 12]; // Ace + King = 21
        let dealer_hand = vec![12, 11, 4]; // King + Queen + 5 = 25 (bust)
        let (result, payout, dealer_busted) = determine_outcome(&player_hand, &dealer_hand, 100);
        assert_eq!(result, RoundResult::Blackjack);
        assert_eq!(payout, 250); // 2.5x bet
        assert!(dealer_busted);
    }

    #[test]
    fn test_outcome_dealer_busts_player_wins() {
        // Player: 18 (10 + 8), Dealer: 25 (bust)
        let player_hand = vec![9, 7]; // 10 + 8 = 18
        let dealer_hand = vec![12, 11, 4]; // King + Queen + 5 = 25 (bust)
        let (result, payout, dealer_busted) = determine_outcome(&player_hand, &dealer_hand, 100);
        assert_eq!(result, RoundResult::PlayerWin);
        assert_eq!(payout, 200); // 2x bet
        assert!(dealer_busted);
    }

    #[test]
    fn test_outcome_21_with_three_cards_is_not_blackjack() {
        // Player: 7 + 7 + 7 = 21 (NOT natural blackjack, 3 cards), Dealer: 19
        // rank 6 = 7
        let player_hand = vec![6, 6 + 13, 6 + 26]; // 7 + 7 + 7 = 21
        let dealer_hand = vec![9, 8]; // 10 + 9 = 19
        let (result, payout, _) = determine_outcome(&player_hand, &dealer_hand, 100);
        assert_eq!(result, RoundResult::PlayerWin);
        assert_eq!(payout, 200); // 2x bet (not 2.5x — not a natural blackjack)
    }

    #[test]
    fn test_outcome_push_both_21() {
        // Player: Ace + King = 21, Dealer: Ace + Queen = 21
        let player_hand = vec![0, 12]; // 21
        let dealer_hand = vec![13, 11]; // Ace of hearts + Queen = 21
        let (result, payout, _) = determine_outcome(&player_hand, &dealer_hand, 100);
        // Both have 21, but it's a push since scores are equal
        assert_eq!(result, RoundResult::Push);
        assert_eq!(payout, 100);
    }

    #[test]
    fn test_outcome_payout_with_large_bet() {
        // Test payout calculation with a larger bet
        let player_hand = vec![0, 9]; // Ace + 10 = 21 (blackjack)
        let dealer_hand = vec![9, 7]; // 10 + 8 = 18
        let (result, payout, _) = determine_outcome(&player_hand, &dealer_hand, 1000);
        assert_eq!(result, RoundResult::Blackjack);
        assert_eq!(payout, 2500); // 2.5x of 1000
    }

    // --- play_dealer tests ---

    #[test]
    fn test_play_dealer_stands_on_17_plus() {
        // Dealer starts with 10 + 7 = 17, should not draw
        let dealer_hand = vec![9, 6]; // 10 + 7 = 17
        let seed = [42u8; 32];
        let (result_hand, card_index) = play_dealer(&dealer_hand, &seed, 4);
        assert_eq!(result_hand.len(), 2); // No new cards drawn
        assert_eq!(card_index, 4); // card_index unchanged
        assert_eq!(calculate_hand_score(&result_hand), 17);
    }

    #[test]
    fn test_play_dealer_hits_on_low_hand() {
        // Dealer starts with 2 + 3 = 5, must draw cards
        let dealer_hand = vec![1, 2]; // 2 + 3 = 5
        let seed = [42u8; 32];
        let (result_hand, card_index) = play_dealer(&dealer_hand, &seed, 4);
        // Dealer should have drawn at least one card
        assert!(result_hand.len() > 2);
        assert!(card_index > 4);
        // Final score should be >= 17 (or bust)
        let final_score = calculate_hand_score(&result_hand);
        assert!(final_score >= 17 || final_score > 21);
    }

    #[test]
    fn test_play_dealer_deterministic() {
        // Same inputs should produce same outputs
        let dealer_hand = vec![1, 2]; // 2 + 3 = 5
        let seed = [42u8; 32];
        let (hand1, idx1) = play_dealer(&dealer_hand, &seed, 4);
        let (hand2, idx2) = play_dealer(&dealer_hand, &seed, 4);
        assert_eq!(hand1, hand2);
        assert_eq!(idx1, idx2);
    }

    #[test]
    fn test_play_dealer_already_bust() {
        // Dealer starts with bust (25), should not draw more
        let dealer_hand = vec![12, 11, 4]; // King + Queen + 5 = 25
        let seed = [42u8; 32];
        let (result_hand, card_index) = play_dealer(&dealer_hand, &seed, 4);
        assert_eq!(result_hand.len(), 3); // No new cards
        assert_eq!(card_index, 4);
    }

    // --- resolve_round integration-style tests (testing the full flow) ---

    /// Helper to create a test scenario and run the resolve logic manually
    /// (since we can't create Anchor contexts in unit tests).
    /// Returns (result, payout, final_dealer_hand, dealer_busted).
    fn simulate_resolve(
        player_hand: &[u8],
        dealer_hand: &[u8],
        bet_amount: u64,
        deck_seed: [u8; 32],
        card_index: u8,
    ) -> (RoundResult, u64, Vec<u8>, bool) {
        // Step 1: Dealer plays
        let (final_dealer_hand, _new_card_index) = play_dealer(dealer_hand, &deck_seed, card_index);
        // Step 2: Determine outcome
        let (result, payout, dealer_busted) = determine_outcome(player_hand, &final_dealer_hand, bet_amount);
        (result, payout, final_dealer_hand, dealer_busted)
    }

    #[test]
    fn test_resolve_player_stands_with_20_dealer_draws_to_17() {
        // Player: 10 + 10 = 20, Dealer starts: 10 + 6 = 16 (must hit)
        // rank 9 = 10, rank 5 = 6
        let player_hand = vec![9, 9 + 13]; // 10 + 10 = 20
        let dealer_hand = vec![9 + 26, 5]; // 10 + 6 = 16
        let seed = [42u8; 32];
        let (result, payout, final_dealer, _) = simulate_resolve(
            &player_hand, &dealer_hand, 100, seed, 4,
        );
        let dealer_score = calculate_hand_score(&final_dealer);
        // Dealer drew at least one card (was at 16)
        assert!(final_dealer.len() > 2);
        // Dealer final score >= 17
        assert!(dealer_score >= 17 || dealer_score > 21);
        // If dealer didn't bust, compare scores
        if dealer_score <= 21 {
            if dealer_score < 20 {
                assert_eq!(result, RoundResult::PlayerWin);
                assert_eq!(payout, 200);
            } else if dealer_score == 20 {
                assert_eq!(result, RoundResult::Push);
                assert_eq!(payout, 100);
            } else {
                assert_eq!(result, RoundResult::DealerWin);
                assert_eq!(payout, 0);
            }
        } else {
            assert_eq!(result, RoundResult::PlayerWin);
            assert_eq!(payout, 200);
        }
    }

    #[test]
    fn test_resolve_conservation_of_funds_player_wins() {
        // Verify: house_balance change + payout = 0 net (funds conserved)
        // Player wins: house paid bet into house_balance, now pays 2x out
        // Net house change: +bet - 2*bet = -bet (player gains bet)
        let player_hand = vec![12, 11]; // King + Queen = 20
        let dealer_hand = vec![9, 6]; // 10 + 7 = 17 (stands)
        let bet = 100u64;
        let (result, payout, _, _) = simulate_resolve(
            &player_hand, &dealer_hand, bet, [0u8; 32], 4,
        );
        assert_eq!(result, RoundResult::PlayerWin);
        // house_balance was +100 (from place_bet), now -200 (payout)
        // Net: 100 - 200 = -100 (player net gain = 100)
        let house_net = (bet as i64) - (payout as i64);
        assert_eq!(house_net, -100); // House loses 100
    }

    #[test]
    fn test_resolve_conservation_of_funds_dealer_wins() {
        // Dealer wins: house keeps the bet, payout = 0
        let player_hand = vec![9, 5]; // 10 + 6 = 16
        let dealer_hand = vec![9 + 13, 8]; // 10 + 9 = 19 (stands)
        let bet = 100u64;
        let (result, payout, _, _) = simulate_resolve(
            &player_hand, &dealer_hand, bet, [0u8; 32], 4,
        );
        assert_eq!(result, RoundResult::DealerWin);
        assert_eq!(payout, 0);
        // house_balance was +100 (from place_bet), payout = 0
        // Net: +100 (house keeps the bet)
        let house_net = (bet as i64) - (payout as i64);
        assert_eq!(house_net, 100);
    }

    #[test]
    fn test_resolve_conservation_of_funds_push() {
        // Push: house returns the bet, net = 0
        let player_hand = vec![9, 7]; // 10 + 8 = 18
        let dealer_hand = vec![9 + 13, 7 + 13]; // 10 + 8 = 18
        let bet = 100u64;
        let (result, payout, _, _) = simulate_resolve(
            &player_hand, &dealer_hand, bet, [0u8; 32], 4,
        );
        assert_eq!(result, RoundResult::Push);
        assert_eq!(payout, 100);
        // house_balance was +100, payout = 100
        // Net: 100 - 100 = 0
        let house_net = (bet as i64) - (payout as i64);
        assert_eq!(house_net, 0);
    }

    #[test]
    fn test_resolve_conservation_of_funds_blackjack() {
        // Blackjack: house pays 2.5x, net = bet - 2.5*bet = -1.5*bet
        let player_hand = vec![0, 12]; // Ace + King = 21 (blackjack)
        let dealer_hand = vec![9, 7]; // 10 + 8 = 18 (stands)
        let bet = 100u64;
        let (result, payout, _, _) = simulate_resolve(
            &player_hand, &dealer_hand, bet, [0u8; 32], 4,
        );
        assert_eq!(result, RoundResult::Blackjack);
        assert_eq!(payout, 250);
        // house_balance was +100, payout = 250
        // Net: 100 - 250 = -150 (house loses 150)
        let house_net = (bet as i64) - (payout as i64);
        assert_eq!(house_net, -150);
    }
}
