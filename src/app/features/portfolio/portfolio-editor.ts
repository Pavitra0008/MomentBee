import { FeedbackService } from '../../shared/feedback.service';
import { PortfolioShowcase } from './portfolio-showcase';
import { ContentSkeleton } from '../../shared/content-skeleton';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { PortfolioStagingService, StagedFile } from '../../core/portfolio/portfolio-staging.service';
import { PortfolioImage, PortfolioDraft, PortfolioLayout, PortfolioService, StudioDetails } from '../../core/portfolio/portfolio.service';

@Component({
  selector: 'app-portfolio-editor', imports: [FormsModule, RouterLink, ContentSkeleton, PortfolioShowcase],
  templateUrl: './portfolio-editor.html', styleUrl: './portfolio-editor.scss',
})
export class PortfolioEditor implements OnInit, OnDestroy {
  private progressTimer?: number;
  private readonly staging = inject(PortfolioStagingService);
  private readonly localFiles = signal<(StagedFile & { image: PortfolioImage })[]>([]);
  private storageQueue: Promise<void> = Promise.resolve();
  private ownerId: string | null = null;
  protected readonly storageWarning = signal('');
  protected readonly libraryPhotos = computed(() => [
    ...(this.draft()?.uploads ?? []), ...this.localFiles().map(item => item.image),
  ]);
  private addLocal(item: StagedFile): void {
    const url = URL.createObjectURL(item.file);
    const image: PortfolioImage = { id: item.id, name: item.file.name, url, thumbnailUrl: url };
    this.localFiles.update(files => [...files, { ...item, image }]);
  }
  private dropLocal(id: string): void {
    const item = this.localFiles().find(file => file.id === id);
    if (item) URL.revokeObjectURL(item.image.url);
    this.localFiles.update(files => files.filter(file => file.id !== id));
  }
  private persistStaging(includeSelection = true): Promise<void> {
    const owner = this.ownerId;
    if (!owner) return Promise.resolve();
    const state = { files: this.localFiles().map(({ id, file }) => ({ id, file })),
      selected: includeSelection ? [...this.selected()] : undefined };
    this.storageQueue = this.storageQueue.then(() => this.staging.write(owner, state)).catch(() => {
      this.storageWarning.set('Browser storage is unavailable or full. Keep this page open until you save.');
    });
    return this.storageQueue;
  }
  protected readonly uploadProgress = signal<{
    total: number; completed: number; failed: number; index: number; name: string;
    percent: number; phase: 'uploading' | 'processing' | 'finished'; remaining: number | null;
  } | null>(null);
  ngOnDestroy(): void {
    if (this.progressTimer !== undefined) window.clearInterval(this.progressTimer);
    for (const item of this.localFiles()) URL.revokeObjectURL(item.image.url);
  }
  protected formatRemaining(seconds: number): string {
    if (seconds < 60) return Math.max(1, Math.ceil(seconds)) + ' sec';
    return Math.floor(seconds / 60) + ' min ' + Math.ceil(seconds % 60) + ' sec';
  }
  private readonly feedback = inject(FeedbackService);
  // Hide removed pictures immediately while preserving enough state to restore them.
  private readonly removedPictures = signal<Set<string>>(new Set());
  private readonly pendingDeletes = new Map<string, { index: number; selected: boolean }>();
  private readonly api = inject(PortfolioService);
  protected readonly layoutOptions: { id: PortfolioLayout; label: string; description: string }[] = [
    { id: 'justified', label: 'Justified', description: 'Balanced rows' },
    { id: 'masonry', label: 'Masonry', description: 'Staggered columns' },
    { id: 'mix', label: 'Editorial Mix', description: 'Featured large tiles' },
    { id: 'feed', label: 'Vertical Feed', description: 'One photo per row' },
  ];
  protected setLayout(layout: PortfolioLayout): void {
    this.draft.update(model => model ? { ...model, layout } : model);
  }
  protected readonly tab = signal<'studio' | 'photos' | 'preview'>('studio');
  protected readonly tabs = [{ id: 'studio', label: 'Studio details' }, { id: 'photos', label: 'Photographs' }, { id: 'preview', label: 'Preview & publish' }] as const;
  protected editDetails(model: PortfolioDraft): StudioDetails {
    return model.details ??= { tagline: '', highlights: [], packages: [], reviews: [] };
  }
  protected addHighlight(model: PortfolioDraft) { const d = this.editDetails(model); if (d.highlights.length < 4) d.highlights.push(''); }
  protected addPackage(model: PortfolioDraft) { const d = this.editDetails(model); if (d.packages.length < 6) d.packages.push({ name: '', price: '', description: '' }); }
  protected addReview(model: PortfolioDraft) { const d = this.editDetails(model); if (d.reviews.length < 8) d.reviews.push({ author: '', quote: '', context: '' }); }
  protected previewData(model: PortfolioDraft) {
    return { details: model.details, name: model.name, bio: model.bio, location: model.location, contactEmail: model.contactEmail, whatsappNumber: model.whatsappNumber ?? null, coverX: model.coverX ?? 50, coverY: model.coverY ?? 50, layout: model.layout ?? 'justified',
      photos: this.selectedPreviews().flatMap(item => item.image ? [item.image] : []) };
  }
  protected setCoverPosition(position: { x: number; y: number }): void {
    this.draft.update(model => model ? { ...model, coverX: position.x, coverY: position.y } : model);
  }
  protected readonly draft = signal<PortfolioDraft | null>(null);
  protected readonly selected = signal<string[]>([]);
  protected readonly uploading = signal(false);
  protected readonly selectedPreviews = computed(() => {
    const images = new Map([...(this.draft()?.photos ?? []), ...this.libraryPhotos()].map(photo => [photo.id, photo]));
    return this.selected().map(id => ({ id, image: images.get(id) }));
  });
  // Keep selected pictures first so the cover and preview order stay in sync.
  protected readonly portfolioPictures = computed(() => {
    const images = new Map<string, PortfolioImage>();
    for (const item of this.selectedPreviews()) if (item.image) images.set(item.id, item.image);
    for (const photo of this.libraryPhotos()) if (!images.has(photo.id)) images.set(photo.id, photo);
    return [...images.values()].filter(photo => !this.removedPictures().has(photo.id));
  });
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly origin = window.location.origin;

