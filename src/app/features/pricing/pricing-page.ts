import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Plan {
  name: string;
  audience: string;
  description: string;
  features: string[];
  featured?: boolean;
  action: string;
}

@Component({ selector: 'app-pricing-page', imports: [RouterLink], templateUrl: './pricing-page.html', styleUrl: './pricing-page.scss' })
export class PricingPage {
  protected readonly audience = signal<'photographers' | 'personal'>('photographers');
  protected readonly billing = signal<'monthly' | 'yearly'>('yearly');
  private readonly photographerPlans: Plan[] = [
    { name: 'Solo', audience: 'For independent photographers', description: 'A simple way to share your event galleries.', features: ['Shareable event galleries', 'Guest access by link or QR', 'Photo download controls', 'Studio profile'], action: 'Join the early list' },
    { name: 'Studio', audience: 'For growing photography teams', description: 'More room for your studio and its collaborators.', features: ['Everything in Solo', 'Branded gallery experience', 'Team collaboration tools', 'Client favourites', 'Priority support'], featured: true, action: 'Talk to our team' },
    { name: 'Custom', audience: 'For established studios', description: 'A plan shaped around your event volume and workflow.', features: ['Flexible storage needs', 'Multiple team workflows', 'Custom onboarding', 'Dedicated support'], action: 'Request a conversation' },
  ];
  private readonly personalPlans: Plan[] = [
    { name: 'Guest', audience: 'For guests at an event', description: 'Open a shared gallery and relive the day.', features: ['Browse shared event galleries', 'Save available photos', 'No app required to view', 'Join with a link or QR'], action: 'Explore a gallery' },
    { name: 'Celebration', audience: 'For hosts and families', description: 'Bring everyone’s event photos together.', features: ['Create a shared event space', 'Invite family and friends', 'Collect photos from guests', 'Simple sharing controls'], featured: true, action: 'Join the early list' },
    { name: 'Keepsake', audience: 'For photo collections that last', description: 'A little more room for the memories you love.', features: ['Organize albums by occasion', 'Invite multiple contributors', 'Easy private sharing', 'Flexible storage options'], action: 'Request a conversation' },
  ];
  protected readonly plans = computed(() => this.audience() === 'photographers' ? this.photographerPlans : this.personalPlans);

  protected setAudience(value: 'photographers' | 'personal'): void { this.audience.set(value); }
  protected setBilling(value: 'monthly' | 'yearly'): void { this.billing.set(value); }
}
