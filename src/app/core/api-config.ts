export const API_BASE_URL = 'http://localhost:7001';

export function isMomentBeeApiUrl(url: string): boolean {
  return url.startsWith(`${API_BASE_URL}/api/`);
}