  async ngOnInit() { await this.load(); }
  protected async load() {
    this.busy.set(true); this.error.set('');
    try {
      const draft = await this.api.mine();
      this.draft.set(draft); this.selected.set(draft.photoIds); this.ownerId = draft.id;
      try {
        const saved = await this.staging.read(draft.id);
        if (saved) {
          for (const item of saved.files) this.addLocal(item);
          if (saved.selected) this.selected.set(saved.selected);
          if (saved.files.length) this.message.set('Restored photos staged in this browser.');
        }
      } catch {
        this.storageWarning.set('Browser storage is unavailable. Keep this page open until you save.');
      }
    } catch (error) { this.error.set(this.errorText(error)); }
    finally { this.busy.set(false); }
  }
  protected async uploadFiles(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (this.busy() || !files.length) return;
    this.error.set(''); this.message.set(''); this.uploadProgress.set(null);
    const valid = files.filter(file => file.size > 0 && file.size <= 10 * 1024 * 1024
      && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type));
    if (valid.length !== files.length) this.error.set('Choose JPEG, PNG or WebP images up to 10 MB each.');
    const available = Math.max(0, Math.min(30 - this.libraryPhotos().length, 30 - this.selected().length));
    if (valid.length > available) this.error.set('Only ' + available + ' more photos fit in your portfolio.');
    for (const file of valid.slice(0, available)) {
      const id = 'local-' + crypto.randomUUID();
      this.addLocal({ id, file });
      this.selected.update(ids => [...ids, id]);
    }
    await this.persistStaging();
    if (valid.length && available) this.message.set('Photos are ready in this browser. Save draft or publish to upload them.');
  }

  // Upload only on an explicit save. Replace local IDs as each upload succeeds so retries reuse them.
  private async uploadStaged(): Promise<boolean> {
    const batch = this.selected().flatMap(id => {
      const item = this.localFiles().find(file => file.id === id);
      return item ? [item] : [];
    });
    if (!batch.length) return true;
    this.uploading.set(true);
    let completed = 0, duration = 0;
    try {
      for (let index = 0; index < batch.length; index++) {
        const item = batch[index], started = performance.now();
        let fraction = 0, processing = false;
        const refresh = () => {
          const elapsed = (performance.now() - started) / 1000;
          const average = index > 0 ? duration / index : null;
          const remaining = average === null || elapsed > average ? null
            : Math.max(0, average - elapsed) + average * (batch.length - index - 1);
          this.uploadProgress.set({ total: batch.length, completed, failed: 0, index: index + 1,
            name: item.file.name, percent: Math.min(99, Math.floor((index + fraction) * 100 / batch.length)),
            phase: processing ? 'processing' : 'uploading', remaining });
        };
        refresh();
        this.progressTimer = window.setInterval(refresh, 500);
        try {
          const image = await this.api.upload(item.file, (loaded, total) => {
            const ratio = total > 0 ? Math.min(1, loaded / total) : 0;
            fraction = ratio * .9; processing = ratio >= 1; refresh();
          });
          this.draft.update(draft => draft ? { ...draft, uploads: [...draft.uploads, image] } : draft);
          this.selected.update(ids => ids.map(id => id === item.id ? image.id : id));
          this.dropLocal(item.id);
          await this.persistStaging();
          completed++;
        } catch (error) {
          this.error.set(this.errorText(error) + ' Your remaining photos are still in this browser. Retry saving.');
          this.uploadProgress.set(null);
          return false;
        } finally {
          duration += (performance.now() - started) / 1000;
          if (this.progressTimer !== undefined) window.clearInterval(this.progressTimer);
          this.progressTimer = undefined;
        }
      }
      this.uploadProgress.set({ total: batch.length, completed, failed: 0, index: batch.length,
        name: '', percent: 100, phase: 'finished', remaining: 0 });
      return true;
    } finally {
      if (this.progressTimer !== undefined) window.clearInterval(this.progressTimer);
      this.progressTimer = undefined;
      this.uploading.set(false);
    }
  }

  private hidePicture(id: string): void {
    this.removedPictures.update(ids => new Set([...ids, id]));
  }
  private restorePicture(id: string, index: number, wasSelected: boolean): void {
    this.removedPictures.update(ids => { const next = new Set(ids); next.delete(id); return next; });
    if (wasSelected && !this.selected().includes(id)) {
      this.selected.update(ids => { const next = [...ids]; next.splice(Math.min(index, next.length), 0, id); return next; });
    }
    void this.persistStaging();
  }
  protected async deleteUpload(id: string) {
    if (this.busy() || this.removedPictures().has(id)) return;
    if (this.localFiles().some(item => item.id === id)) {
      this.selected.update(ids => ids.filter(value => value !== id));
      this.dropLocal(id); await this.persistStaging(); return;
    }
    const index = this.selected().indexOf(id);
    const wasSelected = index >= 0;
    const persisted = this.draft()?.photoIds.includes(id) ?? false;
    this.hidePicture(id);
    this.selected.update(ids => ids.filter(value => value !== id));
    // Published/saved selections must be detached by saving before storage can delete them.
    if (!this.draft()?.uploads.some(photo => photo.id === id)) {
      this.pendingDeletes.set(id, { index, selected: false });
      return;
    }
    if (persisted) {
      this.pendingDeletes.set(id, { index, selected: wasSelected });
      return;
    }
    await this.finishDelete(id, index, wasSelected);
  }
  private async finishDelete(id: string, index: number, wasSelected: boolean): Promise<void> {
    try {
      await this.api.deleteUpload(id);
      this.draft.update(draft => draft ? { ...draft, uploads: draft.uploads.filter(x => x.id !== id) } : draft);
      this.removedPictures.update(ids => { const next = new Set(ids); next.delete(id); return next; });
    } catch (error) {
      this.restorePicture(id, index, wasSelected);
      this.feedback.show('Photo could not be removed. It has been restored. Please try again.', 'error');
    }
  }
  protected toggle(id: string) {
    if (this.busy()) return;
    const selected = this.selected();
    if (selected.includes(id)) this.selected.set(selected.filter(x => x !== id));
    else if (selected.length < 30) this.selected.set([...selected, id]);
    else this.error.set('Select up to 30 portfolio photos.');
    void this.persistStaging();
  }
  protected makeCover(id: string) { if (this.busy()) return; this.selected.update(ids => [id, ...ids.filter(x => x !== id)]); void this.persistStaging(); }
  protected remove(id: string) { if (this.busy()) return; this.selected.update(ids => ids.filter(x => x !== id)); void this.persistStaging(); }
  protected async save(published: boolean) {
    if (!this.draft() || this.busy() || this.uploading()) return;
    this.error.set(''); this.message.set(''); this.busy.set(true);
    try {
      if (!(await this.uploadStaged())) return;
      const draft = this.draft();
      if (!draft) return;
      const updated = { ...draft, published, photoIds: this.selected() };
      await this.api.save(updated);
      this.draft.set({ ...updated, photos: updated.photos.filter(photo => updated.photoIds.includes(photo.id)) });
      // Saving detaches previously published photos; delete their uploads afterward.
      const deletions = [...this.pendingDeletes.entries()];
      this.pendingDeletes.clear();
      for (const [id, state] of deletions) {
        if (updated.uploads.some(photo => photo.id === id)) {
          void this.finishDelete(id, state.index, false);
        } else {
          this.removedPictures.update(ids => { const next = new Set(ids); next.delete(id); return next; });
        }
      }
      await this.persistStaging(false);
      this.message.set(published ? 'Portfolio published.' : 'Draft saved. Your portfolio is private.');
    } catch (error) { this.error.set(this.errorText(error)); }
    finally { this.busy.set(false); }
  }
  protected async copyLink(id: string) {
    try { await navigator.clipboard.writeText(this.origin + '/p/' + id); this.message.set('Portfolio link copied.'); }
    catch { this.error.set('Could not copy the link. Use the public page link instead.'); }
  }
  private errorText(error: unknown) {
    return error instanceof HttpErrorResponse && typeof error.error?.error === 'string'
      ? error.error.error : 'Could not reach the portfolio service. Please try again.';
  }
}
