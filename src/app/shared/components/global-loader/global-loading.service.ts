import { Injectable, signal } from '@angular/core';

export type LoadingKind = 'general' | 'upload' | 'download' | 'navigation' | 'request' | 'save' | 'signin';

const priority: LoadingKind[] = ['signin', 'upload', 'download', 'save', 'request', 'navigation', 'general'];
const labels: Record<LoadingKind, string> = {
  general: 'Loading…', upload: 'Uploading photos…', download: 'Preparing download…',
  navigation: 'Opening page…', request: 'Loading data…', save: 'Saving changes…', signin: 'Connecting to Google…',
};

@Injectable({ providedIn: 'root' })
export class GlobalLoadingService {
  private readonly activities = new Map<symbol, LoadingKind>();
  private timer?: ReturnType<typeof setTimeout>;
  private readonly visibleKind = signal<LoadingKind | null>(null);
  readonly kind = this.visibleKind.asReadonly();
  label(): string { const kind = this.kind(); return kind ? labels[kind] : ''; }

  private currentKind(): LoadingKind | null {
    const active = new Set(this.activities.values());
    return priority.find(kind => active.has(kind)) ?? null;
  }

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
    const next = this.currentKind();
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
        this.visibleKind.set(this.currentKind());
      }, 250);
    }
  }
}
