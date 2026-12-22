import { PortfolioShowcase } from './portfolio-showcase';
import { ContentSkeleton } from '../../shared/content-skeleton';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { PortfolioDraft, PortfolioImage, PortfolioService } from '../../core/portfolio/portfolio.service';

@Component({
  selector: 'app-portfolio-editor', imports: [FormsModule, RouterLink, ContentSkeleton, PortfolioShowcase],
  templateUrl: './portfolio-editor.html', styleUrl: './portfolio-editor.scss',
})
export class PortfolioEditor implements OnInit {
  private readonly api = inject(PortfolioService);
  protected readonly tab = signal<'studio' | 'photos' | 'preview'>('studio');
  protected readonly tabs = [{ id: 'studio', label: 'Studio details' }, { id: 'photos', label: 'Photographs' }, { id: 'preview', label: 'Preview & publish' }] as const;
  protected previewData(model: PortfolioDraft) {
    return { name: model.name, bio: model.bio, location: model.location, contactEmail: model.contactEmail, coverX: model.coverX ?? 50, coverY: model.coverY ?? 50,
      photos: this.selectedPreviews().flatMap(item => item.image ? [item.image] : []) };
  }
  protected setCoverPosition(position: { x: number; y: number }): void {
    this.draft.update(model => model ? { ...model, coverX: position.x, coverY: position.y } : model);
  }
  protected readonly draft = signal<PortfolioDraft | null>(null);
  protected readonly photos = signal<PortfolioImage[]>([]);
  protected readonly selected = signal<string[]>([]);
  protected readonly uploading = signal(false);
  protected readonly selectedPreviews = computed(() => {
    const images = new Map([...(this.draft()?.photos ?? []), ...(this.draft()?.uploads ?? []), ...this.photos()].map(photo => [photo.id, photo]));
    return this.selected().map(id => ({ id, image: images.get(id) }));
  });
  protected readonly page = signal(0);
  protected readonly hasMore = signal(false);
  protected readonly busy = signal(false);
  protected readonly photoBusy = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly origin = window.location.origin;

  async ngOnInit() { await this.load(); }
  protected async load() {
    this.busy.set(true); this.error.set('');
    try {
      const draft = await this.api.mine();
      this.draft.set(draft); this.selected.set(draft.photoIds);
      await this.loadPhotos();
    } catch (error) { this.error.set(this.errorText(error)); }
    finally { this.busy.set(false); }
  }
  protected async loadPhotos() {
    if (this.photoBusy()) return;
    this.photoBusy.set(true);
    try {
      const result = await this.api.photos(this.page());
      this.photos.update(existing => [...existing, ...result.items]);
      this.hasMore.set(result.hasMore);
    } catch (error) { this.error.set(this.errorText(error)); }
    finally { this.photoBusy.set(false); }
  }
  protected async uploadFiles(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (this.uploading()) return;
    this.uploading.set(true); this.error.set(''); this.message.set('');
    try {
      for (const file of files) {
        if (file.size > 10 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          this.error.set('Choose JPEG, PNG or WebP images up to 10 MB.'); continue;
        }
        if ((this.draft()?.uploads.length ?? 0) >= 30) { this.error.set('Direct upload library is full.'); break; }
        const image = await this.api.upload(file);
        this.draft.update(draft => draft ? { ...draft, uploads: [...draft.uploads, image] } : draft);
        if (this.selected().length < 30) this.selected.update(ids => [...ids, image.id]);
      }
      this.message.set('Images uploaded. Save your portfolio to update the public selection.');
    } catch (error) { this.error.set(this.errorText(error)); }
    finally { this.uploading.set(false); }
  }
  protected async deleteUpload(id: string) {
    if (this.selected().includes(id)) { this.error.set('Remove the photo from your selection and save first.'); return; }
    try {
      await this.api.deleteUpload(id);
      this.draft.update(draft => draft ? { ...draft, uploads: draft.uploads.filter(x => x.id !== id) } : draft);
      this.message.set('Upload removed.');
    } catch (error) { this.error.set(this.errorText(error)); }
  }
  protected async more() { this.page.update(n => n + 1); await this.loadPhotos(); }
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
    if (!draft || this.busy()) return;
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
