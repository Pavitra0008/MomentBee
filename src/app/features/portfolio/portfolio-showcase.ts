import { Component, ElementRef, HostListener, ViewChild, input, signal } from '@angular/core';
import { PortfolioImage } from '../../core/portfolio/portfolio.service';

export interface ShowcaseData {
  name: string;
  bio: string | null;
  location: string | null;
  contactEmail: string | null;
  photos: PortfolioImage[];
}

@Component({
  selector: 'app-portfolio-showcase',
  templateUrl: './portfolio-showcase.html',
  styleUrl: './portfolio-showcase.scss',
})
export class PortfolioShowcase {
  readonly data = input.required<ShowcaseData>();
  readonly preview = input(false);
  protected readonly activePhoto = signal<number | null>(null);
  @ViewChild('closeButton') private closeButton?: ElementRef<HTMLButtonElement>;
  private opener: HTMLElement | null = null;
  protected openPhoto(index: number, event: MouseEvent): void {
    this.opener = event.currentTarget as HTMLElement;
    this.activePhoto.set(index);
    setTimeout(() => this.closeButton?.nativeElement.focus());
  }
  protected closePhoto(): void {
    this.activePhoto.set(null);
    this.opener?.focus();
  }
  protected step(direction: number): void {
    const index = this.activePhoto(), count = this.data().photos.length;
    if (index !== null && count) this.activePhoto.set((index + direction + count) % count);
  }
  @HostListener('document:keydown', ['$event'])
  protected handleKey(event: KeyboardEvent): void {
    if (this.activePhoto() === null) return;
    if (event.key === 'Escape') { event.preventDefault(); this.closePhoto(); }
    if (event.key === 'ArrowRight') { event.preventDefault(); this.step(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); this.step(-1); }
  }
}
