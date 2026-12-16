export const API_BASE_URL = 'https://momentbee-api.onrender.com';

export function isMomentBeeApiUrl(url: string): boolean {
  return url.startsWith(`${API_BASE_URL}/api/`);
}
