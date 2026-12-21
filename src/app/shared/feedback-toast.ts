import { Component, inject } from '@angular/core';
import { FeedbackService } from './feedback.service';

@Component({
  selector: 'app-feedback-toast',
  template: `@if (feedback.notice(); as notice) {
    <div class="feedback-toast" [class.feedback-toast--error]="notice.kind === 'error'"
      [attr.role]="notice.kind === 'error' ? 'alert' : 'status'">
      <span>{{ notice.text }}</span>
      <button type="button" aria-label="Dismiss message" (click)="feedback.dismiss()">×</button>
    </div>
  }`,
})
export class FeedbackToast { protected readonly feedback = inject(FeedbackService); }
