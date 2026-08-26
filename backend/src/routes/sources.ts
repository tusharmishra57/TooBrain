import { Router, Response } from 'express';
import multer from 'multer';
import path from 'path';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { ingestionQueue } from '../lib/queue';

const router = Router({ mergeParams: true });
router.use(authMiddleware);

const upload = multer({
  dest: path.join(__dirname, '../../uploads'),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files are allowed'));
  },
});

const brainIdSchema = z.object({ id: z.string().min(1) });
const sourceIdSchema = z.object({ id: z.string().min(1) });
const textSchema = z.object({ name: z.string().min(1).max(200), content: z.string().min(1) });
const youtubeSchema = z.object({
  name: z.string().min(1).max(200),
  youtubeUrl: z.string().url().refine((u) => /youtube\.com|youtu\.be/.test(u), {
    message: 'Must be a YouTube URL',
  }),
});

async function assertBrainOwner(brainId: string, userId: string) {
  const brain = await prisma.brain.findFirst({ where: { id: brainId, userId } });
  return brain;
}

// GET /brains/:id/sources
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { id: brainId } = brainIdSchema.parse(req.params);
  try {
    const brain = await assertBrainOwner(brainId, req.user!.id);
    if (!brain) { res.status(404).json({ error: 'Brain not found' }); return; }

    const sources = await prisma.source.findMany({
      where: { brainId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(sources);
  } catch (err) {
    console.error('[Sources] List error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /brains/:id/sources  — PDF
router.post('/pdf', upload.single('file'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { id: brainId } = brainIdSchema.parse(req.params);
  try {
    const brain = await assertBrainOwner(brainId, req.user!.id);
    if (!brain) { res.status(404).json({ error: 'Brain not found' }); return; }
    if (!req.file) { res.status(400).json({ error: 'PDF file is required' }); return; }

    const source = await prisma.source.create({
      data: { name: req.file.originalname, type: 'PDF', status: 'PENDING', brainId },
    });

    await ingestionQueue.add('ingest', {
      sourceId: source.id,
      brainId,
      type: 'PDF',
      filePath: req.file.path,
    });

    res.status(201).json(source);
  } catch (err) {
    console.error('[Sources] PDF upload error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /brains/:id/sources/text
router.post('/text', async (req: AuthRequest, res: Response): Promise<void> => {
  const { id: brainId } = brainIdSchema.parse(req.params);
  const parsed = textSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Validation error', details: parsed.error.flatten() });
    return;
  }
  try {
    const brain = await assertBrainOwner(brainId, req.user!.id);
    if (!brain) { res.status(404).json({ error: 'Brain not found' }); return; }

    const source = await prisma.source.create({
      data: { name: parsed.data.name, type: 'TEXT', status: 'PENDING', brainId },
    });

    await ingestionQueue.add('ingest', {
      sourceId: source.id,
      brainId,
      type: 'TEXT',
      content: parsed.data.content,
    });

    res.status(201).json(source);
  } catch (err) {
    console.error('[Sources] Text add error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /brains/:id/sources/youtube
router.post('/youtube', async (req: AuthRequest, res: Response): Promise<void> => {
  const { id: brainId } = brainIdSchema.parse(req.params);
  const parsed = youtubeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Validation error', details: parsed.error.flatten() });
    return;
  }
  try {
    const brain = await assertBrainOwner(brainId, req.user!.id);
    if (!brain) { res.status(404).json({ error: 'Brain not found' }); return; }

    const source = await prisma.source.create({
      data: { name: parsed.data.name, type: 'YOUTUBE', status: 'PENDING', brainId },
    });

    await ingestionQueue.add('ingest', {
      sourceId: source.id,
      brainId,
      type: 'YOUTUBE',
      youtubeUrl: parsed.data.youtubeUrl,
    });

    res.status(201).json(source);
  } catch (err) {
    console.error('[Sources] YouTube add error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /sources/:id  (mounted separately at /sources)
export const deleteSource = async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = sourceIdSchema.parse(req.params);
  try {
    const source = await prisma.source.findFirst({
      where: { id },
      include: { brain: { select: { userId: true } } },
    });
    if (!source || source.brain.userId !== req.user!.id) {
      res.status(404).json({ error: 'Source not found' });
      return;
    }
    await prisma.source.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    console.error('[Sources] Delete error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export default router;
