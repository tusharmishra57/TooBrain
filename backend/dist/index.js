"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const auth_1 = require("./middleware/auth");
const auth_2 = __importDefault(require("./routes/auth"));
const brains_1 = __importDefault(require("./routes/brains"));
const sources_1 = __importDefault(require("./routes/sources"));
const chat_1 = __importDefault(require("./routes/chat"));
const sources_2 = require("./routes/sources");
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3000;
// Middleware
app.use((0, cors_1.default)({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use(express_1.default.json({ limit: '1mb' }));
app.use(express_1.default.urlencoded({ extended: true }));
// Health check
app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'TooBrain API' }));
// Routes
app.use('/auth', auth_2.default);
app.use('/brains', brains_1.default);
app.use('/brains/:id/sources', sources_1.default);
app.use('/brains/:id/chat', chat_1.default);
// DELETE /sources/:id (standalone)
app.delete('/sources/:id', auth_1.authMiddleware, sources_2.deleteSource);
// 404 handler
app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found' });
});
// Global error handler
app.use((err, _req, res, _next) => {
    console.error('[Server] Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
});
app.listen(PORT, () => {
    console.log(`[Server] TooBrain API running on http://localhost:${PORT}`);
});
exports.default = app;
//# sourceMappingURL=index.js.map