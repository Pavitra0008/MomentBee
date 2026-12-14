import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EventStatus, MomentEvent, readCreatedEvents, removeCreatedEvent, replaceCreatedEvent, sampleEvents, updateCreatedEvent } from '../events/event-data';
import { AuthService } from '../../core/auth/auth.service';
import { EventApiService } from '../../core/events/event-api.service';
import QRCode from 'qrcode';

type EventFilter = 'all' | EventStatus;

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, ReactiveFormsModule],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.scss',
})
export class DashboardPage {
  protected readonly auth = inject(AuthService);
  private readonly eventApi = inject(EventApiService);
  private readonly builder = new FormBuilder();
  protected readonly activeFilter = signal<EventFilter>('all');
  protected readonly searchTerm = signal('');
  protected readonly events = signal<MomentEvent[]>([...readCreatedEvents(), ...sampleEvents]);
  protected readonly openMenuId = signal<string | null>(null);
  protected readonly editingEvent = signal<MomentEvent | null>(null);
  protected readonly deletingEvent = signal<MomentEvent | null>(null);
  protected readonly actionBusy = signal(false);
  protected readonly actionError = signal('');
  protected readonly shareUrl = signal('');
  protected readonly shareQr = signal('');
  protected readonly shareCopied = signal(false);
  protected readonly shareDialogOpen = signal(false);
  protected readonly editForm = this.builder.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(200)]],
    date: ['', Validators.required],
    location: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(160)]],
    eventType: ['', [Validators.required, Validators.maxLength(80)]],
  });
  protected readonly filters: { label: string; value: EventFilter }[] = [
    { label: 'All events', value: 'all' }, { label: 'Upcoming', value: 'upcoming' }, { label: 'Live', value: 'live' }, { label: 'Completed', value: 'completed' },
  ];
  protected readonly filteredEvents = computed(() => {
    const filter = this.activeFilter();
    const term = this.searchTerm().trim().toLowerCase();
    return this.events().filter((event) => (filter === 'all' || event.status === filter)
      && (!term || `${event.title} ${event.location}`.toLowerCase().includes(term)));
  });
  protected readonly liveCount = computed(() => this.events().filter((event) => event.status === 'live').length);
  protected readonly totalPhotos = computed(() => this.events().reduce((total, event) => total + event.photoCount, 0));

  protected setFilter(value: EventFilter): void { this.activeFilter.set(value); }
  protected statusLabel(status: EventStatus): string { return status === 'upcoming' ? 'Upcoming' : status === 'live' ? 'Live gallery' : 'Completed'; }
  protected toggleMenu(eventId: string): void { this.openMenuId.update((openId) => openId === eventId ? null : eventId); }
  protected closeMenu(): void { this.openMenuId.set(null); }

  protected beginEdit(event: MomentEvent): void {
    if (event.sample) return;
    this.actionError.set('');
    this.editingEvent.set(event);
    this.editForm.setValue({ title: event.title, date: this.toInputDate(event.date), location: event.location, eventType: event.eventType ?? 'Other celebration' });
    this.closeMenu();
  }

  protected async saveEdit(): Promise<void> {
    const current = this.editingEvent();
    if (!current || this.actionBusy()) return;
    if (this.editForm.invalid) { this.editForm.markAllAsTouched(); return; }
    const values = this.editForm.getRawValue();
    this.actionBusy.set(true);
    this.actionError.set('');
    try {
      let eventId = current.id;
      if (this.isApiEventId(current.id)) {
        await this.eventApi.updateEvent(current.id, {
          name: values.title.trim(),
          location: values.location.trim(),
          eventType: values.eventType,
          eventDate: values.date,
          timezone: current.timezone ?? 'Asia/Kolkata',
          guestGalleryEnabled: current.access !== 'private',
        });
      } else {
        const created = await this.eventApi.createEvent({ name: values.title.trim(), location: values.location.trim(), eventType: values.eventType, eventDate: values.date, timezone: current.timezone ?? 'Asia/Kolkata', guestGalleryEnabled: current.access !== 'private' });
        eventId = created.id;
      }
      const eventDate = new Date(`${values.date}T12:00:00`);
      const updated: MomentEvent = { ...current, id: eventId, title: values.title.trim(), location: values.location.trim(), eventType: values.eventType, date: eventDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }), timezone: current.timezone ?? 'Asia/Kolkata' };
      if (eventId === current.id) updateCreatedEvent(updated);
      else replaceCreatedEvent(current.id, updated);
      this.events.update((items) => items.map((item) => item.id === current.id ? updated : item));
      this.editingEvent.set(null);
    } catch {
      this.actionError.set('We couldn’t save these changes. Check that the MomentBee API is running, then try again.');
    } finally {
      this.actionBusy.set(false);
    }
  }

  protected async shareEvent(event: MomentEvent): Promise<void> {
    if (event.sample || this.actionBusy()) return;
    this.closeMenu();
    this.actionBusy.set(true);
    this.actionError.set('');
    try {
      const shareableEvent = await this.ensureApiEvent(event);
      const result = await this.eventApi.createShareLink(shareableEvent.id, 30);
      const isLocalhost = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
      const appOrigin = isLocalhost ? 'https://momentbee.pavitrakadam141.workers.dev' : location.origin;
      const url = `${appOrigin}/g/${encodeURIComponent(result.token)}`;
      const qr = await QRCode.toDataURL(url, { width: 240, margin: 2, color: { dark: '#292522', light: '#fffdfa' } });
      this.shareUrl.set(url);
      this.shareQr.set(qr);
      this.shareDialogOpen.set(true);
    } catch {
      this.actionError.set('We couldn’t create the share link. Check your connection and try again.');
    } finally {
      this.actionBusy.set(false);
    }
  }

  protected async copyShareLink(): Promise<void> {
    if (!this.shareUrl() || !navigator.clipboard) return;
    await navigator.clipboard.writeText(this.shareUrl());
    this.shareCopied.set(true);
    window.setTimeout(() => this.shareCopied.set(false), 2200);
  }

  protected requestDelete(event: MomentEvent): void {
    if (event.sample) return;
    this.deletingEvent.set(event);
    this.actionError.set('');
    this.closeMenu();
  }

  protected async confirmDelete(): Promise<void> {
    const current = this.deletingEvent();
    if (!current || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.actionError.set('');
    try {
      if (this.isApiEventId(current.id)) await this.eventApi.deleteEvent(current.id);
      removeCreatedEvent(current.id);
      this.events.update((items) => items.filter((item) => item.id !== current.id));
      this.deletingEvent.set(null);
    } catch {
      this.actionError.set('We couldn’t delete this event. Check your connection and try again.');
    } finally {
      this.actionBusy.set(false);
    }
  }

  protected closeDialogs(): void {
    if (this.actionBusy()) return;
    this.editingEvent.set(null);
    this.deletingEvent.set(null);
    this.shareDialogOpen.set(false);
    this.actionError.set('');
  }

  private toInputDate(value: string): string {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return '';
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  }

  private isApiEventId(id: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
  }

  private async ensureApiEvent(event: MomentEvent): Promise<MomentEvent> {
    if (this.isApiEventId(event.id)) return event;
    const eventDate = this.toInputDate(event.date);
    const created = await this.eventApi.createEvent({
      name: event.title,
      location: event.location,
      eventType: event.eventType ?? 'Other celebration',
      eventDate,
      timezone: event.timezone ?? 'Asia/Kolkata',
      guestGalleryEnabled: event.access !== 'private',
    });
    const migrated = { ...event, id: created.id, timezone: created.timezone };
    replaceCreatedEvent(event.id, migrated);
    this.events.update((items) => items.map((item) => item.id === event.id ? migrated : item));
    return migrated;
  }
}
