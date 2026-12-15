import { randomUUID } from 'crypto';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  court_surface,
  tournament_category,
  plays_hand_type,
  back_hand_type,
  career_status_type,
} from '../generated/prisma/enums';

export async function seedMatchFixtures(prisma: PrismaService) {
  const player1Id = randomUUID();
  const player2Id = randomUUID();
  const tournamentId = randomUUID();
  const editionId = randomUUID();
  const courtId = randomUUID();

  await prisma.players.createMany({
    data: [
      {
        player_id: player2Id,
        first_name: 'Elina',
        last_name: 'Testova',
        country_code: 'UKR',
        date_of_birth: new Date('1994-09-12'),
        birth_place: 'Odesa, Ukraine',
        plays_hand: plays_hand_type.Right,
        back_hand: back_hand_type.Two_handed,
        career_status: career_status_type.Active,
      },
      {
        player_id: player1Id,
        first_name: 'Marta',
        last_name: 'Testova',
        country_code: 'UKR',
        date_of_birth: new Date('2002-06-28'),
        birth_place: 'Kyiv, Ukraine',
        plays_hand: plays_hand_type.Right,
        back_hand: back_hand_type.Two_handed,
        career_status: career_status_type.Active,
      },
    ],
  });

  await prisma.tournaments.create({
    data: {
      tournament_id: tournamentId,
      tournament_name: 'Test WTA Open',
      category: tournament_category.WTA_1000,
      surface: court_surface.Hard,
      country_code: 'GBR',
      city: 'London',
    },
  });

  await prisma.tournamenteditions.create({
    data: {
      edition_id: editionId,
      tournament_id: tournamentId,
      year: 2026,
      start_date: new Date('2026-04-10T00:00:00.000Z'),
      end_date: new Date('2026-04-20T23:59:59.999Z'),
    },
  });

  await prisma.courts.create({
    data: {
      court_id: courtId,
      tournament_id: tournamentId,
      court_name: 'Center Court',
    },
  });

  return {
    player1Id,
    player2Id,
    tournamentId,
    editionId,
    courtId,
  };
}
