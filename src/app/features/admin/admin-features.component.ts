import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { Feature, FeatureFlagsService } from '../../core/features/feature-flags.service';

/** Admin page section: an on/off switch per menu page. The choice is saved in folio-accounts-api and reaches every user. */
@Component({
  selector: 'app-admin-features',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="admin-group" aria-labelledby="group-features">
      <div class="group-heading">
        <h2 id="group-features">Pages on or off</h2>
        <p>Turn a menu page off to hide it for every user (a direct link goes to the dashboard). The choice is saved in the
          database and applies to everyone within about half a minute. Profile and Admin are always on.</p>
      </div>
      @if (error()) { <p class="research-error" role="alert">{{ error() }}</p> }
      <ul class="feature-list">
        @for (feature of features(); track feature.key) {
          <li class="card">
            <label>
              <input type="checkbox" role="switch" [checked]="feature.isEnabled" [disabled]="busy() === feature.key"
                (change)="toggle(feature, $event)">
              <span class="name">{{ feature.label }}</span>
              <span class="state" [class.off]="!feature.isEnabled">{{ feature.isEnabled ? 'On' : 'Off' }}</span>
            </label>
          </li>
        } @empty {
          <li>{{ loaded() ? '—' : 'Loading…' }}</li>
        }
      </ul>
    </section>
  `,
  styles: `
    .feature-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin: 0; padding: 0; list-style: none; }
    .feature-list li { padding: 12px 14px; }
    label { display: flex; align-items: center; gap: 10px; cursor: pointer; }
    input { width: 18px; height: 18px; accent-color: #4b8cff; }
    input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .name { flex: 1; font-weight: 600; }
    .state { color: #87d9a8; font-size: .72rem; font-weight: 700; text-transform: uppercase; }
    .state.off { color: #ff8a8a; }
  `,
})
export class AdminFeaturesComponent implements OnInit {
  private readonly service = inject(FeatureFlagsService);

  readonly features = this.service.features;
  readonly loaded = signal(false);
  readonly busy = signal('');
  readonly error = signal('');

  ngOnInit(): void {
    // Always the newest list here, since the admin is about to change it.
    this.service.load().subscribe(() => {
      this.loaded.set(true);
      if (this.service.features() === null) {
        this.error.set('The page switches could not be loaded.');
      }
    });
  }

  toggle(feature: Feature, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.error.set('');
    this.busy.set(feature.key);
    this.service.setEnabled(feature.key, input.checked).subscribe({
      next: () => this.busy.set(''),
      error: (failure: unknown) => {
        input.checked = feature.isEnabled;
        this.busy.set('');
        this.error.set(accountsErrorMessage(failure, `${feature.label} could not be changed.`));
      },
    });
  }
}
