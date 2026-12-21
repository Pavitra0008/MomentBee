import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { filter, firstValueFrom, map, tap } from 'rxjs';

import { API_BASE_URL } from '../api-config';

export interface ApiEvent {
  id: string;
  name: string;
  location: string | null;
  eventType: string | null;
  eventDate: string | null;
  timezone: string;
  status: string;
  guestGalleryEnabled: boolean;
  retentionUntil: string | null;
  photoCount: number;
  coverPhotoId: string | null;
  coverUrl: string | null;
}

export interface ApiEventPage { items: ApiEvent[]; nextCursor: string | null; hasMore: boolean; }

export interface EventFolder { id: string; name: string; photoCount: number; }
export interface PublicGalleryPhoto { id: string; filename: string | null; uploadedAt: string; imageUrl: string | null; thumbnailUrl: string | null; }
export interface EventPhoto { id: string; filename: string | null; contentType: string; sizeBytes: number; gallerySizeBytes: number | null; uploadedAt: string; imageUrl: string; thumbnailUrl: string; }
export interface EventPhotoPage { items: EventPhoto[]; nextCursor: string | null; hasMore: boolean; }
export interface PublicStudio { name: string | null; contactEmail: string | null; website: string | null; logoUrl: string | null; }
export type GuestLayout = 'justified' | 'masonry' | 'mix' | 'feed';
export interface PublicGallery { layout?: GuestLayout; sharedFolderId?: string | null; folders?: EventFolder[]; id: string; name: string; location: string | null; eventType: string | null; eventDate: string | null; timezone: string; photos: PublicGalleryPhoto[]; studio: PublicStudio | null; coverUrl: string | null; photoCount?: number; nextCursor?: string | null; hasMore?: boolean; }
export interface ShareLinkResponse { token: string; expiresAt: string | null; }
export interface PhotoUploadUrl { photoId: string; uploadUrl: string; contentType: string; uploadUrlExpiresAt: string; }
export interface PhotoProcessingStatus { status: 'uploading' | 'uploaded' | 'processing' | 'ready' | 'failed' | 'deleting' | 'deleted' | 'duplicate'; gallerySizeBytes: number | null; }
export interface PhotoFileDownload { id: string; filename: string; url: string; }
export interface DownloadJobResponse { jobId: string; status: 'queued' | 'processing' | 'ready' | 'failed' | 'expired'; photoCount: number; downloadUrl: string | null; expiresAt: string | null; }

export function eventApiErrorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return error instanceof Error ? error.message : 'An unexpected error occurred. Please try again.';
  if (error.status === 0) return 'The MomentBee API could not be reached. Check your connection and try again.';
  if (error.status === 401) return 'Your sign-in has expired. Sign in again, then retry.';
  if (error.status === 404) return 'The event was not found by the API. Refresh the dashboard and retry.';
  const detail = typeof error.error?.error === 'string' ? error.error.error : typeof error.error?.title === 'string' ? error.error.title : '';
  if (error.status >= 500) return detail ? `The backend returned an error: ${detail}` : 'The backend returned a server error. Check that the database migration is applied and the API has restarted.';
  return detail || `The backend rejected the request (HTTP ${error.status}). Check the event details and try again.`;
}

@Injectable({ providedIn: 'root' })
export class EventApiService {
  getGuestLayout(eventId: string): Promise<{ layout: GuestLayout }> {
    return firstValueFrom(this.http.get<{ layout: GuestLayout }>(`${API_BASE_URL}/api/events/${eventId}/gallery-layout`));
  }
  saveGuestLayout(eventId: string, layout: GuestLayout): Promise<{ layout: GuestLayout }> {
    return firstValueFrom(this.http.put<{ layout: GuestLayout }>(`${API_BASE_URL}/api/events/${eventId}/gallery-layout`, { layout }));
  }

  constructor(private readonly http: HttpClient) {}

  getEvents(cursor?: string | null): Promise<ApiEventPage> {
    const params: Record<string, string> = { pageSize: '100' };
    if (cursor) params['cursor'] = cursor;
    return firstValueFrom(this.http.get<ApiEventPage>(`${API_BASE_URL}/api/events`, { params }));
  }

