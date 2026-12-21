import { Component, input } from '@angular/core';

@Component({
  selector: 'app-content-skeleton',
  template: `<div class="skeleton" [class.skeleton--cards]="variant() === 'cards'" [class.skeleton--hero]="variant() === 'hero'" role="status" aria-label="Loading content">
    @if (variant() === 'hero') {
      <div class="skeleton__block skeleton__hero"></div>
    } @else {
      @for (item of items; track item) {
        <div class="skeleton__item" aria-hidden="true">
          <div class="skeleton__block skeleton__image"></div>
          @if (variant() === 'cards') {
            <div class="skeleton__block skeleton__line"></div>
            <div class="skeleton__block skeleton__line skeleton__line--short"></div>
          }
        </div>
      }
    }
  </div>`,
  styles: [`
    :host { display: block; min-width: 0; }
    .skeleton { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(10rem, 100%), 1fr)); gap: .9rem; }
    .skeleton--cards { grid-template-columns: repeat(auto-fill, minmax(min(17rem, 100%), 1fr)); }
    .skeleton--hero { display: block; }
    .skeleton__block { background: #dce7e8; border-radius: .65rem; animation: pulse 1.4s ease-in-out infinite alternate; }
    .skeleton__image { aspect-ratio: 1; }
    .skeleton--cards .skeleton__image { aspect-ratio: 1.9; }
    .skeleton__line { height: .85rem; width: 70%; margin-top: .8rem; }
    .skeleton__line--short { width: 45%; }
    .skeleton__hero { height: clamp(15rem, 38vw, 30rem); }
    @keyframes pulse { to { opacity: .55; } }
    @media (prefers-reduced-motion: reduce) { .skeleton__block { animation: none; } }
  `],
})
export class ContentSkeleton {
  readonly variant = input<'photos' | 'cards' | 'hero'>('photos');
  protected readonly items = [1, 2, 3, 4, 5, 6];
}
