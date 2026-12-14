import { Component, inject } from '@angular/core';
import { RouterLink, ActivatedRoute } from '@angular/router';

interface PolicySection { heading: string; paragraphs: string[]; }
interface PolicyContent { eyebrow: string; title: string; updated: string; intro: string; sections: PolicySection[]; }

@Component({
  selector: 'app-policy-page',
  imports: [RouterLink],
  templateUrl: './policy-page.html',
  styleUrl: './policy-page.scss',
})
export class PolicyPage {
  protected readonly policy = inject(ActivatedRoute).snapshot.data['policy'] as PolicyContent;
}
