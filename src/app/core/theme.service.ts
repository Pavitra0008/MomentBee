import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  readonly isDark = signal(false);

  constructor() {
    let savedTheme: string | null = null;
    try {
      savedTheme = this.document.defaultView?.localStorage.getItem('momentlink-theme') ?? null;
    } catch {
      // Theme still works for this session when storage is unavailable.
    }
    this.applyTheme(savedTheme === 'dark', false);
  }

  toggle(): void {
    this.applyTheme(!this.isDark(), true);
  }

  private applyTheme(isDark: boolean, persist: boolean): void {
    this.isDark.set(isDark);
    this.document.documentElement.dataset['theme'] = isDark ? 'dark' : 'light';
    if (persist) {
      try {
        this.document.defaultView?.localStorage.setItem('momentlink-theme', isDark ? 'dark' : 'light');
      } catch {
        // The selected theme remains active until the page is closed.
      }
    }
  }
}
