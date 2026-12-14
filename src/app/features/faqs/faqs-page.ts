import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface FaqItem { question: string; answer: string; }

@Component({ selector: 'app-faqs-page', imports: [RouterLink], templateUrl: './faqs-page.html', styleUrl: './faqs-page.scss' })
export class FaqsPage {
  protected readonly openQuestion = signal<number | null>(0);
  protected readonly sections: { title: string; items: FaqItem[] }[] = [
    { title: 'For guests', items: [
      { question: 'Do I need to download an app to view an event gallery?', answer: 'No. Guests can open a shared MomentBee gallery from its web link or QR code in a browser.' },
      { question: 'How do I find the photos from my event?', answer: 'Open the link shared by your photographer or scan the event QR code. The gallery will show the photos currently available for that event.' },
      { question: 'Can I download photos?', answer: 'Download options depend on the settings chosen by the photographer or event host.' },
    ] },
    { title: 'For photographers', items: [
      { question: 'How do I share a gallery with guests?', answer: 'The product is being designed around a simple event link and QR code that photographers can share with guests.' },
      { question: 'Can I add my studio branding?', answer: 'Studio branding is planned as a photographer feature. Plan availability and exact options are still being finalized.' },
      { question: 'Can my team help manage an event?', answer: 'Team collaboration is planned for studio workflows. Contact us if you would like to share your requirements.' },
    ] },
    { title: 'Plans and privacy', items: [
      { question: 'How much does MomentBee cost?', answer: 'Plan rates are still being finalized. Visit the pricing page for the current plan structure or contact us to discuss your needs.' },
      { question: 'Can an event gallery be private?', answer: 'Private gallery access is part of the product plan. Photographers will be able to choose sharing settings for their events.' },
    ] },
  ];

  protected toggleQuestion(index: number): void {
    this.openQuestion.update((open) => open === index ? null : index);
  }
}

