import { Component, inject } from '@angular/core';
import { RouterLink, ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-route-placeholder',
  imports: [RouterLink],
  templateUrl: './route-placeholder.html',
  styleUrl: './route-placeholder.scss',
})
export class RoutePlaceholder {
  private readonly route = inject(ActivatedRoute);
  protected readonly title = this.route.snapshot.data['title'] as string;
}
