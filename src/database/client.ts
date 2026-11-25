import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';
import { logger } from '../shared/logger/index.js';

/**
 * Single Prisma client for the whole process.
 * Yadette is a modular monolith, so one connection pool is enough.
 *
 * Query-level error logging is deliberately off outside debug: a duplicate
 * notification claim is expected (it is how two workers agree on a winner) and
 * Prisma prints the constraint violation before our code handles it. App-level
 * logging already records unexpected database failures with their context.
 */
const queryLog: Array<'warn' | 'error'> =
  env.LOG_LEVEL === 'debug' || env.LOG_LEVEL === 'trace' ? ['warn', 'error'] : [];

export const prisma = new PrismaClient({ log: queryLog });

prisma.$on('error', (event) => {
  logger.error({ event: 'prisma.error', target: event.target }, 'prisma error');
});

export async function connectDatabase(): Promise<void> {
  await prisma.$connect();
  logger.info({ event: 'db.connected' }, 'database connected');
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
  logger.info({ event: 'db.disconnected' }, 'database disconnected');
}

export type Database = PrismaClient;
