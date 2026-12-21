export type EventStatus = 'upcoming' | 'live' | 'completed';
export interface MomentEvent {
  id: string;
  title: string;
  date: string;
  eventDate?: string;
  location: string;
  status: EventStatus;
  photoCount: number;
  cover: string;
  eventType?: string;
  timezone?: string;
  access?: 'link' | 'private';
  sample?: boolean;
}

const storageKey = 'momentlink.events.v1';
export const sampleEvents: MomentEvent[] = [
  { id: 'sample-ananya-rohan', title: 'Ananya & Rohan', date: '18 February 2027', location: 'Jaipur, Rajasthan', status: 'upcoming', photoCount: 0, cover: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80', sample: true },
  { id: 'sample-mira-birthday', title: 'Mira’s 30th Birthday', date: '12 December 2026', location: 'Mumbai, Maharashtra', status: 'completed', photoCount: 428, cover: 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=900&q=80', sample: true },
  { id: 'sample-kapoor-wedding', title: 'The Kapoor Wedding', date: '14 December 2026', location: 'Udaipur, Rajasthan', status: 'live', photoCount: 186, cover: 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=900&q=80', sample: true },
];

export function readCreatedEvents(): MomentEvent[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is MomentEvent => !!item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.date === 'string' && typeof item.location === 'string' && ['upcoming', 'live', 'completed'].includes(item.status));
  } catch { return []; }
}

export function saveCreatedEvent(event: MomentEvent): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const existing = readCreatedEvents();
    localStorage.setItem(storageKey, JSON.stringify([event, ...existing]));
    return true;
  } catch { return false; }
}

export function updateCreatedEvent(event: MomentEvent): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const updated = readCreatedEvents().map((item) => item.id === event.id ? event : item);
    localStorage.setItem(storageKey, JSON.stringify(updated));
    return true;
  } catch { return false; }
}

export function replaceCreatedEvent(previousId: string, event: MomentEvent): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const updated = readCreatedEvents().filter((item) => item.id !== previousId && item.id !== event.id);
    localStorage.setItem(storageKey, JSON.stringify([event, ...updated]));
    return true;
  } catch { return false; }
}

export function removeCreatedEvent(eventId: string): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const updated = readCreatedEvents().filter((item) => item.id !== eventId);
    localStorage.setItem(storageKey, JSON.stringify(updated));
    return true;
  } catch { return false; }
}
