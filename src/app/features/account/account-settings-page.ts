import { PHOTOGRAPHER_PLANS } from '../pricing/pricing-plans';
import { WatermarkService } from '../../core/watermark.service';
import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { StudioBrandingService } from '../../core/branding/studio-branding.service';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { AccountPlan, AccountPlanService } from '../../core/account/account-plan.service';

interface AccountPreferences {
  eventUpdates: boolean;
  productNews: boolean;
}

@Component({
  selector: 'app-account-settings-page',
  imports: [RouterLink, DatePipe, DecimalPipe, ReactiveFormsModule],
  templateUrl: './account-settings-page.html',
  styleUrl: './account-settings-page.scss',
})
export class AccountSettingsPage implements OnDestroy {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly planService = inject(AccountPlanService);
  private readonly brandingService = inject(StudioBrandingService);
  private readonly watermarkService = inject(WatermarkService);
  protected readonly watermarkEnabled = signal(false);
  protected readonly watermarkText = signal('');
  protected readonly watermarkBusy = signal(false);
  protected readonly watermarkLoaded = signal(false);
  protected readonly watermarkMessage = signal('');
  private readonly fb = inject(FormBuilder);
  protected readonly brandingForm = this.fb.nonNullable.group({
    studioName: ['', [Validators.maxLength(160)]],
    contactEmail: ['', [Validators.email, Validators.maxLength(320)]],
    website: ['', [Validators.pattern(/^https:\/\/[^\s]+$/i), Validators.maxLength(500)]],
  });
  protected readonly brandingBusy = signal(false);
  protected readonly brandingLoaded = signal(false);
  protected readonly brandingMessage = signal('');
  protected readonly hasLogo = signal(false);
  protected readonly logoVersion = signal(Date.now());
  protected readonly logoPreview = signal<string | null>(null);
  private pendingLogo: File | null = null;
  private removeSavedLogo = false;

  ngOnDestroy(): void { this.clearLogoPreview(); }

  private clearLogoPreview(): void {
    const url = this.logoPreview();
    if (url) URL.revokeObjectURL(url);
    this.logoPreview.set(null);
  }
  protected logoUrl(): string {
    const id = this.auth.photographer()?.id;
    return id ? this.brandingService.logoUrl(id, this.logoVersion()) : '';
  }

  protected async loadWatermark(): Promise<void> {
    this.watermarkBusy.set(true);
    this.watermarkMessage.set('');
    try {
      const settings = await this.watermarkService.get();
      this.watermarkEnabled.set(settings.enabled);
      this.watermarkText.set(settings.text ?? '');
      this.watermarkLoaded.set(true);
    } catch { this.watermarkMessage.set('Could not load watermark settings. Please retry.'); }
    finally { this.watermarkBusy.set(false); }
  }

  protected async saveWatermark(): Promise<void> {
    const text = this.watermarkText().trim();
    if (this.watermarkEnabled() && !text) {
      this.watermarkMessage.set('Enter watermark text before enabling it.');
      return;
    }
    this.watermarkBusy.set(true);
    this.watermarkMessage.set('');
    try {
      const settings = await this.watermarkService.save({ enabled: this.watermarkEnabled(), text: text || null });
      this.watermarkEnabled.set(settings.enabled);
      this.watermarkText.set(settings.text ?? '');
      this.watermarkMessage.set('Watermark settings saved.');
    } catch { this.watermarkMessage.set('Could not save watermark settings. Please try again.'); }
    finally { this.watermarkBusy.set(false); }
  }
  protected async loadBranding(): Promise<void> {
    this.brandingBusy.set(true);
    this.brandingMessage.set('');
    try {
      const branding = await this.brandingService.get();
      this.brandingForm.reset({ studioName: branding.studioName ?? '', contactEmail: branding.contactEmail ?? '', website: branding.website ?? '' });
      this.hasLogo.set(branding.hasLogo);
      this.brandingLoaded.set(true);
    } catch {
      this.brandingMessage.set('Could not load studio branding. Please try again.');
    } finally { this.brandingBusy.set(false); }
  }

  protected async saveBranding(): Promise<void> {
    this.brandingForm.markAllAsTouched();
    if (this.brandingForm.invalid || this.brandingBusy()) return;
    this.brandingBusy.set(true);
    this.brandingMessage.set('');
    let detailsSaved = false;
    try {
      const value = this.brandingForm.getRawValue();
      await this.brandingService.save({
        studioName: value.studioName.trim() || null, contactEmail: value.contactEmail.trim() || null, website: value.website.trim() || null,
      });
      detailsSaved = true;
      if (this.pendingLogo) {
        await this.brandingService.uploadLogo(this.pendingLogo);
        this.hasLogo.set(true);
        this.logoVersion.set(Date.now());
      } else if (this.removeSavedLogo) {
        await this.brandingService.deleteLogo();
        this.hasLogo.set(false);
      }
      this.pendingLogo = null;
      this.removeSavedLogo = false;
      this.clearLogoPreview();
      this.brandingForm.markAsPristine();
      this.brandingMessage.set('Studio branding saved.');
    } catch {
      this.brandingMessage.set(detailsSaved
        ? 'Studio details were saved, but the logo change failed. Please try saving again.'
        : 'Could not save studio branding. Check the details and try again.');
    } finally { this.brandingBusy.set(false); }
  }

  protected selectLogo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.brandingBusy()) return;
    if (file.size > 2 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.brandingMessage.set('Choose a PNG, JPEG or WebP logo up to 2 MB.');
      return;
    }
    this.clearLogoPreview();
    this.pendingLogo = file;
    this.removeSavedLogo = false;
    this.logoPreview.set(URL.createObjectURL(file));
    this.brandingMessage.set('Logo selected. Choose Save branding to apply it.');
  }

  protected removeLogo(): void {
    if (this.brandingBusy()) return;
    this.clearLogoPreview();
    this.pendingLogo = null;
    this.removeSavedLogo = this.hasLogo();
    this.brandingMessage.set(this.removeSavedLogo ? 'Logo removal pending. Choose Save branding to apply it.' : 'Selected logo cleared.');
  }

  protected get showSavedLogo(): boolean { return this.hasLogo() && !this.removeSavedLogo; }
  protected readonly plan = signal<AccountPlan | null>(null);
  protected readonly availablePlans = PHOTOGRAPHER_PLANS;
  protected readonly activePlan = computed(() => {
    const plan = this.plan();
    const now = Date.now();
    return plan && plan.status.toLowerCase() === 'active' && Date.parse(plan.startsAt) <= now
      && (!plan.endsAt || Date.parse(plan.endsAt) > now) ? plan : null;
  });
  protected readonly planDetails = computed(() => PHOTOGRAPHER_PLANS.find(p => p.id === this.activePlan()?.planCode.toLowerCase()) ?? null);
  protected readonly planLoading = signal(false);
  protected readonly planError = signal(false);
  protected readonly preferences = signal<AccountPreferences>(this.readPreferences());
  protected readonly saved = signal(false);

  constructor() {
    if (this.auth.isAuthenticated) {
      void this.loadPlan();
      void this.loadBranding();
      void this.loadWatermark();
    }
  }

  protected async loadPlan(): Promise<void> {
    if (this.planLoading()) return;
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
