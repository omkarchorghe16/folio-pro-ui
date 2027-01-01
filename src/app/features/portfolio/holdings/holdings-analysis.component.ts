import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { EtfHoldingsStatus } from '../../../core/market/etf-holdings.service';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { formatDate } from '../../../core/preferences/display-format';
import { CollapseButtonComponent } from '../../../shared/ui/collapse-button.component';
import { HoldingFactsStore } from '../../dashboard/holding-facts-store';
import { HoldingsState, SectorSlice, allocateBySector } from '../../dashboard/sector-allocation-calculations';
import { sectorPartsOf } from '../../dashboard/sector-parts';
import { SIZE_NAMES, allocateBySize } from '../../dashboard/size-allocation-calculations';
import { SizePicks } from '../../dashboard/size-picks';
import { FundSlice } from '../mutual-funds/fund-calculations';
import { basketPairs, companiesHeldTwice, repeatedCompanies } from '../mutual-funds/fund-overlap';
import { FundPairsCardComponent } from '../mutual-funds/fund-pairs-card.component';
import { FundPortfolioStore } from '../mutual-funds/fund-portfolio-store';
import { FundShareCardComponent } from '../mutual-funds/fund-share-card.component';
import { sliceByCategory, toBaskets } from './holding-overlap';

/** As the share card shows it. */
function toSlice(name: string, { amount, share, holdings }: Pick<SectorSlice, 'amount' | 'share' | 'holdings'>): FundSlice {
  return {
    name,
    amount,
    share,
    funds: holdings.map((holding) => ({ key: holding.symbol, name: holding.symbol, amount: holding.amount, share: holding.share })),
  };
}

