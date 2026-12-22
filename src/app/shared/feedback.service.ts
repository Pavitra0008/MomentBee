import { Injectable, signal } from '@angular/core';

export type NoticeKind = 'success' | 'error' | 'info';
export interface Notice { id: number; text: string; kind: NoticeKind; }

@Injectable({ providedIn: 'root' })
export class FeedbackService {
  readonly notices = signal<Notice[]>([]);
  private nextId = 0;
  private timers = new Map<number, number>();
  show(text: string, kind: NoticeKind = 'success'): void {
    const message = text.trim();
    if (!message) return;
    if (this.notices().some(n => n.text === message && n.kind === kind)) return;
    const id = ++this.nextId;
    if (this.notices().length >= 3) this.dismiss(this.notices()[0].id);
    this.notices.update(items => [...items, { id, text: message, kind }]);
    this.timers.set(id, window.setTimeout(() => this.dismiss(id), kind === 'error' ? 8000 : 4500));
  }
  dismiss(id?: number): void {
    if (id === undefined) {
      for (const timer of this.timers.values()) window.clearTimeout(timer);
      this.timers.clear(); this.notices.set([]); return;
    }
    const timer = this.timers.get(id);
    if (timer !== undefined) window.clearTimeout(timer);
    this.timers.delete(id);
    this.notices.update(items => items.filter(item => item.id !== id));
  }
}
