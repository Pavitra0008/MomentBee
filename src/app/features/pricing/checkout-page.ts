import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { PHOTOGRAPHER_PLANS } from './pricing-plans';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-checkout-page',
  imports: [RouterLink],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.scss',
})
export class CheckoutPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly auth = inject(AuthService);
  private readonly planId = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('plan'))),
    { initialValue: this.route.snapshot.queryParamMap.get('plan') },
  );
  protected readonly selectedPlan = computed(() =>
    PHOTOGRAPHER_PLANS.find((plan) => plan.id === this.planId()) ?? null,
  );
}
