import { env } from './env';
import { PrismaClient } from '@prisma/client';

const shared = globalThis as typeof globalThis & { astroViewsPrisma?: PrismaClient };

export function getDatabase(): PrismaClient | undefined {
  const url = env('DATABASE_URL');
  if (!url) return undefined;
  if (!shared.astroViewsPrisma) {
    shared.astroViewsPrisma = new PrismaClient({ datasources: { db: { url } } });
  }
  return shared.astroViewsPrisma;
}
