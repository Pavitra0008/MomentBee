import { Component, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { GlobalLoadingService } from '../../shared/components/global-loader/global-loading.service';

@Component({
  selector: 'app-local-auth-form',
  templateUrl: './local-auth-form.html',
  styleUrl: './local-auth-form.scss',
})
export class LocalAuthForm {
  readonly mode = input.required<'login' | 'register'>();
  protected readonly busy = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly error = signal('');

  constructor(private readonly auth: AuthService, private readonly router: Router,
    private readonly route: ActivatedRoute, private readonly loading: GlobalLoadingService) {}

  protected async submitForm(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const userId = String(data.get('userId') ?? '');
    const password = String(data.get('password') ?? '');
    const displayName = String(data.get('displayName') ?? '');
    if (this.busy()) return;
    const id = userId.trim();
    const registering = this.mode() === 'register';
    if (!/^[A-Za-z0-9._-]{3,32}$/.test(id) || (registering && (!displayName.trim() || password.length < 12 || !password.trim()))) {
      this.error.set('Enter a valid user ID and, for a new account, a name and password of at least 12 characters.');
      return;
    }
    this.error.set('');
    this.busy.set(true);
    const end = this.loading.begin('signin');
    try {
      if (registering) await this.auth.register(displayName.trim(), id, password);
      else await this.auth.signInWithPassword(id, password);
      const target = this.route.snapshot.queryParamMap.get('returnUrl');
      await this.router.navigateByUrl(target && target.startsWith('/') && !target.startsWith('//') && !target.includes('\\')
        ? target : '/dashboard', { replaceUrl: true });
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      this.error.set(status === 409 ? 'That user ID is already in use. Choose another.'
        : status === 429 ? 'Too many attempts. Please wait a minute and try again.'
        : status === 401 ? 'Invalid user ID or password.'
        : status === 400 ? 'Check your account details and try again.'
        : 'Could not connect to the account service. Please try again.');
    } finally { end(); this.busy.set(false); }
  }
}
