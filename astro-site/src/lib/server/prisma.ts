import { createRequire } from 'node:module';
import { env } from './env';
import type { PrismaClient } from '@prisma/client';

const shared = globalThis as typeof globalThis & { astroViewsPrisma?: PrismaClient };

export function getDatabase(): PrismaClient | undefined {
  const url = env('DATABASE_URL');
  if (!url) return undefined;
  if (!shared.astroViewsPrisma) {
    // Resolve the existing generated root client; do not bundle its native engine.
    const require = createRequire(import.meta.url);
    const { PrismaClient } = require('@prisma/client') as typeof import('@prisma/client');
    shared.astroViewsPrisma = new PrismaClient({ datasources: { db: { url } } });
  }
  return shared.astroViewsPrisma;
}
