import { ContentSkeleton } from '../../shared/content-skeleton';
import { FeedbackService } from '../../shared/feedback.service';
import { GlobalLoadingService } from '../../shared/components/global-loader/global-loading.service';
import { Component, ElementRef, HostListener, OnDestroy, ViewChild, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { PhotoDownloadList, startPhotoDownloads } from '../../shared/components/photo-download-list/photo-download-list';
import { PhotoFileDownload } from '../../core/events/event-api.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EventStatus, MomentEvent, readCreatedEvents, sampleEvents, updateCreatedEvent } from './event-data';
import { EventApiService, EventPhoto, EventFolder, GuestLayout, eventApiErrorMessage } from '../../core/events/event-api.service';
import { AccountPlan, AccountPlanService } from '../../core/account/account-plan.service';

interface CachedPhotoView { key: string; photos: EventPhoto[]; cursor: string | null; hasMore: boolean; loadedAt: number; }

interface PreviewPhoto { id: string; file: File; contentType: string; url: string; progress: number; state: 'ready' | 'uploading' | 'processing' | 'failed' | 'demo-done' | 'duplicate'; }

const MAX_CONCURRENT_UPLOADS = 4;
const MAX_CONCURRENT_STATUS_CHECKS = 8;
const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
};
const SUPPORTED_IMAGE_TYPES = new Set(Object.values(MIME_BY_EXTENSION));

@Component({
  selector: 'app-event-gallery-page',
  imports: [RouterLink, DecimalPipe, PhotoDownloadList, ContentSkeleton],
  templateUrl: './event-gallery-page.html',
  styleUrl: './event-gallery-page.scss',
})
export class EventGalleryPage implements OnDestroy {
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly eventId = this.route.snapshot.paramMap.get('eventId');
  private readonly feedback = inject(FeedbackService);
  private readonly eventApi = inject(EventApiService);
  private readonly planService = inject(AccountPlanService);
  private readonly globalLoading = inject(GlobalLoadingService);
  protected readonly plan = signal<AccountPlan | null>(null);
  protected readonly planLoading = signal(false);
  protected readonly planError = signal(false);
  protected readonly canUpload = computed(() => {
    const plan = this.plan();
    const now = Date.now();
    return !!plan && plan.status === 'active' && Date.parse(plan.startsAt) <= now
      && (!plan.endsAt || Date.parse(plan.endsAt) > now)
      && plan.photosRemaining !== null && plan.photosRemaining > 0;
  });
  protected readonly event = signal<MomentEvent | null>([...readCreatedEvents(), ...sampleEvents].find((item) => item.id === this.eventId) ?? null);
  protected readonly layouts: { id: GuestLayout; name: string; description: string }[] = [
    { id: 'justified', name: 'Justified', description: 'Neat rows with natural proportions' },
    { id: 'masonry', name: 'Masonry', description: 'Staggered columns of varied heights' },
    { id: 'mix', name: 'Editorial Mix', description: 'Large feature images and smaller tiles' },
    { id: 'feed', name: 'Vertical Feed', description: 'One large photo at a time' },
  ];
  protected readonly guestLayout = signal<GuestLayout>('justified');
  protected readonly savedLayout = signal<GuestLayout>('justified');
  protected readonly layoutBusy = signal(false);
  protected readonly layoutMessage = signal('');
  protected readonly layoutLoaded = signal(false);
  private async loadGuestLayout(): Promise<void> {
    if (!this.eventId) return;
    try {
      const result = await this.eventApi.getGuestLayout(this.eventId);
      this.guestLayout.set(result.layout); this.savedLayout.set(result.layout);
      this.layoutLoaded.set(true);
    } catch { this.layoutMessage.set('Could not load the guest layout. Refresh to try again.'); }
  }
  protected async saveGuestLayout(): Promise<void> {
    if (!this.eventId || this.layoutBusy() || !this.layoutLoaded()) return;
    this.layoutBusy.set(true); this.layoutMessage.set('');
    try {
      const result = await this.eventApi.saveGuestLayout(this.eventId, this.guestLayout());
      this.savedLayout.set(result.layout); this.layoutMessage.set('Guest gallery style saved.');
    } catch (error) { this.layoutMessage.set(eventApiErrorMessage(error)); }
    finally { this.layoutBusy.set(false); }
  }
  protected chooseLayout(layout: GuestLayout): void { this.guestLayout.set(layout); this.layoutMessage.set(''); }
  protected readonly editingName = signal(false);
  protected readonly nameDraft = signal('');
  protected readonly nameBusy = signal(false);
  protected readonly nameError = signal('');
  @ViewChild('nameInput') set nameInput(input: ElementRef<HTMLInputElement> | undefined) {
    if (input) { input.nativeElement.focus(); input.nativeElement.select(); }
  }

