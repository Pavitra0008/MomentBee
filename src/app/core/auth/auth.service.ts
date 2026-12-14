import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface PhotographerProfile { id: string; displayName: string; email: string | null; }
interface GoogleLoginResponse { accessToken: string; expiresAt: string; photographer: PhotographerProfile; }

const API_BASE_URL = 'https://localhost:7001';
const GOOGLE_CLIENT_ID = '973623497490-citp6mcnf2u31kpbomfu7p8ol4jjorue.apps.googleusercontent.com';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly photographer = signal<PhotographerProfile | null>(this.readProfile());

  constructor(private readonly http: HttpClient) {}

  get googleClientId(): string { return GOOGLE_CLIENT_ID; }
  get accessToken(): string | null {
    const token = sessionStorage.getItem('momentbee.accessToken');
    if (!token || this.tokenExpired(token)) { this.signOut(); return null; }
    return token;
  }
  get isAuthenticated(): boolean { return this.accessToken !== null && this.photographer() !== null; }
  get firstName(): string | null {
    const name = this.photographer()?.displayName.trim();
    return name ? name.split(/\s+/)[0] : null;
  }

  async signInWithGoogle(credential: string): Promise<void> {
    const result = await firstValueFrom(this.http.post<GoogleLoginResponse>(`${API_BASE_URL}/api/auth/google`, { credential }));
    sessionStorage.setItem('momentbee.accessToken', result.accessToken);
    sessionStorage.setItem('momentbee.photographer', JSON.stringify(result.photographer));
    this.photographer.set(result.photographer);
  }

  signOut(): void {
    sessionStorage.removeItem('momentbee.accessToken');
    sessionStorage.removeItem('momentbee.photographer');
    this.photographer.set(null);
  }

  private readProfile(): PhotographerProfile | null {
    try {
      const raw = sessionStorage.getItem('momentbee.photographer');
      return raw ? JSON.parse(raw) as PhotographerProfile : null;
    } catch { return null; }
  }

  private tokenExpired(token: string): boolean {
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number };
      return !payload.exp || payload.exp * 1000 <= Date.now();
    } catch { return true; }
  }
}
