import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../api-config';

export interface AccountPlan {
  planCode: string;
  status: string;
  startsAt: string;
  endsAt: string | null;
  photoLimit: number | null;
  photosUsed: number;
  photosRemaining: number | null;
  nextPlan?: { planCode: string; startsAt: string; endsAt: string | null } | null;
}

@Injectable({ providedIn: 'root' })
export class AccountPlanService {
  private readonly http = inject(HttpClient);

  getPlan(): Promise<AccountPlan | null> {
    return firstValueFrom(this.http.get<AccountPlan | null>(`${API_BASE_URL}/api/account/plan`));
  }
}
