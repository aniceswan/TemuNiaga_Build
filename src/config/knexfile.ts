import type { Knex } from 'knex';
import path from 'path';

const config: Knex.Config = {
  client: 'pg',
  connection: process.env.DATABASE_URL || 'postgresql://localhost:5432/temuniaga',
  pool: { min: 1, max: 5 },
  migrations: {
    tableName: 'knex_migrations',
    directory: path.resolve(__dirname, '../../migrations'),
    extension: 'js',
  },
  seeds: {
    directory: path.resolve(__dirname, '../../seeds'),
    extension: 'js',
  },
};

export default config;
module.exports = config;
