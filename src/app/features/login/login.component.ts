import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="login-page">
      <section class="brand-panel" aria-label="About Folio Pro">
        <a class="brand" routerLink="/login" aria-label="Folio Pro home">
          <span class="brand-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m4 15 5-5 4 4 7-8M14 6h6v6" /></svg></span>
          <span>Folio <b>Pro</b></span>
        </a>
        <div class="brand-copy">
          <h1>Every investment. One<br class="desktop-break"> terminal.</h1>
          <ul class="feature-list">
            <li><span class="feature-icon"><svg viewBox="0 0 24 24"><path d="M4 19V5m0 14h16M7 14l4-4 3 2 5-6"/></svg></span>Stocks, ETFs, crypto, funds, options and IPOs</li>
            <li><span class="feature-icon"><svg viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/></svg></span>Real estate, gold and bonds beside your market portfolio</li>
            <li><span class="feature-icon"><svg viewBox="0 0 24 24"><path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-5"/></svg></span>Screeners, alerts, fundamental and technical analysis</li>
          </ul>
        </div>
        <span class="prototype-note">Prototype · sample data</span>
      </section>

      <section class="form-panel" aria-label="Sign in">
        <form class="login-form" (submit)="signIn($event)">
          <h2>Welcome back</h2>
          <p>Sign in to your investment dashboard.</p>
          <label for="email">Email</label>
          <input id="email" name="email" type="email" placeholder="you@example.com" autocomplete="email">
          <label for="password">Password</label>
          <input id="password" name="password" type="password" placeholder="••••••••" autocomplete="current-password">
          <button class="primary-button sign-in" type="submit">Continue without signing in</button>
          <button class="secondary-button demo-button" type="button" (click)="demoSignIn()">Use demo account</button>
          <p class="create-account">New here? <a routerLink="/register">Create an account</a></p>
          <p class="demo-notice" *ngIf="notice" role="status">{{ notice }}</p>
        </form>
      </section>
    </main>
  `,
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  notice = '';

  signIn(event: Event): void {
    event.preventDefault();
    window.location.assign('/dashboard');
  }

  demoSignIn(): void {
    // Prototype-only navigation; no authentication API is called.
    window.location.assign('/dashboard');
  }
}
