import { Redis } from '@upstash/redis';

interface BreakerConfig {
  failureThreshold: number; // Number of failures before tripping
  cooldownPeriod: number;   // Time in seconds to wait before retrying
}

export class CircuitBreaker {
  private redis: Redis;
  private config: BreakerConfig = { failureThreshold: 3, cooldownPeriod: 60 };

  constructor() {
    // Note: In production, credentials come from env vars
    this.redis = Redis.fromEnv();
  }

  async isOpen(providerName: string): Promise<boolean> {
    const status = await this.redis.get(`breaker:${providerName}:status`);
    return status === 'OPEN';
  }

  async recordFailure(providerName: string): Promise<void> {
    const key = `breaker:${providerName}:failures`;
    const failures = await this.redis.incr(key);
    
    if (failures >= this.config.failureThreshold) {
      await this.redis.set(`breaker:${providerName}:status`, 'OPEN', { ex: this.config.cooldownPeriod });
      console.log(`[CircuitBreaker] TRIP: ${providerName} is now OPEN (Disabled)`);
    }
  }

  async recordSuccess(providerName: string): Promise<void> {
    await this.redis.del(`breaker:${providerName}:failures`);
    await this.redis.set(`breaker:${providerName}:status`, 'CLOSED');
  }
}
