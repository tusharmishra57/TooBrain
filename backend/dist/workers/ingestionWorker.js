"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createWorker = createWorker;
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const bullmq_1 = require("bullmq");
const redis_1 = require("../lib/redis");
const prisma_1 = require("../lib/prisma");
const embeddingService_1 = require("../services/embeddingService");
// Lazy-require pdf-parse to avoid test file issue
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 200;
function chunkText(text) {
    const chunks = [];
    let start = 0;
    const cleaned = text.replace(/\s+/g, ' ').trim();
    while (start < cleaned.length) {
        const end = Math.min(start + CHUNK_SIZE, cleaned.length);
        const chunk = cleaned.slice(start, end).trim();
        if (chunk.length > 50)
            chunks.push(chunk); // skip tiny chunks
        start += CHUNK_SIZE - CHUNK_OVERLAP;
        if (start >= cleaned.length)
            break;
    }
    return chunks;
}
function extractYoutubeId(url) {
    const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
}
async function extractText(job) {
    const { type, filePath, content, youtubeUrl } = job.data;
    if (type === 'PDF') {
        if (!filePath)
            throw new Error('filePath required for PDF');
        const pdfParse = (await Promise.resolve().then(() => __importStar(require('pdf-parse')))).default;
        const buffer = fs_1.default.readFileSync(filePath);
        const result = await pdfParse(buffer);
        // Cleanup uploaded file after parsing
        try {
            fs_1.default.unlinkSync(filePath);
        }
        catch { }
        return result.text;
    }
    if (type === 'TEXT') {
        if (!content)
            throw new Error('content required for TEXT');
        return content;
    }
    if (type === 'YOUTUBE') {
        if (!youtubeUrl)
            throw new Error('youtubeUrl required for YOUTUBE');
        const videoId = extractYoutubeId(youtubeUrl);
        if (!videoId)
            throw new Error('Invalid YouTube URL');
        const { YoutubeTranscript } = await Promise.resolve().then(() => __importStar(require('youtube-transcript')));
        const transcript = await YoutubeTranscript.fetchTranscript(videoId);
        return transcript.map((t) => t.text).join(' ');
    }
    throw new Error(`Unknown source type: ${type}`);
}
async function insertChunk(content, embedding, sourceId, brainId) {
    const id = crypto_1.default.randomUUID();
    const embeddingStr = `[${embedding.join(',')}]`;
    await prisma_1.prisma.$executeRaw `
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
function createWorker() {
    const worker = new bullmq_1.Worker('ingestion', async (job) => {
        const { sourceId, brainId } = job.data;
        console.log(`[Worker] Processing job ${job.id} | source: ${sourceId} | type: ${job.data.type}`);
        await prisma_1.prisma.source.update({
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
                const embeddings = await (0, embeddingService_1.generateEmbeddings)(batch);
                for (let j = 0; j < batch.length; j++) {
                    await insertChunk(batch[j], embeddings[j], sourceId, brainId);
                }
                console.log(`[Worker] Source ${sourceId}: embedded batch ${Math.floor(i / BATCH_SIZE) + 1}`);
            }
            // 4. Mark as completed
            await prisma_1.prisma.source.update({
                where: { id: sourceId },
                data: { status: 'COMPLETED' },
            });
            console.log(`[Worker] Source ${sourceId} completed successfully`);
        }
        catch (err) {
            console.error(`[Worker] Source ${sourceId} failed:`, err);
            await prisma_1.prisma.source.update({
                where: { id: sourceId },
                data: { status: 'FAILED' },
            });
            throw err; // Let BullMQ handle retries
        }
    }, {
        connection: redis_1.redis,
        concurrency: 2,
    });
    worker.on('completed', (job) => console.log(`[Worker] Job ${job.id} completed`));
    worker.on('failed', (job, err) => console.error(`[Worker] Job ${job?.id} failed:`, err.message));
    return worker;
}
//# sourceMappingURL=ingestionWorker.js.map