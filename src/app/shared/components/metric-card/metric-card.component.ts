import { CommonModule } from "@angular/common";
import { Component, Input } from "@angular/core";

@Component({
  selector: "app-metric-card",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="metric-card card">
      <div class="metric-card__header">
        <span class="metric-card__label">{{ title }}</span>
        <span class="badge neutral">{{ currency }}</span>
      </div>
      <div class="metric-card__amount">
        <span class="metric-card__value" [ngClass]="valueTone">{{
          value
        }}</span>
        @if (change) {
          <span class="badge" [ngClass]="tone">{{ change }}</span>
        }
      </div>
    </div>
  `,
  styleUrl: "./metric-card.component.scss",
})
export class MetricCardComponent {
  @Input() title = "";
  @Input() value = "";
  @Input() currency = "";
  /** A percentage shown beside the amount; empty for none. */
  @Input() change = "";
  @Input() tone: "up" | "down" | "neutral" = "neutral";
  /** Colors the number itself. */
  @Input() valueTone: "up" | "down" | "neutral" = "neutral";
}
