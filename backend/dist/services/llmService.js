"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateAnswer = generateAnswer;
const generative_ai_1 = require("@google/generative-ai");
const genai = new generative_ai_1.GoogleGenerativeAI(process.env.GEMINI_API_KEY);
async function generateAnswer(question, contextChunks) {
    const model = genai.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const context = contextChunks
        .map((chunk, i) => `[Context ${i + 1}]\n${chunk}`)
        .join('\n\n');
    const prompt = `You are TooAI, an AI assistant inside TooBrain � a personal knowledge platform.
Answer the user's question using ONLY the provided context below.
If the context does not contain enough information to answer confidently, say: "I don't have enough information in this Brain to answer that."
Be concise and direct.

${context}

Question: ${question}

Answer:`;
    const result = await model.generateContent(prompt);
    return result.response.text();
}
//# sourceMappingURL=llmService.js.map