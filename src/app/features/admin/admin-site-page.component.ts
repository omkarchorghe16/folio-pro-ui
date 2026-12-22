import { ErrorBannerComponent } from '../../shared/ui/error-banner.component';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { accountsErrorMessage, fieldErrors } from '../../core/auth/accounts-error';
import { SiteSettings, SiteSettingsService } from '../../core/site/site-settings.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';

const URL_RULE = /^(https?:\/\/\S+)?$/;
const PHONE_RULE = /^[0-9+()\-. ]*$/;

/** Website details (admin only): the company contact shown on the About page and the Android and iOS store links. */
@Component({
  selector: 'app-admin-site-page',
  standalone: true,
  imports: [ErrorBannerComponent, ReactiveFormsModule, RouterLink, ShellComponent],
  template: `
    <app-shell>
      <div class="page-shell admin-page">
        <a class="back-link" routerLink="/admin">← Back to Admin</a>
        <div class="page-header">
          <div>
            <h1>Website details</h1>
            <p>
              Company contact and app store links for the About page. Leave a field empty to hide it. A store link also becomes a QR code
              there.
            </p>
          </div>
        </div>
        <form class="card site-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
          @for (field of fields; track field.name) {
            <label [attr.for]="'site-' + field.name">
              <span>{{ field.label }}</span>
              @if (field.multiline) {
                <textarea
                  [id]="'site-' + field.name"
                  [formControlName]="field.name"
                  rows="2"
                  [attr.aria-invalid]="invalid(field.name) ? 'true' : null"
                ></textarea>
              } @else {
                <input
                  [id]="'site-' + field.name"
                  [type]="field.type ?? 'text'"
                  [formControlName]="field.name"
                  [attr.aria-invalid]="invalid(field.name) ? 'true' : null"
                />
              }
              @if (message(field.name); as text) {
                <small class="field-error" role="alert">{{ text }}</small>
              }
            </label>
          }
          <label class="switch" for="site-registrationOpen">
            <span class="switch-row">
              <input id="site-registrationOpen" type="checkbox" formControlName="registrationOpen" />
              Allow new registrations
            </span>
            <small>Turn it off to close the Register page: it then tells visitors that registration is closed.</small>
          </label>
          @if (error()) {
            <app-error-banner [message]="error()" />
          }
          @if (saved()) {
            <p class="saved" role="status">Saved.</p>
          }
          <div>
            <button class="primary-button" type="submit" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Save' }}</button>
          </div>
        </form>
      </div>
    </app-shell>
  `,
  styles: `
    .back-link {
      display: inline-block;
      margin-bottom: 10px;
      color: var(--color-link);
      font-size: 0.8rem;
    }
    .site-form {
      display: grid;
      gap: 14px;
      padding: 22px;
      max-width: 640px;
    }
    label {
      display: grid;
      gap: 6px;
      color: var(--color-text-muted);
      font-size: 0.78rem;
    }
    input,
    textarea {
      font: inherit;
      padding: 9px 10px;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
      background: var(--c-17171a);
      color: var(--color-text);
    }
    input:focus-visible,
    textarea:focus-visible {
      outline: 2px solid var(--color-accent);
      outline-offset: 1px;
    }
    [aria-invalid='true'] {
      border-color: var(--color-danger-text);
    }
    .switch-row {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--color-text);
      font-size: 0.9rem;
    }
    .switch input {
      width: auto;
    }
    .field-error {
      color: var(--color-danger-text);
    }
    .saved {
      margin: 0;
      color: var(--color-positive-text);
    }
  `,
})
export class AdminSitePageComponent implements OnInit {
  private readonly site = inject(SiteSettingsService);
  private readonly builder = inject(FormBuilder).nonNullable;

  protected readonly fields: {
    name: Exclude<keyof SiteSettings, 'registrationOpen'>;
    label: string;
    type?: string;
    multiline?: boolean;
  }[] = [
    { name: 'legalName', label: 'Company name' },
    { name: 'registration', label: 'Registration number' },
    { name: 'phone', label: 'Phone', type: 'tel' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'address', label: 'Address', multiline: true },
    { name: 'website', label: 'Website (https://…)', type: 'url' },
    { name: 'androidUrl', label: 'Google Play link (https://…)', type: 'url' },
    { name: 'iosUrl', label: 'App Store link (https://…)', type: 'url' },
  ];

  protected readonly form = this.builder.group({
    legalName: ['', Validators.maxLength(200)],
    registration: ['', Validators.maxLength(200)],
    phone: ['', [Validators.maxLength(40), Validators.pattern(PHONE_RULE)]],
    email: ['', [Validators.maxLength(200), Validators.email]],
    address: ['', Validators.maxLength(500)],
    website: ['', [Validators.maxLength(300), Validators.pattern(URL_RULE)]],
    androidUrl: ['', [Validators.maxLength(300), Validators.pattern(URL_RULE)]],
    iosUrl: ['', [Validators.maxLength(300), Validators.pattern(URL_RULE)]],
    registrationOpen: true,
  });

  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');
  private readonly serverErrors = signal<Record<string, string>>({});

  ngOnInit(): void {
    this.site.load().subscribe((settings) => this.form.reset(settings));
  }

  protected invalid(name: Exclude<keyof SiteSettings, 'registrationOpen'>): boolean {
    return this.message(name) !== '';
  }

  protected message(name: Exclude<keyof SiteSettings, 'registrationOpen'>): string {
    const control = this.form.controls[name];
    if (control.errors) {
      if (control.errors['email']) return 'Enter a valid email address.';
      if (control.errors['pattern']) return name === 'phone' ? 'Use digits, spaces and + ( ) - . only.' : 'Start with http:// or https://.';
      if (control.errors['maxlength']) return 'Too long.';
    }
    return this.serverErrors()[name] ?? '';
  }

  protected save(): void {
    this.saved.set(false);
    this.error.set('');
    this.serverErrors.set({});
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Fix the marked fields and save again.');
      return;
    }
    this.busy.set(true);
    this.site.save(this.form.getRawValue()).subscribe({
      next: (settings) => {
        this.form.reset(settings);
        this.busy.set(false);
        this.saved.set(true);
      },
      error: (failure: unknown) => {
        this.busy.set(false);
        this.serverErrors.set(fieldErrors(failure));
        this.error.set(accountsErrorMessage(failure, 'Could not save the details. Try again.'));
      },
    });
  }
}
