import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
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
import { FundResearchLinksComponent } from '../mutual-funds/fund-research-links.component';
import { ComparePickerComponent } from './compare-picker.component';
import { pickFrom } from './compare-address';
import { CompareSide } from './compare-side';
import { CompareKind, ComparePick, CompareSourceService } from './compare-source.service';
import { RecentComparisons, isSameComparison } from './recent-comparisons';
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

/** What everybody compares; more needs the switch `compare-more`. */
const FEWEST = 2;
const RECENT_SHOWN = 5;

/**
 * Two to four stocks, ETFs, mutual funds or coins side by side: their saved figures, then their saved AI analyses topic by topic.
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
    FundResearchLinksComponent,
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

  private readonly allSides = ['First', 'Second', 'Third', 'Fourth'].map((name) => new CompareSide(name, this.source, this.destroyRef));
  private readonly count = signal(FEWEST);
  /** The sides on the page: two, or up to four for who may compare more. */
  readonly sides = computed(() => this.allSides.slice(0, this.mayAddMore() ? this.count() : FEWEST));
  readonly mayAddMore = computed(() => this.features.isGranted('compare-more'));
  readonly canAdd = computed(() => this.mayAddMore() && this.sides().length < this.allSides.length);
  readonly canRemove = computed(() => this.sides().length > FEWEST);
  /** Two figures have their name between them (null); with more sides the name comes first. */
  readonly columns = computed((): (number | null)[] => {
    const sides = this.sides().map((_, index) => index);
    return sides.length === FEWEST ? [0, null, 1] : [null, ...sides];
  });
  private readonly picks = computed(() => this.sides().flatMap((side) => side.pick() ?? []));
  private readonly recentStore = inject(RecentComparisons);
  /** Without the one that is open and those the person's role may not open. */
  readonly recent = computed(() =>
    this.recentStore
      .list()
      .filter((picks) => !isSameComparison(picks, this.picks()) && this.canOpen(picks))
      .slice(0, RECENT_SHOWN),
  );

  /** Changes with the tab and the market, so that the search boxes start empty again. */
  readonly pickerKeys = computed(() => [`${this.kind()}:${this.market()}`]);
  readonly hasPick = computed(() => this.picks().length > 0);
  readonly hasAnalysis = computed(() => this.sides().some((side) => !!side.analysis()?.written));

  readonly figureRows = computed(() => compareTopics(this.sides().map((side) => side.figures()?.topics ?? [])));
  readonly analysisRows = computed(() => compareTopics(this.sides().map((side) => side.analysis()?.written?.topics ?? [])));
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

  constructor() {
    const asked = pickFrom(inject(ActivatedRoute).snapshot.queryParamMap);
    if (asked && this.canOpen([asked])) {
      this.open([asked]);
    }
    effect(() => {
      const picks = this.picks();
      if (picks.length >= FEWEST) {
        untracked(() => this.recentStore.remember(picks));
      }
    });
  }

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

  takenBy(side: CompareSide): string[] {
    return this.sides().flatMap((other) => (other !== side && other.pick()?.id) || []);
  }

  addSide(): void {
    if (this.canAdd()) {
      this.count.update((count) => count + 1);
    }
  }

  /** Takes one side away; the ones after it move up. */
  removeSide(index: number): void {
    const sides = this.sides();
    for (let at = index; at < sides.length; at++) {
      sides[at].choose(sides[at + 1]?.pick() ?? null);
    }
    this.count.set(sides.length - 1);
  }

  /** Shows these side by side, with the country and the tab they belong to. */
  open(picks: readonly ComparePick[]): void {
    const { kind, market } = picks[0];
    this.market.set(market);
    this.chosenKind.set(kind);
    this.count.set(Math.max(FEWEST, picks.length));
    this.allSides.forEach((side, index) => side.choose(picks[index] ?? null));
  }

  titleOf(picks: readonly ComparePick[]): string {
    return picks.map((pick) => pick.ticker ?? pick.name).join(' and ');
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

  private canOpen(picks: readonly ComparePick[]): boolean {
    const kind = KINDS.find(({ id }) => id === picks[0].kind);
    return !!kind && this.isOffered(kind, picks[0].market) && (picks.length <= FEWEST || this.mayAddMore());
  }

  private clear(): void {
    this.allSides.forEach((side) => side.choose(null));
    this.count.set(FEWEST);
  }
}
