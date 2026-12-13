import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-auth-shell',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="auth-shell">
      <div class="auth-panel card">
        <div class="brand-row">
          <div class="brand-mark">W</div>
          <div>
            <div class="brand-name">WealthPilot</div>
            <div class="brand-subtitle">Your personal wealth cockpit</div>
          </div>
        </div>

        <ng-content></ng-content>
      </div>
      <div class="auth-visual">
        <div class="visual-card card">
          <div class="eyebrow">Market pulse</div>
          <h2>Portfolio momentum is strong</h2>
          <div class="summary-row">
            <div>
              <div class="kpi">$1.28M</div>
              <span>Net worth</span>
            </div>
            <div class="trend positive">+12.8%</div>
          </div>
          <div class="mini-bars">
            <span style="height: 40%"></span>
            <span style="height: 65%"></span>
            <span style="height: 55%"></span>
            <span style="height: 90%"></span>
            <span style="height: 80%"></span>
            <span style="height: 100%"></span>
          </div>
          <div class="link-row">
            <a [routerLink]="['/dashboard']">Open dashboard</a>
            <a [routerLink]="['/register']">Create account</a>
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrl: './auth-shell.component.scss',
})
export class AuthShellComponent {}
