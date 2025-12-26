export interface VerificationRequest {
  bvn?: string;
  nin?: string;
  firstName: string;
  lastName: string;
  dob: string;
}

export interface VerificationResponse {
  success: boolean;
  provider: string;
  entityHash: string;
  status: 'VERIFIED' | 'FAILED' | 'REJECTED' | 'ERROR' | 'PENDING';
  message: string;
  transactionId?: string; // The ID from the upstream provider
}

export abstract class BaseProvider {
  abstract name: string;
  abstract verify(req: VerificationRequest): Promise<VerificationResponse>;
}
