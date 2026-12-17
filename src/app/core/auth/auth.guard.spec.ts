import { TestBed } from '@angular/core/testing';
import { Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { accountCreationGuard, authGuard, signedInRedirectGuard } from './auth.guard';

describe('authentication navigation', () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/dashboard/events/new' } as RouterStateSnapshot;

  function setup(signedIn: boolean) {
    const createUrlTree = vi.fn((path: string[]) => ({ path }));
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isAuthenticated: signedIn } },
        { provide: Router, useValue: { createUrlTree } },
      ],
    });
    return createUrlTree;
  }

  it('sends signed-in visitors away from public entry pages', () => {
    const createUrlTree = setup(true);
    TestBed.runInInjectionContext(() => signedInRedirectGuard(route, state));
    expect(createUrlTree).toHaveBeenCalledWith(['/dashboard']);
    TestBed.runInInjectionContext(() => accountCreationGuard(route, state));
    expect(createUrlTree).toHaveBeenLastCalledWith(['/dashboard']);
  });

  it('keeps public entry pages available to signed-out visitors', () => {
    setup(false);
    expect(TestBed.runInInjectionContext(() => signedInRedirectGuard(route, state))).toBe(true);
    expect(TestBed.runInInjectionContext(() => accountCreationGuard(route, state))).toBe(true);
  });

  it('still protects the dashboard from signed-out visitors', () => {
    const createUrlTree = setup(false);
    TestBed.runInInjectionContext(() => authGuard(route, state));
    expect(createUrlTree).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: state.url } });
  });
});
