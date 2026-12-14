import { Component, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({ selector: 'app-contact-page', imports: [ReactiveFormsModule], templateUrl: './contact-page.html', styleUrl: './contact-page.scss' })
export class ContactPage {
  private readonly formBuilder = new FormBuilder();
  protected readonly submitted = signal(false);
  protected readonly contactForm = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    role: ['', Validators.required],
    topic: ['', Validators.required],
    galleryLink: [''],
    message: ['', [Validators.required, Validators.minLength(10)]],
  });

  protected submit(): void {
    if (this.contactForm.invalid) {
      this.contactForm.markAllAsTouched();
      return;
    }
    this.submitted.set(true);
    this.contactForm.reset();
  }
}
