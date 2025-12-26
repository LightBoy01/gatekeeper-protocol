import { BaseProvider, VerificationRequest, VerificationResponse } from '../providers/ProviderInterface';
import { CircuitBreaker } from './CircuitBreaker';
import { PrivacyVault } from './PrivacyVault';
import { VelocitySentinel } from './VelocitySentinel';
import { WebhookProxy } from './WebhookProxy';

export class RouterEngine {
  private providers: BaseProvider[];
  private breaker: CircuitBreaker;
  private sentinel: VelocitySentinel;
  private proxy: WebhookProxy;

  constructor(providers: BaseProvider[]) {
    this.providers = providers;
    this.breaker = new CircuitBreaker();
    this.sentinel = new VelocitySentinel();
    this.proxy = new WebhookProxy();
  }

  async route(req: VerificationRequest, clientContext?: { webhookUrl: string, clientId: string }): Promise<VerificationResponse> {
    // 1. Privacy First: Hash the ID
    const primaryId = req.bvn || req.nin || `${req.firstName}${req.lastName}${req.dob}`;
    const entityHash = PrivacyVault.hashEntity(primaryId);

    // 2. Oracle Logic: Check for Velocity Fraud
    const isFraud = await this.sentinel.isFraudulent(entityHash);
    if (isFraud) {
      return {
        success: false,
        provider: 'NONE',
        entityHash,
        status: 'REJECTED',
        message: 'Security Alert: Velocity limit exceeded. High risk of Identity Farming.'
      };
    }

    // 3. Routing Logic: Failover with Circuit Breaker
    for (const provider of this.providers) {
      if (await this.breaker.isOpen(provider.name)) {
        continue;
      }

      try {
        const result = await provider.verify(req);
        
        // Handle Asynchronous Pending State
        if (result.status === 'PENDING' && clientContext && result.transactionId) {
          await this.proxy.registerPending(result.transactionId, {
            clientId: clientContext.clientId,
            clientWebhookUrl: clientContext.webhookUrl,
            entityHash,
            providerName: provider.name
          });
          return { ...result, entityHash };
        }

        if (result.status === 'VERIFIED') {
          await this.breaker.recordSuccess(provider.name);
          return { ...result, entityHash };
        }
        
        if (result.status === 'FAILED') {
          return { ...result, entityHash };
        }

      } catch (error) {
        await this.breaker.recordFailure(provider.name);
      }
    }

    return {
      success: false,
      provider: 'ALL',
      entityHash,
      status: 'ERROR',
      message: 'Critical: All identity providers are currently unavailable.'
    };
  }
}
