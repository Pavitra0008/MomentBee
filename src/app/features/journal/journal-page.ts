import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { journalArticles } from './journal-data';

@Component({
  selector: 'app-journal-page',
  imports: [RouterLink],
  templateUrl: './journal-page.html',
  styleUrl: './journal-page.scss',
})
export class JournalPage {
  protected readonly articles = journalArticles;
  protected readonly selectedCategory = signal('All stories');
  protected readonly categories = ['All stories', ...new Set(journalArticles.map((article) => article.category))];
  protected readonly visibleArticles = computed(() => this.selectedCategory() === 'All stories' ? this.articles : this.articles.filter((article) => article.category === this.selectedCategory()));
}
