import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Plan {
  name: string;
  audience: string;
  description: string;
  annualPrice: string;
  photoLimit: string;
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
      name: 'Basic',
      audience: 'For independent photographers',
      description: 'A simple starting point for sharing galleries with clients and guests.',
      annualPrice: '₹3,490',
      photoLimit: '20,000 photos / year',
      features: ['Create and manage event galleries', 'Share galleries by link or QR code', 'Guest browsing and selected downloads', 'Optimized photo storage'],
      action: 'Get started',
    },
    {
      name: 'Standard',
      audience: 'For growing photography businesses',
      description: 'More room for a busy calendar of weddings and celebrations.',
      annualPrice: '₹7,490',
      photoLimit: '100,000 photos / year',
      features: ['Create and manage event galleries', 'Share galleries by link or QR code', 'Guest browsing and selected downloads', 'Optimized photo storage'],
      featured: true,
      action: 'Join the early access list',
    },
    {
      name: 'Essential',
      audience: 'For established studios',
      description: 'A larger annual photo allowance for high-volume event coverage.',
      annualPrice: '₹14,990',
      photoLimit: '200,000 photos / year',
      features: ['Create and manage event galleries', 'Share galleries by link or QR code', 'Guest browsing and selected downloads', 'Optimized photo storage'],
      action: 'Talk to us',
    },
    {
      name: 'Premium',
      audience: 'For high-volume studios',
      description: 'The largest annual photo allowance for photographers with a full calendar.',
      annualPrice: '₹29,990',
      photoLimit: '500,000 photos / year',
      features: ['Create and manage event galleries', 'Share galleries by link or QR code', 'Guest browsing and selected downloads', 'Optimized photo storage'],
      action: 'Talk to us',
    },
  ];

  protected setAudience(value: 'photographers' | 'personal'): void {
    this.audience.set(value);
  }
}
