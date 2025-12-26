import { createHash } from 'crypto';

export class PrivacyVault {
  private static readonly GLOBAL_SALT = process.env.GATEKEEPER_SALT || 'dev_salt_unsecure';

  /**
   * Generates a stable, privacy-preserving hash for an identity marker.
   * This allows cross-app fraud detection without storing PII.
   */
  static hashEntity(identifier: string): string {
    return createHash('sha256')
      .update(`${identifier}${this.GLOBAL_SALT}`)
      .digest('hex');
  }

  /**
   * Redacts sensitive data from logs.
   */
  static redact(data: any): any {
    const redacted = { ...data };
    if (redacted.bvn) redacted.bvn = '***REDACTED***';
    if (redacted.nin) redacted.nin = '***REDACTED***';
    return redacted;
  }
}
