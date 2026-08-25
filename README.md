# TooBrain

TooBrain is a personal AI knowledge platform where you can organize knowledge into isolated "Brains", upload sources (PDF, Text, YouTube), and chat with an AI (TooAI) that answers questions using only the information from that specific Brain.

## Architecture

*   **Frontend:** React + TypeScript + Vite
*   **Backend:** Node.js + Express + TypeScript
*   **Database:** PostgreSQL with `pgvector`
*   **ORM:** Prisma
*   **Background Processing:** BullMQ + Redis
*   **Embeddings & LLM:** Google Gemini (`gemini-embedding-001` & `gemini-3.6-flash`)

## Prerequisites

1.  **Node.js** (v18+)
2.  **Redis** (Upstash or local)
3.  **PostgreSQL** (must have the `pgvector` extension installed)
4.  **Google Gemini API Key**

## Setup Instructions

### 1. Environment Variables

Create `.env` in the `backend` directory and fill in your details:

```env
# Database
DATABASE_URL="postgresql://..."

# JWT
JWT_SECRET="your-super-secret-jwt-key"
JWT_EXPIRES_IN="7d"

# Google Gemini AI
GEMINI_API_KEY="your-gemini-api-key"

# Redis
REDIS_URL="rediss://..."

# Server
PORT=3000
NODE_ENV=development
```

### 2. Backend (Node.js)

```bash
cd backend
npm install

# Run database migrations
npm run db:push --accept-data-loss

# Generate Prisma client
npx prisma generate

# Start the API server and the BullMQ worker concurrently
npm run dev:all
```

### 3. Frontend (React)

```bash
cd frontend
npm install
npm run dev
```

The frontend will be available at `http://localhost:5173`.

## Features Built

*   **Authentication:** JWT-based signup and login.
*   **Brains:** Create and manage isolated knowledge bases.
*   **Sources:** Upload PDFs, add text notes, or link YouTube videos.
*   **Asynchronous Processing:** BullMQ processes documents in the background without blocking API requests.
*   **Chunking & Embeddings:** Text is chunked and embedded using Google's native Gemini embeddings.
*   **Brain-Scoped RAG:** When you ask a question, TooBrain only searches vectors within the selected Brain, passing relevant context to Gemini to answer.
