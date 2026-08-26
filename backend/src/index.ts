import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { authMiddleware } from './middleware/auth';
import authRoutes from './routes/auth';
import brainsRoutes from './routes/brains';
import sourcesRoutes from './routes/sources';
import chatRoutes from './routes/chat';
import { deleteSource } from './routes/sources';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'TooBrain API' }));

// Routes
app.use('/auth', authRoutes);
app.use('/brains', brainsRoutes);
app.use('/brains/:id/sources', sourcesRoutes);
app.use('/brains/:id/chat', chatRoutes);

// DELETE /sources/:id (standalone)
app.delete('/sources/:id', authMiddleware, deleteSource);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Server] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`[Server] TooBrain API running on http://localhost:${PORT}`);
});

export default app;
