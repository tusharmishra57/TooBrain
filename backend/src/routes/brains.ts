import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);

const brainSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
});

const brainIdSchema = z.object({ id: z.string().cuid() });

// GET /brains
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const brains = await prisma.brain.findMany({
      where: { userId: req.user!.id },
      include: { _count: { select: { sources: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(brains);
  } catch (err) {
    console.error('[Brains] List error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /brains
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = brainSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Validation error', details: parsed.error.flatten() });
    return;
  }
  try {
    const brain = await prisma.brain.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
        userId: req.user!.id,
      },
    });
    res.status(201).json(brain);
  } catch (err) {
    console.error('[Brains] Create error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /brains/:id
router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = brainIdSchema.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid brain ID' });
    return;
  }
  try {
    const brain = await prisma.brain.findFirst({
      where: { id: parsed.data.id, userId: req.user!.id },
      include: {
        sources: { orderBy: { createdAt: 'desc' } },
        _count: { select: { sources: true } },
      },
    });
    if (!brain) {
      res.status(404).json({ error: 'Brain not found' });
      return;
    }
    res.json(brain);
  } catch (err) {
    console.error('[Brains] Get error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /brains/:id
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = brainIdSchema.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid brain ID' });
    return;
  }
  try {
    const brain = await prisma.brain.findFirst({
      where: { id: parsed.data.id, userId: req.user!.id },
    });
    if (!brain) {
      res.status(404).json({ error: 'Brain not found' });
      return;
    }
    await prisma.brain.delete({ where: { id: brain.id } });
    res.status(204).send();
  } catch (err) {
    console.error('[Brains] Delete error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
