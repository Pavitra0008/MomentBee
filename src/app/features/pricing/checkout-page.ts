import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { PHOTOGRAPHER_PLANS } from './pricing-plans';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-checkout-page',
  imports: [RouterLink, ReactiveFormsModule],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.scss',
})
export class CheckoutPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  protected readonly billingReviewed = signal(false);
  protected readonly billingForm = this.fb.nonNullable.group({
    name: [this.auth.photographer()?.displayName ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(100), Validators.pattern(/.*\S.*/)]],
    email: [this.auth.photographer()?.email ?? '', [Validators.required, Validators.email, Validators.maxLength(254)]],
    gstin: ['', [Validators.pattern(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i)]],
  });

  constructor() {
    this.billingForm.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.billingReviewed.set(false));
  }

  protected reviewBilling(): void {
    this.billingForm.markAllAsTouched();
    this.billingReviewed.set(this.billingForm.valid);
  }

  protected invalid(field: 'name' | 'email' | 'gstin'): boolean {
    const control = this.billingForm.controls[field];
    return control.invalid && (control.touched || control.dirty);
  }
  private readonly planId = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('plan'))),
    { initialValue: this.route.snapshot.queryParamMap.get('plan') },
  );
  protected readonly selectedPlan = computed(() =>
    PHOTOGRAPHER_PLANS.find((plan) => plan.id === this.planId()) ?? null,
  );
}
