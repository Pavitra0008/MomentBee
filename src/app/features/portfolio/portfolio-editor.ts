import { PortfolioShowcase } from './portfolio-showcase';
import { ContentSkeleton } from '../../shared/content-skeleton';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { PortfolioDraft, PortfolioLayout, PortfolioService } from '../../core/portfolio/portfolio.service';

@Component({
  selector: 'app-portfolio-editor', imports: [FormsModule, RouterLink, ContentSkeleton, PortfolioShowcase],
  templateUrl: './portfolio-editor.html', styleUrl: './portfolio-editor.scss',
})
export class PortfolioEditor implements OnInit, OnDestroy {
  private progressTimer?: number;
  protected readonly uploadProgress = signal<{
    total: number; completed: number; failed: number; index: number; name: string;
    percent: number; phase: 'uploading' | 'processing' | 'finished'; remaining: number | null;
  } | null>(null);
  ngOnDestroy(): void { if (this.progressTimer !== undefined) window.clearInterval(this.progressTimer); }
  protected formatRemaining(seconds: number): string {
    if (seconds < 60) return Math.max(1, Math.ceil(seconds)) + ' sec';
    return Math.floor(seconds / 60) + ' min ' + Math.ceil(seconds % 60) + ' sec';
  }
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
  protected previewData(model: PortfolioDraft) {
    return { name: model.name, bio: model.bio, location: model.location, contactEmail: model.contactEmail, coverX: model.coverX ?? 50, coverY: model.coverY ?? 50, layout: model.layout ?? 'justified',
      photos: this.selectedPreviews().flatMap(item => item.image ? [item.image] : []) };
  }
  protected setCoverPosition(position: { x: number; y: number }): void {
    this.draft.update(model => model ? { ...model, coverX: position.x, coverY: position.y } : model);
  }
  protected readonly draft = signal<PortfolioDraft | null>(null);
  protected readonly selected = signal<string[]>([]);
  protected readonly uploading = signal(false);
  protected readonly selectedPreviews = computed(() => {
    const images = new Map([...(this.draft()?.photos ?? []), ...(this.draft()?.uploads ?? [])].map(photo => [photo.id, photo]));
    return this.selected().map(id => ({ id, image: images.get(id) }));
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
      this.draft.set(draft); this.selected.set(draft.photoIds);
    } catch (error) { this.error.set(this.errorText(error)); }
    finally { this.busy.set(false); }
  }
  protected async uploadFiles(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (this.uploading() || !files.length) return;
    this.error.set(''); this.message.set(''); this.uploadProgress.set(null);
    const valid = files.filter(file => file.size > 0 && file.size <= 10 * 1024 * 1024
      && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type));
    if (valid.length !== files.length) this.error.set('Choose JPEG, PNG or WebP images up to 10 MB each.');
    const available = 30 - (this.draft()?.uploads.length ?? 0);
    if (valid.length > available) this.error.set('Only ' + Math.max(0, available) + ' more direct uploads fit in your library.');
    const batch = valid.slice(0, Math.max(0, available));
    if (!batch.length) return;
    this.uploading.set(true);
    let completed = 0, failed = 0, duration = 0;
    try {
      for (let index = 0; index < batch.length; index++) {
        const file = batch[index], started = performance.now();
        let fraction = 0, processing = false;
        const refresh = () => {
          const elapsed = (performance.now() - started) / 1000;
          const average = index > 0 ? duration / index : null;
          // Processing time varies by image, so only show an estimate after a measured file.
          const remaining = average === null || elapsed > average ? null
            : Math.max(0, average - elapsed) + average * (batch.length - index - 1);
          this.uploadProgress.set({ total: batch.length, completed, failed, index: index + 1,
            name: file.name, percent: Math.min(99, Math.floor((index + fraction) * 100 / batch.length)),
            phase: processing ? 'processing' : 'uploading', remaining });
        };
        refresh();
        this.progressTimer = window.setInterval(refresh, 500);
        try {
          const image = await this.api.upload(file, (loaded, total) => {
            const ratio = total > 0 ? Math.min(1, loaded / total) : 0;
            fraction = ratio * .9;
            processing = ratio >= 1;
            refresh();
          });
          completed++;
          this.draft.update(draft => draft ? { ...draft, uploads: [...draft.uploads, image] } : draft);
          if (this.selected().length < 30) this.selected.update(ids => [...ids, image.id]);
        } catch (error) {
          failed++;
          this.error.set(this.errorText(error));
        } finally {
          duration += (performance.now() - started) / 1000;
          if (this.progressTimer !== undefined) window.clearInterval(this.progressTimer);
          this.progressTimer = undefined;
        }
      }
      this.uploadProgress.set({ total: batch.length, completed, failed, index: batch.length,
        name: '', percent: 100, phase: 'finished', remaining: 0 });
      if (completed) this.message.set(completed + ' photo' + (completed === 1 ? '' : 's') + ' uploaded. Save your portfolio to update the public selection.');
    } finally {
      if (this.progressTimer !== undefined) window.clearInterval(this.progressTimer);
      this.progressTimer = undefined;
      this.uploading.set(false);
    }
  }
  protected async deleteUpload(id: string) {
    if (this.selected().includes(id)) { this.error.set('Remove the photo from your selection and save first.'); return; }
    try {
      await this.api.deleteUpload(id);
      this.draft.update(draft => draft ? { ...draft, uploads: draft.uploads.filter(x => x.id !== id) } : draft);
      this.message.set('Upload removed.');
    } catch (error) { this.error.set(this.errorText(error)); }
  }
  protected toggle(id: string) {
    const selected = this.selected();
    if (selected.includes(id)) this.selected.set(selected.filter(x => x !== id));
    else if (selected.length < 30) this.selected.set([...selected, id]);
    else this.error.set('Select up to 30 portfolio photos.');
  }
  protected makeCover(id: string) { this.selected.update(ids => [id, ...ids.filter(x => x !== id)]); }
  protected remove(id: string) { this.selected.update(ids => ids.filter(x => x !== id)); }
  protected async save(published: boolean) {
    const draft = this.draft();
    if (!draft || this.busy() || this.uploading()) return;
    this.error.set(''); this.message.set(''); this.busy.set(true);
    const updated = { ...draft, published, photoIds: this.selected() };
    try {
      await this.api.save(updated);
      this.draft.set(updated);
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
