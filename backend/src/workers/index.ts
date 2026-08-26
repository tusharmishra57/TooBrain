import 'dotenv/config';
import { createWorker } from './ingestionWorker';

console.log('[Worker] Starting TooBrain ingestion worker...');

const worker = createWorker();

process.on('SIGTERM', async () => {
  console.log('[Worker] Shutting down...');
  await worker.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('[Worker] Shutting down...');
  await worker.close();
  process.exit(0);
});
