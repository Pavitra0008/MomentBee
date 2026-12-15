import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

export type AccountTheme = 'classic' | 'orchid' | 'bluegrey' | 'berry';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  readonly isDark = signal(false);
  readonly selectedTheme = signal<AccountTheme>('classic');

  constructor() {
    let savedTheme: string | null = null;
    let savedPalette: string | null = null;
    try {
      savedTheme = this.document.defaultView?.localStorage.getItem('momentlink-theme') ?? null;
      savedPalette = this.document.defaultView?.localStorage.getItem('momentbee-account-theme') ?? null;
    } catch {
      // Theme still works for this session when storage is unavailable.
    }
    this.applyTheme(savedTheme === 'dark', false);
    this.selectTheme(this.isAccountTheme(savedPalette) ? savedPalette : 'classic', false);
  }

  toggle(): void {
    this.applyTheme(!this.isDark(), true);
  }

  selectTheme(theme: AccountTheme, persist = true): void {
    this.selectedTheme.set(theme);
    this.document.documentElement.dataset['palette'] = theme;
    if (persist) {
      try {
        this.document.defaultView?.localStorage.setItem('momentbee-account-theme', theme);
      } catch {
        // Keep the selected palette active until the page is closed.
      }
    }
  }

  private isAccountTheme(value: string | null): value is AccountTheme {
    return value === 'classic' || value === 'orchid' || value === 'bluegrey' || value === 'berry';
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
