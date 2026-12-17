import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../api-config';

export interface StudioBranding {
  studioName: string | null;
  contactEmail: string | null;
  website: string | null;
  hasLogo: boolean;
}

@Injectable({ providedIn: 'root' })
export class StudioBrandingService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = API_BASE_URL + '/api/account/branding';

  get(): Promise<StudioBranding> {
    return firstValueFrom(this.http.get<StudioBranding>(this.endpoint));
  }
  save(value: Pick<StudioBranding, 'studioName' | 'contactEmail' | 'website'>): Promise<StudioBranding> {
    return firstValueFrom(this.http.put<StudioBranding>(this.endpoint, value));
  }
  uploadLogo(file: File): Promise<void> {
    const body = new FormData();
    body.append('file', file);
    return firstValueFrom(this.http.post<void>(this.endpoint + '/logo', body));
  }
  deleteLogo(): Promise<void> {
    return firstValueFrom(this.http.delete<void>(this.endpoint + '/logo'));
  }
  logoUrl(id: string, version: number): string {
    return API_BASE_URL + '/api/branding/' + encodeURIComponent(id) + '/logo?v=' + version;
  }
}
