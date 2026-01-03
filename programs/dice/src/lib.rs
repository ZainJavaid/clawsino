use anchor_lang::prelude::*;

declare_id!("D1ceProgram1111111111111111111111111111111111");

/// House edge in basis points (200 = 2%).
pub const HOUSE_EDGE: u16 = 200;

#[program]
pub mod dice {
    use super::*;

    /// Places a dice bet and starts a new round.
    ///
    /// - Validates bet amount > 0
    /// - Validates dice parameters (target in range, valid win probability)
    /// - Initializes a DiceRound account with player, bet, target, direction
    /// - Sets status to AwaitingResult
    ///
    /// Token transfers are simplified — amounts are tracked in the account struct.
    pub fn place_bet(
        ctx: Context<PlaceDiceBet>,
        amount: u64,
        target: u8,
        direction: DiceDirection,
    ) -> Result<()> {
        // Validate bet amount > 0
        require!(amount > 0, DiceError::InsufficientFunds);

        // Validate dice parameters
        require!(
            validate_dice_params(target, &direction),
            DiceError::InvalidParameters
        );

        // Initialize the round
        let round = &mut ctx.accounts.round;
        round.player = ctx.accounts.player.key();
        round.bet_amount = amount;
        round.target_number = target;
        round.direction = direction;
        round.result_number = None;
        round.payout = 0;
        round.status = RoundStatus::AwaitingResult;

        Ok(())
    }

    /// Resolves a dice round using VRF output.
    ///
    /// - Validates round is in AwaitingResult status
    /// - Extracts a result number (1-100) from the VRF output
    /// - Determines if the player won using determine_result()
    /// - Calculates payout using calculate_payout() if the player won
    /// - Updates round: result_number, payout, status = Completed
    ///
    /// Token transfers are simplified — payout is tracked in the account struct.
    pub fn resolve(ctx: Context<ResolveDice>, vrf_result: [u8; 32]) -> Result<()> {
        let round = &mut ctx.accounts.round;

        // Validate round is awaiting result
        require!(
            round.status == RoundStatus::AwaitingResult,
            DiceError::RoundNotAwaitingResult
        );

        // Extract dice number (1-100) from VRF output
        let result_number = extract_dice_number(&vrf_result);

        // Determine if the player won
        let won = determine_result(round.target_number, &round.direction, result_number);

        // Calculate payout if won
        let payout = if won {
            calculate_payout(
                round.target_number,
                &round.direction,
                round.bet_amount,
                HOUSE_EDGE,
            )
        } else {
            0
        };

        // Update round state
        round.result_number = Some(result_number);
        round.payout = payout;
        round.status = RoundStatus::Completed;

        Ok(())
    }
}

// --- Enums ---

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Debug)]
pub enum DiceDirection {
    Over,
    Under,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Debug)]
pub enum RoundStatus {
    AwaitingResult,
    Completed,
}

// --- Account Structures ---

/// Space calculation for DiceRound account:
/// 8 (discriminator) + 32 (player) + 8 (bet_amount) + 1 (target_number)
/// + 1 (direction) + 1 + 1 (Option<u8> result_number) + 8 (payout) + 1 (status)
const DICE_ROUND_SPACE: usize = 8 + 32 + 8 + 1 + 1 + 2 + 8 + 1;

#[account]
pub struct DiceRound {
    pub player: Pubkey,
    pub bet_amount: u64,
    pub target_number: u8,
    pub direction: DiceDirection,
    pub result_number: Option<u8>,
    pub payout: u64,
    pub status: RoundStatus,
}

// --- Error Codes ---

#[error_code]
pub enum DiceError {
    #[msg("Invalid parameters: target must be in range 1-100 with valid win probability")]
    InvalidParameters,
    #[msg("Insufficient funds: bet exceeds player balance")]
    InsufficientFunds,
    #[msg("Round is not awaiting result: cannot resolve a round that is not in AwaitingResult status")]
    RoundNotAwaitingResult,
}

// --- Helper Functions ---

/// Extracts a dice number in the range 1-100 from a 32-byte VRF output.
///
/// Takes the first 8 bytes of the VRF result, interprets them as a little-endian u64,
/// then maps to the range 1-100 using modulo arithmetic.
pub fn extract_dice_number(vrf_result: &[u8; 32]) -> u8 {
    let mut bytes = [0u8; 8];
    bytes.copy_from_slice(&vrf_result[0..8]);
    let value = u64::from_le_bytes(bytes);
    // Map to 1-100 range
    ((value % 100) + 1) as u8
}

// --- Context Structs ---

#[derive(Accounts)]
pub struct PlaceDiceBet<'info> {
    #[account(
        init,
        payer = player,
        space = DICE_ROUND_SPACE,
    )]
    pub round: Account<'info, DiceRound>,
    #[account(mut)]
    pub player: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ResolveDice<'info> {
    #[account(mut)]
    pub round: Account<'info, DiceRound>,
    pub player: Signer<'info>,
}

