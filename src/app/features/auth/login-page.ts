import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({ selector: 'app-login-page', imports: [RouterLink, ReactiveFormsModule], templateUrl: './login-page.html', styleUrl: './auth-pages.scss' })
export class LoginPage {
  private readonly formBuilder = new FormBuilder();
  protected readonly submitted = signal(false);
  protected readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.submitted.set(true);
  }
}
