import { Component, input, output } from '@angular/core';
import { PhotoFileDownload } from '../../../core/events/event-api.service';

@Component({
  selector: 'app-photo-download-list',
  template: `
    @if (files().length) {
      <section class="download-list" aria-label="Individual photo downloads">
        <header><strong>Individual photo downloads</strong><button type="button" (click)="dismissed.emit()" aria-label="Close downloads">×</button></header>
        <p>Each photo downloads separately. If your browser blocks multiple downloads, use these links.</p>
        <ul>@for (file of files(); track file.id) {
          <li><span>{{ file.filename }}</span><a [href]="file.url" download>Download</a></li>
        }</ul>
      </section>
    }
  `,
  styles: [`
    .download-list { margin: 1rem 0; padding: 1rem; border: 1px solid #ad9382; border-radius: .8rem; background: var(--download-surface, #fffdfa); color: #292522; }
    header, li { display: flex; align-items: center; justify-content: space-between; gap: .75rem; }
    header button { border: 0; background: transparent; font-size: 1.3rem; cursor: pointer; color: inherit; }
    p { font-size: .85rem; line-height: 1.5; }
    ul { max-height: 14rem; overflow: auto; padding: 0; margin: 0; list-style: none; }
    li { padding: .55rem 0; border-top: 1px solid #ad938255; font-size: .85rem; }
    li span { overflow-wrap: anywhere; } a { color: inherit; font-weight: 700; }
    :host-context(html[data-theme='dark']) .download-list { background: #1d303c; color: #f2f5f7; }
  `],
})
export class PhotoDownloadList {
  readonly files = input<PhotoFileDownload[]>([]);
  readonly dismissed = output<void>();
}

export function startPhotoDownloads(files: PhotoFileDownload[]): void {
  // Browsers may request permission for multiple downloads. The list remains available as a fallback.
  files.forEach((file, index) => window.setTimeout(() => {
    const link = document.createElement('a');
    link.href = file.url;
    link.download = file.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, index * 180));
}