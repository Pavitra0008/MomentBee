import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EventStatus, MomentEvent, readCreatedEvents, sampleEvents } from './event-data';
import { EventApiService, EventPhoto, eventApiErrorMessage } from '../../core/events/event-api.service';

interface PreviewPhoto { id: string; file: File; url: string; progress: number; state: 'ready' | 'uploading' | 'demo-done'; }

@Component({
  selector: 'app-event-gallery-page',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './event-gallery-page.html',
  styleUrl: './event-gallery-page.scss',
})
export class EventGalleryPage implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly eventId = this.route.snapshot.paramMap.get('eventId');
  private readonly eventApi = inject(EventApiService);
  protected readonly event = signal<MomentEvent | null>([...readCreatedEvents(), ...sampleEvents].find((item) => item.id === this.eventId) ?? null);
  protected readonly photos = signal<PreviewPhoto[]>([]);
  protected readonly savedPhotos = signal<EventPhoto[]>([]);
  protected readonly savedPhotosLoading = signal(false);
  protected readonly savedPhotosError = signal('');
  protected readonly photoCursor = signal<string | null>(null);
  protected readonly hasMorePhotos = signal(false);
  protected readonly errors = signal<string[]>([]);
  protected readonly isDemoRunning = signal(false);
  protected readonly isDownloadingAll = signal(false);
  protected readonly readyCount = computed(() => this.photos().filter((photo) => photo.state === 'ready').length);
  protected readonly completedCount = computed(() => this.photos().filter((photo) => photo.state === 'demo-done').length);
  protected readonly shareExpiryDays = signal<number | null>(30);

  constructor() {
    const currentEvent = this.event();
    if (currentEvent && !currentEvent.sample) void this.loadSavedPhotos();
  }

  protected async loadSavedPhotos(append = false): Promise<void> {
    const currentEvent = this.event();
    if (!currentEvent || currentEvent.sample || this.savedPhotosLoading()) return;
    this.savedPhotosLoading.set(true);
    this.savedPhotosError.set('');
    try {
      const page = await this.eventApi.getEventPhotos(currentEvent.id, append ? this.photoCursor() : null);
      this.savedPhotos.update((current) => append ? [...current, ...page.items] : page.items);
      this.photoCursor.set(page.nextCursor);
      this.hasMorePhotos.set(page.hasMore);
    } catch (error) {
      this.savedPhotosError.set(eventApiErrorMessage(error));
    } finally {
      this.savedPhotosLoading.set(false);
    }
  }

  protected openSharePage(): void {
    const currentEvent = this.event();
    if (!currentEvent || currentEvent.sample) return;
    void this.router.navigate(['/dashboard/events', currentEvent.id, 'share'], {
      queryParams: { expiresInDays: this.shareExpiryDays() ?? 'never' },
    });
  }

  protected setShareExpiry(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.shareExpiryDays.set(value === 'never' ? null : Number(value));
  }

  protected addFiles(event: Event): void {
    const input = event.target as HTMLInputElement;
    const rejected: string[] = [];
    const current = this.photos();
    const additions: PreviewPhoto[] = [];
    for (const file of Array.from(input.files ?? [])) {
      if (!file.type.startsWith('image/')) { rejected.push(`${file.name}: choose an image file.`); continue; }
      if (file.size > 25 * 1024 * 1024) { rejected.push(`${file.name}: the maximum size is 25 MB per image.`); continue; }
      if (current.length + additions.length >= 40) { rejected.push('You can preview up to 40 images at a time.'); break; }
      additions.push({ id: `${file.name}-${file.lastModified}-${Math.random()}`, file, url: URL.createObjectURL(file), progress: 0, state: 'ready' });
    }
    this.photos.update((photos) => [...photos, ...additions]);
    this.errors.set(rejected);
    input.value = '';
  }

  protected removePhoto(id: string): void {
    const photo = this.photos().find((item) => item.id === id);
    if (photo) URL.revokeObjectURL(photo.url);
    this.photos.update((photos) => photos.filter((item) => item.id !== id));
  }

  protected clearErrors(): void { this.errors.set([]); }

  protected async downloadAllPhotos(): Promise<void> {
    const currentEvent = this.event();
    if (!currentEvent || currentEvent.sample || this.isDownloadingAll()) return;
    this.isDownloadingAll.set(true);
    this.errors.set([]);
    try {
      const url = await this.eventApi.downloadAllEventPhotos(currentEvent.id);
      window.location.assign(url);
    } catch (error) {
      this.errors.set([eventApiErrorMessage(error)]);
    } finally {
      this.isDownloadingAll.set(false);
    }
  }

  protected async uploadSelected(): Promise<void> {
    if (this.isDemoRunning() || !this.readyCount()) return;
    const currentEvent = this.event();
    if (!currentEvent || currentEvent.sample) return;
    this.isDemoRunning.set(true);
    this.errors.set([]);
    const failed: string[] = [];
    for (const photo of this.photos().filter((item) => item.state === 'ready')) {
      this.photos.update((photos) => photos.map((item) => item.id === photo.id ? { ...item, state: 'uploading', progress: 10 } : item));
      try {
        const target = await this.eventApi.createPhotoUploadUrl(currentEvent.id, photo.file);
        this.photos.update((photos) => photos.map((item) => item.id === photo.id ? { ...item, progress: 40 } : item));
        await this.eventApi.uploadPhotoToStorage(target.uploadUrl, photo.file);
        this.photos.update((photos) => photos.map((item) => item.id === photo.id ? { ...item, progress: 85 } : item));
        await this.eventApi.completePhotoUpload(currentEvent.id, target.photoId);
        this.photos.update((photos) => photos.map((item) => item.id === photo.id ? { ...item, state: 'demo-done', progress: 100 } : item));
      } catch (error) {
        const detail = eventApiErrorMessage(error);
        failed.push(`${photo.file.name}: ${detail}`);
        this.photos.update((photos) => photos.map((item) => item.id === photo.id ? { ...item, state: 'ready', progress: 0 } : item));
      }
    }
    this.errors.set(failed);
    this.isDemoRunning.set(false);
    if (this.photos().some((photo) => photo.state === 'demo-done')) await this.loadSavedPhotos();
  }

  protected statusLabel(state: PreviewPhoto['state']): string {
    return state === 'ready' ? 'Ready to upload' : state === 'uploading' ? 'Uploading to gallery' : 'Uploaded';
  }

  ngOnDestroy(): void {
    for (const photo of this.photos()) URL.revokeObjectURL(photo.url);
  }
}


