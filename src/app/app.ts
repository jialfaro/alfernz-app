import { CommonModule, DOCUMENT } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

type SubmissionState = 'idle' | 'loading' | 'success' | 'error';
type Language = 'es' | 'en';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);

  private readonly contactEndpoint = 'forms/contact.php';
  private readonly newsletterEndpoint = 'forms/newsletter.php';
  protected readonly language = signal<Language>('es');

  protected contactState: SubmissionState = 'idle';
  protected newsletterState: SubmissionState = 'idle';
  protected contactMessage = '';
  protected newsletterMessage = '';

  protected readonly contactForm = this.fb.group({
    name: this.fb.control('', [Validators.required]),
    email: this.fb.control('', [Validators.required, Validators.email]),
    subject: this.fb.control('', [Validators.required]),
    message: this.fb.control('', [Validators.required, Validators.minLength(10)])
  });

  protected readonly newsletterForm = this.fb.group({
    email: this.fb.control('', [Validators.required, Validators.email])
  });

  protected readonly contactControls = this.contactForm.controls;
  protected readonly newsletterControls = this.newsletterForm.controls;

  constructor() {
    this.document.documentElement.lang = this.language();
  }

  protected setLanguage(lang: Language): void {
    if (this.language() === lang) {
      return;
    }
    this.language.set(lang);
    this.document.documentElement.lang = lang;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app:language-change', { detail: lang }));
    }
  }

  protected submitContact(): void {
    if (this.contactForm.invalid) {
      this.contactForm.markAllAsTouched();
      return;
    }

    this.contactState = 'loading';
    this.contactMessage = this.language() === 'es' ? 'Enviando mensaje...' : 'Sending message...';

    const payload = new FormData();
    const values = this.contactForm.getRawValue();
    Object.entries(values).forEach(([key, value]) => payload.append(key, value));

    this.http.post(this.contactEndpoint, payload, { responseType: 'text' }).subscribe({
      next: (response) => {
        if (!this.isOkResponse(response)) {
          return this.setContactError(response || 'Sin respuesta del servidor.');
        }

        this.contactForm.reset({
          name: '',
          email: '',
          subject: '',
          message: ''
        });
        this.contactState = 'success';
        this.contactMessage = this.language() === 'es'
          ? 'Tu mensaje fue enviado correctamente. ¡Gracias por escribirnos!'
          : 'Your message was sent successfully. Thank you!';
      },
      error: (err) => this.setContactError(err)
    });
  }

  protected submitNewsletter(): void {
    if (this.newsletterForm.invalid) {
      this.newsletterForm.markAllAsTouched();
      return;
    }

    this.newsletterState = 'loading';
    this.newsletterMessage = this.language() === 'es' ? 'Enviando suscripción...' : 'Sending subscription...';

    const payload = new FormData();
    payload.append('email', this.newsletterForm.controls.email.value);

    this.http.post(this.newsletterEndpoint, payload, { responseType: 'text' }).subscribe({
      next: (response) => {
        if (!this.isOkResponse(response)) {
          return this.setNewsletterError(response || 'Sin respuesta del servidor.');
        }

        this.newsletterForm.reset({ email: '' });
        this.newsletterState = 'success';
        this.newsletterMessage = this.language() === 'es'
          ? 'Tu suscripción fue recibida. ¡Muchas gracias!'
          : 'Your subscription was received. Thank you!';
      },
      error: (err) => this.setNewsletterError(err)
    });
  }

  protected isContactControlInvalid(controlName: keyof typeof this.contactControls): boolean {
    const control = this.contactControls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }

  protected isNewsletterControlInvalid(): boolean {
    const control = this.newsletterControls.email;
    return control.invalid && (control.dirty || control.touched);
  }

  private setContactError(error: unknown): void {
    this.contactState = 'error';
    const fallback = this.language() === 'es'
      ? 'No pudimos enviar tu mensaje. Revisa la configuración del backend PHP y vuelve a intentarlo.'
      : 'We could not send your message. Check the PHP backend configuration and try again.';
    this.contactMessage = this.toMessage(error, fallback);
  }

  private setNewsletterError(error: unknown): void {
    this.newsletterState = 'error';
    const fallback = this.language() === 'es'
      ? 'No pudimos registrar tu suscripción. Revisa la configuración del backend PHP y vuelve a intentarlo.'
      : 'We could not register your subscription. Check the PHP backend configuration and try again.';
    this.newsletterMessage = this.toMessage(error, fallback);
  }

  private isOkResponse(response: string): boolean {
    return response?.trim().toUpperCase() === 'OK';
  }

  private toMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (typeof error.error === 'string' && error.error.trim().length > 0) {
        return error.error.trim();
      }
      if (error.message) {
        return error.message;
      }
      return `Error ${error.status}: ${error.statusText || fallback}`;
    }
    if (error instanceof Error && error.message) {
      return error.message;
    }
    if (typeof error === 'string' && error.trim().length > 0) {
      return error.trim();
    }
    return fallback;
  }
}
