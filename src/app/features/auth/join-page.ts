import { LocalAuthForm } from './local-auth-form';
import { inject } from '@angular/core';
import { GlobalLoadingService } from '../../shared/components/global-loader/global-loading.service';
import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

interface GoogleIdentityApi {
  accounts: { id: {
    initialize(options: { client_id: string; callback: (response: { credential: string }) => void }): void;
    renderButton(container: HTMLElement, options: { theme: string; size: string; shape: string; width: number }): void;
  } };
}

@Component({ selector: 'app-join-page', imports: [RouterLink, LocalAuthForm], templateUrl: './join-page.html', styleUrl: './auth-pages.scss' })
export class JoinPage implements AfterViewInit, OnDestroy {
  private readonly globalLoading = inject(GlobalLoadingService);
  private endGoogleInitialization?: () => void;
  private endGoogleVerification?: () => void;
  @ViewChild('googleButton') private googleButton!: ElementRef<HTMLElement>;
  protected readonly error = signal('');
  protected readonly loading = signal(false);
  private retryTimer?: number;

  constructor(private readonly auth: AuthService, private readonly router: Router) {}

  ngAfterViewInit(): void { this.endGoogleInitialization = this.globalLoading.begin('signin'); this.initializeGoogleButton(); }
  ngOnDestroy(): void { this.endGoogleInitialization?.(); this.endGoogleVerification?.(); if (this.retryTimer !== undefined) window.clearTimeout(this.retryTimer); }

  private googleButtonWidth(): number {
    const container = this.googleButton.nativeElement.parentElement!;
    const style = getComputedStyle(container);
    return Math.max(200, Math.min(320, Math.floor(container.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight))));
  }
  private initializeGoogleButton(attempt = 0): void {
    const google = (window as Window & { google?: GoogleIdentityApi }).google;
    if (!google?.accounts?.id) {
      if (attempt < 30) this.retryTimer = window.setTimeout(() => this.initializeGoogleButton(attempt + 1), 150);
      else { this.endGoogleInitialization?.(); this.error.set('Google sign-in could not load. Check your connection and refresh.'); }
      return;
    }
    try {
      google.accounts.id.initialize({
      client_id: this.auth.googleClientId,
      callback: response => void this.createAccount(response.credential),
    });
      google.accounts.id.renderButton(this.googleButton.nativeElement, { theme: 'outline', size: 'large', shape: 'pill', width: this.googleButtonWidth() });
    } catch {
      this.error.set('Google sign-in could not load. Please refresh and try again.');
    } finally { this.endGoogleInitialization?.(); }
  }

  private async createAccount(credential: string): Promise<void> {
    if (this.loading()) return;
    this.endGoogleVerification = this.globalLoading.begin('signin');
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.signInWithGoogle(credential);
      await this.router.navigateByUrl('/dashboard', { replaceUrl: true });
    } catch {
      this.error.set('Account setup failed. Please try again or check that the API is available.');
    } finally { this.endGoogleVerification?.(); this.loading.set(false); }
  }
}
