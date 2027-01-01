import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { compareParams } from './compare-address';
import { CompareKind } from './compare-source.service';

/** "Compare with…": opens the Compare page with this on the first side. Hidden when the role may not open that page. */
@Component({
  selector: 'app-compare-link',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (features.isEnabled('compare')) {
      <a class="research-button" routerLink="/compare" [queryParams]="params()">⇄ Compare with…</a>
    }
  `,
})
export class CompareLinkComponent {
  readonly kind = input.required<CompareKind>();
  readonly market = input.required<WatchlistMarket>();
  /** The ticker, or a fund's scheme code. */
  readonly id = input.required<string>();
  readonly name = input<string | null>(null);

  protected readonly features = inject(FeatureFlagsService);
  protected readonly params = computed(() =>
    compareParams({ kind: this.kind(), market: this.market(), id: this.id(), name: this.name() || this.id() }),
  );
}
