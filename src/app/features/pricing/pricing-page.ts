import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Plan {
  name: string;
  audience: string;
  description: string;
  features: string[];
  featured?: boolean;
  action: string;
}

@Component({
  selector: 'app-pricing-page',
  imports: [RouterLink],
  templateUrl: './pricing-page.html',
  styleUrl: './pricing-page.scss',
})
export class PricingPage {
  protected readonly audience = signal<'photographers' | 'personal'>('photographers');

  protected readonly photographerPlans: Plan[] = [
    {
      name: 'Solo',
      audience: 'For independent photographers',
      description: 'The essentials for sharing a beautiful gallery after every event.',
      features: ['Create and share event galleries', 'Invite guests with a link or QR code', 'Choose guest download access', 'Manage your events in one dashboard'],
      action: 'Get started',
    },
    {
      name: 'Studio',
      audience: 'For busy studios and teams',
      description: 'A smoother workflow when you are photographing more celebrations.',
      features: ['Everything in Solo', 'More events and storage', 'Studio branding options', 'Tools for working with a team'],
      featured: true,
      action: 'Join the early access list',
    },
    {
      name: 'Custom',
      audience: 'For high-volume studios',
      description: 'A plan shaped around your gallery volume and studio workflow.',
      features: ['Flexible storage requirements', 'Multiple photographer accounts', 'Custom onboarding', 'Priority support'],
      action: 'Talk to us',
    },
  ];

  protected setAudience(value: 'photographers' | 'personal'): void {
    this.audience.set(value);
  }
}
