import { FeedbackToast } from './shared/feedback-toast';
import { Meta } from '@angular/platform-browser';
import { Component, DestroyRef, inject } from '@angular/core';
import { NavigationStart, NavigationEnd, NavigationCancel, NavigationError, NavigationSkipped, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GlobalLoader } from './shared/components/global-loader/global-loader';
import { GlobalLoadingService } from './shared/components/global-loader/global-loading.service';
import { SiteLayout } from './layout/site-layout/site-layout';

@Component({
  imports: [SiteLayout, GlobalLoader, FeedbackToast],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly meta = inject(Meta);
  private readonly router = inject(Router);
  private readonly loading = inject(GlobalLoadingService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    const navigation = new Map<number, () => void>();
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
      if (event instanceof NavigationStart) navigation.set(event.id, this.loading.begin('navigation'));
      else if (event instanceof NavigationEnd || event instanceof NavigationCancel ||
        event instanceof NavigationError || event instanceof NavigationSkipped) {
        if (event instanceof NavigationEnd) {
          const path = event.urlAfterRedirects.split(/[?#]/)[0];
          const descriptions: Record<string, string> = {
            '/': 'MomentBee helps photographers create and share private wedding and event galleries.',
            '/pricing': 'Explore MomentBee plans for photographers and event galleries.',
            '/contact': 'Contact MomentBee for help with galleries, plans and photographer tools.',
            '/how-it-works': 'Learn how MomentBee helps photographers share event photos.',
            '/photographer-benefits': 'Discover MomentBee tools for photography businesses.'
          };
          this.meta.updateTag({ name: 'description', content: descriptions[path] ?? 'Explore MomentBee photography, galleries and photo sharing.' });
          this.meta.updateTag({ name: 'robots', content: /^\/(dashboard|account|g|login|join)(\/|$)/.test(path) ? 'noindex, nofollow' : 'index, follow' });
        }
        navigation.get(event.id)?.();
        navigation.delete(event.id);
      }
    });
    this.destroyRef.onDestroy(() => navigation.forEach(end => end()));
  }
}
