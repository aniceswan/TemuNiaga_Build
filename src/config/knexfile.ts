import type { Knex } from 'knex';
import dotenv from 'dotenv';
dotenv.config({ path: '../.env' });

const config: Knex.Config = {
  client: 'pg',
  connection: process.env.DATABASE_URL || 'postgresql://localhost:5432/temuniaga',
  pool: { min: 2, max: 10 },
  migrations: {
    tableName: 'knex_migrations',
    directory: '../migrations',
    extension: 'js',
  },
  seeds: {
    directory: '../seeds',
    extension: 'js',
  },
};

export default config;
module.exports = config;
