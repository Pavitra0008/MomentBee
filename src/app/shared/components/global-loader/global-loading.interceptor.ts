import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs';
import { isMomentBeeApiUrl } from '../../../core/api-config';
import { GlobalLoadingService, LoadingKind } from './global-loading.service';

export const globalLoadingInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isMomentBeeApiUrl(request.url)) return next(request);
  const path = new URL(request.url).pathname;
  // Background processing polls already belong to the upload activity.
  if (/\/photos\/[^/]+\/status$/.test(path)) return next(request);
  const kind: LoadingKind = path.includes('/downloads/') ? 'download'
    : path.includes('/photos/upload-url') || /\/photos\/[^/]+\/complete$/.test(path) ? 'upload' : request.method === 'GET' ? 'request' : 'save';
  const end = inject(GlobalLoadingService).begin(kind);
  return next(request).pipe(finalize(end));
};
