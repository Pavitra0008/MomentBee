import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

interface GoogleIdentityApi {
  accounts: { id: {
    initialize(options: { client_id: string; callback: (response: { credential: string }) => void }): void;
    renderButton(container: HTMLElement, options: { theme: string; size: string; shape: string; width: number }): void;
  } };
}

@Component({ selector: 'app-join-page', imports: [RouterLink], templateUrl: './join-page.html', styleUrl: './auth-pages.scss' })
export class JoinPage implements AfterViewInit, OnDestroy {
  @ViewChild('googleButton') private googleButton!: ElementRef<HTMLElement>;
  protected readonly error = signal('');
  protected readonly loading = signal(false);
  private retryTimer?: number;

  constructor(private readonly auth: AuthService, private readonly router: Router) {}

  ngAfterViewInit(): void { this.initializeGoogleButton(); }
  ngOnDestroy(): void { if (this.retryTimer !== undefined) window.clearTimeout(this.retryTimer); }

  private initializeGoogleButton(attempt = 0): void {
    const google = (window as Window & { google?: GoogleIdentityApi }).google;
    if (!google?.accounts?.id) {
      if (attempt < 30) this.retryTimer = window.setTimeout(() => this.initializeGoogleButton(attempt + 1), 150);
      else this.error.set('Google sign-in could not load. Check your connection and refresh.');
      return;
    }
    google.accounts.id.initialize({
      client_id: this.auth.googleClientId,
      callback: response => void this.createAccount(response.credential),
    });
    google.accounts.id.renderButton(this.googleButton.nativeElement, { theme: 'outline', size: 'large', shape: 'pill', width: 320 });
  }

  private async createAccount(credential: string): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.signInWithGoogle(credential);
      await this.router.navigateByUrl('/dashboard', { replaceUrl: true });
    } catch {
      this.error.set('Account setup failed. Please try again or check that the API is available.');
    } finally { this.loading.set(false); }
  }
}
