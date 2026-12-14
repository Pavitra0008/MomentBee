import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({ selector: 'app-join-page', imports: [RouterLink, ReactiveFormsModule], templateUrl: './join-page.html', styleUrl: './auth-pages.scss' })
export class JoinPage {
  private readonly formBuilder = new FormBuilder();
  protected readonly accountType = signal<'photographer' | 'personal'>('photographer');
  protected readonly submitted = signal(false);
  protected readonly form = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    acceptedTerms: [false, Validators.requiredTrue],
  });
  protected selectAccountType(type: 'photographer' | 'personal'): void { this.accountType.set(type); }
  protected submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.submitted.set(true);
  }
}
