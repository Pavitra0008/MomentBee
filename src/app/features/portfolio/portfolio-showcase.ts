import { Component, ElementRef, HostListener, ViewChild, computed, inject, input, output, signal } from '@angular/core';
import { FeedbackService } from '../../shared/feedback.service';
import { PortfolioImage, PortfolioLayout, StudioDetails } from '../../core/portfolio/portfolio.service';

export interface ShowcaseData {
  details?: StudioDetails | null;
  name: string;
  bio: string | null;
  location: string | null;
  contactEmail: string | null;
  whatsappNumber?: string | null;
  photos: PortfolioImage[];
  coverX?: number;
  coverY?: number;
  layout?: PortfolioLayout;
}

@Component({
  selector: 'app-portfolio-showcase',
  templateUrl: './portfolio-showcase.html',
  styleUrl: './portfolio-showcase.scss',
})
export class PortfolioShowcase {
  readonly data = input.required<ShowcaseData>();
  readonly preview = input(false);
  readonly compact = input(false);
  readonly editableCover = input(false);
  readonly coverPositionChange = output<{ x: number; y: number }>();
  private readonly feedback = inject(FeedbackService);
  protected readonly dark = signal(false);
  protected readonly menuOpen = signal(false);
  protected readonly inquiryOpen = signal(false);
  protected readonly layoutOverride = signal<PortfolioLayout | null>(null);
  protected readonly layout = computed(() => this.layoutOverride() ?? this.data().layout ?? 'justified');
  protected readonly layouts: { id: PortfolioLayout; label: string }[] = [
    { id: 'justified', label: 'Justified' }, { id: 'masonry', label: 'Masonry' }, { id: 'mix', label: 'Editorial mix' }
  ];
  protected sectionLink(section: string): string { return window.location.pathname + window.location.search + '#' + section; }
  protected initials(): string {
    return (this.data().name || 'Photography Studio').trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('');
  }
  protected whatsappUrl(): string {
    const number = (this.data().whatsappNumber ?? '').replace(/\D/g, '');
    const message = 'Hi, I found your portfolio on MomentBee and would like to enquire about photography services.';
    return 'https://wa.me/' + number + '?text=' + encodeURIComponent(message);
  }
  @ViewChild('inquiryClose') private inquiryClose?: ElementRef<HTMLButtonElement>;
  private inquiryOpener: HTMLElement | null = null;
  private inquiryPackage = '';
  protected openInquiry(packageName = ''): void {
    this.inquiryPackage = packageName;
    this.inquiryOpener = document.activeElement as HTMLElement;
    this.inquiryOpen.set(true);
    setTimeout(() => this.inquiryClose?.nativeElement.focus());
  }
  protected closeInquiry(): void {
    this.inquiryOpen.set(false);
    this.inquiryOpener?.focus();
  }
  protected sendInquiry(event: Event, name: string, date: string, notes: string): void {
    event.preventDefault();
    const email = this.data().contactEmail;
    if (!email || this.preview()) return;
    const body = 'Name: ' + name + '\nEvent date: ' + (date || 'Not specified') + '\n\n' + notes;
    window.location.href = 'mailto:' + encodeURIComponent(email) + '?subject=' + encodeURIComponent(this.inquiryPackage ? 'Enquiry: ' + this.inquiryPackage : 'Photography availability enquiry') + '&body=' + encodeURIComponent(body);
    this.closeInquiry();
  }
  protected async share(): Promise<void> {
    try {
      if (navigator.share) await navigator.share({ title: this.data().name, url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); this.feedback.show('Portfolio link copied.'); }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) this.feedback.show('Could not share the portfolio link.', 'error');
    }
  }
  private drag: { pointerId: number; x: number; y: number; startX: number; startY: number; overflowX: number; overflowY: number } | null = null;
  protected startCoverDrag(event: PointerEvent, image: HTMLImageElement): void {
    if (!this.editableCover() || !image.naturalWidth || event.button !== 0) return;
    const rect = image.getBoundingClientRect();
    const scale = Math.max(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
    this.drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY,
      startX: this.data().coverX ?? 50, startY: this.data().coverY ?? 50,
      overflowX: Math.max(0, image.naturalWidth * scale - rect.width),
      overflowY: Math.max(0, image.naturalHeight * scale - rect.height) };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    event.preventDefault();
  }
  protected moveCover(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const clamp = (n: number) => Math.round(Math.max(0, Math.min(100, n)));
    this.coverPositionChange.emit({
      x: drag.overflowX > 1 ? clamp(drag.startX - (event.clientX - drag.x) * 100 / drag.overflowX) : drag.startX,
      y: drag.overflowY > 1 ? clamp(drag.startY - (event.clientY - drag.y) * 100 / drag.overflowY) : drag.startY,
    });
  }
  protected endCoverDrag(): void { this.drag = null; }
  protected coverKey(event: KeyboardEvent): void {
    const directions: Record<string, [number, number]> = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] };
    const delta = directions[event.key];
    if (!delta) return;
    event.preventDefault();
    const clamp = (n: number) => Math.max(0, Math.min(100, n));
    this.coverPositionChange.emit({ x: clamp((this.data().coverX ?? 50) + delta[0]), y: clamp((this.data().coverY ?? 50) + delta[1]) });
  }
  protected resetCover(): void { this.coverPositionChange.emit({ x: 50, y: 50 }); }
  protected measurePhoto(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (image.naturalWidth && image.naturalHeight) image.closest<HTMLElement>('.work-photo')?.style.setProperty('--ratio', String(Math.max(.5, Math.min(2.5, image.naturalWidth / image.naturalHeight))));
  }
  protected readonly activePhoto = signal<number | null>(null);
  @ViewChild('closeButton') private closeButton?: ElementRef<HTMLButtonElement>;
  private opener: HTMLElement | null = null;
  protected openPhoto(index: number, event: MouseEvent): void {
    this.opener = event.currentTarget as HTMLElement;
    this.activePhoto.set(index);
    setTimeout(() => this.closeButton?.nativeElement.focus());
  }
  protected closePhoto(): void {
    this.activePhoto.set(null);
    this.opener?.focus();
  }
  protected step(direction: number): void {
    const index = this.activePhoto(), count = this.data().photos.length;
    if (index !== null && count) this.activePhoto.set((index + direction + count) % count);
  }
  @HostListener('document:keydown', ['$event'])
  protected handleKey(event: KeyboardEvent): void {
    if (this.inquiryOpen() && event.key === 'Escape') { this.closeInquiry(); return; }
    if (this.activePhoto() === null) return;
    if (event.key === 'Escape') { event.preventDefault(); this.closePhoto(); }
    if (event.key === 'ArrowRight') { event.preventDefault(); this.step(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); this.step(-1); }
  }
}
