"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.use(auth_1.authMiddleware);
const brainSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).max(100),
    description: zod_1.z.string().max(500).optional(),
});
const brainIdSchema = zod_1.z.object({ id: zod_1.z.string().cuid() });
// GET /brains
router.get('/', async (req, res) => {
    try {
        const brains = await prisma_1.prisma.brain.findMany({
            where: { userId: req.user.id },
            include: { _count: { select: { sources: true } } },
            orderBy: { createdAt: 'desc' },
        });
        res.json(brains);
    }
    catch (err) {
        console.error('[Brains] List error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// POST /brains
router.post('/', async (req, res) => {
    const parsed = brainSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Validation error', details: parsed.error.flatten() });
        return;
    }
    try {
        const brain = await prisma_1.prisma.brain.create({
            data: {
                name: parsed.data.name,
                description: parsed.data.description,
                userId: req.user.id,
            },
        });
        res.status(201).json(brain);
    }
    catch (err) {
        console.error('[Brains] Create error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// GET /brains/:id
router.get('/:id', async (req, res) => {
    const parsed = brainIdSchema.safeParse(req.params);
    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid brain ID' });
        return;
    }
    try {
        const brain = await prisma_1.prisma.brain.findFirst({
            where: { id: parsed.data.id, userId: req.user.id },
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
    }
    catch (err) {
        console.error('[Brains] Get error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});
// DELETE /brains/:id
router.delete('/:id', async (req, res) => {
    const parsed = brainIdSchema.safeParse(req.params);
    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid brain ID' });
        return;
    }
    try {
        const brain = await prisma_1.prisma.brain.findFirst({
            where: { id: parsed.data.id, userId: req.user.id },
        });
        if (!brain) {
            res.status(404).json({ error: 'Brain not found' });
            return;
        }
        await prisma_1.prisma.brain.delete({ where: { id: brain.id } });
        res.status(204).send();
    }
    catch (err) {
        console.error('[Brains] Delete error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});
exports.default = router;
//# sourceMappingURL=brains.js.map