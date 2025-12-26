import { Redis } from '@upstash/redis';
import { VerificationResponse } from '../providers/ProviderInterface';

interface WebhookContext {
  clientId: string;
  clientWebhookUrl: string;
  entityHash: string;
  providerName: string;
}

export class WebhookProxy {
  private redis: Redis;

  constructor() {
    this.redis = Redis.fromEnv();
  }

  /**
   * Registers a pending transaction so we know where to send the result later.
   */
  async registerPending(providerTxId: string, context: WebhookContext): Promise<void> {
    const key = `pending_tx:${context.providerName}:${providerTxId}`;
    // Store for 24 hours
    await this.redis.set(key, JSON.stringify(context), { ex: 86400 });
    console.log(`[WebhookProxy] Registered pending tx: ${providerTxId} for ${context.providerName}`);
  }

  /**
   * Handles an incoming webhook from a provider.
   * 1. Looks up the original client context.
   * 2. Normalizes the provider-specific payload.
   * 3. Forwards it to the client.
   */
  async handleIncoming(providerName: string, providerTxId: string, rawPayload: any): Promise<void> {
    const key = `pending_tx:${providerName}:${providerTxId}`;
    const contextStr = await this.redis.get<string>(key);

    if (!contextStr) {
      console.warn(`[WebhookProxy] Received webhook for unknown/expired tx: ${providerTxId}`);
      return;
    }

    const context: WebhookContext = typeof contextStr === 'string' ? JSON.parse(contextStr) : contextStr;

    // TODO: Implement provider-specific normalization logic here
    const normalizedResponse: VerificationResponse = {
      success: rawPayload.status === 'success',
      provider: providerName,
      entityHash: context.entityHash,
      status: rawPayload.status === 'success' ? 'VERIFIED' : 'FAILED',
      message: rawPayload.message || 'Asynchronous verification completed.',
      transactionId: providerTxId
    };

    console.log(`[WebhookProxy] Forwarding result for ${context.entityHash.slice(0, 8)} to ${context.clientWebhookUrl}`);
    
    // Forward to client (Simulation)
    await fetch(context.clientWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Gatekeeper-Signature': '...' },
      body: JSON.stringify(normalizedResponse)
    });

    // Cleanup
    await this.redis.del(key);
  }
}
