import { Component } from '@angular/core';
import { SiteLayout } from './layout/site-layout/site-layout';

@Component({
  imports: [SiteLayout],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {}
