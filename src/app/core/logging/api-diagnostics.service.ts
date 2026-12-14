import { Injectable, signal } from '@angular/core';

export interface ApiFailureDiagnostic {
  requestId: string;
  method: string;
  endpoint: string;
  status: number;
  occurredAt: string;
}

@Injectable({ providedIn: 'root' })
export class ApiDiagnosticsService {
  readonly lastFailure = signal<ApiFailureDiagnostic | null>(null);

  requestStarted(): void { this.lastFailure.set(null); }

  requestFailed(diagnostic: ApiFailureDiagnostic): void { this.lastFailure.set(diagnostic); }
}
