import dotenv from 'dotenv';
import app from './app';
import { DatabaseManager } from './patterns/singleton/DatabaseManager';
import { ensureSqliteSchemaAndSeed } from './config/seedData';
import { deactivateExpiredBatches, startExpiryCleanupScheduler } from './services/expiryCleanup';

dotenv.config();

const PORT = Number(process.env.PORT || 5000);

// Start server
async function bootstrap() {
  const dbManager = DatabaseManager.getInstance();
  await dbManager.initialize();
  await ensureSqliteSchemaAndSeed();
  await deactivateExpiredBatches();
  startExpiryCleanupScheduler();

  app.listen(PORT, () => {
    console.log(
      `MediTrack API running on http://localhost:${PORT} [DB: ${dbManager.getMode()}]`
    );
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start MediTrack backend:', err);
  process.exit(1);
});