  getEvent(eventId: string): Promise<ApiEvent> {
    return firstValueFrom(this.http.get<ApiEvent>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}`));
  }

  getFolders(eventId: string): Promise<EventFolder[]> {
    return firstValueFrom(this.http.get<EventFolder[]>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/folders`));
  }

  createFolder(eventId: string, name: string): Promise<EventFolder> {
    return firstValueFrom(this.http.post<EventFolder>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/folders`, { name }));
  }

  renameFolder(eventId: string, folderId: string, name: string): Promise<void> {
    return firstValueFrom(this.http.put<void>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/folders/${encodeURIComponent(folderId)}`, { name }));
  }

  deleteFolder(eventId: string, folderId: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/folders/${encodeURIComponent(folderId)}`));
  }

  assignFolder(eventId: string, folderId: string | null, photoIds: string[]): Promise<void> {
    return firstValueFrom(this.http.put<void>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/folders/assign`, { folderId, photoIds }));
  }

  setEventCover(eventId: string, photoId: string | null): Promise<ApiEvent> {
    return firstValueFrom(this.http.put<ApiEvent>(
      `${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/cover`, { photoId }));
  }
  createEvent(request: { name: string; location: string | null; eventType: string | null; eventDate: string | null; timezone: string; guestGalleryEnabled: boolean }): Promise<ApiEvent> {
    return firstValueFrom(this.http.post<ApiEvent>(`${API_BASE_URL}/api/events`, request));
  }

  async renameEvent(eventId: string, name: string): Promise<ApiEvent> {
    try {
      return await firstValueFrom(this.http.patch<ApiEvent>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/name`, { name }));
    } catch (error) {
      // Older API deployments only support the full event update endpoint.
      if (!(error instanceof HttpErrorResponse) || error.status !== 404) throw error;
      const current = await this.getEvent(eventId);
      return this.updateEvent(eventId, {
        name,
        location: current.location,
        eventType: current.eventType,
        eventDate: current.eventDate,
        timezone: current.timezone,
        guestGalleryEnabled: current.guestGalleryEnabled,
      });
    }
  }
  updateEvent(eventId: string, request: { name: string; location: string | null; eventType: string | null; eventDate: string | null; timezone: string; guestGalleryEnabled: boolean }): Promise<ApiEvent> {
    return firstValueFrom(this.http.put<ApiEvent>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}`, request));
  }

  deletePhoto(eventId: string, photoId: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/photos/${encodeURIComponent(photoId)}`));
  }

  deleteEvent(eventId: string, confirmation: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}`, { body: { confirmation } }));
  }

  createShareLink(eventId: string, expiresInDays: number | null, folderId?: string | null): Promise<ShareLinkResponse> {
    return firstValueFrom(this.http.post<ShareLinkResponse>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}${folderId ? "/folders/" + encodeURIComponent(folderId) : ""}/share-link`, { expiresInDays }));
  }

  getPublicGallery(token: string, eventId?: string, cursor?: string | null, folderId?: string | null): Promise<PublicGallery> {
    const eventPath = eventId ? `${encodeURIComponent(eventId)}/` : '';
    const params: Record<string, string> = { pageSize: '30' };
    if (cursor) params['cursor'] = cursor;
    if (folderId) params['folderId'] = folderId;
    return firstValueFrom(this.http.get<PublicGallery>(`${API_BASE_URL}/api/gallery/${eventPath}${encodeURIComponent(token)}`, { params }));
  }

  createPhotoUploadUrl(eventId: string, file: File, contentType: string): Promise<PhotoUploadUrl> {
    return firstValueFrom(this.http.post<PhotoUploadUrl>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/photos/upload-url`, {
      filename: file.name, contentType, sizeBytes: file.size,
    }));
  }

  uploadPhotoToStorage(uploadUrl: string, file: File, contentType: string, onProgress?: (percent: number) => void): Promise<void> {
    return firstValueFrom(this.http.put(uploadUrl, file, {
      headers: { 'Content-Type': contentType }, observe: 'events', reportProgress: true,
    }).pipe(
      tap(event => {
        if (event.type === HttpEventType.UploadProgress) {
          onProgress?.(Math.round(100 * event.loaded / (event.total || file.size)));
        }
      }),
      filter(event => event.type === HttpEventType.Response),
      map(() => undefined),
    ));
  }
  completePhotoUpload(eventId: string, photoId: string): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/photos/${encodeURIComponent(photoId)}/complete`, {}));
  }

  getPhotoProcessingStatus(eventId: string, photoId: string): Promise<PhotoProcessingStatus> {
    return firstValueFrom(this.http.get<PhotoProcessingStatus>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/photos/${encodeURIComponent(photoId)}/status`));
  }

  getEventPhotos(eventId: string, cursor?: string | null, folderId?: string | null, unfiled = false): Promise<EventPhotoPage> {
    const params: Record<string, string> = { pageSize: '30' };
    if (cursor) params['cursor'] = cursor;
    if (folderId) params['folderId'] = folderId;
    else if (unfiled) params['unfiled'] = 'true';
    return firstValueFrom(this.http.get<EventPhotoPage>(`${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/photos`, { params }));
  }

  getEventDownloadFiles(eventId: string, photoIds: string[]): Promise<PhotoFileDownload[]> {
    return firstValueFrom(this.http.post<PhotoFileDownload[]>(
      `${API_BASE_URL}/api/events/${encodeURIComponent(eventId)}/downloads/files`, { photoIds }));
  }

  async getGuestDownloadFiles(token: string, photoIds: string[]): Promise<PhotoFileDownload[]> {
    const files = await firstValueFrom(this.http.post<PhotoFileDownload[]>(
      `${API_BASE_URL}/api/gallery/${encodeURIComponent(token)}/downloads/files`, { photoIds }));
    return files.map(file => ({ ...file, url: new URL(file.url, API_BASE_URL).toString() }));
  }

}
