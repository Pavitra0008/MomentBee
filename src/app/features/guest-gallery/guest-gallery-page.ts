import { ContentSkeleton } from '../../shared/content-skeleton';
import { mergeGalleryItems } from './gallery-items';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EventStatus, MomentEvent, readCreatedEvents, sampleEvents } from '../events/event-data';
import { EventApiService, PublicStudio, EventFolder, GuestLayout, eventApiErrorMessage } from '../../core/events/event-api.service';
import { API_BASE_URL } from '../../core/api-config';
import { PhotoFileDownload } from '../../core/events/event-api.service';
import { PhotoDownloadList, startPhotoDownloads } from '../../shared/components/photo-download-list/photo-download-list';

interface GuestPhoto { id: string; src: string; thumbSrc?: string; alt: string; category: string; }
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
  imports: [RouterLink, PhotoDownloadList, ContentSkeleton],
  templateUrl: './guest-gallery-page.html',
  styleUrl: './guest-gallery-page.scss',
})
export class GuestGalleryPage {
  protected readonly layout = signal<GuestLayout>('justified');
  protected measurePhoto(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img.naturalWidth && img.naturalHeight) img.closest<HTMLElement>('.guest-photo-card')?.style.setProperty('--ratio', String(Math.max(.5, Math.min(2.5, img.naturalWidth / img.naturalHeight))));
  }
  private readonly route = inject(ActivatedRoute);
  private readonly eventApi = inject(EventApiService);
  private readonly eventId = this.route.snapshot.paramMap.get('eventId');
  private readonly shareToken = this.route.snapshot.paramMap.get('token');
  protected readonly event = signal<MomentEvent | null>(this.shareToken ? null : [...readCreatedEvents(), ...sampleEvents].find((item) => item.id === this.eventId) ?? null);
  protected readonly galleryLoading = signal(!this.event() && !!this.eventId);
  protected readonly galleryError = signal(false);
  protected readonly nextCursor = signal<string | null>(null);
  protected readonly loadingMore = signal(false);
  protected readonly moreError = signal(false);
  protected readonly studio = signal<PublicStudio | null>(null);
  protected logoSrc(path: string): string { return new URL(path, API_BASE_URL).toString(); }
  protected readonly photos = signal<GuestPhoto[]>(this.event()?.sample ? photoSamples : []);
  protected readonly folders = signal<EventFolder[]>([]);
  protected readonly sharedFolderId = signal<string | null>(null);
  protected readonly activeFolder = signal<string | null>(null);
  private galleryRequest = 0;
  protected async selectFolder(id: string | null): Promise<void> {
    if (this.activeFolder() === id || !this.shareToken || !this.eventId) return;
    this.activeFolder.set(id);
    this.selectedPhotoIds.set([]);
    this.selectedPhoto.set(null);
    this.downloadError.set('');
    this.galleryLoading.set(true);
    await this.loadSharedGallery(this.shareToken, this.eventId);
  }
  protected readonly selectedCategory = signal('All moments');
  protected readonly selectedPhoto = signal<GuestPhoto | null>(null);
  protected readonly copied = signal(false);
  protected readonly selectedPhotoIds = signal<string[]>([]);
  protected readonly downloading = signal(false);
  protected readonly downloadFiles = signal<PhotoFileDownload[]>([]);
  protected readonly downloadError = signal('');
  protected readonly categories = computed(() => ['All moments', ...new Set(this.photos().map((photo) => photo.category).filter(category => category !== 'All moments'))]);
  protected readonly visiblePhotos = computed(() => this.selectedCategory() === 'All moments' ? this.photos() : this.photos().filter((photo) => photo.category === this.selectedCategory()));
  protected readonly allVisiblePhotosSelected = computed(() => this.visiblePhotos().length > 0
    && this.visiblePhotos().every((photo) => this.selectedPhotoIds().includes(photo.id)));

  constructor() {
    if (this.shareToken && this.eventId) void this.loadSharedGallery(this.shareToken, this.eventId);
    else if (this.galleryLoading() && this.eventId) void this.loadSharedGallery(this.eventId);
  }

  private async loadSharedGallery(token: string, expectedEventId?: string): Promise<void> {
    const request = ++this.galleryRequest;
    try {
      const gallery = await this.eventApi.getPublicGallery(token, expectedEventId, null, this.activeFolder());
      if (request !== this.galleryRequest) return;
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
        photoCount: gallery.photoCount ?? gallery.photos.length,
        cover: gallery.coverUrl ? new URL(gallery.coverUrl, API_BASE_URL).toString() : '',
        access: 'link',
        eventType: gallery.eventType ?? undefined,
        timezone: gallery.timezone,
      });
      this.layout.set(gallery.layout ?? 'justified');
      this.studio.set(gallery.studio ?? null);
      this.folders.set(gallery.folders ?? []);
      this.sharedFolderId.set(gallery.sharedFolderId ?? null);
      this.galleryError.set(false);
      this.nextCursor.set(gallery.nextCursor ?? null);
      this.photos.set(gallery.photos.filter((photo) => !!photo.imageUrl).map((photo) => ({
        id: photo.id,
        src: new URL(photo.imageUrl!, API_BASE_URL).toString(),
        thumbSrc: new URL(photo.thumbnailUrl ?? photo.imageUrl!, API_BASE_URL).toString(),
        alt: photo.filename ?? 'Photo from this event',
        category: 'All moments',
      })));
    } catch {
      if (request === this.galleryRequest) this.galleryError.set(true);
    } finally {
      if (request === this.galleryRequest) this.galleryLoading.set(false);
    }
  }

  protected async loadMore(): Promise<void> {
    const cursor = this.nextCursor();
    if (!cursor || !this.eventId || !this.shareToken || this.loadingMore()) return;
    this.loadingMore.set(true);
    this.moreError.set(false);
    try {
      const gallery = await this.eventApi.getPublicGallery(this.shareToken, this.eventId, cursor, this.activeFolder());
      if (gallery.id.toLowerCase() !== this.eventId.toLowerCase()) throw new Error('Gallery mismatch.');
      const additions = gallery.photos.filter(photo => !!photo.imageUrl).map(photo => ({
        id: photo.id,
        src: new URL(photo.imageUrl!, API_BASE_URL).toString(),
        thumbSrc: new URL(photo.thumbnailUrl ?? photo.imageUrl!, API_BASE_URL).toString(),
        alt: photo.filename ?? 'Photo from this event',
        category: 'All moments',
      }));
      this.photos.update(current => mergeGalleryItems(current, additions));
      this.nextCursor.set(gallery.nextCursor ?? null);
    } catch {
      this.moreError.set(true);
    } finally {
      this.loadingMore.set(false);
    }
  }
  protected selectCategory(category: string): void { this.selectedCategory.set(category); }
  protected isPhotoSelected(photoId: string): boolean { return this.selectedPhotoIds().includes(photoId); }

  protected toggleVisiblePhotoSelection(): void {
    const visibleIds = this.visiblePhotos().map((photo) => photo.id);
    const current = this.selectedPhotoIds();
    if (this.allVisiblePhotosSelected()) {
      this.selectedPhotoIds.set(current.filter((id) => !visibleIds.includes(id)));
      this.downloadError.set('');
      return;
    }

    const additions = visibleIds.filter((id) => !current.includes(id));
    const availableSlots = 300 - current.length;
    this.selectedPhotoIds.set([...current, ...additions.slice(0, availableSlots)]);
    this.downloadError.set(additions.length > availableSlots
      ? 'Guests can download up to 300 photos at a time. The first 300 visible photos are selected.'
      : '');
  }

  protected togglePhotoSelection(photoId: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const current = this.selectedPhotoIds();
    if (checked && current.length >= 300) {
      (event.target as HTMLInputElement).checked = false;
      this.downloadError.set('Guests can download up to 300 photos at a time.');
      return;
    }
    this.downloadError.set('');
    this.selectedPhotoIds.set(checked ? [...current, photoId] : current.filter((id) => id !== photoId));
  }

  protected downloadSelected(): Promise<void> { return this.downloadPhotos(this.selectedPhotoIds()); }
  protected downloadOne(photo: GuestPhoto): Promise<void> { return this.downloadPhotos([photo.id]); }

  private async downloadPhotos(photoIds: string[]): Promise<void> {
    if (!this.shareToken || !photoIds.length || this.downloading()) return;
    this.downloading.set(true);
    this.downloadError.set('');
    try {
      const files = await this.eventApi.getGuestDownloadFiles(this.shareToken, photoIds);
      this.downloadFiles.set(files);
      startPhotoDownloads(files);
    } catch (error) {
      this.downloadError.set(eventApiErrorMessage(error));
    } finally {
      this.downloading.set(false);
    }
  }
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
