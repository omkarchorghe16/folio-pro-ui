import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { FeatureFlagsService } from '../features/feature-flags.service';
import { AuthService } from './auth.service';
import { SessionWatcher } from './session-watcher';

/**
 * Asks a person who left the page alone whether to continue, shortly before the idle sign out. Escape means Continue, and
 * Continue comes first, so it has the focus and a stray Enter signs nobody out.
 */
@Component({
  selector: 'app-session-warning',
  standalone: true,
  imports: [DialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (watcher.secondsLeft() !== null) {
      <app-dialog heading="Do you want to continue?" (closed)="watcher.stay()">
        <p>You have not used Folio Pro for a while. To keep your account safe you will be signed out in</p>
        <p class="time" role="timer">{{ time() }}</p>
        <footer>
          <button type="button" class="research-button primary" (click)="watcher.stay()">Continue</button>
          <button type="button" class="research-button" (click)="signOut()">Sign out</button>
        </footer>
      </app-dialog>
    }
  `,
  styles: `
    .time {
      margin: var(--space-3) 0;
      color: var(--color-text-strong);
      font-size: var(--text-2xl);
      font-weight: 700;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class SessionWarningComponent {
  protected readonly watcher = inject(SessionWatcher);
  private readonly auth = inject(AuthService);
  private readonly features = inject(FeatureFlagsService);
  private readonly router = inject(Router);

  /** Minutes and seconds, such as 1:05. */
  protected readonly time = computed(() => {
    const seconds = this.watcher.secondsLeft() ?? 0;
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  });

  protected signOut(): void {
    this.auth.logout();
    this.features.reset();
    void this.router.navigateByUrl('/login');
  }
}
