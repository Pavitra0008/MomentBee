import { HttpInterceptorFn } from '@angular/common/http';
import { isMomentBeeApiUrl } from '../api-config';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const token = sessionStorage.getItem('momentbee.accessToken');
  const isMomentBeeApi = isMomentBeeApiUrl(request.url);
  return next(token && isMomentBeeApi ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request);
};
