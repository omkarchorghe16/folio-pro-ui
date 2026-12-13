import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-metric-card',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="metric-card card">
      <div class="metric-card__label">{{ title }}</div>
      <div class="metric-card__value" [ngClass]="valueTone">{{ value }}</div>
      <div class="metric-card__meta">
        <span class="badge" [ngClass]="tone">{{ change }}</span>
        <span class="metric-card__detail">{{ detail }}</span>
      </div>
    </div>
  `,
  styleUrl: './metric-card.component.scss',
})
export class MetricCardComponent {
  @Input() title = '';
  @Input() value = '';
  @Input() change = '';
  @Input() tone: 'up' | 'down' | 'neutral' = 'neutral';
  /** Colors the number itself. */
  @Input() valueTone: 'up' | 'down' | 'neutral' = 'neutral';
  @Input() detail = '';
}
