import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlertsService } from '../../../core/admin/alerts.service';
import { AppDatePipe } from '../../pipes/app-date.pipe';
import { BadgeComponent } from '../../ui/badge.component';

const SHOWN = 5;

/** The bell in the top bar, for admins: how many alerts are new, and the latest ones in a menu. Opening it marks them seen. */
@Component({
  selector: 'app-alert-bell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppDatePipe, BadgeComponent, RouterLink],
  host: { '(document:click)': 'closeOutside($event)', '(document:keydown.escape)': 'open.set(false)' },
  template: `
    <button type="button" class="bell" aria-haspopup="true" [attr.aria-expanded]="open()" [attr.aria-label]="label()" (click)="toggle()">
      <span aria-hidden="true">🔔</span>
      @if (alerts.unread(); as count) {
        <span class="count" aria-hidden="true">{{ count > 9 ? '9+' : count }}</span>
      }
    </button>
    @if (open()) {
      <div class="menu" role="group" aria-label="Alerts">
        @if (alerts.failed()) {
          <p>The alerts could not be loaded.</p>
        } @else if (alerts.latest(); as latest) {
          @if (!latest.available) {
            <p>The checks cannot be read now, so alerts may be missing.</p>
          }
          @for (alert of shown(); track alert.kind + alert.subject + alert.startedAt) {
            <div class="item">
              <strong>{{ alert.title }}</strong>
              @if (alert.endedAt) {
                <app-badge>Over</app-badge>
              } @else {
                <app-badge tone="negative">Going on</app-badge>
              }
              <small>{{ alert.startedAt | appDate: 'dateTime' }}</small>
            </div>
          } @empty {
            @if (latest.available) {
              <p>No alerts in the last 7 days.</p>
            }
          }
        } @else {
          <p>Loading…</p>
        }
        <a routerLink="/admin/alerts" (click)="open.set(false)">See all alerts</a>
      </div>
    }
  `,
  styleUrl: '../header-menu.scss',
})
export class AlertBellComponent {
  protected readonly alerts = inject(AlertsService);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly open = signal(false);
  protected readonly shown = computed(() => (this.alerts.latest()?.alerts ?? []).slice(0, SHOWN));
  protected readonly label = computed(() => (this.alerts.unread() ? `Alerts, ${this.alerts.unread()} new` : 'Alerts'));

  protected toggle(): void {
    this.open.update((open) => !open);
    if (this.open() && this.alerts.unread()) {
      // If it fails, the count simply stays.
      this.alerts.markSeen().subscribe({ error: () => undefined });
    }
  }

  protected closeOutside(event: Event): void {
    if (!this.element.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }
}
