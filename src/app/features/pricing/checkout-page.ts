import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { PHOTOGRAPHER_PLANS } from './pricing-plans';
import { AuthService } from '../../core/auth/auth.service';
import { RazorpayService } from '../../core/payments/razorpay.service';

@Component({
  selector: 'app-checkout-page',
  imports: [RouterLink, ReactiveFormsModule],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.scss',
})
export class CheckoutPage {
  private readonly route = inject(ActivatedRoute);
  private readonly razorpay = inject(RazorpayService);
  private readonly fb = inject(FormBuilder);
  protected readonly auth = inject(AuthService);
  protected readonly state = signal<'idle' | 'opening' | 'verifying' | 'paid' | 'pending' | 'failed' | 'cancelled'>('idle');
  protected readonly message = signal('');
  protected readonly billingForm = this.fb.nonNullable.group({
    name: [this.auth.photographer()?.displayName ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    email: [this.auth.photographer()?.email ?? '', [Validators.required, Validators.email, Validators.maxLength(254)]],
  });
  private readonly planId = toSignal(this.route.queryParamMap.pipe(map((params) => params.get('plan'))),
    { initialValue: this.route.snapshot.queryParamMap.get('plan') });
  protected readonly selectedPlan = computed(() => PHOTOGRAPHER_PLANS.find((plan) => plan.id === this.planId()) ?? null);

  protected invalid(field: 'name' | 'email'): boolean {
    const control = this.billingForm.controls[field];
    return control.invalid && (control.touched || control.dirty);
  }

  protected async pay(): Promise<void> {
    const plan = this.selectedPlan();
    if (!plan || !this.auth.isAuthenticated || ['opening', 'verifying', 'paid', 'pending'].includes(this.state())) return;
    this.billingForm.markAllAsTouched();
    if (this.billingForm.invalid) return;
    this.state.set('opening');
    this.message.set('');
    try {
      await this.razorpay.pay(plan.id, plan.name, this.billingForm.getRawValue(), (state) => {
        this.state.set(state);
        this.message.set({
          cancelled: 'Checkout was closed.',
          failed: 'Payment failed. Check your payment method before retrying.',
          verifying: 'Verifying your payment…',
          paid: 'Payment verified. Your plan has been added to your account.',
          pending: 'Payment confirmation is pending. Check your account plan before paying again.',
        }[state]);
      });
    } catch {
      this.state.set('failed');
      this.message.set('Could not open checkout. Check your connection and try again.');
    }
  }
}
