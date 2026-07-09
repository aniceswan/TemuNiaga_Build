import knex from 'knex';
import { config } from './env';

export const db = knex({
  client: 'pg',
  connection: config.DATABASE_URL,
  pool: { min: 2, max: 10 },
  migrations: {
    tableName: 'knex_migrations',
    directory: '../../migrations',
  },
  seeds: {
    directory: '../../seeds',
  },
});

export async function checkConnection(): Promise<boolean> {
  try {
    await db.raw('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
