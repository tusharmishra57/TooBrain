import { Router, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { ragService } from '../services/ragService';

const router = Router({ mergeParams: true });
router.use(authMiddleware);

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: 'Too many chat requests. Please wait a minute.' },
  keyGenerator: (req) => (req as AuthRequest).user?.id ?? req.ip ?? 'unknown',
  standardHeaders: true,
  legacyHeaders: false,
});

const chatSchema = z.object({
  question: z.string().min(1).max(2000),
});

const brainIdSchema = z.object({ id: z.string().min(1) });

// POST /brains/:id/chat
router.post('/', chatLimiter, async (req: AuthRequest, res: Response): Promise<void> => {
  const { id: brainId } = brainIdSchema.parse(req.params);
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Validation error', details: parsed.error.flatten() });
    return;
  }

  try {
    const brain = await prisma.brain.findFirst({
      where: { id: brainId, userId: req.user!.id },
    });
    if (!brain) {
      res.status(404).json({ error: 'Brain not found' });
      return;
    }

    const answer = await ragService(brainId, parsed.data.question);
    res.json({ answer });
  } catch (err) {
    console.error('[Chat] RAG error:', err);
    res.status(500).json({ error: 'Failed to generate answer. Please try again.' });
  }
});

export default router;
