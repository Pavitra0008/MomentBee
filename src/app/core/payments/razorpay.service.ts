import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from '../api-config';

interface Order { id: string; orderId: string; keyId: string; amount: number; currency: string; }
export interface OfferQuote { offerCode: string; originalAmount: number; amount: number; currency: string; }
interface CheckoutResponse { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string; }
interface CheckoutOptions {
  key: string; amount: number; currency: string; order_id: string; name: string; description: string;
  prefill: { name: string; email: string };
  handler: (response: CheckoutResponse) => void;
  modal: { ondismiss: () => void };
}
interface CheckoutInstance { open(): void; on(event: 'payment.failed', callback: () => void): void; }
declare global {
  interface Window { Razorpay?: new (options: CheckoutOptions) => CheckoutInstance; }
}

@Injectable({ providedIn: 'root' })
export class RazorpayService {
  private readonly http = inject(HttpClient);
  private scriptPromise: Promise<void> | null = null;
  private readonly endpoint = `${API_BASE_URL}/api/payments/razorpay`;

  async quote(planCode: string, offerCode: string): Promise<OfferQuote> {
    return firstValueFrom(this.http.post<OfferQuote>(`${this.endpoint}/quote`, { planCode, offerCode }));
  }

  async pay(planCode: string, planName: string, contact: { name: string; email: string }, offerCode: string | null,
    onState: (state: 'cancelled' | 'failed' | 'verifying' | 'paid' | 'pending') => void): Promise<void> {
    await this.loadCheckout();
    const order = await firstValueFrom(this.http.post<Order>(`${this.endpoint}/orders`, { planCode, offerCode }));
    const checkout = new window.Razorpay!({
      key: order.keyId, amount: order.amount, currency: order.currency, order_id: order.orderId,
      name: 'MomentBee', description: `${planName} · 1 year`, prefill: contact,
      modal: { ondismiss: () => onState('cancelled') },
      handler: (response) => {
        onState('verifying');
        void this.verify(order.id, response).then(onState).catch(() => onState('pending'));
      },
    });
    checkout.on('payment.failed', () => onState('failed'));
    checkout.open();
  }

  private async verify(id: string, response: CheckoutResponse): Promise<'paid' | 'pending'> {
    const result = await firstValueFrom(this.http.post<{ status: string }>(
      `${this.endpoint}/orders/${id}/verify`,
      { paymentId: response.razorpay_payment_id, signature: response.razorpay_signature },
    ));
    if (result.status === 'paid') return 'paid';
    for (let i = 0; i < 15; i++) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const status = await firstValueFrom(this.http.get<{ status: string }>(`${this.endpoint}/orders/${id}`));
      if (status.status === 'paid') return 'paid';
    }
    return 'pending';
  }

  private loadCheckout(): Promise<void> {
    if (window.Razorpay) return Promise.resolve();
    if (this.scriptPromise) return this.scriptPromise;
    this.scriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => window.Razorpay ? resolve() : reject(new Error('Checkout could not be loaded.'));
      script.onerror = () => reject(new Error('Checkout could not be loaded.'));
      document.body.appendChild(script);
    }).catch((error: unknown) => { this.scriptPromise = null; throw error; });
    return this.scriptPromise;
  }
}
