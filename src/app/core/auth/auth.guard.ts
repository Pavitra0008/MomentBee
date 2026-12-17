import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.isAuthenticated) return true;
  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const accountCreationGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (!auth.isAuthenticated) return true;
  return inject(Router).createUrlTree(['/dashboard']);
};

export const signedInRedirectGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated ? inject(Router).createUrlTree(['/dashboard']) : true;
};