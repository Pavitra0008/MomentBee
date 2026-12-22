import { AfterViewInit, Component, DestroyRef, ElementRef, inject } from '@angular/core';
import { FeedbackService, NoticeKind } from './feedback.service';

@Component({
  selector: 'app-feedback-toast',
  template: `<div class="toast-stack" aria-label="Notifications">
    @for (notice of feedback.notices(); track notice.id) {
      <div class="feedback-toast" [class.feedback-toast--error]="notice.kind === 'error'"
        [class.feedback-toast--info]="notice.kind === 'info'" [attr.role]="notice.kind === 'error' ? 'alert' : 'status'">
        <span class="toast-icon" aria-hidden="true">{{ notice.kind === 'error' ? '!' : notice.kind === 'success' ? '✓' : 'i' }}</span>
        <span>{{ notice.text }}</span>
        <button type="button" aria-label="Dismiss notification" (click)="feedback.dismiss(notice.id)">×</button>
      </div>
    }
  </div>`,
})
export class FeedbackToast implements AfterViewInit {
  protected readonly feedback = inject(FeedbackService);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly destroy = inject(DestroyRef);
  private readonly seen = new WeakMap<Element, string>();
  private observer?: MutationObserver;
  private invalidTimer?: number;

  ngAfterViewInit(): void {
    // Existing inline messages remain in place for accessibility and field context.
    const selector = '[role="alert"], .field-error, .form-error, .storage-error, [role="status"], [data-toast]';
    this.observer = new MutationObserver(records => {
      const candidates = new Set<Element>();
      for (const record of records) {
        const element = record.target instanceof Element ? record.target : record.target.parentElement;
        const parent = element?.closest(selector);
        if (parent) candidates.add(parent);
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches(selector)) candidates.add(node);
          node.querySelectorAll(selector).forEach(item => candidates.add(item));
        }
      }
      let reportedValidation = false;
      for (const element of candidates) {
        if (this.host.nativeElement.contains(element) || !element.isConnected) continue;
        const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (!text || this.seen.get(element) === text) continue;
        this.seen.set(element, text);
        const isError = element.getAttribute('role') === 'alert' || element.matches('.field-error, .form-error, .storage-error');
        if (isError) {
          // A form may render several field errors together. Surface the first in the toast.
          if (!reportedValidation) this.feedback.show(text, 'error');
          reportedValidation = true;
        } else if (/\b(saved|created|copied|uploaded|removed|deleted|published|updated|success|complete|moved|undone)\b/i.test(text)) {
          this.feedback.show(text, 'success');
        } else if (element.hasAttribute('data-toast')) {
          this.feedback.show(text, 'info');
        }
      }
    });
    this.observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    document.addEventListener('invalid', this.onInvalid, true);
    this.destroy.onDestroy(() => {
      this.observer?.disconnect();
      document.removeEventListener('invalid', this.onInvalid, true);
      if (this.invalidTimer !== undefined) window.clearTimeout(this.invalidTimer);
    });
  }
  private readonly onInvalid = (event: Event): void => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) return;
    if (this.invalidTimer !== undefined) window.clearTimeout(this.invalidTimer);
    this.invalidTimer = window.setTimeout(() => {
      const first = field.form?.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(':invalid') ?? field;
      const label = first.labels?.[0]?.textContent?.replace(/\s+/g, ' ').replace(/\*$/, '').trim();
      this.feedback.show((label ? label + ' · ' : '') + first.validationMessage, 'error');
    }, 0);
  };
}
