"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ragService = ragService;
const prisma_1 = require("../lib/prisma");
const embeddingService_1 = require("./embeddingService");
const llmService_1 = require("./llmService");
async function ragService(brainId, question) {
    // 1. Generate query embedding
    const queryEmbedding = await (0, embeddingService_1.generateEmbedding)(question);
    const embeddingStr = `[${queryEmbedding.join(',')}]`;
    // 2. Brain-scoped vector similarity search
    const chunks = await prisma_1.prisma.$queryRaw `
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
    const answer = await (0, llmService_1.generateAnswer)(question, contextTexts);
    return answer;
}
//# sourceMappingURL=ragService.js.map