  protected startNameEdit(): void {
    const current = this.event();
    if (!current || current.sample) return;
    this.nameDraft.set(current.title);
    this.nameError.set('');
    this.editingName.set(true);
  }

  protected cancelNameEdit(): void {
    if (this.nameBusy()) return;
    this.editingName.set(false);
    this.nameError.set('');
  }

  protected async saveEventName(): Promise<void> {
    const current = this.event();
    const name = this.nameDraft().trim();
    if (!current || current.sample || this.nameBusy()) return;
    if (!name || name.length > 200) { this.nameError.set('Enter an event name up to 200 characters.'); return; }
    if (name === current.title) { this.cancelNameEdit(); return; }
    this.nameBusy.set(true);
    this.nameError.set('');
    try {
      const result = await this.eventApi.renameEvent(current.id, name);
      const updated = { ...current, title: result.name };
      this.event.set(updated);
      updateCreatedEvent(updated);
      this.editingName.set(false);
    } catch (error) { this.nameError.set(eventApiErrorMessage(error)); }
    finally { this.nameBusy.set(false); }
  }

  protected readonly photoViews = signal<CachedPhotoView[]>([]);
  protected readonly activePhotoViewKey = computed(() => this.folderFilter() ?? 'unfiled');
  protected readonly folders = signal<EventFolder[]>([]);
  protected readonly folderFilter = signal<string | null>(null);
  protected readonly folderMessage = signal('');
  protected readonly folderBusy = signal(false);
  protected readonly folderName = signal('');
  protected readonly movePickerOpen = signal(false);
  protected readonly lastMove = signal<{ ids: string[]; folderId: string | null } | null>(null);
  protected readonly folderFilterName = computed(() =>
    this.folders().find(folder => folder.id === this.folderFilter())?.name ?? 'All photos');
  private async loadFolders(): Promise<void> {
    if (!this.eventId) return;
    try { this.folders.set(await this.eventApi.getFolders(this.eventId)); }
    catch (error) { this.folderMessage.set(eventApiErrorMessage(error)); }
  }
  protected async createFolder(name = this.folderName()): Promise<void> {
    if (!this.eventId || !name.trim() || this.folderBusy()) return;
    this.folderBusy.set(true);
    try {
      await this.eventApi.createFolder(this.eventId, name.trim());
      this.folderName.set('');
      this.folderMessage.set('Folder created.');
      await this.loadFolders();
    } catch (error) { this.folderMessage.set(eventApiErrorMessage(error)); }
    finally { this.folderBusy.set(false); }
  }
  protected async renameFolder(folder: EventFolder): Promise<void> {
    const name = window.prompt('New folder name', folder.name)?.trim();
    if (!this.eventId || !name || this.folderBusy()) return;
    this.folderBusy.set(true);
    try { await this.eventApi.renameFolder(this.eventId, folder.id, name); await this.loadFolders(); this.folderMessage.set('Folder renamed.'); }
    catch (error) { this.folderMessage.set(eventApiErrorMessage(error)); }
    finally { this.folderBusy.set(false); }
  }
  protected async deleteFolder(folder: EventFolder): Promise<void> {
    if (!this.eventId || this.folderBusy() || !window.confirm('Delete this folder? Its photos will remain in the event.')) return;
    this.folderBusy.set(true);
    try {
      await this.eventApi.deleteFolder(this.eventId, folder.id);
      if (this.folderFilter() === folder.id) this.folderFilter.set(null);
      this.movePickerOpen.set(false);
      this.photoViews.set([]);
      await Promise.all([this.loadFolders(), this.loadSavedPhotos()]);
      this.folderMessage.set('Folder deleted. Photos were preserved.');
    } catch (error) { this.folderMessage.set(eventApiErrorMessage(error)); }
    finally { this.folderBusy.set(false); }
  }
  protected async filterFolder(id: string | null): Promise<void> {
    if (this.savedPhotosLoading() || this.folderFilter() === id) return;
    this.closeFolderMenus();
    this.folderFilter.set(id);
    this.selectedPhotoIds.set([]);
    const cached = this.photoViews().find(view => view.key === this.activePhotoViewKey());
    if (cached && Date.now() - cached.loadedAt < 12 * 60 * 1000) {
      this.savedPhotos.set(cached.photos);
      this.photoCursor.set(cached.cursor);
      this.hasMorePhotos.set(cached.hasMore);
      this.savedPhotosError.set('');
      return;
    }
    this.photoViews.update(views => views.filter(view => view.key !== this.activePhotoViewKey()));
    this.savedPhotos.set([]);
    this.photoCursor.set(null);
    this.hasMorePhotos.set(false);
    await this.loadSavedPhotos();
  }

