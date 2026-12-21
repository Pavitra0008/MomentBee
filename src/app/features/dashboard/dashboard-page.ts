import { ContentSkeleton } from '../../shared/content-skeleton';
import { MATERIAL_ICONS } from '../../shared/material-icons';
import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { EventStatus, MomentEvent, readCreatedEvents, removeCreatedEvent, replaceCreatedEvent, sampleEvents, updateCreatedEvent } from '../events/event-data';
import { AuthService } from '../../core/auth/auth.service';
import { ApiEvent, EventApiService } from '../../core/events/event-api.service';

type EventFilter = 'all' | EventStatus;
type EventView = 'grid' | 'list' | 'details' | 'compact';
const EVENT_VIEW_KEY = 'momentbee.dashboard.event-view';
function readEventView(): EventView {
  try {
    const value = localStorage.getItem(EVENT_VIEW_KEY);
    return value === 'list' || value === 'details' || value === 'compact' ? value : 'grid';
  } catch { return 'grid'; }
}

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, ReactiveFormsModule, ContentSkeleton],
  templateUrl: './dashboard-page.html',
  styleUrls: ['./dashboard-page.scss', './dashboard-workspace.scss'],
})
export class DashboardPage {
  protected readonly icons = MATERIAL_ICONS;
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly eventApi = inject(EventApiService);
  private readonly builder = new FormBuilder();
  protected readonly activeFilter = signal<EventFilter>('all');
  protected readonly searchTerm = signal('');
  protected readonly eventViews: { value: EventView; label: string }[] = [
    { value: 'grid', label: 'Grid' }, { value: 'list', label: 'List' },
    { value: 'details', label: 'Details' }, { value: 'compact', label: 'Compact' },
  ];
  protected readonly eventView = signal<EventView>(readEventView());
  protected setEventView(value: string): void {
    if (!this.eventViews.some(view => view.value === value)) return;
    this.eventView.set(value as EventView);
    this.closeMenu();
    try { localStorage.setItem(EVENT_VIEW_KEY, value); } catch { /* Preference storage may be unavailable. */ }
  }
  protected readonly dateOrder = signal<'newest' | 'oldest'>('newest');
  protected readonly preferencesOpen = signal(false);
  protected readonly preferenceSection = signal<'view' | 'sort'>('view');
  protected togglePreferences(): void {
    this.preferencesOpen.update(open => !open);
    if (this.preferencesOpen()) this.preferenceSection.set('view');
  }
  @HostListener('document:click')
  protected closePreferences(): void { this.preferencesOpen.set(false); }
  protected setDateOrder(order: 'newest' | 'oldest'): void { this.dateOrder.set(order); }

