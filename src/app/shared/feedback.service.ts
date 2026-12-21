import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class FeedbackService {
  readonly notice = signal<{ text: string; kind: 'success' | 'error' } | null>(null);
  private timer?: number;
  show(text: string, kind: 'success' | 'error' = 'success') {
    if (this.timer !== undefined) window.clearTimeout(this.timer);
    this.notice.set({ text, kind });
    if (kind === 'success') this.timer = window.setTimeout(() => this.dismiss(), 4000);
  }
  dismiss() { this.notice.set(null); }
}
