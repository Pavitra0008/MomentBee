import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpEventType, HttpResponse } from '@angular/common/http';
import { filter, firstValueFrom, tap } from 'rxjs';
import { API_BASE_URL } from '../api-config';

export type PortfolioLayout = 'justified' | 'masonry' | 'mix' | 'feed';
export interface StudioPackage { name: string; price: string; description: string; }
export interface StudioReview { author: string; quote: string; context: string; }
export interface StudioDetails { tagline: string; highlights: string[]; packages: StudioPackage[]; reviews: StudioReview[]; }
export interface PortfolioImage { id: string; name: string | null; url: string; thumbnailUrl: string; }
export interface PortfolioDraft { details?: StudioDetails | null; layout?: PortfolioLayout; coverX?: number; coverY?: number; id: string; name: string; bio: string | null; contactEmail: string | null; whatsappNumber?: string | null; location: string | null; published: boolean; photoIds: string[]; photos: PortfolioImage[]; uploads: PortfolioImage[]; }
export interface PublicPortfolio { details?: StudioDetails | null; layout?: PortfolioLayout; coverX?: number; coverY?: number; name: string; bio: string; contactEmail: string | null; whatsappNumber?: string | null; location: string | null; photos: PortfolioImage[]; uploads: PortfolioImage[]; }

@Injectable({ providedIn: 'root' })
export class PortfolioService {
  private readonly http = inject(HttpClient);
  private readonly base = API_BASE_URL + '/api/portfolio';
  deleteUpload(id: string) { return firstValueFrom(this.http.delete<void>(this.base + '/mine/uploads/' + encodeURIComponent(id))); }
  upload(file: File, progress: (loaded: number, total: number) => void) {
    const body = new FormData(); body.append('file', file);
    return firstValueFrom(this.http.post<PortfolioImage>(this.base + '/mine/uploads', body, {
      observe: 'events', reportProgress: true,
    }).pipe(
      tap(event => {
        if (event.type === HttpEventType.UploadProgress) progress(event.loaded, event.total ?? file.size);
      }),
      filter((event): event is HttpResponse<PortfolioImage> => event.type === HttpEventType.Response),
      // A successful response contains the processed portfolio image.
    )).then(response => {
      if (!response.body) throw new Error('The upload returned no image.');
      return response.body;
    });
  }
  mine() { return firstValueFrom(this.http.get<PortfolioDraft>(this.base + '/mine')); }
  photos(page: number) { return firstValueFrom(this.http.get<{ items: PortfolioImage[]; hasMore: boolean }>(this.base + '/mine/photos', { params: { page } })); }
  save(draft: PortfolioDraft) { return firstValueFrom(this.http.put<void>(this.base + '/mine', draft)); }
  publicPage(id: string) { return firstValueFrom(this.http.get<PublicPortfolio>(this.base + '/' + encodeURIComponent(id))); }
}
