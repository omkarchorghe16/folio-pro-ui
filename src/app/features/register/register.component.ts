import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthShellComponent } from '../../shared/components/auth-shell/auth-shell.component';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [RouterLink, AuthShellComponent],
  template: `
    <app-auth-shell>
      <div class="auth-content">
        <h1>Create account</h1>
        <p>Set up your wealth strategy and personalize your investment workspace.</p>

        <form class="auth-form">
          <label>
            <span>Full name</span>
            <input type="text" value="Alex Morgan" />
          </label>
          <label>
            <span>Email</span>
            <input type="email" value="alex@wealthpilot.io" />
          </label>
          <label>
            <span>Password</span>
            <input type="password" value="password123" />
          </label>
          <button type="button" class="primary-button primary-btn" [routerLink]="['/dashboard']">Create account</button>
        </form>

        <div class="auth-footer">
          Already have an account? <a routerLink="/login">Sign in</a>
        </div>
      </div>
    </app-auth-shell>
  `,
  styleUrl: './register.component.scss',
})
export class RegisterComponent {}
