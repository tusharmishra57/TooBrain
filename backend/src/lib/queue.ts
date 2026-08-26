import { Queue } from 'bullmq';
import { redis } from './redis';

export const ingestionQueue = new Queue('ingestion', {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: 100,
    removeOnFail: 200,
  },
});

export interface IngestionJobData {
  sourceId: string;
  brainId: string;
  type: 'PDF' | 'TEXT' | 'YOUTUBE';
  filePath?: string;
  content?: string;
  youtubeUrl?: string;
}
