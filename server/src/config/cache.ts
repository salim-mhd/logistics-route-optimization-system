import Redis from 'ioredis';
import { env } from './env';
import { logger } from './logger';

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

/**
 * Dual-mode cache layer:
 * Uses Redis when REDIS_URL is configured and reachable;
 * transparently falls back to a bounded in-memory TTL store otherwise.
 */
class CacheService {
  private redis: Redis | null = null;
  private redisReady = false;
  private memory = new Map<string, MemoryEntry>();
  private readonly maxMemoryKeys = 2000;
  private hits = 0;
  private misses = 0;

  async connect(): Promise<void> {
    if (!env.REDIS_URL) {
      logger.info('REDIS_URL not configured; using in-memory TTL cache fallback');
      return;
    }

    try {
      const client = new Redis(env.REDIS_URL, {
        maxRetriesPerRequest: 2,
        enableReadyCheck: true,
        lazyConnect: true,
        retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1000)),
      });

      client.on('ready', () => {
        this.redisReady = true;
        logger.info('Redis cache connected');
      });

      client.on('error', (err) => {
        this.redisReady = false;
        logger.warn('Redis unavailable; using in-memory cache fallback', { error: err.message });
      });

      client.on('close', () => {
        this.redisReady = false;
      });

      await client.connect();
      this.redis = client;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.warn('Failed to connect to Redis; falling back to in-memory cache', { error: message });
      this.redis = null;
      this.redisReady = false;
    }
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      if (this.redis && this.redisReady) {
        const raw = await this.redis.get(key);
        if (!raw) {
          this.misses++;
          return null;
        }
        this.hits++;
        return JSON.parse(raw) as T;
      }
    } catch (err) {
      logger.warn('Redis get error; checking memory cache', {
        key,
        error: err instanceof Error ? err.message : String(err),
      });
    }

    const entry = this.memory.get(key);
    if (!entry || entry.expiresAt <= Date.now()) {
      if (entry) this.memory.delete(key);
      this.misses++;
      return null;
    }
    this.hits++;
    return JSON.parse(entry.value) as T;
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    const serialized = JSON.stringify(value);
    try {
      if (this.redis && this.redisReady) {
        await this.redis.set(key, serialized, 'EX', ttlSeconds);
        return;
      }
    } catch (err) {
      logger.warn('Redis set error; writing to memory cache', {
        key,
        error: err instanceof Error ? err.message : String(err),
      });
    }

    if (this.memory.size >= this.maxMemoryKeys) {
      const oldestKey = this.memory.keys().next().value;
      if (oldestKey) this.memory.delete(oldestKey);
    }

    this.memory.set(key, {
      value: serialized,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async invalidatePattern(prefix: string): Promise<void> {
    try {
      if (this.redis && this.redisReady) {
        let cursor = '0';
        do {
          const [nextCursor, keys] = await this.redis.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
          cursor = nextCursor;
          if (keys.length > 0) {
            await this.redis.del(...keys);
          }
        } while (cursor !== '0');
        return;
      }
    } catch (err) {
      logger.warn('Redis invalidatePattern error', {
        prefix,
        error: err instanceof Error ? err.message : String(err),
      });
    }

    for (const key of this.memory.keys()) {
      if (key.startsWith(prefix)) {
        this.memory.delete(key);
      }
    }
  }

  async invalidateAllRoutingCaches(): Promise<void> {
    await Promise.all([
      this.invalidatePattern('optimize:'),
      this.invalidatePattern('top-routes:'),
      this.invalidatePattern('cycles:'),
      this.invalidatePattern('analytics:'),
    ]);
  }

  getStatus() {
    return {
      backend: this.redis && this.redisReady ? 'redis' : 'memory-fallback',
      connected: this.redisReady || true,
      redisConnected: this.redisReady,
      memoryKeys: this.memory.size,
      hits: this.hits,
      misses: this.misses,
    };
  }

  async disconnect(): Promise<void> {
    if (this.redis) {
      await this.redis.quit().catch(() => undefined);
      this.redis = null;
      this.redisReady = false;
    }
    this.memory.clear();
  }
}

export const cacheService = new CacheService();
