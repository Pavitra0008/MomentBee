import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { EventStatus, MomentEvent, readCreatedEvents, removeCreatedEvent, replaceCreatedEvent, sampleEvents, updateCreatedEvent } from '../events/event-data';
import { AuthService } from '../../core/auth/auth.service';
import { ApiEvent, EventApiService } from '../../core/events/event-api.service';

type EventFilter = 'all' | EventStatus;

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, RouterLinkActive, ReactiveFormsModule],
  templateUrl: './dashboard-page.html',
  styleUrls: ['./dashboard-page.scss', './dashboard-workspace.scss'],
})
export class DashboardPage {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly eventApi = inject(EventApiService);
  private readonly builder = new FormBuilder();
  protected readonly activeFilter = signal<EventFilter>('all');
  protected readonly searchTerm = signal('');
  protected readonly events = signal<MomentEvent[]>([...readCreatedEvents(), ...sampleEvents]);
  protected readonly openMenuId = signal<string | null>(null);
  protected readonly editingEvent = signal<MomentEvent | null>(null);
  protected readonly deletingEvent = signal<MomentEvent | null>(null);
  protected readonly deleteConfirmation = signal('');
  protected readonly actionBusy = signal(false);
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
      && (!term || `${event.title} ${event.location}`.toLowerCase().includes(term)));
  });
  protected readonly liveCount = computed(() => this.events().filter((event) => !event.sample && event.status === 'live').length);
  protected readonly eventCount = computed(() => this.events().filter((event) => !event.sample).length);
  protected readonly sidebarOpen = signal(false);
  protected readonly profileOpen = signal(false);
  protected readonly upcomingCount = computed(() => this.events().filter(event => !event.sample && event.status === 'upcoming').length);
  protected readonly completedCount = computed(() => this.events().filter(event => !event.sample && event.status === 'completed').length);
  protected readonly workspaceCover = computed(() => this.events().find(event => !event.sample && event.cover)?.cover ?? sampleEvents[0].cover);
  protected readonly sidebarLinks = [
    { label: 'Dashboard', url: '/dashboard', icon: 'dashboard' },
    { label: 'Create event', url: '/dashboard/events/new', icon: 'calendar' },
    { label: 'Plans', url: '/pricing', icon: 'layers' },
    { label: 'Account settings', url: '/account/settings', icon: 'user' },
    { label: 'Help & support', url: '/help', icon: 'help' },
  ];
  protected readonly icons: Record<string, string> = {
    dashboard: 'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z',
    calendar: 'M4 6h16v15H4z M8 3v6 M16 3v6 M4 11h16',
    layers: 'm3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21v-2a8 8 0 0 1 16 0v2',
    help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M9 9a3 3 0 1 1 5 2c-1.5 1-2 1.5-2 3 M12 17h.01',
    menu: 'M3 6h18 M3 12h18 M3 18h18',
    photos: 'M3 5h18v15H3z M8 10h.01 M4 18l5-5 4 4 3-3 5 5',
    live: 'M12 12h.01 M8 8a6 6 0 0 0 0 8 M16 8a6 6 0 0 1 0 8 M5 5a10 10 0 0 0 0 14 M19 5a10 10 0 0 1 0 14',
  };
  protected statusPercent(count: number): number { return this.eventCount() ? count * 100 / this.eventCount() : 0; }
  protected closeNavigation(): void { this.sidebarOpen.set(false); this.profileOpen.set(false); }
  protected signOut(): void { this.auth.signOut(); this.closeNavigation(); void this.router.navigateByUrl('/'); }
  protected readonly totalPhotos = computed(() => this.events().filter((event) => !event.sample).reduce((total, event) => total + event.photoCount, 0));

  constructor() { void this.loadEvents(); }

  private async loadEvents(): Promise<void> {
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
      // Keep locally cached events visible if the API is temporarily unavailable.
    }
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


