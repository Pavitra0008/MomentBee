import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { JournalArticle, journalArticles } from './journal-data';

@Component({
  selector: 'app-journal-article-page',
  imports: [RouterLink],
  templateUrl: './journal-article-page.html',
  styleUrl: './journal-article-page.scss',
})
export class JournalArticlePage {
  private readonly route = inject(ActivatedRoute);
  protected readonly article = signal<JournalArticle | null>(journalArticles.find((item) => item.slug === this.route.snapshot.paramMap.get('slug')) ?? null);
}
