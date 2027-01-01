import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HoldingDatesService } from '../../../core/holding-dates/holding-dates.service';
import { NEAR_DAYS, daysLeftText } from '../../../core/holding-dates/upcoming-dates';
import { AppDatePipe } from '../../pipes/app-date.pipe';
import { BadgeComponent } from '../../ui/badge.component';

const SHOWN = 6;

/** The calendar in the top bar: how many dates of the person's holdings are near and not seen yet. Opening it marks them seen. */
@Component({
  selector: 'app-dates-bell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppDatePipe, BadgeComponent, RouterLink],
  host: { '(document:click)': 'closeOutside($event)', '(document:keydown.escape)': 'open.set(false)' },
  template: `
    <button type="button" class="bell" aria-haspopup="true" [attr.aria-expanded]="open()" [attr.aria-label]="label()" (click)="toggle()">
      <span aria-hidden="true">📅</span>
      @if (dates.unseen().length; as count) {
        <span class="count" aria-hidden="true">{{ count > 9 ? '9+' : count }}</span>
      }
    </button>
    @if (open()) {
      <div class="menu" role="group" aria-label="Dates of your holdings">
        @for (one of shown(); track one.key) {
          <div class="item">
            <strong>{{ one.symbol }} · {{ one.title }}</strong>
            <app-badge tone="warning">{{ daysLeft(one.daysLeft) }}</app-badge>
            <small>{{ one.date | appDate }}{{ one.isExpected ? ' · expected, not announced' : '' }}</small>
          </div>
        } @empty {
          <p>
            {{
              dates.isLoading()
                ? 'Loading…'
                : dates.isFailed()
                  ? 'The dates could not be loaded.'
                  : 'No dates of your holdings in the next ' + nearDays + ' days.'
            }}
          </p>
        }
        @if (dates.near().length > shown().length) {
          <p>And {{ dates.near().length - shown().length }} more.</p>
        }
        <a routerLink="/portfolio" (click)="open.set(false)">See all coming dates</a>
      </div>
    }
  `,
  styleUrl: '../header-menu.scss',
})
export class DatesBellComponent {
  protected readonly dates = inject(HoldingDatesService);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly open = signal(false);
  protected readonly nearDays = NEAR_DAYS;
  protected readonly daysLeft = daysLeftText;
  protected readonly shown = computed(() => this.dates.near().slice(0, SHOWN));
  protected readonly label = computed(() =>
    this.dates.unseen().length ? `Dates of your holdings, ${this.dates.unseen().length} new` : 'Dates of your holdings',
  );

  protected toggle(): void {
    this.open.update((open) => !open);
    if (this.open()) {
      this.dates.markSeen();
    }
  }

  protected closeOutside(event: Event): void {
    if (!this.element.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }
}
