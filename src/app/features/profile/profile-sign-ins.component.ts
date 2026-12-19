import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { accountsErrorMessage } from '../../core/auth/accounts-error';
import { ActivityLine, SignIn } from '../../core/auth/auth.models';
import { ACTIVITY_LABELS, deviceLabel } from '../../core/auth/device-label';
import { ProfileService } from '../../core/auth/profile.service';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';

const PAGE_SIZE = 10;

/** Profile page section: where the account is signed in (with a button to end each), and its recent activity. */
@Component({
  selector: 'app-profile-sign-ins',
  standalone: true,
  imports: [AppDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-sign-ins.component.html',
  styleUrl: './profile-sign-ins.component.scss',
})
export class ProfileSignInsComponent implements OnInit {
  private readonly profileService = inject(ProfileService);

  readonly signIns = signal<SignIn[]>([]);
  readonly activity = signal<ActivityLine[]>([]);
  readonly total = signal(0);
  readonly error = signal('');
  readonly message = signal('');
  readonly isLoading = signal(true);
  private page = 0;

  readonly deviceLabel = deviceLabel;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.error.set('');
    this.isLoading.set(true);
    this.page = 0;
    this.profileService.getSignIns().subscribe({
      next: (signIns) => this.signIns.set(signIns),
      error: (failure: unknown) => this.error.set(accountsErrorMessage(failure, 'Your sign-ins could not be loaded.')),
    });
    this.profileService.getActivity(0, PAGE_SIZE).subscribe({
      next: (page) => {
        this.activity.set(page.activity);
        this.total.set(page.total);
        this.isLoading.set(false);
      },
      error: (failure: unknown) => {
        this.isLoading.set(false);
        this.error.set(accountsErrorMessage(failure, 'Your activity could not be loaded.'));
      },
    });
  }

  hasMore(): boolean {
    return this.activity().length < this.total();
  }

  showMore(): void {
    this.profileService.getActivity(this.page + 1, PAGE_SIZE).subscribe({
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
    this.profileService.endSignIn(signIn.id).subscribe({
      next: () => {
        this.message.set(`Signed out ${deviceLabel(signIn.userAgent)}.`);
        this.load();
      },
      error: (failure: unknown) => this.error.set(accountsErrorMessage(failure, 'That sign-in could not be ended.')),
    });
  }
}
