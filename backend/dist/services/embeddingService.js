"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateEmbedding = generateEmbedding;
exports.generateEmbeddings = generateEmbeddings;
const axios_1 = __importDefault(require("axios"));
const EMBEDDING_SERVICE_URL = process.env.EMBEDDING_SERVICE_URL || 'http://localhost:8001';
async function generateEmbedding(text) {
    const response = await axios_1.default.post(`${EMBEDDING_SERVICE_URL}/embed`, { texts: [text] }, { timeout: 30000 });
    return response.data.embeddings[0];
}
async function generateEmbeddings(texts) {
    const response = await axios_1.default.post(`${EMBEDDING_SERVICE_URL}/embed`, { texts }, { timeout: 60000 });
    return response.data.embeddings;
}
//# sourceMappingURL=embeddingService.js.map