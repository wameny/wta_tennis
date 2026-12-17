import { config } from 'dotenv';
import { resolve } from 'path';
import { PrismaService } from '../src/prisma/prisma.service';

config({ path: resolve(process.cwd(), '.env.test'), override: true });

export async function createTestPrisma(): Promise<PrismaService> {
  const prisma = new PrismaService();
  await prisma.$connect();
  return prisma;
}

export async function cleanTestDatabase(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "playertitles",
      "playermatchstatistics",
      "matchsets",
      "matches",
      "courts",
      "tournamenteditions",
      "tournaments",
      "players",
      "users",
      "match_comments"
    CASCADE;
  `);
}
