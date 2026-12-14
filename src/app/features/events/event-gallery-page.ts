import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EventStatus, MomentEvent, readCreatedEvents, sampleEvents } from './event-data';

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
  private demoTimer: ReturnType<typeof setInterval> | undefined;
  protected readonly event = signal<MomentEvent | null>([...readCreatedEvents(), ...sampleEvents].find((item) => item.id === this.eventId) ?? null);
  protected readonly photos = signal<PreviewPhoto[]>([]);
  protected readonly errors = signal<string[]>([]);
  protected readonly isDemoRunning = signal(false);
  protected readonly readyCount = computed(() => this.photos().filter((photo) => photo.state === 'ready').length);
  protected readonly completedCount = computed(() => this.photos().filter((photo) => photo.state === 'demo-done').length);
  protected readonly shareExpiryDays = signal<number | null>(30);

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

  protected runUploadDemo(): void {
    if (this.isDemoRunning() || !this.readyCount()) return;
    this.isDemoRunning.set(true);
    this.photos.update((photos) => photos.map((photo) => photo.state === 'ready' ? { ...photo, state: 'uploading' } : photo));
    this.demoTimer = setInterval(() => {
      let hasActive = false;
      this.photos.update((photos) => photos.map((photo) => {
        if (photo.state !== 'uploading') return photo;
        const progress = Math.min(100, photo.progress + 17);
        if (progress < 100) hasActive = true;
        return { ...photo, progress, state: progress === 100 ? 'demo-done' : 'uploading' };
      }));
      if (!hasActive) {
        clearInterval(this.demoTimer);
        this.demoTimer = undefined;
        this.isDemoRunning.set(false);
      }
    }, 180);
  }

  protected statusLabel(state: PreviewPhoto['state']): string {
    return state === 'ready' ? 'Ready to preview' : state === 'uploading' ? 'Demo progress' : 'Demo complete';
  }

  ngOnDestroy(): void {
    if (this.demoTimer) clearInterval(this.demoTimer);
    for (const photo of this.photos()) URL.revokeObjectURL(photo.url);
  }
}


