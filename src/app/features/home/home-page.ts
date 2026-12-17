import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePage implements OnInit, AfterViewInit, OnDestroy {
  protected readonly auth = inject(AuthService);
  protected readonly slides = [
    { photo: 'photo-1519741497674-611481863552', title: 'The Mehta Wedding', location: 'Jaipur', label: 'Wedding' },
    { photo: 'photo-1511285560929-80b456fea0bc', title: 'Ananya & Rohan', location: 'Udaipur', label: 'Couple' },
    { photo: 'photo-1537633552985-df8429e8048b', title: 'The Kapoor Celebration', location: 'Mumbai', label: 'Celebration' },
  ];
  protected readonly previews = ['photo-1511285560929-80b456fea0bc', 'photo-1537633552985-df8429e8048b', 'photo-1507504031003-b417219a0fde'];
  protected readonly slideIndex = signal(0);
  protected readonly playing = signal(true);
  protected readonly activeSlide = computed(() => this.slides[this.slideIndex()]);
  protected readonly words = ['weddings', 'celebrations', 'parties'];
  protected readonly wordIndex = signal(0);
  private readonly element = inject(ElementRef<HTMLElement>);
  private observer?: IntersectionObserver;
  private wordTimer?: ReturnType<typeof setInterval>;
  private timer: ReturnType<typeof setInterval> | undefined;

  protected imageUrl(photo: string, width = 2000): string {
    return 'https://images.unsplash.com/' + photo + '?auto=format&fit=crop&w=' + width + '&q=85';
  }

  ngOnInit(): void {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) this.playing.set(false);
    this.startTimer();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.wordTimer = setInterval(() => {
        if (!document.hidden && this.playing()) this.wordIndex.update(index => (index + 1) % this.words.length);
      }, 3000);
    }
  }

  ngAfterViewInit(): void {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('reveal--visible');
          this.observer?.unobserve(entry.target);
        }
      }
    }, { threshold: 0.12 });
    this.element.nativeElement.querySelectorAll('.steps, .studio, .closing').forEach((section: Element) => {
      section.classList.add('reveal');
      this.observer?.observe(section);
    });
  }

  protected selectSlide(index: number): void {
    this.slideIndex.set((index + this.slides.length) % this.slides.length);
    this.startTimer();
  }

  protected togglePlayback(): void {
    this.playing.update((value) => !value);
    this.startTimer();
  }

  private startTimer(): void {
    if (this.timer !== undefined) clearInterval(this.timer);
    if (this.playing()) {
      this.timer = setInterval(() => {
        if (!document.hidden) this.slideIndex.update((index) => (index + 1) % this.slides.length);
      }, 7000);
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    if (this.wordTimer !== undefined) clearInterval(this.wordTimer);
    if (this.timer !== undefined) clearInterval(this.timer);
  }
}
