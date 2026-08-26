"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteSource = void 0;
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const zod_1 = require("zod");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../middleware/auth");
const queue_1 = require("../lib/queue");
const router = (0, express_1.Router)({ mergeParams: true });
router.use(auth_1.authMiddleware);
const upload = (0, multer_1.default)({
    dest: path_1.default.join(__dirname, '../../uploads'),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (_req, file, cb) => {
        if (file.mimetype === 'application/pdf')
            cb(null, true);
        else
            cb(new Error('Only PDF files are allowed'));
    },
});
const brainIdSchema = zod_1.z.object({ id: zod_1.z.string().min(1) });
const sourceIdSchema = zod_1.z.object({ id: zod_1.z.string().min(1) });
const textSchema = zod_1.z.object({ name: zod_1.z.string().min(1).max(200), content: zod_1.z.string().min(1) });
const youtubeSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).max(200),
    youtubeUrl: zod_1.z.string().url().refine((u) => /youtube\.com|youtu\.be/.test(u), {
        message: 'Must be a YouTube URL',
    }),
});
async function assertBrainOwner(brainId, userId) {
    const brain = await prisma_1.prisma.brain.findFirst({ where: { id: brainId, userId } });
    return brain;
}
// GET /brains/:id/sources
router.get('/', async (req, res) => {
    const { id: brainId } = brainIdSchema.parse(req.params);
    try {
        const brain = await assertBrainOwner(brainId, req.user.id);
        if (!brain) {
            res.status(404).json({ error: 'Brain not found' });
            return;
        }
        const sources = await prisma_1.prisma.source.findMany({
            where: { brainId },
            orderBy: { createdAt: 'desc' },
        });
        res.json(sources);
    }
    catch (err) {
        console.error('[Sources] List error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// POST /brains/:id/sources  � PDF
router.post('/pdf', upload.single('file'), async (req, res) => {
    const { id: brainId } = brainIdSchema.parse(req.params);
    try {
        const brain = await assertBrainOwner(brainId, req.user.id);
        if (!brain) {
            res.status(404).json({ error: 'Brain not found' });
            return;
        }
        if (!req.file) {
            res.status(400).json({ error: 'PDF file is required' });
            return;
        }
        const source = await prisma_1.prisma.source.create({
            data: { name: req.file.originalname, type: 'PDF', status: 'PENDING', brainId },
        });
        await queue_1.ingestionQueue.add('ingest', {
            sourceId: source.id,
            brainId,
            type: 'PDF',
            filePath: req.file.path,
        });
        res.status(201).json(source);
    }
    catch (err) {
        console.error('[Sources] PDF upload error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// POST /brains/:id/sources/text
router.post('/text', async (req, res) => {
    const { id: brainId } = brainIdSchema.parse(req.params);
    const parsed = textSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Validation error', details: parsed.error.flatten() });
        return;
    }
    try {
        const brain = await assertBrainOwner(brainId, req.user.id);
        if (!brain) {
            res.status(404).json({ error: 'Brain not found' });
            return;
        }
        const source = await prisma_1.prisma.source.create({
            data: { name: parsed.data.name, type: 'TEXT', status: 'PENDING', brainId },
        });
        await queue_1.ingestionQueue.add('ingest', {
            sourceId: source.id,
            brainId,
            type: 'TEXT',
            content: parsed.data.content,
        });
        res.status(201).json(source);
    }
    catch (err) {
        console.error('[Sources] Text add error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// POST /brains/:id/sources/youtube
router.post('/youtube', async (req, res) => {
    const { id: brainId } = brainIdSchema.parse(req.params);
    const parsed = youtubeSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Validation error', details: parsed.error.flatten() });
        return;
    }
    try {
        const brain = await assertBrainOwner(brainId, req.user.id);
        if (!brain) {
            res.status(404).json({ error: 'Brain not found' });
            return;
        }
        const source = await prisma_1.prisma.source.create({
            data: { name: parsed.data.name, type: 'YOUTUBE', status: 'PENDING', brainId },
        });
        await queue_1.ingestionQueue.add('ingest', {
            sourceId: source.id,
            brainId,
            type: 'YOUTUBE',
            youtubeUrl: parsed.data.youtubeUrl,
        });
        res.status(201).json(source);
    }
    catch (err) {
        console.error('[Sources] YouTube add error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// DELETE /sources/:id  (mounted separately at /sources)
const deleteSource = async (req, res) => {
    const { id } = sourceIdSchema.parse(req.params);
    try {
        const source = await prisma_1.prisma.source.findFirst({
            where: { id },
            include: { brain: { select: { userId: true } } },
        });
        if (!source || source.brain.userId !== req.user.id) {
            res.status(404).json({ error: 'Source not found' });
            return;
        }
        await prisma_1.prisma.source.delete({ where: { id } });
        res.status(204).send();
    }
    catch (err) {
        console.error('[Sources] Delete error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};
exports.deleteSource = deleteSource;
exports.default = router;
//# sourceMappingURL=sources.js.map