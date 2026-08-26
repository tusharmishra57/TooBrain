import IORedis from 'ioredis';

const url = process.env.REDIS_URL || 'redis://localhost:6379';
console.log('[Redis] Connecting to:', url.replace(/:[^:@]*@/, ':***@')); // Hide password

export const redis = new IORedis(url, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  tls: url.startsWith('rediss') ? { rejectUnauthorized: false } : undefined,
});

redis.on('connect', () => console.log('[Redis] Connected'));
redis.on('error', (err) => console.error('[Redis] Full Error:', err));
