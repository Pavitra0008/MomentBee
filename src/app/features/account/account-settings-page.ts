import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ThemeService } from '../../core/theme.service';

interface AccountPreferences {
  eventUpdates: boolean;
  productNews: boolean;
}

@Component({
  selector: 'app-account-settings-page',
  imports: [RouterLink],
  templateUrl: './account-settings-page.html',
  styleUrl: './account-settings-page.scss',
})
export class AccountSettingsPage {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  protected readonly preferences = signal<AccountPreferences>(this.readPreferences());
  protected readonly saved = signal(false);

  protected togglePreference(key: keyof AccountPreferences): void {
    this.preferences.update((current) => ({ ...current, [key]: !current[key] }));
    this.saved.set(false);
  }

  protected savePreferences(): void {
    try {
      localStorage.setItem('momentbee-account-preferences', JSON.stringify(this.preferences()));
      this.saved.set(true);
    } catch {
      this.saved.set(false);
    }
  }

  protected signOut(): void {
    this.auth.signOut();
    void this.router.navigateByUrl('/');
  }

  private readPreferences(): AccountPreferences {
    const defaults: AccountPreferences = { eventUpdates: true, productNews: false };
    try {
      const saved = localStorage.getItem('momentbee-account-preferences');
      return saved ? { ...defaults, ...JSON.parse(saved) as Partial<AccountPreferences> } : defaults;
    } catch {
      return defaults;
    }
  }
}
