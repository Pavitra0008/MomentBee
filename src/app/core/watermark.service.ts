import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from './api-config';

export interface WatermarkSettings { enabled: boolean; text: string | null; }

@Injectable({ providedIn: 'root' })
export class WatermarkService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = API_BASE_URL + '/api/account/watermark';
  get(): Promise<WatermarkSettings> { return firstValueFrom(this.http.get<WatermarkSettings>(this.endpoint)); }
  save(settings: WatermarkSettings): Promise<WatermarkSettings> {
    return firstValueFrom(this.http.put<WatermarkSettings>(this.endpoint, settings));
  }
}