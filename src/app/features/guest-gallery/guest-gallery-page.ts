import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EventStatus, MomentEvent, readCreatedEvents, sampleEvents } from '../events/event-data';
import { EventApiService } from '../../core/events/event-api.service';

interface GuestPhoto { id: string; src: string; alt: string; category: string; }
const photoSamples: GuestPhoto[] = [
  { id: 'p1', src: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=85', alt: 'Newlyweds sharing a quiet moment after their ceremony', category: 'Couple' },
  { id: 'p2', src: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1000&q=85', alt: 'Wedding guests celebrating together', category: 'Celebration' },
  { id: 'p3', src: 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=1000&q=85', alt: 'A joyful wedding portrait', category: 'Portraits' },
  { id: 'p4', src: 'https://images.unsplash.com/photo-1507504031003-b417219a0fde?auto=format&fit=crop&w=1000&q=85', alt: 'Friends sharing a toast at a celebration', category: 'Celebration' },
  { id: 'p5', src: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1000&q=85', alt: 'Wedding details arranged for the day', category: 'Details' },
  { id: 'p6', src: 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1000&q=85', alt: 'A couple dancing at their reception', category: 'Couple' },
  { id: 'p7', src: 'https://images.unsplash.com/photo-1523438885200-e635ba2c371e?auto=format&fit=crop&w=1000&q=85', alt: 'Guests enjoying the celebration', category: 'Celebration' },
  { id: 'p8', src: 'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=1000&q=85', alt: 'A wedding table set for guests', category: 'Details' },
];

@Component({
  selector: 'app-guest-gallery-page',
  imports: [RouterLink],
  templateUrl: './guest-gallery-page.html',
  styleUrl: './guest-gallery-page.scss',
})
export class GuestGalleryPage {
  private readonly route = inject(ActivatedRoute);
  private readonly eventApi = inject(EventApiService);
  private readonly eventId = this.route.snapshot.paramMap.get('eventId');
  private readonly shareToken = this.route.snapshot.paramMap.get('token');
  protected readonly event = signal<MomentEvent | null>(this.shareToken ? null : [...readCreatedEvents(), ...sampleEvents].find((item) => item.id === this.eventId) ?? null);
  protected readonly galleryLoading = signal(!this.event() && !!this.eventId);
  protected readonly galleryError = signal(false);
  protected readonly photos = signal<GuestPhoto[]>(this.event()?.sample ? photoSamples : []);
  protected readonly selectedCategory = signal('All moments');
  protected readonly selectedPhoto = signal<GuestPhoto | null>(null);
  protected readonly copied = signal(false);
  protected readonly categories = computed(() => ['All moments', ...new Set(this.photos().map((photo) => photo.category))]);
  protected readonly visiblePhotos = computed(() => this.selectedCategory() === 'All moments' ? this.photos() : this.photos().filter((photo) => photo.category === this.selectedCategory()));

  constructor() {
    if (this.shareToken && this.eventId) void this.loadSharedGallery(this.shareToken, this.eventId);
    else if (this.galleryLoading() && this.eventId) void this.loadSharedGallery(this.eventId);
  }

  private async loadSharedGallery(token: string, expectedEventId?: string): Promise<void> {
    try {
      const gallery = await this.eventApi.getPublicGallery(token, expectedEventId);
      if (expectedEventId && gallery.id.toLowerCase() !== expectedEventId.toLowerCase()) {
        throw new Error('The share link event ID did not match the event returned by the server.');
      }
      console.info('[MomentBee Gallery] Share link resolved', {
        requestedEventId: expectedEventId ?? null,
        resolvedEventId: gallery.id,
      });
      const eventDate = gallery.eventDate ? new Date(`${gallery.eventDate}T12:00:00`) : null;
      this.event.set({
        id: gallery.id,
        title: gallery.name,
        date: eventDate ? eventDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Celebration gallery',
        location: gallery.location ?? 'Shared gallery',
        status: 'live',
        photoCount: gallery.photos.length,
        cover: '',
        access: 'link',
        eventType: gallery.eventType ?? undefined,
        timezone: gallery.timezone,
      });
      this.photos.set(gallery.photos.filter((photo) => !!photo.imageUrl).map((photo) => ({
        id: photo.id,
        src: photo.imageUrl!,
        alt: photo.filename ?? 'Photo from this event',
        category: 'All moments',
      })));
    } catch {
      this.galleryError.set(true);
    } finally {
      this.galleryLoading.set(false);
    }
  }

  protected selectCategory(category: string): void { this.selectedCategory.set(category); }
  protected openPhoto(photo: GuestPhoto): void { this.selectedPhoto.set(photo); }
  protected closePhoto(): void { this.selectedPhoto.set(null); }

  protected async copyLink(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.clipboard || typeof location === 'undefined') return;
    await navigator.clipboard.writeText(location.href);
    this.copied.set(true);
    window.setTimeout(() => this.copied.set(false), 2200);
  }

  protected statusLabel(status: EventStatus): string { return status === 'upcoming' ? 'Coming up' : status === 'live' ? 'Happening now' : 'Celebration'; }
}

