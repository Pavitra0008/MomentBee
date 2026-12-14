import { Component, HostListener, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SAMPLE_PHOTOS } from '../../shared/data/photos';
import { Photo } from '../../shared/models/photo';

@Component({
  selector: 'app-portfolio-page',
  imports: [RouterLink],
  templateUrl: './portfolio-page.html',
  styleUrl: './portfolio-page.scss',
})
export class PortfolioPage {
  protected readonly photos = SAMPLE_PHOTOS;
  protected readonly categories = ['All', ...new Set(SAMPLE_PHOTOS.map((photo) => photo.category))];
  protected readonly activeCategory = signal('All');
  protected readonly selectedPhoto = signal<Photo | null>(null);
  protected readonly visiblePhotos = computed(() => {
    const category = this.activeCategory();
    return category === 'All' ? this.photos : this.photos.filter((photo) => photo.category === category);
  });

  protected selectCategory(category: string): void {
    this.activeCategory.set(category);
  }

  protected openLightbox(photo: Photo): void {
    this.selectedPhoto.set(photo);
  }

  protected closeLightbox(): void {
    this.selectedPhoto.set(null);
  }

  @HostListener('document:keydown.escape')
  protected handleEscape(): void {
    this.closeLightbox();
  }
}
