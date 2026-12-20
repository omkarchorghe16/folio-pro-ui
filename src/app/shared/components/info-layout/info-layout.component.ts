import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { LegalLinksComponent } from '../legal-links/legal-links.component';
import { ShellComponent } from '../shell/shell.component';

/**
 * Frame of the About and legal pages, which anyone may open: inside the app shell when signed in, and on a plain page
 * with a way back to sign in when not.
 */
@Component({
  selector: 'app-info-layout',
  standalone: true,
  imports: [NgTemplateOutlet, RouterLink, ShellComponent, LegalLinksComponent],
  template: `
    <ng-template #body><ng-content></ng-content></ng-template>
    @if (auth.isSignedIn()) {
      <app-shell><ng-container [ngTemplateOutlet]="body" /></app-shell>
    } @else {
      <div class="public-page">
        <header>
          <a class="brand" routerLink="/login">Folio <b>Pro</b></a
          ><a routerLink="/login">Sign in</a>
        </header>
        <main><ng-container [ngTemplateOutlet]="body" /></main>
        <footer><app-legal-links /></footer>
      </div>
    }
  `,
  styles: [
    `
      .public-page {
        min-height: 100vh;
        background: var(--color-bg);
        color: var(--color-text);
        padding: 0 clamp(18px, 4vw, 70px);
      }
      header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        height: 54px;
        border-bottom: 1px solid var(--c-36363a);
      }
      .brand {
        font-weight: 700;
        letter-spacing: 3px;
        font-size: 13px;
      }
      .brand b {
        color: var(--color-primary);
        letter-spacing: 0;
      }
      main {
        padding: 24px 0;
      }
      footer {
        padding: 14px 0 28px;
        border-top: 1px solid var(--c-36363a);
      }
    `,
  ],
})
export class InfoLayoutComponent {
  protected readonly auth = inject(AuthService);
}
