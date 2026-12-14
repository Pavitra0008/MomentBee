import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-how-it-works-page',
  imports: [RouterLink],
  templateUrl: './how-it-works-page.html',
  styleUrl: './how-it-works-page.scss',
})
export class HowItWorksPage {
  protected readonly photographerSteps = [
    { number: '01', icon: '✳', title: 'Create an event gallery', description: 'Set up a dedicated home for a wedding, party or other celebration. Add the event name and choose how you want guests to access it.' },
    { number: '02', icon: '↑', title: 'Add the photographs', description: 'Upload the images you want to share. The gallery is designed to grow as more photographs are ready.' },
    { number: '03', icon: '⌁', title: 'Share the gallery', description: 'Give guests one simple link or QR code to open the event gallery on their phone.' },
  ];
  protected readonly guestSteps = [
    { number: '01', title: 'Open the link or scan the QR', description: 'Use the gallery link shared by the photographer or host. Guests can view it in a web browser.' },
    { number: '02', title: 'Browse the moments', description: 'Explore the photos available in the event gallery. New uploads can appear as the collection grows.' },
    { number: '03', title: 'Save your favourites', description: 'Download options depend on the access settings selected for that gallery.' },
  ];
}
