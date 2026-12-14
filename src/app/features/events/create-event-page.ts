import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MomentEvent, saveCreatedEvent } from './event-data';
import { EventApiService } from '../../core/events/event-api.service';

@Component({
  selector: 'app-create-event-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './create-event-page.html',
  styleUrl: './create-event-page.scss',
})
export class CreateEventPage {
  private readonly builder = new FormBuilder();
  private readonly router = inject(Router);
  private readonly eventApi = inject(EventApiService);
  protected readonly storageError = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');
  protected readonly form = this.builder.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(70)]],
    date: ['', Validators.required],
    location: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80)]],
    eventType: ['', Validators.required],
    access: ['link' as 'link' | 'private', Validators.required],
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    if (this.saving()) return;
    const values = this.form.getRawValue();
    const eventDate = new Date(`${values.date}T12:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selectedDay = new Date(eventDate);
    selectedDay.setHours(0, 0, 0, 0);
    const status: MomentEvent['status'] = selectedDay.getTime() < today.getTime() ? 'completed' : selectedDay.getTime() === today.getTime() ? 'live' : 'upcoming';
    this.saving.set(true);
    this.saveError.set('');
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
      const created = await this.eventApi.createEvent({
        name: values.title.trim(),
        location: values.location.trim(),
        eventType: values.eventType,
        eventDate: values.date,
        timezone,
        guestGalleryEnabled: values.access === 'link',
      });
      const event: MomentEvent = {
      id: created.id,
      title: values.title.trim(),
      date: eventDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }),
      location: values.location.trim(),
      status,
      photoCount: 0,
      cover: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80',
      eventType: values.eventType,
      timezone,
      access: values.access,
      };
      if (!saveCreatedEvent(event)) this.storageError.set(true);
      await this.router.navigate(['/dashboard/events', event.id]);
    } catch {
      this.saveError.set('We couldn’t create the event. Check that the MomentBee API is running, then try again.');
    } finally {
      this.saving.set(false);
    }
  }
}
