import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import QRCode from 'qrcode';
import { EventApiService, eventApiErrorMessage } from '../../core/events/event-api.service';
import { ApiDiagnosticsService } from '../../core/logging/api-diagnostics.service';
import { MomentEvent, readCreatedEvents, replaceCreatedEvent } from './event-data';

@Component({
  selector: 'app-event-share-page',
  imports: [DatePipe, RouterLink],
  templateUrl: './event-share-page.html',
  styleUrl: './event-share-page.scss',
})
export class EventSharePage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly eventApi = inject(EventApiService);
  protected readonly diagnostics = inject(ApiDiagnosticsService);
  private eventId = this.route.snapshot.paramMap.get('eventId') ?? '';
  protected readonly folderId = this.route.snapshot.queryParamMap.get('folderId');
  protected readonly folderName = this.route.snapshot.queryParamMap.get('folderName');

  protected readonly event = signal<MomentEvent | null>(readCreatedEvents().find((item) => item.id === this.eventId) ?? null);
  protected readonly busy = signal(true);
  protected readonly error = signal('');
  protected readonly url = signal('');
  protected readonly qrCode = signal('');
  protected readonly expiresAt = signal<string | null>(null);
  protected readonly copied = signal(false);

  constructor() {
    void this.generateLink();
  }

  protected async generateLink(): Promise<void> {
    if (this.busy() && this.url()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const currentEvent = this.event();
      if (currentEvent?.sample) throw new Error('Sample events are read-only. Create your own event to make a guest link.');

      if (!this.isApiEventId(this.eventId)) {
        if (!currentEvent) throw new Error('This event is stored only in the browser and could not be found. Return to the dashboard and open the event again.');
        const created = await this.eventApi.createEvent({
          name: currentEvent.title,
          location: currentEvent.location,
          eventType: currentEvent.eventType ?? 'Other celebration',
          eventDate: this.toInputDate(currentEvent.date),
          timezone: currentEvent.timezone ?? 'Asia/Kolkata',
          guestGalleryEnabled: currentEvent.access !== 'private',
        });
        const migrated = { ...currentEvent, id: created.id, timezone: created.timezone };
        replaceCreatedEvent(currentEvent.id, migrated);
        this.event.set(migrated);
        this.eventId = created.id;
        void this.router.navigate(['/dashboard/events', created.id, 'share'], {
          queryParams: { expiresInDays: this.expiryDays() ?? 'never' },
          replaceUrl: true,
        });
      }

      const result = await this.eventApi.createShareLink(this.eventId, this.expiryDays(), this.folderId);
      console.info('[MomentBee Share] Guest link generated', {
        eventId: this.eventId,
        expiresAt: result.expiresAt,
      });
      const isLocalhost = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
      const appOrigin = isLocalhost ? 'https://momentbee.pavitrakadam141.workers.dev' : location.origin;
      const shareUrl = `${appOrigin}/g/${encodeURIComponent(this.eventId)}/${encodeURIComponent(result.token)}`;
      const qr = await QRCode.toDataURL(shareUrl, { width: 320, margin: 2, color: { dark: '#292522', light: '#fffdfa' } });
      this.url.set(shareUrl);
      this.qrCode.set(qr);
      this.expiresAt.set(result.expiresAt);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      this.error.set(message.startsWith('Sample events are read-only') || message.startsWith('This event is stored only')
        ? message
        : eventApiErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async copyLink(): Promise<void> {
    if (!this.url() || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(this.url());
      this.copied.set(true);
      window.setTimeout(() => this.copied.set(false), 2200);
    } catch {
      this.error.set('Clipboard access was blocked. Select and copy the link directly.');
    }
  }

  protected expiryLabel(): string {
    const value = this.route.snapshot.queryParamMap.get('expiresInDays');
    if (value === 'never') return 'No expiry';
    const days = Number(value ?? '30');
    return Number.isInteger(days) && days > 0 ? `${days} days` : '30 days';
  }

  protected backLink(): string[] { return ['/dashboard/events', this.eventId]; }

  private expiryDays(): number | null {
    const value = this.route.snapshot.queryParamMap.get('expiresInDays');
    if (value === 'never') return null;
    const days = Number(value ?? '30');
    return Number.isInteger(days) && days >= 1 && days <= 365 ? days : 30;
  }

  private isApiEventId(id: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
  }

  private toInputDate(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
