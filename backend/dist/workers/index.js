"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const ingestionWorker_1 = require("./ingestionWorker");
console.log('[Worker] Starting TooBrain ingestion worker...');
const worker = (0, ingestionWorker_1.createWorker)();
process.on('SIGTERM', async () => {
    console.log('[Worker] Shutting down...');
    await worker.close();
    process.exit(0);
});
process.on('SIGINT', async () => {
    console.log('[Worker] Shutting down...');
    await worker.close();
    process.exit(0);
});
//# sourceMappingURL=index.js.map