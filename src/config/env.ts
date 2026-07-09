import dotenv from 'dotenv';
dotenv.config({ path: process.env.NODE_ENV === 'test' ? '.env.test' : '.env' });

export const config = {
  PORT: parseInt(process.env.PORT || '3000'),
  NODE_ENV: process.env.NODE_ENV || 'development',
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://localhost:5432/temuniaga',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-secret-change-me',
  JWT_EXPIRE_HOURS: parseInt(process.env.JWT_EXPIRE_HOURS || '24'),
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  OPENAI_MODEL: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  BPS_API_KEY: process.env.BPS_API_KEY || '',
  BPS_API_BASE: process.env.BPS_API_BASE || 'https://webapi.bps.go.id/v1',
  DEMO_MODE: process.env.DEMO_MODE === 'true',
  SEED_ON_START: process.env.SEED_ON_START === 'true',
} as const;

export type Config = typeof config;
