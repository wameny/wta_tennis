import 'dotenv/config';
import crypto from 'node:crypto';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  PrismaClient,
  tournament_category,
  court_surface,
  match_round,
  match_status,
  plays_hand_type,
  back_hand_type,
  career_status_type,
} from '../generated/prisma/client.js';

const TARGET_EDITIONS = 100;
const TARGET_COURTS = 50;
const TARGET_PLAYERS = 50;
const TARGET_MATCHES = 60;
const YEARS = [2021, 2022, 2023, 2024, 2025, 2026];

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set in environment variables');
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

interface SeedError {
  step: string;
  table: string;
  identifier: string;
  code?: string;
  message: string;
}

const stats = {
  counts: {
    users: 0,
    tournaments: 0,
    tournamenteditions: 0,
    courts: 0,
    players: 0,
    coaches: 0,
    playerrankinghistory: 0,
    matches: 0,
    matchsets: 0,
    playermatchstatistics: 0,
    playertitles: 0,
  } as Record<string, number>,
  editionsByYear: {} as Record<number, number>,
  matchesByStatus: {} as Record<string, number>,
  errors: [] as SeedError[],
};

function toUuid(seed: string): string {
  const hex = crypto.createHash('md5').update(seed).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function hashPassword(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

async function runSafe<T>(
  step: string,
  table: string,
  identifier: string,
  onSuccess: () => void,
  action: () => Promise<T>,
): Promise<T | null> {
  try {
    const result = await action();
    onSuccess();
    return result;
  } catch (err) {
    const anyErr = err as { code?: string; message?: string };
    stats.errors.push({
      step,
      table,
      identifier,
      code: anyErr?.code,
      message: anyErr?.message ?? String(err),
    });
    console.error(
      `[ERROR][${step}] ${table} (${identifier}): ${anyErr?.message ?? String(err)}`,
    );
    return null;
  }
}

// ==================== ДАНІ ДЛЯ КРОКУ 1 ====================

const USERS_DATA = [
  { username: 'olena_koval', email: 'olena.koval@example.com' },
  { username: 'dmytro_bondar', email: 'dmytro.bondar@example.com' },
  { username: 'anna_melnyk', email: 'anna.melnyk@example.com' },
  { username: 'taras_shevchenko', email: 'taras.shevchenko@example.com' },
  { username: 'kateryna_tkachenko', email: 'kateryna.tkachenko@example.com' },
  { username: 'maksym_kravchenko', email: 'maksym.kravchenko@example.com' },
  { username: 'sofia_oliinyk', email: 'sofia.oliinyk@example.com' },
  { username: 'roman_marchenko', email: 'roman.marchenko@example.com' },
  { username: 'iryna_polischuk', email: 'iryna.polischuk@example.com' },
  { username: 'bohdan_lysenko', email: 'bohdan.lysenko@example.com' },
  { username: 'veronika_savchenko', email: 'veronika.savchenko@example.com' },
  { username: 'denys_petrenko', email: 'denys.petrenko@example.com' },
  { username: 'yuliia_moroz', email: 'yuliia.moroz@example.com' },
  { username: 'artem_rudenco', email: 'artem.rudenco@example.com' },
  { username: 'daryna_klymenko', email: 'daryna.klymenko@example.com' },
  { username: 'nazar_pavlenko', email: 'nazar.pavlenko@example.com' },
  { username: 'mariia_honchar', email: 'mariia.honchar@example.com' },
  { username: 'oleksandr_vasylenko', email: 'oleksandr.vasylenko@example.com' },
  { username: 'viktoriia_sydorenko', email: 'viktoriia.sydorenko@example.com' },
  { username: 'andrii_zinchenko', email: 'andrii.zinchenko@example.com' },
  { username: 'solomiia_horbach', email: 'solomiia.horbach@example.com' },
  { username: 'illia_romanenko', email: 'illia.romanenko@example.com' },
  { username: 'anastasiia_bila', email: 'anastasiia.bila@example.com' },
  { username: 'vadym_kuzmenko', email: 'vadym.kuzmenko@example.com' },
  { username: 'marta_doroshenko', email: 'marta.doroshenko@example.com' },
];

interface TournamentSeed {
  tournament_name: string;
  category: tournament_category;
  surface: court_surface;
  country_code: string;
  city: string;
}

const TOURNAMENTS_DATA: TournamentSeed[] = [
  {
    tournament_name: 'Australian Open',
    category: tournament_category.Grand_Slam,
    surface: court_surface.Hard,
    country_code: 'AUS',
    city: 'Melbourne',
  },
  {
    tournament_name: 'Roland Garros',
    category: tournament_category.Grand_Slam,
    surface: court_surface.Clay,
    country_code: 'FRA',
    city: 'Paris',
  },
  {
    tournament_name: 'Wimbledon',
    category: tournament_category.Grand_Slam,
    surface: court_surface.Grass,
    country_code: 'GBR',
    city: 'London',
  },
  {
    tournament_name: 'US Open',
    category: tournament_category.Grand_Slam,
    surface: court_surface.Hard,
    country_code: 'USA',
    city: 'New York',
  },
  {
    tournament_name: 'WTA Finals',
    category: tournament_category.WTA_Finals,
    surface: court_surface.Hard,
    country_code: 'SAU',
    city: 'Riyadh',
  },
  {
    tournament_name: 'BNP Paribas Open',
    category: tournament_category.WTA_1000,
    surface: court_surface.Hard,
    country_code: 'USA',
    city: 'Indian Wells',
  },
  {
    tournament_name: 'Miami Open',
    category: tournament_category.WTA_1000,
    surface: court_surface.Hard,
    country_code: 'USA',
    city: 'Miami',
  },
  {
    tournament_name: 'Mutua Madrid Open',
    category: tournament_category.WTA_1000,
    surface: court_surface.Clay,
    country_code: 'ESP',
    city: 'Madrid',
  },
  {
    tournament_name: "Internazionali BNL d'Italia",
    category: tournament_category.WTA_1000,
    surface: court_surface.Clay,
    country_code: 'ITA',
    city: 'Rome',
  },
  {
    tournament_name: 'Canadian Open',
    category: tournament_category.WTA_1000,
    surface: court_surface.Hard,
    country_code: 'CAN',
    city: 'Toronto',
  },
  {
    tournament_name: 'Cincinnati Open',
    category: tournament_category.WTA_1000,
    surface: court_surface.Hard,
    country_code: 'USA',
    city: 'Cincinnati',
  },
  {
    tournament_name: 'China Open',
    category: tournament_category.WTA_1000,
    surface: court_surface.Hard,
    country_code: 'CHN',
    city: 'Beijing',
  },
  {
    tournament_name: 'Wuhan Open',
    category: tournament_category.WTA_1000,
    surface: court_surface.Hard,
    country_code: 'CHN',
    city: 'Wuhan',
  },
  {
    tournament_name: 'Qatar TotalEnergies Open',
    category: tournament_category.WTA_1000,
    surface: court_surface.Hard,
    country_code: 'QAT',
    city: 'Doha',
  },
  {
    tournament_name: 'Dubai Duty Free Tennis Championships',
    category: tournament_category.WTA_1000,
    surface: court_surface.Hard,
    country_code: 'ARE',
    city: 'Dubai',
  },
  {
    tournament_name: 'Brisbane International',
    category: tournament_category.WTA_500,
    surface: court_surface.Hard,
    country_code: 'AUS',
    city: 'Brisbane',
  },
  {
    tournament_name: 'Adelaide International',
    category: tournament_category.WTA_500,
    surface: court_surface.Hard,
    country_code: 'AUS',
    city: 'Adelaide',
  },
  {
    tournament_name: 'Mubadala Abu Dhabi Open',
    category: tournament_category.WTA_500,
    surface: court_surface.Hard,
    country_code: 'ARE',
    city: 'Abu Dhabi',
  },
  {
    tournament_name: 'Merida Open',
    category: tournament_category.WTA_500,
    surface: court_surface.Hard,
    country_code: 'MEX',
    city: 'Merida',
  },
  {
    tournament_name: 'Credit One Charleston Open',
    category: tournament_category.WTA_500,
    surface: court_surface.Clay,
    country_code: 'USA',
    city: 'Charleston',
  },
  {
    tournament_name: 'Porsche Tennis Grand Prix',
    category: tournament_category.WTA_500,
    surface: court_surface.Clay,
    country_code: 'DEU',
    city: 'Stuttgart',
  },
  {
    tournament_name: 'Internationaux de Strasbourg',
    category: tournament_category.WTA_500,
    surface: court_surface.Clay,
    country_code: 'FRA',
    city: 'Strasbourg',
  },
  {
    tournament_name: 'Berlin Tennis Open',
    category: tournament_category.WTA_500,
    surface: court_surface.Grass,
    country_code: 'DEU',
    city: 'Berlin',
  },
  {
    tournament_name: 'Bad Homburg Open',
    category: tournament_category.WTA_500,
    surface: court_surface.Grass,
    country_code: 'DEU',
    city: 'Bad Homburg',
  },
  {
    tournament_name: 'Mubadala Citi DC Open',
    category: tournament_category.WTA_500,
    surface: court_surface.Hard,
    country_code: 'USA',
    city: 'Washington',
  },
  {
    tournament_name: 'Abierto GNP Seguros',
    category: tournament_category.WTA_500,
    surface: court_surface.Hard,
    country_code: 'MEX',
    city: 'Monterrey',
  },
  {
    tournament_name: 'Guadalajara Open',
    category: tournament_category.WTA_500,
    surface: court_surface.Hard,
    country_code: 'MEX',
    city: 'Guadalajara',
  },
  {
    tournament_name: 'Korea Open',
    category: tournament_category.WTA_500,
    surface: court_surface.Hard,
    country_code: 'KOR',
    city: 'Seoul',
  },
  {
    tournament_name: 'Ningbo Open',
    category: tournament_category.WTA_500,
    surface: court_surface.Hard,
    country_code: 'CHN',
    city: 'Ningbo',
  },
  {
    tournament_name: 'Toray Pan Pacific Open',
    category: tournament_category.WTA_500,
    surface: court_surface.Hard,
    country_code: 'JPN',
    city: 'Tokyo',
  },
  {
    tournament_name: 'ASB Classic',
    category: tournament_category.WTA_250,
    surface: court_surface.Hard,
    country_code: 'NZL',
    city: 'Auckland',
  },
  {
    tournament_name: 'Hobart International',
    category: tournament_category.WTA_250,
    surface: court_surface.Hard,
    country_code: 'AUS',
    city: 'Hobart',
  },
  {
    tournament_name: 'Singapore Tennis Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Hard,
    country_code: 'SGP',
    city: 'Singapore',
  },
  {
    tournament_name: 'Transylvania Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Hard,
    country_code: 'ROU',
    city: 'Cluj-Napoca',
  },
  {
    tournament_name: 'ATX Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Hard,
    country_code: 'USA',
    city: 'Austin',
  },
  {
    tournament_name: 'Copa Colsanitas',
    category: tournament_category.WTA_250,
    surface: court_surface.Clay,
    country_code: 'COL',
    city: 'Bogota',
  },
  {
    tournament_name: 'Open de Rouen',
    category: tournament_category.WTA_250,
    surface: court_surface.Clay,
    country_code: 'FRA',
    city: 'Rouen',
  },
  {
    tournament_name: 'Grand Prix de SAR La Princesse Lalla Meryem',
    category: tournament_category.WTA_250,
    surface: court_surface.Clay,
    country_code: 'MAR',
    city: 'Rabat',
  },
  {
    tournament_name: 'Libema Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Grass,
    country_code: 'NLD',
    city: 's-Hertogenbosch',
  },
  {
    tournament_name: 'Nottingham Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Grass,
    country_code: 'GBR',
    city: 'Nottingham',
  },
  {
    tournament_name: 'Eastbourne Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Grass,
    country_code: 'GBR',
    city: 'Eastbourne',
  },
  {
    tournament_name: 'Hamburg Ladies Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Clay,
    country_code: 'DEU',
    city: 'Hamburg',
  },
  {
    tournament_name: 'Iasi Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Clay,
    country_code: 'ROU',
    city: 'Iasi',
  },
  {
    tournament_name: 'Prague Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Clay,
    country_code: 'CZE',
    city: 'Prague',
  },
  {
    tournament_name: 'Tennis in the Land',
    category: tournament_category.WTA_250,
    surface: court_surface.Hard,
    country_code: 'USA',
    city: 'Cleveland',
  },
  {
    tournament_name: 'Sao Paulo Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Hard,
    country_code: 'BRA',
    city: 'Sao Paulo',
  },
  {
    tournament_name: "Japan Women's Open",
    category: tournament_category.WTA_250,
    surface: court_surface.Hard,
    country_code: 'JPN',
    city: 'Osaka',
  },
  {
    tournament_name: 'Jiangxi Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Hard,
    country_code: 'CHN',
    city: 'Nanchang',
  },
  {
    tournament_name: 'Guangzhou Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Hard,
    country_code: 'CHN',
    city: 'Guangzhou',
  },
  {
    tournament_name: 'Hong Kong Open',
    category: tournament_category.WTA_250,
    surface: court_surface.Hard,
    country_code: 'HKG',
    city: 'Hong Kong',
  },
];

// ==================== ДАНІ ДЛЯ КРОКУ 2 ====================

const COURT_NAMES = [
  'Center Court',
  'Grandstand',
  'Show Court',
  'Stadium Arena',
  'Main Arena',
  'Outer Clay',
  'Practice Court',
  'Indoor Hard',
  'Lawn Court',
  'Championship Court',
];

function getSeasonDates(
  year: number,
  slotIndex: number,
): { startDate: Date; endDate: Date } {
  const month = (slotIndex % 11) + 1;
  const startDay = 3 + ((slotIndex * 3) % 16);
  const mm = String(month).padStart(2, '0');
  const ddStart = String(startDay).padStart(2, '0');
  const ddEnd = String(startDay + 6).padStart(2, '0');

  return {
    startDate: new Date(`${year}-${mm}-${ddStart}T00:00:00.000Z`),
    endDate: new Date(`${year}-${mm}-${ddEnd}T23:59:59.000Z`),
  };
}

// ==================== ДАНІ ДЛЯ КРОКУ 3 ====================

interface PlayerInput {
  first_name: string;
  last_name: string;
  country_code: string;
  date_of_birth: string;
  birth_place: string;
  height_cm: number;
  plays_hand: plays_hand_type;
  back_hand: back_hand_type;
  turning_pro_year: number;
  career_status: career_status_type;
  coach_first_name: string;
  coach_last_name: string;
  coach_country_code: string;
  rank: number;
  points: number;
}

const PLAYERS_DATA: PlayerInput[] = [
  {
    first_name: 'Marta',
    last_name: 'Kostyuk',
    country_code: 'UKR',
    date_of_birth: '2002-06-28',
    birth_place: 'Kyiv',
    height_cm: 175,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2017,
    career_status: career_status_type.Active,
    coach_first_name: 'Sandra',
    coach_last_name: 'Zanevska',
    coach_country_code: 'BEL',
    rank: 18,
    points: 2495,
  },
  {
    first_name: 'Elina',
    last_name: 'Svitolina',
    country_code: 'UKR',
    date_of_birth: '1994-09-12',
    birth_place: 'Odesa',
    height_cm: 174,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2010,
    career_status: career_status_type.Active,
    coach_first_name: 'Raemon',
    coach_last_name: 'Sluiter',
    coach_country_code: 'NLD',
    rank: 23,
    points: 2180,
  },
  {
    first_name: 'Iga',
    last_name: 'Swiatek',
    country_code: 'POL',
    date_of_birth: '2001-05-31',
    birth_place: 'Warsaw',
    height_cm: 176,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2016,
    career_status: career_status_type.Active,
    coach_first_name: 'Wim',
    coach_last_name: 'Fissette',
    coach_country_code: 'BEL',
    rank: 2,
    points: 7970,
  },
  {
    first_name: 'Aryna',
    last_name: 'Sabalenka',
    country_code: 'BLR',
    date_of_birth: '1998-05-05',
    birth_place: 'Minsk',
    height_cm: 182,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2015,
    career_status: career_status_type.Active,
    coach_first_name: 'Anton',
    coach_last_name: 'Dubrov',
    coach_country_code: 'BLR',
    rank: 1,
    points: 9416,
  },
  {
    first_name: 'Coco',
    last_name: 'Gauff',
    country_code: 'USA',
    date_of_birth: '2004-03-13',
    birth_place: 'Delray Beach',
    height_cm: 172,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2018,
    career_status: career_status_type.Active,
    coach_first_name: 'Brad',
    coach_last_name: 'Gilbert',
    coach_country_code: 'USA',
    rank: 3,
    points: 6530,
  },
  {
    first_name: 'Elena',
    last_name: 'Rybakina',
    country_code: 'KAZ',
    date_of_birth: '1999-06-17',
    birth_place: 'Moscow',
    height_cm: 184,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2016,
    career_status: career_status_type.Active,
    coach_first_name: 'Stefano',
    coach_last_name: 'Vukov',
    coach_country_code: 'HRV',
    rank: 6,
    points: 5171,
  },
  {
    first_name: 'Jasmine',
    last_name: 'Paolini',
    country_code: 'ITA',
    date_of_birth: '1996-01-04',
    birth_place: 'Castelnuovo di Garfagnana',
    height_cm: 163,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2011,
    career_status: career_status_type.Active,
    coach_first_name: 'Renzo',
    coach_last_name: 'Furlan',
    coach_country_code: 'ITA',
    rank: 4,
    points: 5344,
  },
  {
    first_name: 'Qinwen',
    last_name: 'Zheng',
    country_code: 'CHN',
    date_of_birth: '2002-10-08',
    birth_place: 'Shiyan',
    height_cm: 178,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2018,
    career_status: career_status_type.Active,
    coach_first_name: 'Pere',
    coach_last_name: 'Riba',
    coach_country_code: 'ESP',
    rank: 5,
    points: 5340,
  },
  {
    first_name: 'Emma',
    last_name: 'Navarro',
    country_code: 'USA',
    date_of_birth: '2001-05-18',
    birth_place: 'New York',
    height_cm: 170,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2019,
    career_status: career_status_type.Active,
    coach_first_name: 'Peter',
    coach_last_name: 'Polansky',
    coach_country_code: 'CAN',
    rank: 8,
    points: 3558,
  },
  {
    first_name: 'Barbora',
    last_name: 'Krejcikova',
    country_code: 'CZE',
    date_of_birth: '1995-12-18',
    birth_place: 'Brno',
    height_cm: 178,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2010,
    career_status: career_status_type.Active,
    coach_first_name: 'Ondrej',
    coach_last_name: 'Kralik',
    coach_country_code: 'CZE',
    rank: 10,
    points: 3214,
  },
  {
    first_name: 'Jessica',
    last_name: 'Pegula',
    country_code: 'USA',
    date_of_birth: '1994-02-24',
    birth_place: 'Buffalo',
    height_cm: 170,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2009,
    career_status: career_status_type.Active,
    coach_first_name: 'Mark',
    coach_last_name: 'Merklein',
    coach_country_code: 'BHS',
    rank: 7,
    points: 4705,
  },
  {
    first_name: 'Daria',
    last_name: 'Kasatkina',
    country_code: 'AUS',
    date_of_birth: '1997-05-07',
    birth_place: 'Tolyatti',
    height_cm: 170,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2014,
    career_status: career_status_type.Active,
    coach_first_name: 'Flavio',
    coach_last_name: 'Cipolla',
    coach_country_code: 'ITA',
    rank: 9,
    points: 3368,
  },
  {
    first_name: 'Paula',
    last_name: 'Badosa',
    country_code: 'ESP',
    date_of_birth: '1997-11-15',
    birth_place: 'New York',
    height_cm: 180,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2015,
    career_status: career_status_type.Active,
    coach_first_name: 'Pol',
    coach_last_name: 'Toledo',
    coach_country_code: 'ESP',
    rank: 12,
    points: 2908,
  },
  {
    first_name: 'Beatriz',
    last_name: 'Haddad Maia',
    country_code: 'BRA',
    date_of_birth: '1996-05-30',
    birth_place: 'Sao Paulo',
    height_cm: 185,
    plays_hand: plays_hand_type.Left,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2010,
    career_status: career_status_type.Active,
    coach_first_name: 'Rafael',
    coach_last_name: 'Paciaroni',
    coach_country_code: 'BRA',
    rank: 15,
    points: 2846,
  },
  {
    first_name: 'Karolina',
    last_name: 'Muchova',
    country_code: 'CZE',
    date_of_birth: '1996-08-21',
    birth_place: 'Olomouc',
    height_cm: 180,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2013,
    career_status: career_status_type.Active,
    coach_first_name: 'Emil',
    coach_last_name: 'Misik',
    coach_country_code: 'CZE',
    rank: 22,
    points: 2248,
  },
  {
    first_name: 'Donna',
    last_name: 'Vekic',
    country_code: 'HRV',
    date_of_birth: '1996-06-28',
    birth_place: 'Osijek',
    height_cm: 179,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2011,
    career_status: career_status_type.Active,
    coach_first_name: 'Nikola',
    coach_last_name: 'Horvat',
    coach_country_code: 'HRV',
    rank: 19,
    points: 2438,
  },
  {
    first_name: 'Mirra',
    last_name: 'Andreeva',
    country_code: 'FRA',
    date_of_birth: '2007-04-29',
    birth_place: 'Krasnoyarsk',
    height_cm: 175,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2022,
    career_status: career_status_type.Active,
    coach_first_name: 'Conchita',
    coach_last_name: 'Martinez',
    coach_country_code: 'ESP',
    rank: 16,
    points: 2639,
  },
  {
    first_name: 'Madison',
    last_name: 'Keys',
    country_code: 'USA',
    date_of_birth: '1995-02-17',
    birth_place: 'Rock Island',
    height_cm: 178,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2009,
    career_status: career_status_type.Active,
    coach_first_name: 'Bjorn',
    coach_last_name: 'Fratangelo',
    coach_country_code: 'USA',
    rank: 21,
    points: 2337,
  },
  {
    first_name: 'Katie',
    last_name: 'Boulter',
    country_code: 'GBR',
    date_of_birth: '1996-08-01',
    birth_place: 'Leicester',
    height_cm: 180,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2011,
    career_status: career_status_type.Active,
    coach_first_name: 'Biljana',
    coach_last_name: 'Pawar',
    coach_country_code: 'GBR',
    rank: 24,
    points: 2151,
  },
  {
    first_name: 'Magdalena',
    last_name: 'Frech',
    country_code: 'POL',
    date_of_birth: '1997-12-15',
    birth_place: 'Lodz',
    height_cm: 171,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2013,
    career_status: career_status_type.Active,
    coach_first_name: 'Andrzej',
    coach_last_name: 'Kobierski',
    coach_country_code: 'POL',
    rank: 25,
    points: 2079,
  },
  {
    first_name: 'Leylah',
    last_name: 'Fernandez',
    country_code: 'CAN',
    date_of_birth: '2002-09-06',
    birth_place: 'Montreal',
    height_cm: 168,
    plays_hand: plays_hand_type.Left,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2019,
    career_status: career_status_type.Active,
    coach_first_name: 'Jorge',
    coach_last_name: 'Fernandez',
    coach_country_code: 'CAN',
    rank: 31,
    points: 1688,
  },
  {
    first_name: 'Yulia',
    last_name: 'Starodubtseva',
    country_code: 'UKR',
    date_of_birth: '2000-02-17',
    birth_place: 'Kakhovka',
    height_cm: 174,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2023,
    career_status: career_status_type.Active,
    coach_first_name: 'Oleh',
    coach_last_name: 'Koval',
    coach_country_code: 'UKR',
    rank: 89,
    points: 795,
  },
  {
    first_name: 'Anhelina',
    last_name: 'Kalinina',
    country_code: 'UKR',
    date_of_birth: '1997-02-07',
    birth_place: 'Nova Kakhovka',
    height_cm: 180,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2011,
    career_status: career_status_type.Active,
    coach_first_name: 'Yaroslav',
    coach_last_name: 'Hrytsenko',
    coach_country_code: 'UKR',
    rank: 52,
    points: 1152,
  },
  {
    first_name: 'Lesia',
    last_name: 'Tsurenko',
    country_code: 'UKR',
    date_of_birth: '1989-05-30',
    birth_place: 'Volodymyrets',
    height_cm: 174,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2007,
    career_status: career_status_type.Active,
    coach_first_name: 'Mykyta',
    coach_last_name: 'Vlasenko',
    coach_country_code: 'UKR',
    rank: 118,
    points: 624,
  },
  {
    first_name: 'Daria',
    last_name: 'Snigur',
    country_code: 'UKR',
    date_of_birth: '2002-03-20',
    birth_place: 'Kyiv',
    height_cm: 169,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2018,
    career_status: career_status_type.Active,
    coach_first_name: 'Serhii',
    coach_last_name: 'Kravets',
    coach_country_code: 'UKR',
    rank: 134,
    points: 545,
  },
  {
    first_name: 'Anastasija',
    last_name: 'Sevastova',
    country_code: 'LVA',
    date_of_birth: '1990-04-13',
    birth_place: 'Liepaja',
    height_cm: 170,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2006,
    career_status: career_status_type.Active,
    coach_first_name: 'Ronald',
    coach_last_name: 'Schmidt',
    coach_country_code: 'DEU',
    rank: 145,
    points: 498,
  },
  {
    first_name: 'Jelena',
    last_name: 'Ostapenko',
    country_code: 'LVA',
    date_of_birth: '1997-06-08',
    birth_place: 'Riga',
    height_cm: 177,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2012,
    career_status: career_status_type.Active,
    coach_first_name: 'Stanislav',
    coach_last_name: 'Schmidt',
    coach_country_code: 'DEU',
    rank: 17,
    points: 2548,
  },
  {
    first_name: 'Emma',
    last_name: 'Raducanu',
    country_code: 'GBR',
    date_of_birth: '2002-11-13',
    birth_place: 'Toronto',
    height_cm: 175,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2018,
    career_status: career_status_type.Active,
    coach_first_name: 'Nick',
    coach_last_name: 'Cavaday',
    coach_country_code: 'GBR',
    rank: 57,
    points: 1094,
  },
  {
    first_name: 'Victoria',
    last_name: 'Azarenka',
    country_code: 'BLR',
    date_of_birth: '1989-07-31',
    birth_place: 'Minsk',
    height_cm: 183,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2003,
    career_status: career_status_type.Active,
    coach_first_name: 'Daniel',
    coach_last_name: 'Vallverdu',
    coach_country_code: 'VEN',
    rank: 20,
    points: 2369,
  },
  {
    first_name: 'Caroline',
    last_name: 'Wozniacki',
    country_code: 'DNK',
    date_of_birth: '1990-07-11',
    birth_place: 'Odense',
    height_cm: 177,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2005,
    career_status: career_status_type.Active,
    coach_first_name: 'Piotr',
    coach_last_name: 'Wozniacki',
    coach_country_code: 'DNK',
    rank: 71,
    points: 928,
  },
  {
    first_name: 'Naomi',
    last_name: 'Osaka',
    country_code: 'JPN',
    date_of_birth: '1997-10-16',
    birth_place: 'Osaka',
    height_cm: 180,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2013,
    career_status: career_status_type.Active,
    coach_first_name: 'Patrick',
    coach_last_name: 'Mouratoglou',
    coach_country_code: 'FRA',
    rank: 58,
    points: 1084,
  },
  {
    first_name: 'Belinda',
    last_name: 'Bencic',
    country_code: 'CHE',
    date_of_birth: '1997-03-10',
    birth_place: 'Flawil',
    height_cm: 175,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2012,
    career_status: career_status_type.Active,
    coach_first_name: 'Dmitry',
    coach_last_name: 'Tursunov',
    coach_country_code: 'RUS',
    rank: 94,
    points: 756,
  },
  {
    first_name: 'Marketa',
    last_name: 'Vondrousova',
    country_code: 'CZE',
    date_of_birth: '1999-06-28',
    birth_place: 'Sokolov',
    height_cm: 172,
    plays_hand: plays_hand_type.Left,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2015,
    career_status: career_status_type.Active,
    coach_first_name: 'Jan',
    coach_last_name: 'Hernych',
    coach_country_code: 'CZE',
    rank: 39,
    points: 1445,
  },
  {
    first_name: 'Bianca',
    last_name: 'Andreescu',
    country_code: 'CAN',
    date_of_birth: '2000-06-16',
    birth_place: 'Mississauga',
    height_cm: 170,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2015,
    career_status: career_status_type.Active,
    coach_first_name: 'Sylvain',
    coach_last_name: 'Bruneau',
    coach_country_code: 'CAN',
    rank: 138,
    points: 525,
  },
  {
    first_name: 'Sloane',
    last_name: 'Stephens',
    country_code: 'USA',
    date_of_birth: '1993-03-20',
    birth_place: 'Plantation',
    height_cm: 166,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2007,
    career_status: career_status_type.Active,
    coach_first_name: 'Kamau',
    coach_last_name: 'Murray',
    coach_country_code: 'USA',
    rank: 79,
    points: 868,
  },
  {
    first_name: 'Petra',
    last_name: 'Kvitova',
    country_code: 'CZE',
    date_of_birth: '1990-03-08',
    birth_place: 'Bilovec',
    height_cm: 181,
    plays_hand: plays_hand_type.Left,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2006,
    career_status: career_status_type.Active,
    coach_first_name: 'Jiri',
    coach_last_name: 'Vanek',
    coach_country_code: 'CZE',
    rank: 112,
    points: 650,
  },
  {
    first_name: 'Garbine',
    last_name: 'Muguruza',
    country_code: 'ESP',
    date_of_birth: '1993-10-08',
    birth_place: 'Caracas',
    height_cm: 182,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2012,
    career_status: career_status_type.Retired,
    coach_first_name: 'Conchita',
    coach_last_name: 'Martinez',
    coach_country_code: 'ESP',
    rank: 150,
    points: 450,
  },
  {
    first_name: 'Ashleigh',
    last_name: 'Barty',
    country_code: 'AUS',
    date_of_birth: '1996-04-24',
    birth_place: 'Ipswich',
    height_cm: 166,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.One_handed,
    turning_pro_year: 2010,
    career_status: career_status_type.Retired,
    coach_first_name: 'Craig',
    coach_last_name: 'Tyzzard',
    coach_country_code: 'AUS',
    rank: 151,
    points: 440,
  },
  {
    first_name: 'Simona',
    last_name: 'Halep',
    country_code: 'ROU',
    date_of_birth: '1991-09-27',
    birth_place: 'Constanta',
    height_cm: 168,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2006,
    career_status: career_status_type.Retired,
    coach_first_name: 'Darren',
    coach_last_name: 'Cahill',
    coach_country_code: 'AUS',
    rank: 152,
    points: 430,
  },
  {
    first_name: 'Angelique',
    last_name: 'Kerber',
    country_code: 'DEU',
    date_of_birth: '1988-01-18',
    birth_place: 'Bremen',
    height_cm: 173,
    plays_hand: plays_hand_type.Left,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2003,
    career_status: career_status_type.Retired,
    coach_first_name: 'Torben',
    coach_last_name: 'Beltz',
    coach_country_code: 'DEU',
    rank: 153,
    points: 420,
  },
  {
    first_name: 'Caroline',
    last_name: 'Garcia',
    country_code: 'FRA',
    date_of_birth: '1993-10-16',
    birth_place: 'Saint-Germain-en-Laye',
    height_cm: 177,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2011,
    career_status: career_status_type.Active,
    coach_first_name: 'Bertrand',
    coach_last_name: 'Perret',
    coach_country_code: 'FRA',
    rank: 54,
    points: 1126,
  },
  {
    first_name: 'Elise',
    last_name: 'Mertens',
    country_code: 'BEL',
    date_of_birth: '1995-11-17',
    birth_place: 'Leuven',
    height_cm: 179,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2013,
    career_status: career_status_type.Active,
    coach_first_name: 'Robby',
    coach_last_name: 'Freire',
    coach_country_code: 'BEL',
    rank: 34,
    points: 1560,
  },
  {
    first_name: 'Sorana',
    last_name: 'Cirstea',
    country_code: 'ROU',
    date_of_birth: '1990-04-07',
    birth_place: 'Bucharest',
    height_cm: 176,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2006,
    career_status: career_status_type.Active,
    coach_first_name: 'Thomas',
    coach_last_name: 'Johansson',
    coach_country_code: 'SWE',
    rank: 70,
    points: 938,
  },
  {
    first_name: 'Anastasia',
    last_name: 'Pavlyuchenkova',
    country_code: 'FRA',
    date_of_birth: '1991-07-03',
    birth_place: 'Samara',
    height_cm: 177,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2005,
    career_status: career_status_type.Active,
    coach_first_name: 'Sam',
    coach_last_name: 'Sumyk',
    coach_country_code: 'FRA',
    rank: 27,
    points: 1906,
  },
  {
    first_name: 'Katerina',
    last_name: 'Siniakova',
    country_code: 'CZE',
    date_of_birth: '1996-05-10',
    birth_place: 'Hradec Kralove',
    height_cm: 174,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2012,
    career_status: career_status_type.Active,
    coach_first_name: 'Jaroslav',
    coach_last_name: 'Navratil',
    coach_country_code: 'CZE',
    rank: 46,
    points: 1320,
  },
  {
    first_name: 'Marie',
    last_name: 'Bouzkova',
    country_code: 'CZE',
    date_of_birth: '1998-07-21',
    birth_place: 'Prague',
    height_cm: 168,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2014,
    career_status: career_status_type.Active,
    coach_first_name: 'Jiri',
    coach_last_name: 'Koukal',
    coach_country_code: 'CZE',
    rank: 44,
    points: 1353,
  },
  {
    first_name: 'Xinyu',
    last_name: 'Wang',
    country_code: 'CHN',
    date_of_birth: '2001-09-26',
    birth_place: 'Shenzhen',
    height_cm: 182,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2016,
    career_status: career_status_type.Active,
    coach_first_name: 'Michael',
    coach_last_name: 'McDermott',
    coach_country_code: 'USA',
    rank: 37,
    points: 1478,
  },
  {
    first_name: 'Clara',
    last_name: 'Tauson',
    country_code: 'DNK',
    date_of_birth: '2002-12-21',
    birth_place: 'Gentofte',
    height_cm: 182,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2017,
    career_status: career_status_type.Active,
    coach_first_name: 'Kasper',
    coach_last_name: 'Elsvad',
    coach_country_code: 'DNK',
    rank: 50,
    points: 1213,
  },
  {
    first_name: 'Peyton',
    last_name: 'Stearns',
    country_code: 'USA',
    date_of_birth: '2001-10-08',
    birth_place: 'Cincinnati',
    height_cm: 173,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2022,
    career_status: career_status_type.Active,
    coach_first_name: 'Rafael',
    coach_last_name: 'Font de Mora',
    coach_country_code: 'MEX',
    rank: 48,
    points: 1271,
  },
  {
    first_name: 'Camila',
    last_name: 'Osorio',
    country_code: 'COL',
    date_of_birth: '2001-12-22',
    birth_place: 'Cucuta',
    height_cm: 170,
    plays_hand: plays_hand_type.Right,
    back_hand: back_hand_type.Two_handed,
    turning_pro_year: 2016,
    career_status: career_status_type.Active,
    coach_first_name: 'Alejandro',
    coach_last_name: 'Falla',
    coach_country_code: 'COL',
    rank: 59,
    points: 1082,
  },
];

// ==================== ДАНІ ДЛЯ КРОКІВ 4 І 5 ====================

const ROUNDS: match_round[] = [
  match_round.R128,
  match_round.R64,
  match_round.R32,
  match_round.R16,
  match_round.Quarterfinal,
  match_round.Semifinal,
  match_round.Final,
];

function buildMatchDate(
  editionStart: Date,
  editionEnd: Date,
  index: number,
): Date {
  const startMs = editionStart.getTime();
  const endMs = editionEnd.getTime();
  if (
    !Number.isFinite(startMs) ||
    !Number.isFinite(endMs) ||
    endMs <= startMs
  ) {
    return new Date('2025-05-10T14:00:00.000Z');
  }
  const ratio = ((index % 7) + 0.5) / 7;
  return new Date(Math.round(startMs + (endMs - startMs) * ratio));
}

interface SetScore {
  set_number: number;
  player1_games: number;
  player2_games: number;
  player1_tiebreak: number | null;
  player2_tiebreak: number | null;
}

function buildSetsForMatch(
  status: match_status,
  player1Id: string,
  winnerId: string | null,
  index: number,
): SetScore[] {
  if (status === match_status.Scheduled || status === match_status.Walkover) {
    return [];
  }

  const p1Won = winnerId === player1Id;
  const wGames = 6;
  const lGames = 2 + (index % 5);

  if (status === match_status.Retired) {
    return [
      {
        set_number: 1,
        player1_games: p1Won ? wGames : lGames,
        player2_games: p1Won ? lGames : wGames,
        player1_tiebreak: null,
        player2_tiebreak: null,
      },
      {
        set_number: 2,
        player1_games: p1Won ? 4 : 2,
        player2_games: p1Won ? 2 : 4,
        player1_tiebreak: null,
        player2_tiebreak: null,
      },
    ];
  }

  const isThreeSets = index % 3 === 0;
  const hasTiebreakInSet1 = index % 6 === 0;

  const sets: SetScore[] = [
    {
      set_number: 1,
      player1_games: p1Won
        ? hasTiebreakInSet1
          ? 7
          : wGames
        : hasTiebreakInSet1
          ? 6
          : lGames,
      player2_games: p1Won
        ? hasTiebreakInSet1
          ? 6
          : lGames
        : hasTiebreakInSet1
          ? 7
          : wGames,
      player1_tiebreak: hasTiebreakInSet1 ? (p1Won ? 7 : 4) : null,
      player2_tiebreak: hasTiebreakInSet1 ? (p1Won ? 4 : 7) : null,
    },
  ];

  if (isThreeSets) {
    const middleLoserWon = index % 2 === 0;
    sets.push({
      set_number: 2,
      player1_games: middleLoserWon ? 3 : 6,
      player2_games: middleLoserWon ? 6 : 3,
      player1_tiebreak: null,
      player2_tiebreak: null,
    });
    sets.push({
      set_number: 3,
      player1_games: p1Won ? 6 : 4,
      player2_games: p1Won ? 4 : 6,
      player1_tiebreak: null,
      player2_tiebreak: null,
    });
  } else {
    sets.push({
      set_number: 2,
      player1_games: p1Won ? 6 : 3,
      player2_games: p1Won ? 3 : 6,
      player1_tiebreak: null,
      player2_tiebreak: null,
    });
  }

  return sets;
}

function buildPlayerStats(
  matchIndex: number,
  playerSlot: 1 | 2,
  isWinner: boolean,
  status: match_status,
) {
  if (status === match_status.Scheduled) {
    return {
      aces: 0,
      double_faults: 0,
      first_serves_in: 0,
      first_serve_points_won: 0,
      first_serves_total: 0,
      second_serve_points_won: 0,
      second_serve_points_total: 0,
      break_points_converted: 0,
      break_points_saved: 0,
      break_points_opportunities: 0,
      break_points_faced: 0,
      total_points_won: 0,
    };
  }

  const base = (matchIndex * 3 + playerSlot * 7) % 12;
  const firstServesTotal = 45 + (((matchIndex + playerSlot) * 5) % 25);
  const firstServesIn = Math.min(
    firstServesTotal,
    Math.round(firstServesTotal * (0.58 + (base % 15) / 100)),
  );
  const firstServePointsWon = Math.min(
    firstServesIn,
    Math.round(firstServesIn * (isWinner ? 0.72 : 0.61)),
  );
  const secondServesTotal = Math.max(10, firstServesTotal - firstServesIn);
  const secondServePointsWon = Math.min(
    secondServesTotal,
    Math.round(secondServesTotal * (isWinner ? 0.54 : 0.43)),
  );

  const bpOpportunities = 3 + ((matchIndex + playerSlot) % 7);
  const bpConverted = Math.min(
    bpOpportunities,
    isWinner
      ? Math.max(1, Math.round(bpOpportunities * 0.55))
      : Math.floor(bpOpportunities * 0.25),
  );
  const bpFaced = 3 + ((matchIndex + (playerSlot === 1 ? 2 : 1)) % 7);
  const bpSaved = Math.min(
    bpFaced,
    isWinner ? Math.round(bpFaced * 0.65) : Math.floor(bpFaced * 0.4),
  );

  const totalPointsWon =
    firstServePointsWon +
    secondServePointsWon +
    bpConverted * 4 +
    (isWinner ? 12 : 4);

  return {
    aces: (isWinner ? 4 : 2) + (base % 7),
    double_faults: (isWinner ? 1 : 2) + (base % 4),
    first_serves_in: firstServesIn,
    first_serve_points_won: firstServePointsWon,
    first_serves_total: firstServesTotal,
    second_serve_points_won: secondServePointsWon,
    second_serve_points_total: secondServesTotal,
    break_points_converted: bpConverted,
    break_points_saved: bpSaved,
    break_points_opportunities: bpOpportunities,
    break_points_faced: bpFaced,
    total_points_won: totalPointsWon,
  };
}

// ==================== ОСНОВНИЙ ПАЙПЛАЙН ====================

async function seedAll() {
  const shouldReset = process.argv.includes('--reset');
  if (shouldReset) {
    console.log('Reset flag detected: truncating all tables...');
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE
        playertitles,
        playermatchstatistics,
        matchsets,
        matches,
        playerrankinghistory,
        coaches,
        players,
        courts,
        tournamenteditions,
        tournaments,
        users
      RESTART IDENTITY CASCADE;
    `);
  }

  // -------------------- STEP 1: users & tournaments --------------------
  console.log('\n[1/5] Seeding users and tournaments...');

  for (const u of USERS_DATA) {
    const userId = toUuid(`user:${u.email}`);
    await runSafe(
      'Step 1',
      'users',
      u.email,
      () => {
        stats.counts.users += 1;
      },
      () =>
        prisma.users.upsert({
          where: { email: u.email },
          update: { username: u.username },
          create: {
            user_id: userId,
            username: u.username,
            email: u.email,
            password_hash: hashPassword(`Secret#${u.username}`),
          },
        }),
    );
  }

  const tournaments: Array<{
    tournament_id: string;
    tournament_name: string;
    city: string;
  }> = [];

  for (const t of TOURNAMENTS_DATA) {
    const tournamentId = toUuid(`tournament:${t.tournament_name}`);
    const saved = await runSafe(
      'Step 1',
      'tournaments',
      t.tournament_name,
      () => {
        stats.counts.tournaments += 1;
      },
      () =>
        prisma.tournaments.upsert({
          where: { tournament_name: t.tournament_name },
          update: {
            category: t.category,
            surface: t.surface,
            country_code: t.country_code,
            city: t.city,
          },
          create: {
            tournament_id: tournamentId,
            tournament_name: t.tournament_name,
            category: t.category,
            surface: t.surface,
            country_code: t.country_code,
            city: t.city,
          },
        }),
    );
    if (saved) tournaments.push(saved);
  }

  if (tournaments.length === 0) {
    throw new Error('No tournaments were created; aborting further steps.');
  }

  // -------------------- STEP 2: tournamenteditions (100, 2021-2026) & courts (50) --------------------
  console.log('[2/5] Seeding tournamenteditions (2021-2026) and courts...');

  const editions: Array<{
    edition_id: string;
    tournament_id: string;
    tournament_name: string;
    year: number;
    start_date: Date;
    end_date: Date;
  }> = [];

  for (let i = 0; editions.length < TARGET_EDITIONS; i++) {
    const t = tournaments[i % tournaments.length];
    const yearOffset = Math.floor(i / tournaments.length);
    const year = YEARS[(i + yearOffset) % YEARS.length];
    const editionId = toUuid(`edition:${t.tournament_id}:${year}`);
    const { startDate, endDate } = getSeasonDates(year, i);

    const saved = await runSafe(
      'Step 2',
      'tournamenteditions',
      `${t.tournament_name} (${year})`,
      () => {
        stats.counts.tournamenteditions += 1;
        stats.editionsByYear[year] = (stats.editionsByYear[year] ?? 0) + 1;
      },
      () =>
        prisma.tournamenteditions.upsert({
          where: {
            tournament_id_year: {
              tournament_id: t.tournament_id,
              year,
            },
          },
          update: {
            start_date: startDate,
            end_date: endDate,
          },
          create: {
            edition_id: editionId,
            tournament_id: t.tournament_id,
            start_date: startDate,
            end_date: endDate,
            year,
          },
        }),
    );

    if (saved) {
      editions.push({
        edition_id: saved.edition_id,
        tournament_id: saved.tournament_id,
        tournament_name: t.tournament_name,
        year: saved.year,
        start_date: saved.start_date,
        end_date: saved.end_date,
      });
    }
  }

  const courts: Array<{
    court_id: string;
    tournament_id: string;
    court_name: string;
  }> = [];
  for (
    let cIdx = 0;
    cIdx < COURT_NAMES.length && courts.length < TARGET_COURTS;
    cIdx++
  ) {
    const baseCourtName = COURT_NAMES[cIdx];
    for (
      let tIdx = 0;
      tIdx < tournaments.length && courts.length < TARGET_COURTS;
      tIdx++
    ) {
      const t = tournaments[tIdx];
      const courtName = (
        cIdx === 0 ? baseCourtName : `${baseCourtName} - ${t.city}`
      ).slice(0, 100);
      const courtId = toUuid(`court:${t.tournament_id}:${courtName}`);

      const saved = await runSafe(
        'Step 2',
        'courts',
        `${t.tournament_name} -> ${courtName}`,
        () => {
          stats.counts.courts += 1;
        },
        () =>
          prisma.courts.upsert({
            where: { court_id: courtId },
            update: {
              court_name: courtName,
              tournament_id: t.tournament_id,
            },
            create: {
              court_id: courtId,
              court_name: courtName,
              tournament_id: t.tournament_id,
            },
          }),
      );

      if (saved) courts.push(saved);
    }
  }

  // -------------------- STEP 3: players, coaches, playerrankinghistory --------------------
  console.log('[3/5] Seeding players, coaches, and playerrankinghistory...');

  const createdPlayers: Array<{ player_id: string; input: PlayerInput }> = [];

  for (const p of PLAYERS_DATA.slice(0, TARGET_PLAYERS)) {
    const playerId = toUuid(
      `player:${p.first_name}:${p.last_name}:${p.date_of_birth}`,
    );
    const dob = new Date(`${p.date_of_birth}T00:00:00.000Z`);

    const saved = await runSafe(
      'Step 3',
      'players',
      `${p.first_name} ${p.last_name}`,
      () => {
        stats.counts.players += 1;
      },
      () =>
        prisma.players.upsert({
          where: { player_id: playerId },
          update: {
            first_name: p.first_name,
            last_name: p.last_name,
            country_code: p.country_code,
            date_of_birth: dob,
            birth_place: p.birth_place,
            height_cm: p.height_cm,
            plays_hand: p.plays_hand,
            back_hand: p.back_hand,
            turning_pro_year: p.turning_pro_year,
            career_status: p.career_status,
          },
          create: {
            player_id: playerId,
            first_name: p.first_name,
            last_name: p.last_name,
            country_code: p.country_code,
            date_of_birth: dob,
            birth_place: p.birth_place,
            height_cm: p.height_cm,
            plays_hand: p.plays_hand,
            back_hand: p.back_hand,
            photo_url: null,
            turning_pro_year: p.turning_pro_year,
            career_status: p.career_status,
          },
        }),
    );

    if (saved) createdPlayers.push({ player_id: saved.player_id, input: p });
  }

  for (let i = 0; i < createdPlayers.length; i++) {
    const { player_id, input } = createdPlayers[i];
    const coachId = toUuid(`coach:${player_id}`);

    await runSafe(
      'Step 3',
      'coaches',
      `${input.coach_first_name} ${input.coach_last_name}`,
      () => {
        stats.counts.coaches += 1;
      },
      () =>
        prisma.coaches.upsert({
          where: { coach_id: coachId },
          update: {
            player_id,
            first_name: input.coach_first_name,
            last_name: input.coach_last_name,
            country_code: input.coach_country_code,
          },
          create: {
            coach_id: coachId,
            player_id,
            first_name: input.coach_first_name,
            last_name: input.coach_last_name,
            country_code: input.coach_country_code,
          },
        }),
    );

    const day = String((i % 28) + 1).padStart(2, '0');
    const month = String((i % 12) + 1).padStart(2, '0');
    const rankingDate = new Date(`2026-${month}-${day}T00:00:00.000Z`);
    const rankingId = toUuid(
      `ranking:${player_id}:${rankingDate.toISOString().slice(0, 10)}`,
    );

    await runSafe(
      'Step 3',
      'playerrankinghistory',
      `${input.last_name} #${input.rank}`,
      () => {
        stats.counts.playerrankinghistory += 1;
      },
      () =>
        prisma.playerrankinghistory.upsert({
          where: {
            player_id_ranking_date: {
              player_id,
              ranking_date: rankingDate,
            },
          },
          update: {
            rank: input.rank,
            points: input.points,
          },
          create: {
            ranking_id: rankingId,
            player_id,
            rank: input.rank,
            points: input.points,
            ranking_date: rankingDate,
          },
        }),
    );
  }

  // -------------------- STEP 4: matches --------------------
  console.log('[4/5] Seeding matches...');

  const createdMatches: Array<{
    match_id: string;
    player1_id: string;
    player2_id: string;
    winner_id: string | null;
    round: match_round;
    status: match_status;
    edition_id: string;
    edition_label: string;
  }> = [];

  for (let i = 0; i < TARGET_MATCHES; i++) {
    const p1 = createdPlayers[i % createdPlayers.length];
    const p2 =
      createdPlayers[
        (i + 1 + (i % (createdPlayers.length - 1))) % createdPlayers.length
      ];
    const edition = editions[i % editions.length];

    const matchingCourts = courts.filter(
      (c) => c.tournament_id === edition.tournament_id,
    );
    const court =
      matchingCourts.length > 0
        ? matchingCourts[i % matchingCourts.length]
        : courts.length > 0
          ? courts[i % courts.length]
          : null;

    const round = ROUNDS[i % ROUNDS.length];

    let status: match_status;
    if (i % 15 === 0) status = match_status.Scheduled;
    else if (i % 19 === 0) status = match_status.Retired;
    else if (i % 23 === 0) status = match_status.Walkover;
    else status = match_status.Finished;

    const winnerId =
      status === match_status.Scheduled
        ? null
        : i % 2 === 0
          ? p1.player_id
          : p2.player_id;

    const durationMinutes =
      status === match_status.Scheduled
        ? null
        : status === match_status.Walkover
          ? 0
          : 78 + ((i * 11) % 95);

    const matchDate = buildMatchDate(edition.start_date, edition.end_date, i);
    const matchId = toUuid(
      `match:${edition.edition_id}:${round}:${p1.player_id}:${p2.player_id}:${i}`,
    );
    const editionLabel = `${edition.tournament_name} (${edition.year})`;
    const label = `${p1.input.last_name} vs ${p2.input.last_name} (${editionLabel}, ${round})`;

    const saved = await runSafe(
      'Step 4',
      'matches',
      label,
      () => {
        stats.counts.matches += 1;
        stats.matchesByStatus[status] =
          (stats.matchesByStatus[status] ?? 0) + 1;
      },
      () =>
        prisma.matches.upsert({
          where: { match_id: matchId },
          update: {
            player1_id: p1.player_id,
            player2_id: p2.player_id,
            winner_id: winnerId,
            round,
            status,
            match_date: matchDate,
            duration_minutes: durationMinutes,
            court_id: court ? court.court_id : null,
            edition_id: edition.edition_id,
          },
          create: {
            match_id: matchId,
            player1_id: p1.player_id,
            player2_id: p2.player_id,
            winner_id: winnerId,
            round,
            status,
            match_date: matchDate,
            duration_minutes: durationMinutes,
            court_id: court ? court.court_id : null,
            edition_id: edition.edition_id,
          },
        }),
    );

    if (saved) {
      createdMatches.push({
        match_id: saved.match_id,
        player1_id: saved.player1_id,
        player2_id: saved.player2_id,
        winner_id: saved.winner_id,
        round: saved.round,
        status: saved.status,
        edition_id: saved.edition_id,
        edition_label: editionLabel,
      });
    }
  }

  // -------------------- STEP 5: matchsets, playermatchstatistics, playertitles --------------------
  console.log(
    '[5/5] Seeding matchsets, playermatchstatistics, and playertitles...',
  );

  const championByEdition = new Map<
    string,
    { playerId: string; label: string }
  >();

  for (let i = 0; i < createdMatches.length; i++) {
    const m = createdMatches[i];

    const sets = buildSetsForMatch(m.status, m.player1_id, m.winner_id, i);
    for (const s of sets) {
      const setId = toUuid(`set:${m.match_id}:${s.set_number}`);
      await runSafe(
        'Step 5',
        'matchsets',
        `${m.match_id} set ${s.set_number}`,
        () => {
          stats.counts.matchsets += 1;
        },
        () =>
          prisma.matchsets.upsert({
            where: {
              match_id_set_number: {
                match_id: m.match_id,
                set_number: s.set_number,
              },
            },
            update: {
              player1_games: s.player1_games,
              player2_games: s.player2_games,
              player1_tiebreak: s.player1_tiebreak,
              player2_tiebreak: s.player2_tiebreak,
            },
            create: {
              set_id: setId,
              match_id: m.match_id,
              set_number: s.set_number,
              player1_games: s.player1_games,
              player2_games: s.player2_games,
              player1_tiebreak: s.player1_tiebreak,
              player2_tiebreak: s.player2_tiebreak,
            },
          }),
      );
    }

    const participants: Array<{ playerId: string; slot: 1 | 2 }> = [
      { playerId: m.player1_id, slot: 1 },
      { playerId: m.player2_id, slot: 2 },
    ];

    for (const part of participants) {
      const statId = toUuid(`stat:${m.match_id}:${part.playerId}`);
      const isWinner = m.winner_id === part.playerId;
      const statsData = buildPlayerStats(i, part.slot, isWinner, m.status);

      await runSafe(
        'Step 5',
        'playermatchstatistics',
        `${m.match_id} player ${part.playerId}`,
        () => {
          stats.counts.playermatchstatistics += 1;
        },
        () =>
          prisma.playermatchstatistics.upsert({
            where: {
              match_id_player_id: {
                match_id: m.match_id,
                player_id: part.playerId,
              },
            },
            update: statsData,
            create: {
              stat_id: statId,
              match_id: m.match_id,
              player_id: part.playerId,
              ...statsData,
            },
          }),
      );
    }

    if (m.winner_id && !championByEdition.has(m.edition_id)) {
      if (m.round === match_round.Final || m.status === match_status.Finished) {
        championByEdition.set(m.edition_id, {
          playerId: m.winner_id,
          label: m.edition_label,
        });
      }
    }
  }

  for (const [editionId, champ] of championByEdition.entries()) {
    const titleId = toUuid(`title:${editionId}`);
    await runSafe(
      'Step 5',
      'playertitles',
      `${champ.label} -> ${champ.playerId}`,
      () => {
        stats.counts.playertitles += 1;
      },
      () =>
        prisma.playertitles.upsert({
          where: { edition_id: editionId },
          update: { player_id: champ.playerId },
          create: {
            title_id: titleId,
            player_id: champ.playerId,
            edition_id: editionId,
          },
        }),
    );
  }

  // ==================== ФІНАЛЬНИЙ ЗВІТ ====================
  console.log('\n================ FULL SEED REPORT ================');
  console.table(stats.counts);
  console.log('Tournament editions by year:', stats.editionsByYear);
  console.log('Matches by status:', stats.matchesByStatus);

  if (stats.errors.length > 0) {
    console.error(`\nTotal errors (${stats.errors.length}):`);
    console.error(JSON.stringify(stats.errors, null, 2));
    process.exitCode = 1;
  } else {
    console.log('\nAll 5 steps completed successfully with 0 errors.');
  }
}

seedAll()
  .catch((err) => {
    console.error('[FATAL SEED ERROR]', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
