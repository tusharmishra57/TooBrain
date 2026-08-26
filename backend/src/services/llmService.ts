import { GoogleGenerativeAI } from '@google/generative-ai';

const genai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function generateAnswer(
  question: string,
  contextChunks: string[]
): Promise<string> {
  const model = genai.getGenerativeModel({ model: 'gemini-3.6-flash' });

  const context = contextChunks
    .map((chunk, i) => `[Context ${i + 1}]\n${chunk}`)
    .join('\n\n');

  const prompt = `You are TooAI, an AI assistant inside TooBrain — a personal knowledge platform.
Answer the user's question using ONLY the provided context below.
If the context does not contain enough information to answer confidently, say: "I don't have enough information in this Brain to answer that."
Be concise and direct.

${context}

Question: ${question}

Answer:`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}
