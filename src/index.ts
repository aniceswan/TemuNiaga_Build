import express from 'express';
import cors from 'cors';
import pino from 'pino';
import { config } from './config/env';
import { db } from './config/database';
import { registerRoutes } from './routes';
import { errorHandler } from './middleware/errorHandler';
import { startBot } from './modules/whatsapp/bot';

const logger = pino({
  level: config.LOG_LEVEL,
  transport: config.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
});

async function main() {
  logger.info({ env: config.NODE_ENV }, 'Starting TemuNiaga...');

  const app = express();
  
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  
  registerRoutes(app);
  app.use(errorHandler);
  
  if (config.SEED_ON_START) {
    logger.info('Running seeds...');
    try {
      await db.migrate.latest();
      await db.seed.run();
      logger.info('Migrations + seeds completed');
    } catch (err) {
      logger.error({ err }, 'Migration/seed failed');
    }
  }

  app.listen(config.PORT, () => {
    logger.info({ port: config.PORT }, 'TemuNiaga server running');
  });

  // Start WhatsApp Bot
  try {
    logger.info('Starting WhatsApp bot...');
    await startBot();
    logger.info('WhatsApp bot started');
  } catch (err) {
    logger.error({ err }, 'WhatsApp bot failed to start');
    logger.info('Server running without WhatsApp bot. AI features via Gemini API available.');
  }
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start');
  process.exit(1);
});
