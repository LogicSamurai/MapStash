import Redis from 'ioredis';

/**
 * Enterprise-grade caching service with Redis
 */
export class CacheService {
  private client: Redis | null = null;
  private isConnected = false;
  private localCache: Map<string, { value: any; expiry: number }> = new Map();

  /**
   * Initialize Redis connection
   */
  async connect(): Promise<void> {
    if (this.isConnected) return;

    try {
      const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

      this.client = new Redis(redisUrl, {
        maxRetriesPerRequest: 3,
        retryStrategy: (retries) => {
          if (retries > 10) {
            console.error('[Cache] Redis reconnection failed after 10 attempts');
            return null;
          }
          return retries * 100; // Exponential backoff
        },
      });

      this.client.on('error', (err: Error) => {
        console.error('[Cache] Redis Error:', err);
        this.isConnected = false;
      });
      this.client.on('connect', () => {
        console.log('[Cache] Redis connected');
        this.isConnected = true;
      });

      // ioredis connects automatically, but wait for connection
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Redis connection timeout')), 5000);
        this.client!.once('connect', () => {
          clearTimeout(timeout);
          resolve(undefined);
        });
      });
    } catch (error) {
      console.warn('[Cache] Redis connection failed, falling back to local cache');
      this.isConnected = false;
    }
  }

  /**
   * Get value from cache
   */
  async get(key: string): Promise<any | null> {
    // Try Redis first
    if (this.isConnected && this.client) {
      try {
        const value = await this.client.get(key);
        if (value) return JSON.parse(value);
      } catch (error) {
        console.error('[Cache] Redis get error:', error);
      }
    }

    // Fallback to local cache
    const item = this.localCache.get(key);
    if (item) {
      if (item.expiry > Date.now()) {
        return item.value;
      }
      this.localCache.delete(key);
    }

    return null;
  }

  /**
   * Set value in cache
   */
  async set(key: string, value: any, ttlSeconds: number = 3600): Promise<void> {
    const serialized = JSON.stringify(value);
    const expiry = Date.now() + ttlSeconds * 1000;

    // Try Redis first
    if (this.isConnected && this.client) {
      try {
        await this.client.setex(key, ttlSeconds, serialized);
        return;
      } catch (error) {
        console.error('[Cache] Redis set error:', error);
      }
    }

    // Fallback to local cache
    this.localCache.set(key, { value, expiry });
  }

  /**
   * Delete value from cache
   */
  async del(key: string): Promise<void> {
    if (this.isConnected && this.client) {
      try {
        await this.client.del(key);
      } catch (error) {
        console.error('[Cache] Redis del error:', error);
      }
    }

    this.localCache.delete(key);
  }

  /**
   * Clear all cache
   */
  async clear(): Promise<void> {
    if (this.isConnected && this.client) {
      try {
        await this.client.flushall();
      } catch (error) {
        console.error('[Cache] Redis clear error:', error);
      }
    }

    this.localCache.clear();
  }

  /**
   * Get or set pattern (cache-aside)
   */
  async getOrSet(
    key: string,
    factory: () => Promise<any>,
    ttlSeconds: number = 3600
  ): Promise<any> {
    const cached = await this.get(key);
    if (cached !== null) return cached;

    const value = await factory();
    await this.set(key, value, ttlSeconds);
    return value;
  }

  /**
   * Invalidate cache by pattern
   */
  async invalidatePattern(pattern: string): Promise<void> {
    if (this.isConnected && this.client) {
      try {
        const keys = await this.client.keys(pattern);
        if (keys.length > 0) {
          await this.client.del(keys);
        }
        return;
      } catch (error) {
        console.error('[Cache] Redis invalidate error:', error);
      }
    }

    // Local cache pattern matching
    for (const key of this.localCache.keys()) {
      if (this.matchPattern(key, pattern)) {
        this.localCache.delete(key);
      }
    }
  }

  private matchPattern(key: string, pattern: string): boolean {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
    return regex.test(key);
  }

  /**
   * Cache statistics
   */
  async getStats(): Promise<{
    type: 'redis' | 'local';
    size: number;
    isConnected: boolean;
  }> {
    return {
      type: this.isConnected ? 'redis' : 'local',
      size: this.isConnected ? 0 : this.localCache.size,
      isConnected: this.isConnected,
    };
  }
}

// Singleton instance
let cacheInstance: CacheService | null = null;

export function getCacheService(): CacheService {
  if (!cacheInstance) {
    cacheInstance = new CacheService();
    // Auto-connect in server environment
    if (typeof window === 'undefined') {
      cacheInstance.connect().catch(console.error);
    }
  }
  return cacheInstance;
}
