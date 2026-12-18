import { Injectable, signal } from '@angular/core';

export type LoadingKind = 'general' | 'upload' | 'download';

@Injectable({ providedIn: 'root' })
export class GlobalLoadingService {
  private readonly activities = new Map<symbol, LoadingKind>();
  private timer?: ReturnType<typeof setTimeout>;
  private readonly visibleKind = signal<LoadingKind | null>(null);
  readonly kind = this.visibleKind.asReadonly();

  begin(kind: LoadingKind = 'general'): () => void {
    const id = Symbol();
    this.activities.set(id, kind);
    this.update();
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      this.activities.delete(id);
      this.update();
    };
  }

  private update(): void {
    const kinds = [...this.activities.values()];
    const next = kinds.includes('upload') ? 'upload' : kinds.includes('download') ? 'download' : kinds.length ? 'general' : null;
    if (!next) {
      if (this.timer) clearTimeout(this.timer);
      this.timer = undefined;
      this.visibleKind.set(null);
    } else if (this.visibleKind() !== null) {
      this.visibleKind.set(next);
    } else if (!this.timer) {
      // Avoid flashing for requests that finish immediately.
      this.timer = setTimeout(() => {
        this.timer = undefined;
        const active = [...this.activities.values()];
        this.visibleKind.set(active.includes('upload') ? 'upload' : active.includes('download') ? 'download' : active.length ? 'general' : null);
      }, 250);
    }
  }
}
