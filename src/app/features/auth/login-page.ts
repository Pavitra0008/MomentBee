import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ActivatedRoute, Router } from '@angular/router';

interface GoogleIdentityApi {
  accounts: { id: {
    initialize(options: { client_id: string; callback: (response: { credential: string }) => void }): void;
    renderButton(container: HTMLElement, options: { theme: string; size: string; shape: string; width: number }): void;
  } };
}

@Component({ selector: 'app-login-page', imports: [RouterLink], templateUrl: './login-page.html', styleUrl: './auth-pages.scss' })
export class LoginPage implements AfterViewInit, OnDestroy {
  @ViewChild('googleButton') private googleButton!: ElementRef<HTMLElement>;
  protected readonly error = signal('');
  protected readonly loading = signal(false);
  private retryTimer?: number;

  constructor(private readonly auth: AuthService, private readonly route: ActivatedRoute, private readonly router: Router) {}

  ngAfterViewInit(): void { this.initializeGoogleButton(); }
  ngOnDestroy(): void { if (this.retryTimer) window.clearTimeout(this.retryTimer); }

  private initializeGoogleButton(attempt = 0): void {
    const google = (window as Window & { google?: GoogleIdentityApi }).google;
    if (!google?.accounts?.id) {
      if (attempt < 30) this.retryTimer = window.setTimeout(() => this.initializeGoogleButton(attempt + 1), 150);
      else this.error.set('Google sign-in could not load. Check your connection and refresh.');
      return;
    }
    google.accounts.id.initialize({
      client_id: this.auth.googleClientId,
      callback: response => void this.completeGoogleSignIn(response.credential),
    });
    google.accounts.id.renderButton(this.googleButton.nativeElement, { theme: 'outline', size: 'large', shape: 'pill', width: 320 });
  }

  private async completeGoogleSignIn(credential: string): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.signInWithGoogle(credential);
      const requestedUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      const safeReturnUrl = requestedUrl?.startsWith('/') && !requestedUrl.startsWith('//') ? requestedUrl : '/dashboard';
      await this.router.navigateByUrl(safeReturnUrl);
    } catch {
      this.error.set('Sign-in failed. Make sure the API is running and the Google client ID is configured.');
    } finally { this.loading.set(false); }
  }
}
