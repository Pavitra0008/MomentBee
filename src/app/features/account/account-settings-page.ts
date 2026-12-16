import { Component, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ThemeService } from '../../core/theme.service';
import { AccountPlan, AccountPlanService } from '../../core/account/account-plan.service';

interface AccountPreferences {
  eventUpdates: boolean;
  productNews: boolean;
}

@Component({
  selector: 'app-account-settings-page',
  imports: [RouterLink, DatePipe, DecimalPipe],
  templateUrl: './account-settings-page.html',
  styleUrl: './account-settings-page.scss',
})
export class AccountSettingsPage {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly planService = inject(AccountPlanService);
  protected readonly plan = signal<AccountPlan | null>(null);
  protected readonly planLoading = signal(false);
  protected readonly planError = signal(false);
  protected readonly preferences = signal<AccountPreferences>(this.readPreferences());
  protected readonly saved = signal(false);

  constructor() {
    if (this.auth.isAuthenticated) void this.loadPlan();
  }

  protected async loadPlan(): Promise<void> {
    this.planLoading.set(true);
    this.planError.set(false);
    try {
      this.plan.set(await this.planService.getPlan());
    } catch {
      this.planError.set(true);
    } finally {
      this.planLoading.set(false);
    }
  }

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
