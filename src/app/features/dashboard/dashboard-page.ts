import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventStatus, MomentEvent, readCreatedEvents, sampleEvents } from '../events/event-data';
import { AuthService } from '../../core/auth/auth.service';

type EventFilter = 'all' | EventStatus;

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.scss',
})
export class DashboardPage {
  protected readonly auth = inject(AuthService);
  protected readonly activeFilter = signal<EventFilter>('all');
  protected readonly searchTerm = signal('');
  protected readonly events = signal<MomentEvent[]>([...readCreatedEvents(), ...sampleEvents]);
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
}
