import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PHOTOGRAPHER_PLANS } from './pricing-plans';

@Component({
  selector: 'app-pricing-page',
  imports: [RouterLink],
  templateUrl: './pricing-page.html',
  styleUrl: './pricing-page.scss',
})
export class PricingPage {
  protected readonly audience = signal<'photographers' | 'personal'>('photographers');

  protected readonly photographerPlans = PHOTOGRAPHER_PLANS;

  protected setAudience(value: 'photographers' | 'personal'): void {
    this.audience.set(value);
  }
}