  private eventDateValue(event: MomentEvent): number {
    const value = Date.parse(event.eventDate ? event.eventDate + 'T12:00:00' : event.date);
    return Number.isFinite(value) ? value : NaN;
  }
  protected readonly events = signal<MomentEvent[]>([...readCreatedEvents(), ...sampleEvents]);
  protected readonly openMenuId = signal<string | null>(null);
  protected readonly editingEvent = signal<MomentEvent | null>(null);
  protected readonly deletingEvent = signal<MomentEvent | null>(null);
  protected readonly deleteConfirmation = signal('');
  protected readonly actionBusy = signal(false);
  protected readonly loadingEvents = signal(true);
  protected readonly loadError = signal('');
  protected readonly actionError = signal('');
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
      && (!term || `${event.title} ${event.location}`.toLowerCase().includes(term)))
      .sort((a, b) => {
        const x = this.eventDateValue(a), y = this.eventDateValue(b);
        // Undated events stay at the end in either direction.
        if (!Number.isFinite(x)) return Number.isFinite(y) ? 1 : 0;
        if (!Number.isFinite(y)) return -1;
        return this.dateOrder() === 'newest' ? y - x : x - y;
      });
  });
  protected readonly liveCount = computed(() => this.events().filter((event) => !event.sample && event.status === 'live').length);
  protected readonly eventCount = computed(() => this.events().filter((event) => !event.sample).length);
  protected readonly upcomingCount = computed(() => this.events().filter(event => !event.sample && event.status === 'upcoming').length);
  protected readonly completedCount = computed(() => this.events().filter(event => !event.sample && event.status === 'completed').length);
  protected readonly workspaceCover = computed(() => this.events().find(event => !event.sample && event.cover)?.cover ?? sampleEvents[0].cover);
  protected statusPercent(count: number): number { return this.eventCount() ? count * 100 / this.eventCount() : 0; }
  protected readonly totalPhotos = computed(() => this.events().filter((event) => !event.sample).reduce((total, event) => total + event.photoCount, 0));

  constructor() { void this.loadEvents(); }

  protected async loadEvents(): Promise<void> {
    this.loadingEvents.set(true); this.loadError.set('');
    try {
      const apiEvents: ApiEvent[] = [];
      let cursor: string | null = null;
      let hasMore = true;
      while (hasMore) {
        const page = await this.eventApi.getEvents(cursor);
        apiEvents.push(...page.items);
        cursor = page.nextCursor;
        hasMore = page.hasMore;
      }

      const savedEvents = readCreatedEvents();
      const savedById = new Map(savedEvents.map((event) => [event.id, event]));
      const serverEvents = apiEvents.map((event) => this.toMomentEvent(event, savedById.get(event.id)));
      const browserOnlyEvents = savedEvents.filter((event) => !this.isApiEventId(event.id));
      this.events.set([...browserOnlyEvents, ...serverEvents, ...sampleEvents]);
    } catch {
      this.loadError.set('Events could not be refreshed. Check your connection and retry.');
    } finally { this.loadingEvents.set(false); }
  }

  private toMomentEvent(apiEvent: ApiEvent, saved?: MomentEvent): MomentEvent {
    const parsedDate = apiEvent.eventDate ? new Date(`${apiEvent.eventDate}T12:00:00`) : null;
    const date = parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
      : 'Date not set';
    const status: EventStatus = apiEvent.status === 'live' || apiEvent.status === 'published' || apiEvent.status === 'active'
      ? 'live'
      : apiEvent.status === 'completed' || apiEvent.status === 'archived' ? 'completed' : 'upcoming';
    return {
      ...saved,
      id: apiEvent.id,
      title: apiEvent.name,
      date,
      eventDate: apiEvent.eventDate ?? undefined,
      location: apiEvent.location ?? '',
      eventType: apiEvent.eventType ?? undefined,
      timezone: apiEvent.timezone,
      status,
      access: apiEvent.guestGalleryEnabled ? 'link' : 'private',
      photoCount: apiEvent.photoCount,
      cover: apiEvent.coverUrl ?? saved?.cover ?? sampleEvents[0].cover,
      sample: false,
    };
  }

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
      const updated: MomentEvent = { ...current, id: eventId, title: values.title.trim(), location: values.location.trim(), eventType: values.eventType, eventDate: values.date, date: eventDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }), timezone: current.timezone ?? 'Asia/Kolkata' };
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

  protected shareEvent(event: MomentEvent): void {
    if (event.sample) return;
    this.closeMenu();
    void this.router.navigate(['/dashboard/events', event.id, 'share'], { queryParams: { expiresInDays: 30 } });
  }

  protected requestDelete(event: MomentEvent): void {
    if (event.sample) return;
    this.deleteConfirmation.set('');
    this.deletingEvent.set(event);
    this.actionError.set('');
    this.closeMenu();
  }

  protected async confirmDelete(): Promise<void> {
    const current = this.deletingEvent();
    if (!current || this.actionBusy() || this.deleteConfirmation() !== 'delete') return;
    this.actionBusy.set(true);
    this.actionError.set('');
    try {
      if (this.isApiEventId(current.id)) await this.eventApi.deleteEvent(current.id, this.deleteConfirmation());
      removeCreatedEvent(current.id);
      this.events.update((items) => items.filter((item) => item.id !== current.id));
      this.deletingEvent.set(null);
    this.deleteConfirmation.set('');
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
    this.deleteConfirmation.set('');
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

}


