import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { AdminAccountsService } from '../../core/auth/admin-accounts.service';
import { ActivityLine, SignIn } from '../../core/auth/auth.models';
import { ACTIVITY_LABELS, deviceLabel } from '../../core/auth/device-label';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';

const PAGE_SIZE = 20;

/** Admin page section: everyone's sign-in activity (filter by account id) and active sign-ins, which the admin can end. */
@Component({
  selector: 'app-admin-activity',
  standalone: true,
  imports: [AppDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="group-activity">
      <h2 id="group-activity">Sign-in activity</h2>
      <p class="research-note">
        Sign-ins, failures, sign-outs and password changes of every account. Passwords and emails are never kept here.
      </p>
      @if (error()) {
        <p class="research-error" role="alert">
          {{ error() }} <button type="button" class="research-button" (click)="load()">Retry</button>
        </p>
      }
      @if (message()) {
        <p class="research-note" role="status">{{ message() }}</p>
      }

      <h3 class="group-title">Active sign-ins</h3>
      <div class="table-wrap" tabindex="0" role="group" aria-label="Active sign-ins table">
        <table class="activity-table">
          <caption class="visually-hidden">
            Active sign-ins
          </caption>
          <thead>
            <tr>
              <th scope="col">Account</th>
              <th scope="col">Device</th>
              <th scope="col">Address</th>
              <th scope="col">Last active</th>
              <th scope="col">End</th>
            </tr>
          </thead>
          <tbody>
            @for (signIn of signIns(); track signIn.id) {
              <tr>
                <td>{{ signIn.accountId }}</td>
                <td>{{ deviceLabel(signIn.userAgent) }}</td>
                <td>{{ signIn.ipAddress ?? '—' }}</td>
                <td>{{ signIn.lastActiveAt | appDate: 'dateTime' }}</td>
                <td>
                  <button
                    type="button"
                    class="research-button"
                    (click)="end(signIn)"
                    [attr.aria-label]="'End the sign-in of account ' + signIn.accountId + ' on ' + deviceLabel(signIn.userAgent)"
                  >
                    End
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5">—</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <h3 class="group-title">Activity</h3>
      <form class="filter" (submit)="filter($event, accountInput.value)">
        <label>Account id <input #accountInput type="number" min="1" inputmode="numeric" placeholder="all accounts" /></label>
        <button type="submit" class="research-button">Show</button>
      </form>
      <div class="table-wrap" tabindex="0" role="group" aria-label="Sign-in activity table">
        <table class="activity-table">
          <caption class="visually-hidden">
            Sign-in activity
          </caption>
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Account</th>
              <th scope="col">What</th>
              <th scope="col">Device</th>
              <th scope="col">Address</th>
            </tr>
          </thead>
          <tbody>
            @for (line of activity(); track line.id) {
              <tr>
                <td>{{ line.occurredAt | appDate: 'dateTime' }}</td>
                <td>{{ line.accountId ?? '—' }}</td>
                <td>
                  {{ label(line) }}
                  @if (line.detail) {
                    · {{ line.detail }}
                  }
                </td>
                <td>{{ deviceLabel(line.userAgent) }}</td>
                <td>{{ line.ipAddress ?? '—' }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5">—</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (activity().length < total()) {
        <button type="button" class="research-button" (click)="showMore()">Show more</button>
      }
    </section>
  `,
  styles: `
    .activity-table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 16px;
      font-size: 13px;
    }
    .activity-table th,
    .activity-table td {
      padding: 8px 10px;
      text-align: left;
      border-bottom: 1px solid var(--color-border-strong);
    }
    .filter {
      display: flex;
      align-items: end;
      gap: 10px;
      margin-bottom: 8px;
    }
    .filter input {
      height: 32px;
      margin-left: 6px;
      padding: 0 8px;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      background: var(--color-surface-sunken);
      color: var(--color-text-strong);
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
    }
  `,
})
export class AdminActivityComponent implements OnInit {
  private readonly service = inject(AdminAccountsService);

  readonly signIns = signal<SignIn[]>([]);
  readonly activity = signal<ActivityLine[]>([]);
  readonly total = signal(0);
  readonly error = signal('');
  readonly message = signal('');
  private accountId: number | null = null;
  private page = 0;

  readonly deviceLabel = deviceLabel;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.error.set('');
    this.page = 0;
    this.service.getSignIns().subscribe({
      next: (signIns) => this.signIns.set(signIns),
      error: (failure: unknown) => this.error.set(accountsErrorMessage(failure, 'The sign-ins could not be loaded.')),
    });
    this.service.getActivity(0, PAGE_SIZE, this.accountId).subscribe({
      next: (page) => {
        this.activity.set(page.activity);
        this.total.set(page.total);
      },
      error: (failure: unknown) => this.error.set(accountsErrorMessage(failure, 'The activity could not be loaded.')),
    });
  }

  filter(event: Event, value: string): void {
    event.preventDefault();
    const id = Number(value);
    this.accountId = value.trim() !== '' && Number.isInteger(id) && id > 0 ? id : null;
    this.load();
  }

  showMore(): void {
    this.service.getActivity(this.page + 1, PAGE_SIZE, this.accountId).subscribe({
      next: (page) => {
        this.page += 1;
        this.activity.update((lines) => [...lines, ...page.activity]);
        this.total.set(page.total);
      },
      error: (failure: unknown) => this.error.set(accountsErrorMessage(failure, 'More activity could not be loaded.')),
    });
  }

  label(line: ActivityLine): string {
    return ACTIVITY_LABELS[line.event] ?? line.event;
  }

  end(signIn: SignIn): void {
    this.message.set('');
    this.service.endSignIn(signIn.id).subscribe({
      next: () => {
        this.message.set(`Ended the sign-in of account ${signIn.accountId}.`);
        this.load();
      },
      error: (failure: unknown) => this.error.set(accountsErrorMessage(failure, 'That sign-in could not be ended.')),
    });
  }
}
