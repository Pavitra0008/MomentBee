import { Component, inject } from '@angular/core';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { SAMPLE_PHOTOS } from '../../shared/data/photos';

@Component({ selector: 'app-photo-details-page', imports: [RouterLink], templateUrl: './photo-details-page.html', styleUrl: './photo-details-page.scss' })
export class PhotoDetailsPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly photo = SAMPLE_PHOTOS.find((item) => item.id === this.route.snapshot.paramMap.get('photoId'));
}
