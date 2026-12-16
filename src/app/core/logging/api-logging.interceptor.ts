import { isDevMode } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { ApiDiagnosticsService } from './api-diagnostics.service';
import { isMomentBeeApiUrl } from '../api-config';

export const apiLoggingInterceptor: HttpInterceptorFn = (request, next) => {
  // Signed R2 URLs are external storage requests, not API calls. Adding the
  // correlation header forces an extra CORS preflight that the bucket rejects.
  if (!isMomentBeeApiUrl(request.url)) return next(request);

  const diagnostics = inject(ApiDiagnosticsService);
  const requestId = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `mb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const endpoint = safeEndpoint(request.url);
  const startedAt = performance.now();
  diagnostics.requestStarted();

  if (isDevMode()) console.debug('[MomentBee API] request', { requestId, method: request.method, endpoint });

  return next(request.clone({ setHeaders: { 'X-Correlation-ID': requestId } })).pipe(
    tap({
      next: (event: HttpEvent<unknown>) => {
        if (!(event instanceof HttpResponse)) return;
        const durationMs = Math.round(performance.now() - startedAt);
        if (isDevMode()) console.info('[MomentBee API] response', { requestId, method: request.method, endpoint, status: event.status, durationMs });
      },
      error: (error: unknown) => {
        const durationMs = Math.round(performance.now() - startedAt);
        const status = error instanceof HttpErrorResponse ? error.status : 0;
        const occurredAt = new Date().toISOString();
        console.error('[MomentBee API] request failed', { requestId, method: request.method, endpoint, status, durationMs });
        diagnostics.requestFailed({ requestId, method: request.method, endpoint, status, occurredAt });
      },
    }),
  );
};

function safeEndpoint(url: string): string {
  const path = new URL(url, 'https://momentbee.local').pathname;
  return path.replace(/(\/api\/gallery)(?:\/.*)?/i, '$1/[redacted]');
}
