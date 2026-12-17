import { Component, DestroyRef, inject, signal } from '@angular/core';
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
  protected readonly guestView = signal(this.router.url.startsWith('/g/'));
  protected readonly workspaceView = signal(this.isWorkspace(this.router.url));
  private isWorkspace(url: string): boolean {
    const path = url.split(/[?#]/, 1)[0].replace(/\/$/, '');
    // Every signed-in page shares the workspace shell. Guest galleries and
    // authentication screens retain their own public presentation.
    return this.auth.isAuthenticated && !path.startsWith('/g/')
      && !['/login', '/join'].includes(path);
  }

  constructor() {
    this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        this.guestView.set(event.urlAfterRedirects.startsWith('/g/'));
        this.workspaceView.set(this.isWorkspace(event.urlAfterRedirects));
      });
  }
}