/// Validates dice game parameters.
///
/// Rules:
/// - target must be in range 1-100
/// - For Over: target must be < 99 (at least 1% chance to win, i.e., at least one number above target)
/// - For Under: target must be > 2 (at least 1% chance to win, i.e., at least one number below target)
pub fn validate_dice_params(target: u8, direction: &DiceDirection) -> bool {
    if target < 1 || target > 100 {
        return false;
    }
    match direction {
        DiceDirection::Over => target < 99,
        DiceDirection::Under => target > 2,
    }
}

/// Determines the result of a dice roll.
///
/// - Over: player wins if vrf_result > target
/// - Under: player wins if vrf_result < target
pub fn determine_result(target: u8, direction: &DiceDirection, vrf_result: u8) -> bool {
    match direction {
        DiceDirection::Over => vrf_result > target,
        DiceDirection::Under => vrf_result < target,
    }
}

/// Calculates the payout for a winning dice bet.
///
/// Payout formula: bet × (100 / win_probability) × (1 - house_edge)
///
/// Win probability:
/// - Over: (100 - target) / 100
/// - Under: (target - 1) / 100
///
/// house_edge is in basis points (e.g., 200 = 2%).
///
/// The calculation uses integer arithmetic to avoid floating point:
/// payout = bet * 100 * (10000 - house_edge) / (win_chance * 10000)
///
/// Returns 0 if win_chance is 0 (should not happen with valid params).
pub fn calculate_payout(target: u8, direction: &DiceDirection, bet: u64, house_edge: u16) -> u64 {
    let win_chance: u64 = match direction {
        DiceDirection::Over => (100u64).saturating_sub(target as u64),
        DiceDirection::Under => (target as u64).saturating_sub(1),
    };

    if win_chance == 0 {
        return 0;
    }

    // payout = bet * 100 / win_chance * (10000 - house_edge) / 10000
    // Reorder to minimize precision loss:
    // payout = bet * 100 * (10000 - house_edge) / (win_chance * 10000)
    let edge_factor = 10000u64.saturating_sub(house_edge as u64);
    let numerator = bet
        .checked_mul(100)
        .and_then(|v| v.checked_mul(edge_factor));
    let denominator = win_chance.checked_mul(10000);

    match (numerator, denominator) {
        (Some(num), Some(den)) if den > 0 => num / den,
        _ => 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // =============================================
    // validate_dice_params tests
    // =============================================

    #[test]
    fn test_validate_over_valid_target() {
        // target=50, Over: win chance = 50%, valid
        assert!(validate_dice_params(50, &DiceDirection::Over));
    }

    #[test]
    fn test_validate_under_valid_target() {
        // target=50, Under: win chance = 49%, valid
        assert!(validate_dice_params(50, &DiceDirection::Under));
    }

    #[test]
    fn test_validate_over_target_1() {
        // target=1, Over: win chance = 99%, valid
        assert!(validate_dice_params(1, &DiceDirection::Over));
    }

    #[test]
    fn test_validate_over_target_98() {
        // target=98, Over: win chance = 2%, valid
        assert!(validate_dice_params(98, &DiceDirection::Over));
    }

    #[test]
    fn test_validate_over_target_99_invalid() {
        // target=99, Over: win chance = 1% — but spec says target must be < 99
        assert!(!validate_dice_params(99, &DiceDirection::Over));
    }

    #[test]
    fn test_validate_over_target_100_invalid() {
        // target=100, Over: win chance = 0%, invalid
        assert!(!validate_dice_params(100, &DiceDirection::Over));
    }

    #[test]
    fn test_validate_under_target_3() {
        // target=3, Under: win chance = 2%, valid
        assert!(validate_dice_params(3, &DiceDirection::Under));
    }

    #[test]
    fn test_validate_under_target_100() {
        // target=100, Under: win chance = 99%, valid
        assert!(validate_dice_params(100, &DiceDirection::Under));
    }

    #[test]
    fn test_validate_under_target_2_invalid() {
        // target=2, Under: win chance = 1% — but spec says target must be > 2
        assert!(!validate_dice_params(2, &DiceDirection::Under));
    }

    #[test]
    fn test_validate_under_target_1_invalid() {
        // target=1, Under: win chance = 0%, invalid
        assert!(!validate_dice_params(1, &DiceDirection::Under));
    }

    #[test]
    fn test_validate_target_0_invalid() {
        // target=0 is out of range 1-100
        assert!(!validate_dice_params(0, &DiceDirection::Over));
        assert!(!validate_dice_params(0, &DiceDirection::Under));
    }

    #[test]
    fn test_validate_target_above_100_invalid() {
        // target > 100 is out of range
        assert!(!validate_dice_params(101, &DiceDirection::Over));
        assert!(!validate_dice_params(255, &DiceDirection::Under));
    }

    // =============================================
    // determine_result tests
    // =============================================

    #[test]
    fn test_result_over_wins() {
        // target=50, result=51 -> 51 > 50 -> win
        assert!(determine_result(50, &DiceDirection::Over, 51));
    }

    #[test]
    fn test_result_over_loses_equal() {
        // target=50, result=50 -> 50 > 50 is false -> lose
        assert!(!determine_result(50, &DiceDirection::Over, 50));
    }

    #[test]
    fn test_result_over_loses_below() {
        // target=50, result=49 -> 49 > 50 is false -> lose
        assert!(!determine_result(50, &DiceDirection::Over, 49));
    }

    #[test]
    fn test_result_under_wins() {
        // target=50, result=49 -> 49 < 50 -> win
        assert!(determine_result(50, &DiceDirection::Under, 49));
    }

    #[test]
    fn test_result_under_loses_equal() {
        // target=50, result=50 -> 50 < 50 is false -> lose
        assert!(!determine_result(50, &DiceDirection::Under, 50));
    }

    #[test]
    fn test_result_under_loses_above() {
        // target=50, result=51 -> 51 < 50 is false -> lose
        assert!(!determine_result(50, &DiceDirection::Under, 51));
    }

    #[test]
    fn test_result_over_boundary_high() {
        // target=99, result=100 -> 100 > 99 -> win
        assert!(determine_result(99, &DiceDirection::Over, 100));
    }

    #[test]
    fn test_result_over_boundary_low() {
        // target=1, result=2 -> 2 > 1 -> win
        assert!(determine_result(1, &DiceDirection::Over, 2));
    }

    #[test]
    fn test_result_under_boundary_low() {
        // target=2, result=1 -> 1 < 2 -> win
        assert!(determine_result(2, &DiceDirection::Under, 1));
    }

    #[test]
    fn test_result_under_boundary_high() {
        // target=100, result=99 -> 99 < 100 -> win
        assert!(determine_result(100, &DiceDirection::Under, 99));
    }

    // =============================================
    // calculate_payout tests
    // =============================================

    #[test]
    fn test_payout_over_50_no_edge() {
        // target=50, Over: win_chance = 50
        // payout = 100 * 100 * 10000 / (50 * 10000) = 200
        let payout = calculate_payout(50, &DiceDirection::Over, 100, 0);
        assert_eq!(payout, 200);
    }

    #[test]
    fn test_payout_over_90_no_edge() {
        // target=90, Over: win_chance = 10
        // payout = 100 * 100 * 10000 / (10 * 10000) = 1000
        let payout = calculate_payout(90, &DiceDirection::Over, 100, 0);
        assert_eq!(payout, 1000);
    }

    #[test]
    fn test_payout_under_50_no_edge() {
        // target=50, Under: win_chance = 49
        // payout = 100 * 100 * 10000 / (49 * 10000) = 10000 / 49 = 204 (integer division)
        let payout = calculate_payout(50, &DiceDirection::Under, 100, 0);
        assert_eq!(payout, 204);
    }

    #[test]
    fn test_payout_over_50_with_2_percent_edge() {
        // target=50, Over: win_chance = 50, house_edge = 200 (2%)
        // payout = 100 * 100 * 9800 / (50 * 10000) = 98000000 / 500000 = 196
        let payout = calculate_payout(50, &DiceDirection::Over, 100, 200);
        assert_eq!(payout, 196);
    }

    #[test]
    fn test_payout_over_90_with_2_percent_edge() {
        // target=90, Over: win_chance = 10, house_edge = 200 (2%)
        // payout = 100 * 100 * 9800 / (10 * 10000) = 98000000 / 100000 = 980
        let payout = calculate_payout(90, &DiceDirection::Over, 100, 200);
        assert_eq!(payout, 980);
    }

    #[test]
    fn test_payout_under_10_no_edge() {
        // target=10, Under: win_chance = 9
        // payout = 100 * 100 * 10000 / (9 * 10000) = 100000000 / 90000 = 1111
        let payout = calculate_payout(10, &DiceDirection::Under, 100, 0);
        assert_eq!(payout, 1111);
    }

    #[test]
    fn test_payout_over_1_no_edge() {
        // target=1, Over: win_chance = 99
        // payout = 100 * 100 * 10000 / (99 * 10000) = 100000000 / 990000 = 101
        let payout = calculate_payout(1, &DiceDirection::Over, 100, 0);
        assert_eq!(payout, 101);
    }

    #[test]
    fn test_payout_zero_bet() {
        let payout = calculate_payout(50, &DiceDirection::Over, 0, 0);
        assert_eq!(payout, 0);
    }

    #[test]
    fn test_payout_large_bet_no_edge() {
        // target=50, Over: win_chance = 50
        // payout = 1_000_000 * 100 * 10000 / (50 * 10000) = 2_000_000
        let payout = calculate_payout(50, &DiceDirection::Over, 1_000_000, 0);
        assert_eq!(payout, 2_000_000);
    }

    #[test]
    fn test_payout_with_5_percent_edge() {
        // target=50, Over: win_chance = 50, house_edge = 500 (5%)
        // payout = 100 * 100 * 9500 / (50 * 10000) = 95000000 / 500000 = 190
        let payout = calculate_payout(50, &DiceDirection::Over, 100, 500);
        assert_eq!(payout, 190);
    }

    #[test]
    fn test_payout_win_chance_zero_returns_zero() {
        // target=100, Over: win_chance = 0 -> should return 0
        let payout = calculate_payout(100, &DiceDirection::Over, 100, 0);
        assert_eq!(payout, 0);
    }

    #[test]
    fn test_payout_under_win_chance_zero_returns_zero() {
        // target=1, Under: win_chance = 0 -> should return 0
        let payout = calculate_payout(1, &DiceDirection::Under, 100, 0);
        assert_eq!(payout, 0);
    }

    #[test]
    fn test_payout_over_98_no_edge() {
        // target=98, Over: win_chance = 2
        // payout = 100 * 100 * 10000 / (2 * 10000) = 100000000 / 20000 = 5000
        let payout = calculate_payout(98, &DiceDirection::Over, 100, 0);
        assert_eq!(payout, 5000);
    }

    #[test]
    fn test_payout_under_3_no_edge() {
        // target=3, Under: win_chance = 2
        // payout = 100 * 100 * 10000 / (2 * 10000) = 5000
        let payout = calculate_payout(3, &DiceDirection::Under, 100, 0);
        assert_eq!(payout, 5000);
    }

    #[test]
    fn test_payout_under_100_no_edge() {
        // target=100, Under: win_chance = 99
        // payout = 100 * 100 * 10000 / (99 * 10000) = 101
        let payout = calculate_payout(100, &DiceDirection::Under, 100, 0);
        assert_eq!(payout, 101);
    }

    // =============================================
    // extract_dice_number tests
    // =============================================

    #[test]
    fn test_extract_dice_number_all_zeros() {
        // u64::from_le_bytes([0;8]) = 0, 0 % 100 = 0, +1 = 1
        let vrf = [0u8; 32];
        assert_eq!(extract_dice_number(&vrf), 1);
    }

    #[test]
    fn test_extract_dice_number_all_ones() {
        // [1,0,0,...] as le u64 = 1, 1 % 100 = 1, +1 = 2
        let mut vrf = [0u8; 32];
        vrf[0] = 1;
        assert_eq!(extract_dice_number(&vrf), 2);
    }

    #[test]
    fn test_extract_dice_number_yields_100() {
        // We need (value % 100) + 1 = 100, so value % 100 = 99
        let mut vrf = [0u8; 32];
        vrf[0] = 99; // le u64 = 99, 99 % 100 = 99, +1 = 100
        assert_eq!(extract_dice_number(&vrf), 100);
    }

    #[test]
    fn test_extract_dice_number_wraps_at_100() {
        // value = 100, 100 % 100 = 0, +1 = 1
        let mut vrf = [0u8; 32];
        vrf[0] = 100;
        assert_eq!(extract_dice_number(&vrf), 1);
    }

    #[test]
    fn test_extract_dice_number_large_value() {
        // value = 255 (first byte), le u64 = 255, 255 % 100 = 55, +1 = 56
        let mut vrf = [0u8; 32];
        vrf[0] = 255;
        assert_eq!(extract_dice_number(&vrf), 56);
    }

    #[test]
    fn test_extract_dice_number_range_always_1_to_100() {
        // Test several values to ensure range is always 1-100
        for i in 0u8..=255 {
            let mut vrf = [0u8; 32];
            vrf[0] = i;
            let result = extract_dice_number(&vrf);
            assert!(result >= 1 && result <= 100, "result {} out of range for input {}", result, i);
        }
    }

    #[test]
    fn test_extract_dice_number_uses_first_8_bytes() {
        // Changing bytes beyond the first 8 should not affect the result
        let mut vrf1 = [0u8; 32];
        vrf1[0] = 42;
        let mut vrf2 = [0u8; 32];
        vrf2[0] = 42;
        vrf2[8] = 255; // different byte beyond first 8
        vrf2[16] = 128;
        assert_eq!(extract_dice_number(&vrf1), extract_dice_number(&vrf2));
    }

    // =============================================
    // HOUSE_EDGE constant test
    // =============================================

    #[test]
    fn test_house_edge_is_200_basis_points() {
        assert_eq!(HOUSE_EDGE, 200);
    }
}
