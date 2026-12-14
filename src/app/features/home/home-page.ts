import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface FeatureSlide {
  title: string;
  description: string;
  image: string;
  alt: string;
  label: string;
}

@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePage {
  protected readonly slides: FeatureSlide[] = [
    { title: 'The whole celebration, in one place.', description: 'Keep every ceremony, speech, and dance-floor moment together in a gallery guests can open from a simple link.', image: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85', alt: 'Newlyweds celebrating outdoors with their guests', label: 'One live event gallery' },
    { title: 'A link that brings everyone in.', description: 'Share one private gallery with the people who were there. No app download or account needed to browse.', image: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1200&q=85', alt: 'A couple celebrating with family and friends', label: 'Simple guest access' },
    { title: 'Photos ready while the party is still on.', description: 'Photographers can add photos as the day unfolds, so guests can revisit fresh memories in real time.', image: 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=1200&q=85', alt: 'Wedding guests sharing a joyful celebration', label: 'Live photo sharing' },
  ];
  protected readonly activeSlideIndex = signal(0);
  protected readonly activeSlide = computed(() => this.slides[this.activeSlideIndex()]);

  protected selectSlide(index: number): void {
    this.activeSlideIndex.set(index);
  }
}
