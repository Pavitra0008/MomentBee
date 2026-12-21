import { MATERIAL_ICONS } from '../../shared/material-icons';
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
    { label: 'Portfolio', url: '/dashboard/portfolio', icon: 'portfolio' },
    { label: 'Plans', url: '/pricing', icon: 'layers' },
    { label: 'Account settings', url: '/account/settings', icon: 'user' },
    { label: 'Help & support', url: '/help', icon: 'help' },
  ];
  protected readonly icons = MATERIAL_ICONS;

  protected closeNavigation(): void { this.sidebarOpen.set(false); this.profileOpen.set(false); }
  protected signOut(): void { this.closeNavigation(); void this.auth.signOutAndGoHome(); }
  constructor() {
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe(e => { this.url.set(e.urlAfterRedirects); this.closeNavigation(); });
  }
}
