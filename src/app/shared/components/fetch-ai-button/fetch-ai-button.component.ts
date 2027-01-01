import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { isWrittenToday } from '../../../core/ai/written-today';

/** The Fetch AI button of every AI analysis. It cannot be pressed when the saved analysis was written today, and says why; an admin can. */
@Component({
  selector: 'app-fetch-ai-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="research-button primary" [disabled]="disabled() || isBlocked()" (click)="pressed.emit()">Fetch AI</button>
    @if (isBlocked()) {
      <span class="reason">Analysed today. You can fetch a new one tomorrow.</span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
    }
    .reason {
      color: var(--color-text-muted);
      font-size: var(--text-sm);
    }
  `,
})
export class FetchAiButtonComponent {
  /** When the saved analysis was written; null when there is none. */
  readonly generatedAt = input<string | null | undefined>(null);
  /** True while the analysis loads or is being written. */
  readonly disabled = input(false);
  readonly pressed = output<void>();

  private readonly auth = inject(AuthService);
  readonly isBlocked = computed(() => !this.auth.isAdmin() && isWrittenToday(this.generatedAt()));
}
