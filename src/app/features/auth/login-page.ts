import { LocalAuthForm } from './local-auth-form';
import { inject } from '@angular/core';
import { GlobalLoadingService } from '../../shared/components/global-loader/global-loading.service';
import { AfterViewInit, Component, ElementRef, HostListener, OnDestroy, ViewChild, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Router } from '@angular/router';

interface GoogleIdentityApi {
  accounts: { id: {
    initialize(options: { client_id: string; callback: (response: { credential: string }) => void }): void;
    renderButton(container: HTMLElement, options: { theme: string; size: string; shape: string; width: number }): void;
  } };
}

@Component({ selector: 'app-login-page', imports: [RouterLink, LocalAuthForm], templateUrl: './login-page.html', styleUrl: './auth-pages.scss' })
export class LoginPage implements AfterViewInit, OnDestroy {
  private readonly globalLoading = inject(GlobalLoadingService);
  private endGoogleInitialization?: () => void;
  private endGoogleVerification?: () => void;
  @ViewChild('page') private page!: ElementRef<HTMLElement>;
  @ViewChild('landing') private landing!: ElementRef<HTMLElement>;
  @ViewChild('bee') private bee!: ElementRef<HTMLElement>;
  protected readonly eyeTransform = signal('translate(0 0)');
  private resizeObserver?: ResizeObserver;
  private mobileFlights: Animation[] = [];
  private flightSize = '';
  @ViewChild('googleButton') private googleButton!: ElementRef<HTMLElement>;
  protected readonly error = signal('');
  protected readonly loading = signal(false);
  private retryTimer?: number;

  constructor(private readonly auth: AuthService, private readonly router: Router) {}

  ngAfterViewInit(): void {
    this.positionBee();
    this.resizeObserver = new ResizeObserver(() => this.positionBee());
    this.resizeObserver.observe(this.page.nativeElement);
    void document.fonts.ready.then(() => this.positionBee());
    this.endGoogleInitialization = this.globalLoading.begin('signin');
    this.initializeGoogleButton();
  }

