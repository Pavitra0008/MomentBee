import { Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SiteFooter } from '../site-footer/site-footer';
import { SiteHeader } from '../site-header/site-header';

@Component({
  selector: 'app-site-layout',
  imports: [RouterOutlet, SiteHeader, SiteFooter],
  templateUrl: './site-layout.html',
  styleUrl: './site-layout.scss',
})
export class SiteLayout {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly guestView = signal(this.router.url.startsWith('/g/'));
  protected readonly dashboardView = signal(this.isDashboard(this.router.url));
  private isDashboard(url: string): boolean { return url.split(/[?#]/, 1)[0].replace(/\/$/, '') === '/dashboard'; }

  constructor() {
    this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        this.guestView.set(event.urlAfterRedirects.startsWith('/g/'));
        this.dashboardView.set(this.isDashboard(event.urlAfterRedirects));
      });
  }
}
