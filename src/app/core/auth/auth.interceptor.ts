import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const token = sessionStorage.getItem('momentbee.accessToken');
  const isMomentBeeApi = request.url.startsWith('https://localhost:7001/');
  return next(token && isMomentBeeApi ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request);
};
