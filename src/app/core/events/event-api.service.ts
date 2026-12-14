import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

const API_BASE_URL = 'https://localhost:7001';

export interface ApiEvent {
  id: string;
  name: string;
  eventDate: string | null;
  timezone: string;
  status: string;
  guestGalleryEnabled: boolean;
  retentionUntil: string | null;
}

export interface PublicGalleryPhoto { id: string; filename: string | null; uploadedAt: string; }
export interface PublicGallery { id: string; name: string; eventDate: string | null; timezone: string; photos: PublicGalleryPhoto[]; }
export interface ShareLinkResponse { token: string; expiresAt: string | null; }

@Injectable({ providedIn: 'root' })
export class EventApiService {
  constructor(private readonly http: HttpClient) {}

  createEvent(request: { name: string; eventDate: string; timezone: string; guestGalleryEnabled: boolean }): Promise<ApiEvent> {
    return firstValueFrom(this.http.post<ApiEvent>(`${API_BASE_URL}/api/events`, request));
  }

  createShareLink(eventId: string, expiresInDays: number | null): Promise<ShareLinkResponse> {
    return firstValueFrom(this.http.post<ShareLinkResponse>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/share-link`, { expiresInDays }));
  }

  getPublicGallery(token: string): Promise<PublicGallery> {
    return firstValueFrom(this.http.get<PublicGallery>(`${API_BASE_URL}/api/gallery/${encodeURIComponent(token)}`));
  }
}
