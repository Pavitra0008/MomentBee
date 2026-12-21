import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SiteFooter } from '../site-footer/site-footer';
import { WorkspaceNav } from '../workspace-nav/workspace-nav';
import { AuthService } from '../../core/auth/auth.service';
import { SiteHeader } from '../site-header/site-header';

@Component({
  selector: 'app-site-layout',
  imports: [RouterOutlet, SiteHeader, SiteFooter, WorkspaceNav],
  templateUrl: './site-layout.html',
  styleUrl: './site-layout.scss',
})
export class SiteLayout {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly guestView = signal(this.isSharedView(this.router.url));
  private readonly currentUrl = signal(this.router.url);
  protected readonly workspaceView = computed(() => this.isWorkspace(this.currentUrl()));
  private isSharedView(url: string): boolean {
    return url.startsWith('/g/') || url.startsWith('/p/');
  }
  private isWorkspace(url: string): boolean {
    const path = url.split(/[?#]/, 1)[0].replace(/\/$/, '');
    // Every signed-in page shares the workspace shell. Guest galleries and
    // authentication screens retain their own public presentation.
    return this.auth.isAuthenticated && !this.isSharedView(path)
      && !['/login', '/join'].includes(path);
  }

  constructor() {
    this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        this.guestView.set(this.isSharedView(event.urlAfterRedirects));
        this.currentUrl.set(event.urlAfterRedirects);
      });
  }
}
