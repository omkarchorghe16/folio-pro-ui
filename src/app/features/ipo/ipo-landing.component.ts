import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LatestAnalysis } from '../../core/ai/latest-analyses.service';
import { IpoListing, IpoMarket } from '../../core/ipo/ipo.models';
import { LandingCardComponent, LandingRow } from '../../shared/components/landing/landing-card.component';
import { LatestAnalysesComponent } from '../../shared/components/landing/latest-analyses.component';
import { ipoCards } from './ipo-landing';
import { describeTiming, formatOfferSize, formatPriceRange } from './ipo-view';

/** What the IPO page shows before an IPO is picked: favorites, what is open, coming, biggest and done, and the newest analyses. */
@Component({
  selector: 'app-ipo-landing',
  standalone: true,
  imports: [LandingCardComponent, LatestAnalysesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="landing-cards">
      <app-landing-card
        [class.wide]="market() === 'India'"
        heading="Your favorite IPOs"
        [rows]="favoriteRows()"
        [loading]="loading()"
        emptyText="No favorite IPO yet. Press the star of an IPO in the list."
        (opened)="open($event)"
      />
      @for (card of cards(); track card.heading) {
        <app-landing-card
          [heading]="card.heading"
          [rows]="card.rows"
          [loading]="loading()"
          [emptyText]="card.emptyText"
          (opened)="open($event)"
        />
      }
      <app-latest-analyses
        class="wide"
        area="IPOS"
        [market]="market() === 'India' ? 'INDIA' : 'US'"
        [titleOf]="titleOf"
        (opened)="open($event.key)"
      />
    </div>
  `,
})
export class IpoLandingComponent {
  readonly market = input.required<IpoMarket>();
  readonly byStatus = input.required<Record<string, IpoListing[]>>();
  readonly favorites = input.required<readonly IpoListing[]>();
  readonly loading = input(false);
  readonly opened = output<IpoListing>();

  private readonly today = new Date();
  private readonly ipoById = computed(
    () =>
      new Map(
        Object.values(this.byStatus())
          .flat()
          .map((ipo) => [ipo.id, ipo]),
      ),
  );
  protected readonly cards = computed(() =>
    ipoCards(this.market(), this.byStatus(), this.today).map((card) => ({ ...card, rows: card.ipos.map((ipo) => this.toRow(ipo)) })),
  );
  protected readonly favoriteRows = computed(() => this.favorites().map((ipo) => this.toRow(ipo)));

  /** An IPO that has left the lists cannot be opened, so its analysis is not listed. */
  protected readonly titleOf = (analysis: LatestAnalysis): string | null => this.ipoById().get(analysis.key)?.name ?? null;

  protected open(id: string): void {
    const ipo = this.ipoById().get(id);
    if (ipo) {
      this.opened.emit(ipo);
    }
  }

  private toRow(ipo: IpoListing): LandingRow {
    const price = formatPriceRange(ipo);
    return {
      id: ipo.id,
      title: ipo.name,
      value: formatOfferSize(ipo.offerSize, ipo.currency),
      note: [describeTiming(ipo, this.today), price === '—' ? '' : price, ipo.issueType === 'sme' ? 'SME' : ''].filter(Boolean).join(' · '),
    };
  }
}
