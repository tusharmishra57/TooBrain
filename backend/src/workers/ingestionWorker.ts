import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Worker, Job } from 'bullmq';
import { redis } from '../lib/redis';
import { prisma } from '../lib/prisma';
import { generateEmbeddings } from '../services/embeddingService';
import type { IngestionJobData } from '../lib/queue';

// Lazy-require pdf-parse to avoid test file issue
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 200;

function chunkText(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;
  const cleaned = text.replace(/\s+/g, ' ').trim();

  while (start < cleaned.length) {
    const end = Math.min(start + CHUNK_SIZE, cleaned.length);
    const chunk = cleaned.slice(start, end).trim();
    if (chunk.length > 50) chunks.push(chunk); // skip tiny chunks
    start += CHUNK_SIZE - CHUNK_OVERLAP;
    if (start >= cleaned.length) break;
  }
  return chunks;
}

function extractYoutubeId(url: string): string | null {
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

async function extractText(job: Job<IngestionJobData>): Promise<string> {
  const { type, filePath, content, youtubeUrl } = job.data;

  if (type === 'PDF') {
    if (!filePath) throw new Error('filePath required for PDF');
    const pdfParse = (await import('pdf-parse')).default;
    const buffer = fs.readFileSync(filePath);
    const result = await pdfParse(buffer);
    // Cleanup uploaded file after parsing
    try { fs.unlinkSync(filePath); } catch {}
    return result.text;
  }

  if (type === 'TEXT') {
    if (!content) throw new Error('content required for TEXT');
    return content;
  }

  if (type === 'YOUTUBE') {
    if (!youtubeUrl) throw new Error('youtubeUrl required for YOUTUBE');
    const videoId = extractYoutubeId(youtubeUrl);
    if (!videoId) throw new Error('Invalid YouTube URL');
    const { YoutubeTranscript } = await import('youtube-transcript');
    const transcript = await YoutubeTranscript.fetchTranscript(videoId);
    return transcript.map((t: { text: string }) => t.text).join(' ');
  }

  throw new Error(`Unknown source type: ${type}`);
}

async function insertChunk(
  content: string,
  embedding: number[],
  sourceId: string,
  brainId: string
): Promise<void> {
  const id = crypto.randomUUID();
  const embeddingStr = `[${embedding.join(',')}]`;

  await prisma.$executeRaw`
    INSERT INTO "Chunk" (id, content, metadata, "sourceId", "brainId", embedding, "createdAt")
    VALUES (
      ${id},
      ${content},
      ${'{}'}::jsonb,
      ${sourceId},
      ${brainId},
      ${embeddingStr}::vector,
      NOW()
    )
  `;
}

export function createWorker() {
  const worker = new Worker<IngestionJobData>(
    'ingestion',
    async (job) => {
      const { sourceId, brainId } = job.data;
      console.log(`[Worker] Processing job ${job.id} | source: ${sourceId} | type: ${job.data.type}`);

      await prisma.source.update({
        where: { id: sourceId },
        data: { status: 'PROCESSING' },
      });

      try {
        // 1. Extract text
        const rawText = await extractText(job);
        if (!rawText || rawText.trim().length === 0) {
          throw new Error('No text could be extracted from the source');
        }

        // 2. Chunk text
        const chunks = chunkText(rawText);
        console.log(`[Worker] Source ${sourceId}: ${chunks.length} chunks`);

        if (chunks.length === 0) {
          throw new Error('Text is too short to chunk');
        }

        // 3. Generate embeddings in batches of 32
        const BATCH_SIZE = 32;
        for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
          const batch = chunks.slice(i, i + BATCH_SIZE);
          const embeddings = await generateEmbeddings(batch);
          for (let j = 0; j < batch.length; j++) {
            await insertChunk(batch[j], embeddings[j], sourceId, brainId);
          }
          console.log(`[Worker] Source ${sourceId}: embedded batch ${Math.floor(i / BATCH_SIZE) + 1}`);
        }

        // 4. Mark as completed
        await prisma.source.update({
          where: { id: sourceId },
          data: { status: 'COMPLETED' },
        });
        console.log(`[Worker] Source ${sourceId} completed successfully`);
      } catch (err) {
        console.error(`[Worker] Source ${sourceId} failed:`, err);
        await prisma.source.update({
          where: { id: sourceId },
          data: { status: 'FAILED' },
        });
        throw err; // Let BullMQ handle retries
      }
    },
    {
      connection: redis,
      concurrency: 2,
    }
  );

  worker.on('completed', (job) =>
    console.log(`[Worker] Job ${job.id} completed`)
  );
  worker.on('failed', (job, err) =>
    console.error(`[Worker] Job ${job?.id} failed:`, err.message)
  );

  return worker;
}
