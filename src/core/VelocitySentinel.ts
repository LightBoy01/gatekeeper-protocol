import { Redis } from '@upstash/redis';

export class VelocitySentinel {
  private redis: Redis;
  private readonly WINDOW_SECONDS = 3600; // 1 Hour window
  private readonly MAX_REQUESTS = 5;      // Max 5 verifications per hour per entity

  constructor() {
    this.redis = Redis.fromEnv();
  }

  /**
   * Checks if an entity is exceeding the fraud velocity threshold.
   * Returns true if the request should be BLOCKED.
   */
  async isFraudulent(entityHash: string): Promise<boolean> {
    const key = `velocity:${entityHash}`;
    const count = await this.redis.incr(key);
    
    if (count === 1) {
      await this.redis.expire(key, this.WINDOW_SECONDS);
    }

    if (count > this.MAX_REQUESTS) {
      console.warn(`[VelocitySentinel] FRAUD ALERT: Entity ${entityHash.slice(0, 8)} exceeded threshold.`);
      return true;
    }

    return false;
  }
}
