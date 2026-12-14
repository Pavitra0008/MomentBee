import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MomentEvent, saveCreatedEvent } from './event-data';

@Component({
  selector: 'app-create-event-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './create-event-page.html',
  styleUrl: './create-event-page.scss',
})
export class CreateEventPage {
  private readonly builder = new FormBuilder();
  private readonly router = inject(Router);
  protected readonly storageError = signal(false);
  protected readonly form = this.builder.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(70)]],
    date: ['', Validators.required],
    location: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80)]],
    eventType: ['', Validators.required],
    access: ['link' as 'link' | 'private', Validators.required],
  });

  protected submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const values = this.form.getRawValue();
    const eventDate = new Date(`${values.date}T12:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selectedDay = new Date(eventDate);
    selectedDay.setHours(0, 0, 0, 0);
    const status: MomentEvent['status'] = selectedDay.getTime() < today.getTime() ? 'completed' : selectedDay.getTime() === today.getTime() ? 'live' : 'upcoming';
    const event: MomentEvent = {
      id: `event-${Date.now()}`,
      title: values.title.trim(),
      date: eventDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }),
      location: values.location.trim(),
      status,
      photoCount: 0,
      cover: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80',
      eventType: values.eventType,
      access: values.access,
    };
    if (!saveCreatedEvent(event)) { this.storageError.set(true); return; }
    void this.router.navigateByUrl('/dashboard');
  }
}