  private positionBee(): void {
    const page = this.page.nativeElement.getBoundingClientRect();
    const mobile = window.matchMedia('(max-width: 759px)').matches;
    const aside = mobile ? this.landing.nativeElement.closest('.auth-aside')!.getBoundingClientRect() : page;
    const target = this.landing.nativeElement.getBoundingClientRect();
    const bee = this.bee.nativeElement;
    // Mobile browser toolbars can resize the viewport while scrolling.
    // Keep the existing flight when the banner width has not changed.
    const mobileSize = `mobile:${Math.round(aside.width)}`;
    if (mobile && this.flightSize === mobileSize) return;
    this.page.nativeElement.style.setProperty('--flight-w', `${aside.width}px`);
    this.page.nativeElement.style.setProperty('--flight-h', `${aside.height}px`);
    this.page.nativeElement.style.setProperty('--land-x', `${target.left - aside.left + target.width / 2 - bee.offsetWidth / 2}px`);
    this.page.nativeElement.style.setProperty('--land-y', `${target.top - aside.top - bee.offsetHeight * .72}px`);

    // Cubic curves keep velocity continuous through each turn.
    const w = aside.width, h = aside.height;
    const x = target.left - aside.left + target.width / 2;
    const y = target.top - aside.top - bee.offsetHeight * .22;
    const paths = [
      `M ${w*.9} ${h*.16} C ${w*.65} ${h*.02}, ${w*.15} ${h*.16}, ${w*.22} ${h*.48} S ${w*.7} ${h*.75}, ${w*.61} ${h*.42} S ${x+50} ${y-35}, ${x} ${y}`,
      `M ${w*.8} ${h*.2} C ${w*.4} ${h*.05}, ${w*.1} ${h*.35}, ${w*.35} ${h*.55} S ${w*.2} ${h*.8}, -60 ${h*.55}`,
      `M -50 ${h*.65} C ${w*.2} ${h*.9}, ${w*.35} ${h*.1}, ${w*.65} ${h*.35} S ${w*.8} ${h*.7}, ${w+60} ${h*.4}`,
      `M ${w*.4} ${h*.9} C ${w*.8} ${h*.7}, ${w*.7} ${h*.3}, ${w*.3} ${h*.32} S ${w*.15} ${h*.1}, ${w*.35} -60`,
      `M ${w*.9} ${h*.2} C ${w*.5} ${h*.05}, ${w*.1} ${h*.4}, ${w*.4} ${h*.65} S ${w*.6} ${h*.9}, ${w*.55} ${h+60}`,
      `M ${w*.08} ${h*.2} C ${w*.35} ${h*.05}, ${w*.8} ${h*.2}, ${w*.65} ${h*.55} S ${w*.55} ${h*.4}, ${w+60} -50`
    ];
    const bees = this.page.nativeElement.querySelectorAll<HTMLElement>('.login-bee');
    const size = mobile ? mobileSize : `desktop:${w}:${h}:${x}:${y}`;
    if (size === this.flightSize) return;
    this.flightSize = size;
    const elapsed = this.mobileFlights[0]?.currentTime ?? 0;
    this.mobileFlights.forEach(flight => flight.cancel());
    this.mobileFlights = [];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    bees.forEach((item, index) => {
      item.style.removeProperty('offset-path');
      item.classList.toggle('mobile-flight', mobile);
      if (!mobile || reduced || typeof item.animate !== 'function') {
        if (!mobile && !reduced) item.style.setProperty('offset-path', `path("${paths[index]}")`);
        return;
      }
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', paths[index]);
      const length = path.getTotalLength();
      const frames = Array.from({ length: 81 }, (_, step) => {
        const point = path.getPointAtLength(length * step / 80);
        return {
          transform: `translate(${point.x - item.offsetWidth / 2}px, ${point.y - item.offsetHeight / 2}px)`,
          opacity: step === 0 ? 0 : index > 0 && step > 74 ? (80 - step) / 6 : 1,
          offset: step / 80
        };
      });
      const flight = item.animate(frames, { duration: 5000, easing: 'cubic-bezier(.35,.05,.25,1)', fill: 'both' });
      flight.currentTime = elapsed;
      this.mobileFlights.push(flight);
    });
  }

  @HostListener('document:pointermove', ['$event'])
  protected followPointer(event: PointerEvent): void {
    if (event.pointerType === 'touch' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = this.bee.nativeElement.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width * .7);
    const dy = event.clientY - (rect.top + rect.height * .54);
    const distance = Math.hypot(dx, dy) || 1;
    this.eyeTransform.set(`translate(${(dx / distance * 2).toFixed(2)} ${(dy / distance * 2).toFixed(2)})`);
  }
  ngOnDestroy(): void { this.endGoogleInitialization?.(); this.endGoogleVerification?.(); this.mobileFlights.forEach(flight => flight.cancel()); this.resizeObserver?.disconnect(); if (this.retryTimer) window.clearTimeout(this.retryTimer); }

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
      callback: response => void this.completeGoogleSignIn(response.credential),
    });
      google.accounts.id.renderButton(this.googleButton.nativeElement, { theme: 'outline', size: 'large', shape: 'pill', width: this.googleButtonWidth() });
    } catch {
      this.error.set('Google sign-in could not load. Please refresh and try again.');
    } finally { this.endGoogleInitialization?.(); }
  }

  private async completeGoogleSignIn(credential: string): Promise<void> {
    if (this.loading()) return;
    this.endGoogleVerification = this.globalLoading.begin('signin');
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.signInWithGoogle(credential);
      await this.router.navigateByUrl('/dashboard', { replaceUrl: true });
    } catch {
      this.error.set('Sign-in failed. Make sure the API is running and the Google client ID is configured.');
    } finally { this.endGoogleVerification?.(); this.loading.set(false); }
  }
}
