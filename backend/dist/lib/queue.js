"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ingestionQueue = void 0;
const bullmq_1 = require("bullmq");
const redis_1 = require("./redis");
exports.ingestionQueue = new bullmq_1.Queue('ingestion', {
    connection: redis_1.redis,
    defaultJobOptions: {
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 2000,
        },
        removeOnComplete: 100,
        removeOnFail: 200,
    },
});
//# sourceMappingURL=queue.js.map