import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { API_BASE_URL } from '../api-config';

export interface PhotographerProfile { id: string; displayName: string; email: string | null; }
interface GoogleLoginResponse { accessToken: string; expiresAt: string; photographer: PhotographerProfile; }

const GOOGLE_CLIENT_ID = '973623497490-citp6mcnf2u31kpbomfu7p8ol4jjorue.apps.googleusercontent.com';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly photographer = signal<PhotographerProfile | null>(null);
  private readonly token = signal<string | null>(null);
  private expiryTimer?: number;

  constructor(private readonly http: HttpClient, private readonly router: Router) {
    this.restoreSession();
    window.addEventListener('focus', () => this.checkSession());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.checkSession();
    });
  }

  get googleClientId(): string { return GOOGLE_CLIENT_ID; }
  get accessToken(): string | null {
    const token = this.token();
    return token && this.expiryTime(token) > Date.now() ? token : null;
  }
  get isAuthenticated(): boolean { return this.accessToken !== null && this.photographer() !== null; }
  get firstName(): string | null {
    if (!this.isAuthenticated) return null;
    const name = this.photographer()?.displayName?.trim();
    return name ? name.split(/\s+/)[0] : null;
  }

  async signInWithGoogle(credential: string): Promise<void> {
    await this.authenticate('/google', { credential });
  }

  async signInWithPassword(userId: string, password: string): Promise<void> {
    await this.authenticate('/login', { userId, password });
  }

  async register(displayName: string, userId: string, password: string): Promise<void> {
    await this.authenticate('/register', { displayName, userId, password });
  }

  private async authenticate(path: string, body: object): Promise<void> {
    const result = await firstValueFrom(this.http.post<GoogleLoginResponse>(`${API_BASE_URL}/api/auth${path}`, body).pipe(timeout(30000)));
    if (!result.photographer || this.expiryTime(result.accessToken) <= Date.now()) {
      throw new Error('The server returned an invalid session.');
    }
    sessionStorage.setItem('momentbee.accessToken', result.accessToken);
    sessionStorage.setItem('momentbee.photographer', JSON.stringify(result.photographer));
    this.token.set(result.accessToken);
    this.photographer.set(result.photographer);
    this.scheduleExpiry();
  }

  signOut(): void {
    if (this.expiryTimer !== undefined) window.clearTimeout(this.expiryTimer);
    sessionStorage.removeItem('momentbee.accessToken');
    sessionStorage.removeItem('momentbee.photographer');
    this.token.set(null);
    this.photographer.set(null);
  }

  async signOutAndGoHome(): Promise<void> {
    this.signOut();
    await this.router.navigateByUrl('/', { replaceUrl: true });
  }

  private restoreSession(): void {
    const token = sessionStorage.getItem('momentbee.accessToken');
    const profile = this.readProfile();
    if (!token || !profile || this.expiryTime(token) <= Date.now()) {
      this.signOut();
      return;
    }
    this.token.set(token);
    this.photographer.set(profile);
    this.scheduleExpiry();
  }

  private scheduleExpiry(): void {
    if (this.expiryTimer !== undefined) window.clearTimeout(this.expiryTimer);
    const token = this.token();
    if (!token) return;
    const delay = Math.max(0, this.expiryTime(token) - Date.now());
    this.expiryTimer = window.setTimeout(() => {
      this.checkSession();
      if (this.token()) this.scheduleExpiry();
    }, Math.min(delay, 2147483647));
  }

  private checkSession(): void {
    if (!this.token() || this.accessToken) return;
    this.signOut();
    const url = this.router.url;
    if (url.startsWith('/dashboard') || url.startsWith('/account/')) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: url } });
    }
  }

  private readProfile(): PhotographerProfile | null {
    try {
      const raw = sessionStorage.getItem('momentbee.photographer');
      const profile = raw ? JSON.parse(raw) as PhotographerProfile : null;
      return profile && typeof profile.id === 'string' && typeof profile.displayName === 'string' ? profile : null;
    } catch { return null; }
  }

  private expiryTime(token: string): number {
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number };
      return typeof payload.exp === 'number' && Number.isFinite(payload.exp) ? payload.exp * 1000 : 0;
    } catch { return 0; }
  }
}
