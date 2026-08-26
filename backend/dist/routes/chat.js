"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const zod_1 = require("zod");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../middleware/auth");
const ragService_1 = require("../services/ragService");
const router = (0, express_1.Router)({ mergeParams: true });
router.use(auth_1.authMiddleware);
const chatLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000,
    max: 20,
    message: { error: 'Too many chat requests. Please wait a minute.' },
    keyGenerator: (req) => req.user?.id ?? req.ip ?? 'unknown',
    standardHeaders: true,
    legacyHeaders: false,
});
const chatSchema = zod_1.z.object({
    question: zod_1.z.string().min(1).max(2000),
});
const brainIdSchema = zod_1.z.object({ id: zod_1.z.string().min(1) });
// POST /brains/:id/chat
router.post('/', chatLimiter, async (req, res) => {
    const { id: brainId } = brainIdSchema.parse(req.params);
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Validation error', details: parsed.error.flatten() });
        return;
    }
    try {
        const brain = await prisma_1.prisma.brain.findFirst({
            where: { id: brainId, userId: req.user.id },
        });
        if (!brain) {
            res.status(404).json({ error: 'Brain not found' });
            return;
        }
        const answer = await (0, ragService_1.ragService)(brainId, parsed.data.question);
        res.json({ answer });
    }
    catch (err) {
        console.error('[Chat] RAG error:', err);
        res.status(500).json({ error: 'Failed to generate answer. Please try again.' });
    }
});
exports.default = router;
//# sourceMappingURL=chat.js.map