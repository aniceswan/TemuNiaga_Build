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

export async function checkConnection(): Promise<any> {
  try {
    const result = await db.raw('SELECT 1 as ok');
    return { status: 'connected', db: 'PostgreSQL', result: result.rows[0] };
  } catch (err: any) {
    return { status: 'disconnected', error: err.message?.substring(0, 200), db_url: config.DATABASE_URL?.substring(0, 30) + '...' };
  }
}
