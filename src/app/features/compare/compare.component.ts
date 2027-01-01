import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { PreferencesService, marketOf } from '../../core/preferences/preferences.service';
import { AI_PROVIDER_NAMES } from '../../core/sectors/sector-research.models';
import { AiFailureComponent } from '../../shared/components/ai-failure/ai-failure.component';
import { AnalysisSectionsComponent } from '../../shared/components/analysis-sections/analysis-sections.component';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { StockTableComponent } from '../../shared/components/stock-table/stock-table.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';
import { lastMarket, rememberMarket } from '../../shared/state/market-memory';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { Tab, TabBarComponent } from '../../shared/ui/tab-bar.component';
import { AiProgressComponent } from '../sectors/ai-progress.component';
import { MarketToggleComponent } from '../../shared/ui/market-toggle.component';
import { ComparePickerComponent } from './compare-picker.component';
import { CompareSide } from './compare-side';
import { CompareKind, ComparePick, CompareSourceService } from './compare-source.service';
import { TopicRow, compareTopics, hasMoreThanFacts } from './compare-topics';

/** A tab with what its search box asks for, and the menu page whose access switch also counts here. */
interface KindTab extends Tab {
  id: CompareKind;
  noun: string;
  plural: string;
  example: string;
  feature: string | null;
  /** The one country that has it; null for both. */
  only: WatchlistMarket | null;
}

const KINDS: readonly KindTab[] = [
  { id: 'stock', label: 'Stocks', noun: 'stock', plural: 'stocks', example: 'Ticker or company', feature: null, only: null },
  { id: 'etf', label: 'ETFs', noun: 'ETF', plural: 'ETFs', example: 'Ticker or fund name', feature: 'etfs', only: null },
  {
    id: 'fund',
    label: 'Mutual funds',
    noun: 'mutual fund',
    plural: 'mutual funds',
    example: 'Fund or fund house',
    feature: 'mutual-funds',
    only: 'India',
  },
  {
    id: 'crypto',
    label: 'Crypto',
    noun: 'coin',
    plural: 'coins',
    example: 'One of your coins: ticker or name',
    feature: 'crypto',
    only: 'US',
  },
];

/**
 * Two stocks, ETFs, mutual funds or coins side by side: their saved figures, then their saved AI analyses topic by topic.
 * An AI provider is asked only when the person presses Fetch AI on a side that has no saved analysis.
 */
@Component({
  selector: 'app-compare',
  standalone: true,
  imports: [
    AiFailureComponent,
    AiProgressComponent,
    AnalysisSectionsComponent,
    AppDatePipe,
    ComparePickerComponent,
    EmptyStateComponent,
    MarketToggleComponent,
    ShellComponent,
    StockTableComponent,
    TabBarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './compare.component.html',
  styleUrl: './compare.component.scss',
})
export class CompareComponent {
  private readonly features = inject(FeatureFlagsService);
  private readonly source = inject(CompareSourceService);
  private readonly destroyRef = inject(DestroyRef);

  readonly providerNames = AI_PROVIDER_NAMES;
  readonly hasMoreThanFacts = hasMoreThanFacts;

  /** The one country of both sides. */
  readonly market = signal(lastMarket<WatchlistMarket>('compare', marketOf(inject(PreferencesService).preferences(), 'India'), 'India'));
  /** The kinds the country has (no mutual funds in the US, no coins in India) and whose own page the person's role may open there. */
  readonly tabs = computed(() => KINDS.filter((kind) => this.isOffered(kind, this.market())));
  private readonly chosenKind = signal<CompareKind>('stock');
  readonly tab = computed(() => this.tabs().find((kind) => kind.id === this.chosenKind()) ?? KINDS[0]);
  readonly kind = computed(() => this.tab().id);

  /** What both sides must be: "India stocks"; coins have no country. */
  readonly allowed = computed(() => (this.kind() === 'crypto' ? this.tab().plural : `${this.market()} ${this.tab().plural}`));

  readonly left = new CompareSide('First', this.source, this.destroyRef);
  readonly right = new CompareSide('Second', this.source, this.destroyRef);
  readonly sides = [
    { id: 'compare-left', side: this.left, other: this.right },
    { id: 'compare-right', side: this.right, other: this.left },
  ] as const;

  /** Changes with the tab and the market, so that the search boxes start empty again. */
  readonly pickerKeys = computed(() => [`${this.kind()}:${this.market()}`]);
  readonly hasPick = computed(() => !!this.left.pick() || !!this.right.pick());
  readonly hasAnalysis = computed(() => !!this.left.analysis()?.written || !!this.right.analysis()?.written);

  readonly figureRows = computed(() => compareTopics(this.left.figures()?.topics ?? [], this.right.figures()?.topics ?? []));
  readonly analysisRows = computed(() =>
    compareTopics(this.left.analysis()?.written?.topics ?? [], this.right.analysis()?.written?.topics ?? []),
  );
  /** The figures the services saved and what an AI wrote are never mixed: each has its own heading. */
  readonly parts = computed((): { id: string; title: string; note: string; rows: TopicRow[] }[] =>
    [
      { id: 'figures', title: 'Figures', note: 'From the market data services. A dash means no figure is saved.', rows: this.figureRows() },
      {
        id: 'analysis',
        title: 'AI analysis',
        note: "AI-generated from the model's training data, with no live data: figures can be outdated or wrong. Not investment advice.",
        rows: this.analysisRows(),
      },
    ].filter((part) => part.rows.length),
  );

  showKind(id: string): void {
    const kind = this.tabs().find((tab) => tab.id === id);
    if (kind && kind.id !== this.kind()) {
      this.chosenKind.set(kind.id);
      this.clear();
    }
  }

  showMarket(market: WatchlistMarket): void {
    if (market !== this.market()) {
      this.chosenKind.set(this.kindIn(market));
      this.market.set(market);
      rememberMarket('compare', market);
      this.clear();
    }
  }

  /** Only like is compared with like: something of another kind or country never fills a side. */
  choose(side: CompareSide, pick: ComparePick): void {
    if (pick.kind === this.kind() && (pick.kind === 'crypto' || pick.market === this.market())) {
      side.choose(pick);
    }
  }

  nameOf(side: CompareSide): string {
    const pick = side.pick();
    return pick ? (pick.ticker ?? pick.name) : '—';
  }

  /** The open tab stays when the other country has it too, else Stocks opens. */
  private kindIn(market: WatchlistMarket): CompareKind {
    return this.isOffered(this.tab(), market) ? this.kind() : 'stock';
  }

  private isOffered({ id, feature, only }: KindTab, market: WatchlistMarket): boolean {
    if (only && only !== market) {
      return false;
    }
    return !feature || (this.features.isEnabled(feature) && (id === 'crypto' || this.features.allowsMarket(feature, market)));
  }

  private clear(): void {
    this.left.choose(null);
    this.right.choose(null);
  }
}