  protected positionFolderMenu(event: Event): void {
    const menu = event.currentTarget as HTMLDetailsElement;
    if (!menu.open) return;
    this.closeFolderMenus(menu);
    const anchor = menu.querySelector('summary')!.getBoundingClientRect();
    const panel = menu.querySelector<HTMLElement>('.folder-menu-panel')!;
    panel.style.top = Math.max(8, Math.min(anchor.bottom + 4, window.innerHeight - panel.offsetHeight - 8)) + 'px';
    panel.style.left = Math.max(8, Math.min(anchor.right - panel.offsetWidth, window.innerWidth - panel.offsetWidth - 8)) + 'px';
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    this.movePickerOpen.set(false);
    const target = event.target as Node | null;
    this.host.nativeElement.querySelectorAll<HTMLDetailsElement>('.folder-tile__menu[open]')
      .forEach(menu => { if (!target || !menu.contains(target)) menu.open = false; });
  }

  @HostListener('window:scroll')
  @HostListener('window:resize')
  protected onViewportChange(): void { this.closeFolderMenus(); }

  @HostListener('document:keydown.escape')
  protected closeFolderMenus(except?: HTMLDetailsElement): void {
    this.host.nativeElement.querySelectorAll<HTMLDetailsElement>('.folder-tile__menu[open]')
      .forEach(menu => { if (menu !== except) menu.open = false; });
  }

  // Preserve the previous folder so the move can be undone.
  protected async confirmMove(folderId: string | null, folderName: string): Promise<void> {
    this.movePickerOpen.set(false);
    const count = this.selectedPhotoIds().length;
    if (!count) return;
    if (!this.eventId || !this.selectedPhotoIds().length || this.folderBusy()) return;
    this.folderBusy.set(true);
    try {
      const previous = { ids: [...this.selectedPhotoIds()], folderId: this.folderFilter() };
      await this.eventApi.assignFolder(this.eventId, folderId, previous.ids);
      this.lastMove.set(previous);
      this.photoViews.set([]);
      await Promise.all([this.loadFolders(), this.loadSavedPhotos()]);
      this.feedback.show("Moved " + count + " photo" + (count === 1 ? "" : "s") + " to " + folderName + ".");
    } catch (error) { this.folderMessage.set(eventApiErrorMessage(error)); }
    finally { this.folderBusy.set(false); }
  }
  protected async undoMove(): Promise<void> {
    const move = this.lastMove();
    if (!move || !this.eventId || this.folderBusy()) return;
    this.folderBusy.set(true);
    try {
      await this.eventApi.assignFolder(this.eventId, move.folderId, move.ids);
      this.lastMove.set(null);
      this.photoViews.set([]);
      await Promise.all([this.loadFolders(), this.loadSavedPhotos()]);
      this.feedback.show('Move undone.');
    } catch (error) { this.folderMessage.set(eventApiErrorMessage(error)); }
    finally { this.folderBusy.set(false); }
  }
  protected readonly photos = signal<PreviewPhoto[]>([]);
  protected readonly savedPhotos = signal<EventPhoto[]>([]);
  protected readonly savedPhotosLoading = signal(false);
  protected readonly savedPhotosError = signal('');
  protected readonly photoCursor = signal<string | null>(null);
  protected readonly hasMorePhotos = signal(false);
  protected readonly selectedPhotoIds = signal<string[]>([]);
  protected readonly allCurrentPageSelected = computed(() => this.savedPhotos().length > 0
    && this.savedPhotos().slice(0, 300).every((photo) => this.selectedPhotoIds().includes(photo.id)));
  protected readonly errors = signal<string[]>([]);
  protected readonly isDemoRunning = signal(false);
  protected readonly isDownloadingAll = signal(false);
  protected readonly downloadFiles = signal<PhotoFileDownload[]>([]);
  protected readonly coverPhotoId = signal<string | null>(null);
  protected readonly coverBusy = signal(false);
  protected readonly eventLoading = signal(false);
  protected readonly coverMessage = signal('');
  protected readonly readyCount = computed(() => this.photos().filter((photo) => photo.state === 'ready').length);
  protected readonly completedCount = computed(() => this.photos().filter((photo) => (photo.state === 'demo-done' || photo.state === 'duplicate')).length);
  protected readonly shareExpiryDays = signal<number | null>(30);