/** One country's stocks and ETFs by category, size and sector, and the companies held more than once. */
@Component({
  selector: 'app-holdings-analysis',
  standalone: true,
  imports: [CollapseButtonComponent, FundPairsCardComponent, FundShareCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './holdings-analysis.component.html',
  styleUrls: ['../../dashboard/stock-holdings-panel.component.scss', '../mutual-funds/funds-panel.component.scss'],
})
export class HoldingsAnalysisComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly state = input<HoldingsState | null>(null);

  private readonly factsStore = inject(HoldingFactsStore);
  private readonly picks = inject(SizePicks);
  private readonly funds = inject(FundPortfolioStore);

  protected readonly currency = computed(() => currencyOf(this.market()));
  protected readonly headingId = computed(() => `holdings-analysis-${this.market().toLowerCase()}`);
  protected readonly sizeHint = computed(() =>
    this.market() === 'US'
      ? 'By the value of each company. An ETF counts for the companies inside it.'
      : 'By the value of each company. Set a size that is not known in the tab Sectors & company size.',
  );
  protected readonly sectorHint = computed(() =>
    this.market() === 'US'
      ? 'The sector of each stock. An ETF counts for the sectors of the companies inside it.'
      : 'The sector saved with each holding. Choose Edit in the table to change it.',
  );
  private readonly rows = computed(() => this.state()?.rows ?? []);
  protected readonly hasValue = computed(() => this.rows().some(({ currentValue }) => currentValue !== null));

  private readonly sources = computed(() => {
    const { facts, etfTypes, etfSplits } = this.factsStore.of(this.market());
    return { facts: facts(), etfTypes: etfTypes(), etfSplits: etfSplits(), picked: this.picks.of(this.market()) };
  });
  protected readonly byCategory = computed(() => sliceByCategory(this.rows(), this.sources().etfTypes));
  protected readonly bySector = computed(() =>
    allocateBySector(this.rows(), 'currentValue', (row) => sectorPartsOf(this.market(), row, this.sources())).slices.map((slice) =>
      toSlice(slice.name, slice),
    ),
  );
  protected readonly bySize = computed(() =>
    allocateBySize(this.market(), this.rows(), 'currentValue', this.sources())
      .slices.filter(({ holdings }) => holdings.length)
      .map((slice) => toSlice(slice.size ? SIZE_NAMES[slice.size] : 'Size not known', slice))
      .sort((first, second) => second.amount - first.amount),
  );
  private readonly contents = this.factsStore.usEtfContents;
  private readonly overlap = computed(() => toBaskets(this.rows(), this.contents().etfs));
  protected readonly pairs = computed(() => basketPairs(this.overlap().baskets));
  protected readonly repeated = computed(() =>
    this.market() === 'US'
      ? companiesHeldTwice(this.overlap().baskets, this.overlap().own)
      : repeatedCompanies(this.funds.held(), this.rows()),
  );
  protected readonly repeatedHint = computed(() =>
    this.market() === 'US'
      ? 'Held through two or more ETFs, or through an ETF and as your own shares. Percent of your stocks and those ETFs together.'
      : 'Held as your own shares and through a mutual fund, or through two or more funds. Percent of your mutual funds and India stocks together.',
  );
  protected readonly repeatedEmptyText = computed(() =>
    this.market() === 'India'
      ? this.funds.loading() || this.funds.loadingFunds()
        ? 'Your mutual funds are still loading.'
        : 'No company is held more than once.'
      : this.overlap().baskets.length
        ? 'No company is held more than once.'
        : 'Shown when it is known what your ETFs hold.',
  );
  protected readonly pairsEmptyText = computed(() =>
    this.overlap().baskets.length > 1
      ? 'Your ETFs have no company in common.'
      : 'Shown when it is known what two or more of your ETFs hold.',
  );

  protected readonly notes = computed(() => (this.market() === 'US' ? this.usNotes() : this.indiaNotes()));

  private usNotes(): string[] {
    const { isLoading, isFailed, isLookingUp, etfs } = this.contents();
    if (isFailed) {
      return ['What your ETFs hold could not be loaded. Reload the page to try again.'];
    }
    const named = (status: EtfHoldingsStatus): string =>
      etfs
        .filter((etf) => etf.status === status)
        .map(({ symbol }) => symbol)
        .join(', ');
    const days = etfs.flatMap(({ asOf, companies }) => (asOf && companies.length ? [asOf] : [])).sort();
    const [first, last] = [days.at(0), days.at(-1)];
    return [
      first && last
        ? `What each ETF holds comes from its last public report to the SEC, the US regulator, of ${formatDate(first)}${first === last ? '' : ` to ${formatDate(last)}`}. Funds report every quarter, so newer changes are missing. Only shares count, not bonds, cash or derivatives.`
        : '',
      etfs.some(({ companies }) => companies.length)
        ? 'The sector and size of each company come from FMP and Finnhub. For companies listed only outside the US they are estimates from a list kept in this app. Cash and derivatives of an ETF are spread over its companies.'
        : '',
      isLoading || named('LOADING')
        ? 'Reading what your ETFs hold…'
        : isLookingUp
          ? 'Still looking up the sector and size of some companies. The shares change until that is done, which can take a few minutes.'
          : '',
      named('NOT_SET_UP')
        ? 'What your ETFs hold cannot be read yet: the SEC, which publishes it, asks for a contact address, and an administrator has not set one.'
        : '',
      named('UNAVAILABLE') ? `What these ETFs hold is not available now: ${named('UNAVAILABLE')}.` : '',
      named('NO_COMPANIES') ? `No company shares are reported for: ${named('NO_COMPANIES')}.` : '',
    ].filter(Boolean);
  }

  private indiaNotes(): string[] {
    const hasEtfs = this.rows().some(({ holding }) => holding.assetType === 'ETF');
    return [
      this.funds.held().length
        ? "Companies come from each mutual fund's last published portfolio and are matched by name, so a company that changed its name can be missed."
        : '',
      hasEtfs ? 'What your India ETFs hold is not known, so they count by their type and saved sector, and are not compared.' : '',
    ].filter(Boolean);
  }
}
