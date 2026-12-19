import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { ProfileService } from './profile.service';

/** The letter in the round button at the top right: the first letter of the signed-in person's first name. */
@Injectable({ providedIn: 'root' })
export class UserInitial {
  private readonly auth = inject(AuthService);
  private readonly profileService = inject(ProfileService);
  private readonly known = signal<{ accountId: number | null; firstName: string } | null>(null);
  private loadingFor: number | null | undefined;

  /** Empty until the name is known, and for another person than the one who is signed in. */
  readonly initial = computed(() => {
    const known = this.known();
    const accountId = this.auth.session()?.accountId ?? null;
    return known && known.accountId === accountId ? initialOf(known.firstName) : '';
  });

  /** Reads the name once per signed-in account. A failure leaves the button without a letter; nothing else depends on it. */
  ensureLoaded(): void {
    const session = this.auth.session();
    if (!session) {
      return;
    }
    const accountId = session.accountId ?? null;
    if (this.known()?.accountId === accountId || this.loadingFor === accountId) {
      return;
    }
    this.loadingFor = accountId;
    this.profileService.getProfile().subscribe({
      next: (account) => {
        this.loadingFor = undefined;
        this.known.set({ accountId, firstName: account.firstName });
      },
      error: () => {
        this.loadingFor = undefined;
      },
    });
  }

  /** After the person edits their name on the Profile page. */
  setFirstName(firstName: string): void {
    this.known.set({ accountId: this.auth.session()?.accountId ?? null, firstName });
  }
}

/** "omkar" gives "O"; nothing usable gives "". */
export function initialOf(firstName: string | null | undefined): string {
  const first = Array.from((firstName ?? '').trim())[0];
  return first ? first.toLocaleUpperCase() : '';
}
