import { BadRequestException } from '@nestjs/common';

export interface MatchSetInput {
  set_number: number;
  player1_games: number;
  player2_games: number;
  player1_tiebreak?: number | null;
  player2_tiebreak?: number | null;
}

export interface MatchStatInput {
  player_id: string;
  aces?: number | null;
  double_faults?: number | null;
  first_serves_in?: number | null;
  first_serve_points_won?: number | null;
  first_serves_total?: number | null;
  second_serve_points_won?: number | null;
  second_serve_points_total?: number | null;
  break_points_converted?: number | null;
  break_points_saved?: number | null;
  break_points_opportunities?: number | null;
  break_points_faced?: number | null;
  total_points_won?: number | null;
}

export function validateMatchResults(
  sets: MatchSetInput[],
  statistics: MatchStatInput[],
  firstPlayerId: string,
  secondPlayerId: string,
) {
  const seenSetNumbers = new Set<number>();

  for (const currentSet of sets) {
    if (seenSetNumbers.has(currentSet.set_number)) {
      throw new BadRequestException(
        `Duplicate set_number: ${currentSet.set_number}`,
      );
    }
    seenSetNumbers.add(currentSet.set_number);

    const firstPlayerGames = currentSet.player1_games;
    const secondPlayerGames = currentSet.player2_games;

    const firstPlayerWonSet =
      (firstPlayerGames === 6 && secondPlayerGames <= 4) ||
      (firstPlayerGames === 7 &&
        (secondPlayerGames === 5 || secondPlayerGames === 6));

    const secondPlayerWonSet =
      (secondPlayerGames === 6 && firstPlayerGames <= 4) ||
      (secondPlayerGames === 7 &&
        (firstPlayerGames === 5 || firstPlayerGames === 6));

    if (!firstPlayerWonSet && !secondPlayerWonSet) {
      throw new BadRequestException(
        `Invalid set score (${firstPlayerGames}:${secondPlayerGames}) in set ${currentSet.set_number}`,
      );
    }

    const isTiebreakSet =
      (firstPlayerGames === 7 && secondPlayerGames === 6) ||
      (secondPlayerGames === 7 && firstPlayerGames === 6);

    const hasTiebreakScores =
      (currentSet.player1_tiebreak !== undefined &&
        currentSet.player1_tiebreak !== null) ||
      (currentSet.player2_tiebreak !== undefined &&
        currentSet.player2_tiebreak !== null);

    if (isTiebreakSet) {
      if (
        currentSet.player1_tiebreak === undefined ||
        currentSet.player1_tiebreak === null ||
        currentSet.player2_tiebreak === undefined ||
        currentSet.player2_tiebreak === null
      ) {
        throw new BadRequestException(
          `Tiebreak scores are required for a 7:6 set (set ${currentSet.set_number})`,
        );
      }
    } else if (hasTiebreakScores) {
      throw new BadRequestException(
        `Tiebreak scores are only allowed when set score is 7:6 (set ${currentSet.set_number})`,
      );
    }
  }

  for (const playerStat of statistics) {
    if (
      playerStat.player_id !== firstPlayerId &&
      playerStat.player_id !== secondPlayerId
    ) {
      throw new BadRequestException(
        `Player ${playerStat.player_id} does not participate in this match`,
      );
    }

    const firstServesIn = playerStat.first_serves_in ?? 0;
    const firstServesTotal = playerStat.first_serves_total ?? 0;
    const firstServePointsWon = playerStat.first_serve_points_won ?? 0;
    const secondServePointsWon = playerStat.second_serve_points_won ?? 0;
    const secondServePointsTotal = playerStat.second_serve_points_total ?? 0;
    const breakPointsConverted = playerStat.break_points_converted ?? 0;
    const breakPointsOpportunities = playerStat.break_points_opportunities ?? 0;

    if (firstServesIn > firstServesTotal) {
      throw new BadRequestException(
        'first_serves_in cannot exceed first_serves_total',
      );
    }

    if (firstServePointsWon > firstServesIn) {
      throw new BadRequestException(
        'first_serve_points_won cannot exceed first_serves_in',
      );
    }

    if (secondServePointsWon > secondServePointsTotal) {
      throw new BadRequestException(
        'second_serve_points_won cannot exceed second_serve_points_total',
      );
    }

    if (breakPointsConverted > breakPointsOpportunities) {
      throw new BadRequestException(
        'break_points_converted cannot exceed break_points_opportunities',
      );
    }
  }
}
