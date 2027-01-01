import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Makes the name of a mutual fund a link to its details and AI analysis on the Mutual Funds page, opened in another tab. */
@Component({
  selector: 'app-fund-link',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../stock-link/stock-link.component.scss',
  template: `<a
    routerLink="/mutual-funds"
    [queryParams]="{ fund: schemeCode() }"
    target="_blank"
    rel="noopener"
    title="Open the full analysis of this fund in a new tab"
    ><ng-content /><span class="visually-hidden"> (full analysis, opens in a new tab)</span></a
  >`,
})
export class FundLinkComponent {
  readonly schemeCode = input.required<string>();
}
