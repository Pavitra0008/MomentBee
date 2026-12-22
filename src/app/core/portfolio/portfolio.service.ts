import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../api-config';

export type PortfolioLayout = 'justified' | 'masonry' | 'mix' | 'feed';
export interface PortfolioImage { id: string; name: string | null; url: string; thumbnailUrl: string; }
export interface PortfolioDraft { layout?: PortfolioLayout; coverX?: number; coverY?: number; id: string; name: string; bio: string | null; contactEmail: string | null; location: string | null; published: boolean; photoIds: string[]; photos: PortfolioImage[]; uploads: PortfolioImage[]; }
export interface PublicPortfolio { layout?: PortfolioLayout; coverX?: number; coverY?: number; name: string; bio: string; contactEmail: string | null; location: string | null; photos: PortfolioImage[]; uploads: PortfolioImage[]; }

@Injectable({ providedIn: 'root' })
export class PortfolioService {
  private readonly http = inject(HttpClient);
  private readonly base = API_BASE_URL + '/api/portfolio';
  deleteUpload(id: string) { return firstValueFrom(this.http.delete<void>(this.base + '/mine/uploads/' + encodeURIComponent(id))); }
  upload(file: File) {
    const body = new FormData(); body.append('file', file);
    return firstValueFrom(this.http.post<PortfolioImage>(this.base + '/mine/uploads', body));
  }
  mine() { return firstValueFrom(this.http.get<PortfolioDraft>(this.base + '/mine')); }
  photos(page: number) { return firstValueFrom(this.http.get<{ items: PortfolioImage[]; hasMore: boolean }>(this.base + '/mine/photos', { params: { page } })); }
  save(draft: PortfolioDraft) { return firstValueFrom(this.http.put<void>(this.base + '/mine', draft)); }
  publicPage(id: string) { return firstValueFrom(this.http.get<PublicPortfolio>(this.base + '/' + encodeURIComponent(id))); }
}
