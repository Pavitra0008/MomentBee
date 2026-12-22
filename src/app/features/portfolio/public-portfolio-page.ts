import { PortfolioShowcase } from './portfolio-showcase';
import { ContentSkeleton } from '../../shared/content-skeleton';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PortfolioService, PublicPortfolio } from '../../core/portfolio/portfolio.service';

@Component({
  selector: 'app-public-portfolio', imports: [RouterLink, PortfolioShowcase, ContentSkeleton],
  templateUrl: './public-portfolio-page.html', styleUrl: './public-portfolio-page.scss',
})
export class PublicPortfolioPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(PortfolioService);
  protected readonly portfolio = signal<PublicPortfolio | null>(null);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  async ngOnInit() {
    try { this.portfolio.set(await this.api.publicPage(this.route.snapshot.paramMap.get('id') ?? '')); }
    catch { this.failed.set(true); }
    finally { this.loading.set(false); }
  }
}
