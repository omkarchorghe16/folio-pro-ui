import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { EtfHoldings, EtfHoldingsService, EtfHoldingsStatus } from '../../../core/market/etf-holdings.service';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { formatDate } from '../../../core/preferences/display-format';
import { HoldingFactsStore } from '../../dashboard/holding-facts-store';
import { HoldingsState } from '../../dashboard/sector-allocation-calculations';
import { SIZE_NAMES, allocateBySize } from '../../dashboard/size-allocation-calculations';
import { SizePicks } from '../../dashboard/size-picks';
import { FundSlice } from '../mutual-funds/fund-calculations';
import { basketPairs, companiesHeldTwice, repeatedCompanies } from '../mutual-funds/fund-overlap';
import { FundPairsCardComponent } from '../mutual-funds/fund-pairs-card.component';
import { FundPortfolioStore } from '../mutual-funds/fund-portfolio-store';
import { FundShareCardComponent } from '../mutual-funds/fund-share-card.component';
import { sliceByKind, sliceBySectorOf, toBaskets } from './holding-overlap';

interface EtfContents {
  isLoading: boolean;
  isFailed: boolean;
  etfs: readonly EtfHoldings[];
}

/** One country's stocks and ETFs by category, size and sector, and the companies held more than once. */
@Component({
  selector: 'app-holdings-analysis',
  standalone: true,
  imports: [FundPairsCardComponent, FundShareCardComponent],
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
  private readonly etfHoldingsService = inject(EtfHoldingsService);

  protected readonly currency = computed(() => currencyOf(this.market()));
  protected readonly headingId = computed(() => `holdings-analysis-${this.market().toLowerCase()}`);
  protected readonly sizeHint = 'By the value of each company. Set a size that is not known in the tab Sectors & company size.';
  private readonly rows = computed(() => this.state()?.rows ?? []);
  protected readonly hasValue = computed(() => this.rows().some(({ currentValue }) => currentValue !== null));

  protected readonly byKind = computed(() => sliceByKind(this.rows(), this.factsStore.of(this.market()).etfTypes()));
  protected readonly bySector = computed(() => sliceBySectorOf(this.rows()));
  protected readonly bySize = computed((): FundSlice[] => {
    const { facts, etfTypes } = this.factsStore.of(this.market());
    const { slices } = allocateBySize(this.market(), this.rows(), 'currentValue', {
      facts: facts(),
      etfTypes: etfTypes(),
      picked: this.picks.of(this.market()),
    });
    return slices
      .filter(({ holdings }) => holdings.length)
      .map(({ size, amount, share, holdings }) => ({
        name: size ? SIZE_NAMES[size] : 'Size not set',
        amount,
        share,
        funds: holdings.map((holding) => ({ key: holding.symbol, name: holding.symbol, amount: holding.amount, share: holding.share })),
      }))
      .sort((first, second) => second.amount - first.amount);
  });

  /** One text, so that new prices of the same ETFs do not ask again. */
  private readonly usEtfs = computed(() =>
    this.market() === 'US'
      ? this.rows()
          .filter(({ holding }) => holding.assetType === 'ETF')
          .map(({ holding }) => holding.symbol)
          .sort()
          .join(' ')
      : '',
  );
  private readonly contents = toSignal(
    toObservable(this.usEtfs).pipe(
      distinctUntilChanged(),
      switchMap((symbols) =>
        this.etfHoldingsService.watch(symbols ? symbols.split(' ') : []).pipe(
          map((etfs): EtfContents => ({ isLoading: false, isFailed: false, etfs })),
          catchError(() => of<EtfContents>({ isLoading: false, isFailed: true, etfs: [] })),
          startWith<EtfContents>({ isLoading: !!symbols, isFailed: false, etfs: [] }),
        ),
      ),
    ),
    { initialValue: { isLoading: false, isFailed: false, etfs: [] } },
  );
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
    const { isLoading, isFailed, etfs } = this.contents();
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
      isLoading || named('LOADING') ? 'Reading what your ETFs hold…' : '',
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
      hasEtfs ? 'What your India ETFs hold is not known, so they are not compared.' : '',
    ].filter(Boolean);
  }
}
