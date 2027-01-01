import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HoldingDatesService } from '../../core/holding-dates/holding-dates.service';
import { NEAR_DAYS, daysLeftText } from '../../core/holding-dates/upcoming-dates';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { BadgeComponent } from '../../shared/ui/badge.component';

const SHOWN = 6;

/** The coming results, dividends and other dates of what the person holds now, the near ones highlighted. */
@Component({
  selector: 'app-holding-dates-card',
  standalone: true,
  imports: [AppDatePipe, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './holding-dates-card.component.html',
  styleUrl: './holding-dates-card.component.scss',
})
export class HoldingDatesCardComponent {
  protected readonly dates = inject(HoldingDatesService);
  protected readonly nearDays = NEAR_DAYS;
  protected readonly daysLeft = daysLeftText;
  protected readonly isShowingAll = signal(false);
  protected readonly shown = computed(() => (this.isShowingAll() ? this.dates.upcoming() : this.dates.upcoming().slice(0, SHOWN)));
  protected readonly canShowMore = computed(() => this.dates.upcoming().length > SHOWN);
}
