import { Component, DestroyRef, inject } from '@angular/core';
import { NavigationStart, NavigationEnd, NavigationCancel, NavigationError, NavigationSkipped, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GlobalLoader } from './shared/components/global-loader/global-loader';
import { GlobalLoadingService } from './shared/components/global-loader/global-loading.service';
import { SiteLayout } from './layout/site-layout/site-layout';

@Component({
  imports: [SiteLayout, GlobalLoader],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);
  private readonly loading = inject(GlobalLoadingService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    const navigation = new Map<number, () => void>();
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
      if (event instanceof NavigationStart) navigation.set(event.id, this.loading.begin('navigation'));
      else if (event instanceof NavigationEnd || event instanceof NavigationCancel ||
        event instanceof NavigationError || event instanceof NavigationSkipped) {
        navigation.get(event.id)?.();
        navigation.delete(event.id);
      }
    });
    this.destroyRef.onDestroy(() => navigation.forEach(end => end()));
  }
}