  constructor() {
    const currentEvent = this.event();
    if (currentEvent && !currentEvent.sample) { void this.loadFolders(); void this.loadGuestLayout(); }
    if (currentEvent && !currentEvent.sample) {
      void this.loadCover();
      void this.loadSavedPhotos();
      void this.refreshPlan();
    } else if (!currentEvent && this.eventId && /^[0-9a-f-]{36}$/i.test(this.eventId)) {
      void this.loadEventFromApi(this.eventId);
    }
  }

  private async loadEventFromApi(id: string): Promise<void> {
    this.eventLoading.set(true);
    try {
      const item = await this.eventApi.getEvent(id);
      const date = item.eventDate ? new Date(`${item.eventDate}T12:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric', month: 'long', year: 'numeric',
      }) : 'Date not set';
      void this.loadGuestLayout();
      this.event.set({
        id: item.id, title: item.name, date, location: item.location ?? '',
        eventType: item.eventType ?? undefined, timezone: item.timezone,
        status: item.status === 'active' ? 'live' : item.status === 'archived' ? 'completed' : 'upcoming',
        photoCount: item.photoCount, cover: item.coverUrl ?? '', access: item.guestGalleryEnabled ? 'link' : 'private',
      });
      this.coverPhotoId.set(item.coverPhotoId);
      await Promise.all([this.loadSavedPhotos(), this.refreshPlan(), this.loadFolders()]);
    } catch {
      this.coverMessage.set('Could not load this event.');
    } finally { this.eventLoading.set(false); }
  }

  private async loadCover(): Promise<void> {
    if (!this.eventId) return;
    try { this.coverPhotoId.set((await this.eventApi.getEvent(this.eventId)).coverPhotoId); }
    catch { this.coverMessage.set('Could not load the current cover. Refresh and try again.'); }
  }
  protected readonly deletingPhotoId = signal<string | null>(null);

  protected async deletePhoto(photo: EventPhoto): Promise<void> {
    const event = this.event();
    if (!event || event.sample || this.deletingPhotoId()) return;
    if (!window.confirm('Delete this photo permanently? It will also be removed from the guest gallery.')) return;
    this.deletingPhotoId.set(photo.id);
    this.savedPhotosError.set('');
    try {
      await this.eventApi.deletePhoto(event.id, photo.id);
      this.removeCachedPhoto(photo.id);
      this.selectedPhotoIds.update(ids => ids.filter(id => id !== photo.id));
      if (this.coverPhotoId() === photo.id) this.coverPhotoId.set(null);
    } catch (error) {
      this.savedPhotosError.set(eventApiErrorMessage(error));
    } finally { this.deletingPhotoId.set(null); }
  }

  protected togglePhotoFromCard(id: string): void {
    if (this.isDownloadingAll() || this.deletingPhotoId()) return;
    this.selectedPhotoIds.update(ids => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]);
  }

  protected async setSelectedCover(): Promise<void> {
    const ids = this.selectedPhotoIds();
    if (ids.length === 1) await this.setCover(ids[0]);
  }

  protected async deleteSelectedPhotos(): Promise<void> {
    const event = this.event();
    const ids = [...this.selectedPhotoIds()];
    if (!event || event.sample || !ids.length || this.deletingPhotoId() ||
      !window.confirm('Permanently delete ' + ids.length + ' selected photo(s)? They will also be removed from the guest gallery.')) return;
    this.savedPhotosError.set('');
    for (const id of ids) {
      this.deletingPhotoId.set(id);
      try {
        await this.eventApi.deletePhoto(event.id, id);
        this.removeCachedPhoto(id);
        this.selectedPhotoIds.update(selected => selected.filter(item => item !== id));
        if (this.coverPhotoId() === id) this.coverPhotoId.set(null);
      } catch (error) { this.savedPhotosError.set(eventApiErrorMessage(error)); break; }
      finally { this.deletingPhotoId.set(null); }
    }
    await this.loadFolders();
  }

  protected async setCover(photoId: string | null): Promise<void> {
    const current = this.event();
    if (!current || current.sample || this.coverBusy()) return;
    this.coverBusy.set(true);
    this.coverMessage.set('');
    try {
      await this.eventApi.setEventCover(current.id, photoId);
      this.coverPhotoId.set(photoId);
      this.coverMessage.set(photoId ? 'Event cover updated for your dashboard and guest gallery.' : 'Event cover removed.');
    } catch (error) {
      this.coverMessage.set(eventApiErrorMessage(error));
    } finally { this.coverBusy.set(false); }
  }
  protected async refreshPlan(): Promise<boolean> {
    if (this.planLoading()) return false;
    this.planLoading.set(true);
    this.planError.set(false);
    try {
      this.plan.set(await this.planService.getPlan());
      return this.canUpload();
    } catch {
      this.plan.set(null);
      this.planError.set(true);
      return false;
    } finally {
      this.planLoading.set(false);
    }
  }

  protected async loadSavedPhotos(direction: 'first' | 'next' = 'first'): Promise<void> {
    const currentEvent = this.event();
    if (!currentEvent || currentEvent.sample || this.savedPhotosLoading()) return;
    if (direction === 'next' && !this.hasMorePhotos()) return;
    const key = this.activePhotoViewKey();
    const cached = this.photoViews().find(view => view.key === key);
    if (direction === 'next' && cached && Date.now() - cached.loadedAt >= 12 * 60 * 1000) {
      await this.refreshPhotos();
      return;
    }
    const cursor = direction === 'next' ? this.photoCursor() : null;
    this.savedPhotosLoading.set(true);
    this.savedPhotosError.set('');
    try {
      const page = await this.eventApi.getEventPhotos(currentEvent.id, cursor, this.folderFilter(), !this.folderFilter());
      const existing = this.photoViews().find(view => view.key === key);
      const photos = direction === 'next' ? [...new Map([...this.savedPhotos(), ...page.items].map(photo => [photo.id, photo])).values()] : page.items;
      const view: CachedPhotoView = {
        key, photos, cursor: page.nextCursor, hasMore: page.hasMore,
        loadedAt: direction === 'next' && existing ? existing.loadedAt : Date.now(),
      };
      this.photoViews.update(views => [...views.filter(item => item.key !== key), view]);
      this.savedPhotos.set(photos);
      this.photoCursor.set(page.nextCursor);
      this.hasMorePhotos.set(page.hasMore);
      if (direction === 'first') this.selectedPhotoIds.set([]);
    } catch (error) {
      this.savedPhotosError.set(eventApiErrorMessage(error));
    } finally {
      this.savedPhotosLoading.set(false);
    }
  }

  protected async refreshPhotos(): Promise<void> {
    if (this.savedPhotosLoading()) return;
    this.photoViews.set([]);
    this.photoViews.update(views => views.filter(view => view.key !== this.activePhotoViewKey()));
    this.savedPhotos.set([]);
    await this.loadSavedPhotos();
  }

  protected onThumbnailError(key: string): void {
    const view = this.photoViews().find(item => item.key === key);
    if (key === this.activePhotoViewKey() && view && Date.now() - view.loadedAt >= 12 * 60 * 1000)
      void this.refreshPhotos();
  }

  private removeCachedPhoto(id: string): void {
    this.photoViews.update(views => views.map(view => ({ ...view, photos: view.photos.filter(photo => photo.id !== id) })));
    this.savedPhotos.update(photos => photos.filter(photo => photo.id !== id));
  }

  protected isPhotoSelected(photoId: string): boolean { return this.selectedPhotoIds().includes(photoId); }

  protected togglePhotoSelection(photoId: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const selected = this.selectedPhotoIds();
    this.selectedPhotoIds.set(checked ? [...new Set([...selected, photoId])] : selected.filter((id) => id !== photoId));
  }

  protected toggleCurrentPageSelection(): void {
    const pageIds = this.savedPhotos().slice(0, 300).map((photo) => photo.id);
    const selected = this.selectedPhotoIds();
    this.selectedPhotoIds.set(this.allCurrentPageSelected()
      ? selected.filter((id) => !pageIds.includes(id))
      : pageIds);
  }

  protected async downloadSelectedPhotos(): Promise<void> {
    const currentEvent = this.event();
    const photoIds = this.selectedPhotoIds();
    if (!currentEvent || currentEvent.sample || !photoIds.length || this.isDownloadingAll()) return;
    this.isDownloadingAll.set(true);
    this.savedPhotosError.set('');
    try {
      const files = await this.eventApi.getEventDownloadFiles(currentEvent.id, photoIds);
      this.downloadFiles.set(files);
      startPhotoDownloads(files);
    } catch (error) {
      this.savedPhotosError.set(eventApiErrorMessage(error));
    } finally {
      this.isDownloadingAll.set(false);
    }
  }

  protected shareFolder(folder: EventFolder): void {
    const currentEvent = this.event();
    if (!currentEvent || currentEvent.sample) return;
    void this.router.navigate(['/dashboard/events', currentEvent.id, 'share'], {
      queryParams: { folderId: folder.id, folderName: folder.name, expiresInDays: this.shareExpiryDays() ?? 'never' },
    });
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
    if (!this.canUpload() || this.planLoading()) { input.value = ''; return; }
    const rejected: string[] = [];
    const current = this.photos();
    const additions: PreviewPhoto[] = [];
    for (const file of Array.from(input.files ?? [])) {
      const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      const contentType = SUPPORTED_IMAGE_TYPES.has(file.type.toLowerCase())
        ? file.type.toLowerCase()
        : MIME_BY_EXTENSION[extension];
      if (!contentType) { rejected.push(`${file.name}: use a JPEG, PNG, or WebP image. Convert HEIC/HEIF photos to JPEG first.`); continue; }
      if (file.size < 1 || file.size > MAX_PHOTO_BYTES) { rejected.push(`${file.name}: each image must be 25 MB or smaller.`); continue; }
      if (current.length + additions.length >= 40) { rejected.push('You can preview up to 40 images at a time.'); break; }
      additions.push({ id: `${file.name}-${file.lastModified}-${Math.random()}`, file, contentType, url: URL.createObjectURL(file), progress: 0, state: 'ready' });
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

  protected async saveUploadedPhotos(): Promise<void> {
    if (this.isDemoRunning() || !this.completedCount()) return;
    await this.refreshPhotos();
    if (this.savedPhotosError()) return;
    for (const photo of this.photos().filter(item => (item.state === 'demo-done' || item.state === 'duplicate'))) this.removePhoto(photo.id);
  }

  protected async uploadSelected(): Promise<void> {
    if (this.isDemoRunning() || !this.readyCount()) return;
    const end = this.globalLoading.begin('upload');
    try { await this.performUploadSelected(); } finally { end(); }
  }

  private async performUploadSelected(): Promise<void> {
    if (this.isDemoRunning() || !this.readyCount()) return;
    const currentEvent = this.event();
    if (!currentEvent || currentEvent.sample) return;
    this.isDemoRunning.set(true);
    this.errors.set([]);
    // Recheck immediately before sending files, since the plan may have changed.
    if (!await this.refreshPlan()) {
      this.errors.set(['Your plan could not be confirmed for upload. Check your plan or try again.']);
      this.isDemoRunning.set(false);
      return;
    }
    if (this.readyCount() > (this.plan()?.photosRemaining ?? 0)) {
      this.errors.set(['These photos exceed your remaining allowance. Remove some photos or choose a larger plan.']);
      this.isDemoRunning.set(false);
      return;
    }
    const failed: string[] = [];
    const queue = this.photos().filter(item => item.state === 'ready');
    const uploaded: Array<{ photo: PreviewPhoto; photoId: string }> = [];
    let nextUpload = 0;
    let stopUploads = false;
    const updatePhoto = (id: string, changes: Partial<PreviewPhoto>): void => {
      this.photos.update(photos => photos.map(item => item.id === id ? { ...item, ...changes } : item));
    };

    try {
      const uploadWorker = async (): Promise<void> => {
        while (!stopUploads && nextUpload < queue.length) {
          const photo = queue[nextUpload++];
          let objectUploaded = false;
          updatePhoto(photo.id, { state: 'uploading', progress: 5 });
          try {
            const target = await this.eventApi.createPhotoUploadUrl(currentEvent.id, photo.file, photo.contentType);
            await this.eventApi.uploadPhotoToStorage(target.uploadUrl, photo.file, target.contentType,
              percent => updatePhoto(photo.id, { progress: 10 + Math.round(percent * 0.75) }));
            objectUploaded = true;
            updatePhoto(photo.id, { state: 'processing', progress: 90 });
            await this.eventApi.completePhotoUpload(currentEvent.id, target.photoId);
            updatePhoto(photo.id, { state: 'demo-done', progress: 100 });
            uploaded.push({ photo, photoId: target.photoId });
          } catch (error) {
            failed.push(`${photo.file.name}: ${eventApiErrorMessage(error)}`);
            updatePhoto(photo.id, { state: objectUploaded ? 'failed' : 'ready', progress: objectUploaded ? 90 : 0 });
            if (error instanceof HttpErrorResponse && (error.status === 403 || error.status === 409)) stopUploads = true;
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(MAX_CONCURRENT_UPLOADS, queue.length) }, () => uploadWorker()));

      // Uploads keep moving while the backend processes earlier photos.
      let nextStatus = 0;
      const statusWorker = async (): Promise<void> => {
        while (nextStatus < uploaded.length) {
          const { photo, photoId } = uploaded[nextStatus++];
          try {
            const status = await this.waitForPhotoProcessing(currentEvent.id, photoId);
            if (status === 'ready') updatePhoto(photo.id, { state: 'demo-done', progress: 100 });
            else if (status === 'duplicate') updatePhoto(photo.id, { state: 'duplicate', progress: 100 });
            else if (status === 'failed') {
              failed.push(`${photo.file.name}: image processing failed. Check the backend logs.`);
              updatePhoto(photo.id, { state: 'failed', progress: 100 });
            } else {
              failed.push(`${photo.file.name}: still processing. It will appear in the gallery when ready.`);
            }
          } catch (error) {
            failed.push(`${photo.file.name}: uploaded, but status could not be checked. Refresh the gallery shortly.`);
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(MAX_CONCURRENT_STATUS_CHECKS, uploaded.length) }, () => statusWorker()));
    } finally {
      this.errors.set(failed);
      this.isDemoRunning.set(false);
      await this.refreshPlan();

    }
  }
  protected statusLabel(state: PreviewPhoto['state']): string {
    if (state === 'ready') return 'Ready to upload';
    if (state === 'uploading') return 'Uploading to storage';
    if (state === 'processing') return 'Preparing gallery versions';
    if (state === 'duplicate') return 'Duplicate skipped';
    if (state === 'failed') return 'Processing failed';
    return 'Uploaded';
  }

  private async waitForPhotoProcessing(eventId: string, photoId: string): Promise<'ready' | 'failed' | 'pending' | 'duplicate'> {
    for (let attempt = 0; attempt < 120; attempt++) {
      const status = await this.eventApi.getPhotoProcessingStatus(eventId, photoId);
      if (status.status === 'ready') return 'ready';
      if (status.status === 'duplicate') return 'duplicate';
      if (status.status === 'failed' || status.status === 'deleted' || status.status === 'deleting') return 'failed';
      await new Promise((resolve) => window.setTimeout(resolve, 1000));
    }
    return 'pending';
  }

  ngOnDestroy(): void {
    for (const photo of this.photos()) URL.revokeObjectURL(photo.url);
  }
}
