import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LatestAnalysis } from '../../core/ai/latest-analyses.service';
import { CryptoCoin, CryptoGroup } from '../../core/crypto/crypto.models';
import { LandingCardComponent, LandingRow } from '../../shared/components/landing/landing-card.component';
import { LatestAnalysesComponent } from '../../shared/components/landing/latest-analyses.component';

/** What the Crypto page shows before something is picked: favorites, the newest analyses and every group. There are no coin prices. */
@Component({
  selector: 'app-crypto-landing',
  standalone: true,
  imports: [LandingCardComponent, LatestAnalysesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="landing-cards">
      <app-landing-card
        heading="Your favorite coins"
        [rows]="coinRows()"
        emptyText="No favorite coin yet. Press the star of a coin in the list."
        (opened)="coinOpened.emit(+$event)"
      />
      <app-landing-card
        heading="Your favorite groups"
        [rows]="favoriteGroupRows()"
        emptyText="No favorite group yet. Press the star of a group in the list."
        (opened)="groupOpened.emit(+$event)"
      />
      <app-latest-analyses class="wide" area="CRYPTO" market="US" [titleOf]="titleOf" (opened)="openAnalysis($event)" />
      <app-landing-card class="wide columns" heading="All groups" [rows]="groupRows()" (opened)="groupOpened.emit(+$event)" />
    </div>
  `,
})
export class CryptoLandingComponent {
  readonly coins = input.required<readonly CryptoCoin[]>();
  readonly groups = input.required<readonly CryptoGroup[]>();
  readonly coinOpened = output<number>();
  readonly groupOpened = output<number>();

  protected readonly coinRows = computed(() =>
    this.coins()
      .filter((coin) => coin.favorite)
      .sort((first, second) => first.symbol.localeCompare(second.symbol))
      .map((coin): LandingRow => ({ id: `${coin.id}`, title: coin.symbol, note: coin.name ?? undefined })),
  );
  protected readonly groupRows = computed(() => this.groups().map(toRow));
  protected readonly favoriteGroupRows = computed(() =>
    this.groups()
      .filter((group) => group.favorite)
      .map(toRow),
  );

  protected readonly titleOf = (analysis: LatestAnalysis): string | null => {
    if (analysis.kind === 'GROUP') {
      return this.groupOf(analysis)?.name ?? null;
    }
    const coin = this.coinOf(analysis);
    return coin ? [coin.symbol, coin.name].filter(Boolean).join(' · ') : null;
  };

  protected openAnalysis(analysis: LatestAnalysis): void {
    const group = analysis.kind === 'GROUP' ? this.groupOf(analysis) : undefined;
    const coin = analysis.kind === 'COIN' ? this.coinOf(analysis) : undefined;
    if (group) {
      this.groupOpened.emit(group.id);
    } else if (coin) {
      this.coinOpened.emit(coin.id);
    }
  }

  private coinOf(analysis: LatestAnalysis): CryptoCoin | undefined {
    return this.coins().find((coin) => coin.symbol.toUpperCase() === analysis.key);
  }

  private groupOf(analysis: LatestAnalysis): CryptoGroup | undefined {
    return this.groups().find((group) => group.name.toLowerCase() === analysis.key.toLowerCase());
  }
}

function toRow(group: CryptoGroup): LandingRow {
  const count = group.coinIds.length;
  return { id: `${group.id}`, title: group.name, value: `${count} ${count === 1 ? 'coin' : 'coins'}` };
}
