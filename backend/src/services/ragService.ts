import { prisma } from '../lib/prisma';
import { generateEmbedding } from './embeddingService';
import { generateAnswer } from './llmService';

interface ChunkRow {
  id: string;
  content: string;
  metadata: unknown;
  sourceId: string;
  brainId: string;
}

export async function ragService(brainId: string, question: string): Promise<string> {
  // 1. Generate query embedding
  const queryEmbedding = await generateEmbedding(question);
  const embeddingStr = `[${queryEmbedding.join(',')}]`;

  // 2. Brain-scoped vector similarity search
  const chunks = await prisma.$queryRaw<ChunkRow[]>`
    SELECT id, content, metadata, "sourceId", "brainId"
    FROM "Chunk"
    WHERE "brainId" = ${brainId}
    ORDER BY embedding <=> ${embeddingStr}::vector
    LIMIT 5
  `;

  if (chunks.length === 0) {
    return "This Brain has no processed content yet. Please add and wait for sources to finish processing before asking questions.";
  }

  // 3. Build context and call LLM
  const contextTexts = chunks.map((c) => c.content);
  const answer = await generateAnswer(question, contextTexts);
  return answer;
}
