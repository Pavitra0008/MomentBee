import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/auth/auth.service';

@Component({ selector: 'app-workspace-nav', imports: [RouterLink, RouterLinkActive], templateUrl: './workspace-nav.html', styleUrl: './workspace-nav.scss' })
export class WorkspaceNav {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly url = signal(this.router.url);
  protected readonly pageTitle = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    if (path === '/dashboard') return 'Dashboard';
    if (path === '/dashboard/portfolio') return 'Portfolio';
    if (path === '/dashboard/events/new') return 'Create event';
    if (path.endsWith('/share')) return 'Share gallery';
    if (path.startsWith('/dashboard/events/')) return 'Manage gallery';
    if (path.startsWith('/account/')) return 'Account settings';
    if (path === '/pricing') return 'Plans';
    if (path === '/checkout') return 'Checkout';
    if (path === '/help') return 'Help & support';
    const titles: Record<string, string> = {
      '/': 'Dashboard', '/how-it-works': 'How it works',
      '/photographer-benefits': 'For photographers', '/about': 'About',
      '/faqs': 'FAQs', '/blog': 'Journal', '/photographer': 'Photographer profile',
      '/portfolio': 'Portfolio', '/services': 'Services', '/contact': 'Contact',
      '/privacy': 'Privacy policy', '/terms': 'Terms', '/refund': 'Refund policy',
    };
    return titles[path] ?? (path.startsWith('/blog/') ? 'Journal article'
      : path.startsWith('/photos/') ? 'Photo details' : 'Workspace');
  });
  protected readonly sidebarOpen = signal(false);
  protected readonly profileOpen = signal(false);
  protected readonly sidebarLinks = [
    { label: 'Dashboard', url: '/dashboard', icon: 'dashboard' },
    { label: 'Create event', url: '/dashboard/events/new', icon: 'calendar' },
    { label: 'Portfolio', url: '/dashboard/portfolio', icon: 'photos' },
    { label: 'Plans', url: '/pricing', icon: 'layers' },
    { label: 'Account settings', url: '/account/settings', icon: 'user' },
    { label: 'Help & support', url: '/help', icon: 'help' },
  ];
  protected readonly icons: Record<string, string> = {
    dashboard: 'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z',
    calendar: 'M4 6h16v15H4z M8 3v6 M16 3v6 M4 11h16',
    layers: 'm3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21v-2a8 8 0 0 1 16 0v2',
    help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M9 9a3 3 0 1 1 5 2c-1.5 1-2 1.5-2 3 M12 17h.01',
    menu: 'M3 6h18 M3 12h18 M3 18h18',
    photos: 'M3 5h18v15H3z M8 10h.01 M4 18l5-5 4 4 3-3 5 5',
    live: 'M12 12h.01 M8 8a6 6 0 0 0 0 8 M16 8a6 6 0 0 1 0 8 M5 5a10 10 0 0 0 0 14 M19 5a10 10 0 0 1 0 14',
  };

  protected closeNavigation(): void { this.sidebarOpen.set(false); this.profileOpen.set(false); }
  protected signOut(): void { this.closeNavigation(); void this.auth.signOutAndGoHome(); }
  constructor() {
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe(e => { this.url.set(e.urlAfterRedirects); this.closeNavigation(); });
  }
}
