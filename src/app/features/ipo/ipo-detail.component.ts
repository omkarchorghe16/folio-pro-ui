import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, of, startWith, switchMap, tap } from 'rxjs';
import { IndiaIpoDetail, IpoListing, UsIpoDetail } from '../../core/models/ipo.models';
import { IpoService } from '../../core/services/ipo.service';
import { websiteUrl } from '../watchlists/research-links';
import { IpoAnalysisComponent } from './ipo-analysis.component';
import {
  changeFrom, describeTiming, formatDay, formatOfferSize, formatPercent, formatPrice, formatPriceRange, issuePrice,
  ipoErrorMessage, minimumInvestment, parseDay,
} from './ipo-view';

interface Tile {
  label: string;
  value: string;
  note?: string;
}

interface Step {
  label: string;
  day: string;
  done: boolean;
}

interface Link {
  label: string;
  url: string;
}

/** One IPO: the figures from the list, plus the provider's detail, loaded when the IPO is picked. */
@Component({
  selector: 'app-ipo-detail',
  standalone: true,
  imports: [IpoAnalysisComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="detail-header">
      <div>
        <div class="title-line">
          <h2>{{ listing().name }}</h2>
          <span class="ipo-status" [attr.data-status]="listing().status">{{ listing().status }}</span>
          @if (listing().issueType === 'sme') { <span class="ipo-status" data-status="sme">SME</span> }
        </div>
        <p>{{ subtitle() }}</p>
        <p class="ipo-timing">{{ timing() }}</p>
      </div>
    </div>

    <dl class="metric-tiles">
      @for (tile of tiles(); track tile.label) {
        <div><dt>{{ tile.label }}</dt><dd>{{ tile.value }}
          @if (tile.note) { <span class="tile-note">{{ tile.note }}</span> }</dd></div>
      }
    </dl>

    <div role="status">
      @if (isLoading()) { <p class="research-note">Loading details…</p> }
    </div>
    @if (error()) {
      <p class="research-error" role="alert">{{ error() }}
        <button type="button" class="research-button" (click)="retry()">Try again</button></p>
    }

    <div class="ipo-cards">
      @if (steps().length) {
        <section class="card research-card">
          <h3>Timeline</h3>
          <ol class="ipo-timeline">
            @for (step of steps(); track step.label) {
              <li [class.done]="step.done"><span>{{ step.label }}</span><strong>{{ step.day }}</strong></li>
            }
          </ol>
        </section>
      }
      @if (company(); as profile) {
        <section class="card research-card">
          <h3>Company</h3>
          @if (profile.logo) {
            <img class="ipo-logo" [src]="profile.logo" alt="" width="48" height="48" referrerpolicy="no-referrer">
          }
          <dl class="ipo-facts">
            @for (fact of profile.facts; track fact.label) {
              <div><dt>{{ fact.label }}</dt><dd>{{ fact.value }}</dd></div>
            }
          </dl>
        </section>
      }
      @if (indiaDetail(); as detail) {
        <section class="card research-card">
          <h3>Offer</h3>
          <dl class="ipo-facts">
            @for (fact of offerFacts(); track fact.label) {
              <div><dt>{{ fact.label }}</dt><dd>{{ fact.value }}</dd></div>
            }
          </dl>
          @if (detail.registrar?.name) {
            <h4>Registrar</h4>
            <p>{{ detail.registrar.name }}
              @if (registrarSite(); as site) { · <a [href]="site" target="_blank" rel="noopener noreferrer">website</a> }
              @if (detail.registrar.contactNumber) { · {{ detail.registrar.contactNumber }} }</p>
          }
        </section>
      }
      <section class="card research-card">
        <h3>Research</h3>
        <ul class="ipo-links">
          @for (link of links(); track link.label) {
            <li><a [href]="link.url" target="_blank" rel="noopener noreferrer">{{ link.label }} ↗</a></li>
          }
        </ul>
        <p class="research-note">Figures come from {{ listing().market === 'US' ? 'Finnhub' : 'Upstox' }} and can lag the
          exchange. For information only, not investment advice.</p>
      </section>
    </div>
    <app-ipo-analysis [listing]="listing()" />
  `,
})
export class IpoDetailComponent {
  readonly listing = input.required<IpoListing>();

  readonly isLoading = signal(false);
  readonly error = signal('');
  readonly usDetail = signal<UsIpoDetail | null>(null);
  readonly indiaDetail = signal<IndiaIpoDetail | null>(null);

  private readonly ipoService = inject(IpoService);
  private readonly retry$ = new Subject<void>();

  readonly subtitle = computed(() => {
    const ipo = this.listing();
    return [ipo.symbol, ipo.exchange ?? this.indiaDetail()?.listingExchange, ipo.industry ?? this.usDetail()?.industry,
      ipo.market === 'US' ? 'US' : 'India'].filter(Boolean).join(' · ');
  });

  readonly timing = computed(() => describeTiming(this.listing(), new Date()));

  readonly tiles = computed<Tile[]>(() => {
    const ipo = this.listing();
    const tiles: Tile[] = [
      { label: ipo.market === 'US' ? 'Offer price' : 'Price band', value: formatPriceRange(ipo) },
      { label: ipo.market === 'US' ? 'Offer size' : 'Issue size', value: formatOfferSize(ipo.offerSize, ipo.currency) },
    ];
    if (ipo.market === 'US') {
      tiles.push({ label: 'Shares', value: ipo.shares === undefined ? '—' : ipo.shares.toLocaleString('en-US') });
      const quote = this.usDetail();
      const change = changeFrom(ipo.priceHigh, quote?.currentPrice);
      if (quote?.currentPrice !== undefined) {
        tiles.push({ label: 'Trading now', value: formatPrice(quote.currentPrice, 'USD'),
          note: change === null ? undefined : `${formatPercent(change)} from the offer price` });
      }
      return tiles;
    }
    const detail = this.indiaDetail();
    tiles.push({ label: 'Subscribed', value: ipo.subscription === undefined ? '—' : `${ipo.subscription}×` });
    if (detail) {
      const lot = detail.lotSize ?? detail.minimumQuantity;
      const minimum = minimumInvestment(detail);
      tiles.push({ label: 'Lot size', value: lot === undefined ? '—' : `${lot} shares`,
        note: minimum === null ? undefined : `${formatPrice(minimum, 'INR')} minimum` });
      const issue = issuePrice(detail);
      if (detail.listingPrice !== undefined) {
        const gain = changeFrom(issue, detail.listingPrice);
        tiles.push({ label: 'Listing price', value: formatPrice(detail.listingPrice, 'INR'),
          note: gain === null ? undefined : `${formatPercent(gain)} on listing day` });
      }
      if (detail.currentPrice !== undefined) {
        const now = changeFrom(issue, detail.currentPrice);
        tiles.push({ label: 'Trading now', value: formatPrice(detail.currentPrice, 'INR'),
          note: now === null ? undefined : `${formatPercent(now)} from the issue price` });
      }
    }
    return tiles;
  });

  readonly steps = computed<Step[]>(() => {
    const timeline = this.indiaDetail()?.timeline;
    if (!timeline) {
      return [];
    }
    const today = new Date();
    const dates: [string, string | undefined][] = [
      ['Pre-apply opens', timeline.preApplyStartDate], ['Bidding opens', timeline.applicationStartDate],
      ['Bidding closes', timeline.applicationEndDate], ['Allotment', timeline.allotmentDate],
      ['Refunds start', timeline.refundInitiationDate], ['Listing', timeline.listingDate],
    ];
    return dates.flatMap(([label, day]) => {
      const date = parseDay(day);
      return date ? [{ label, day: formatDay(day), done: date.getTime() <= today.getTime() }] : [];
    });
  });

  readonly company = computed(() => {
    const profile = this.usDetail();
    if (!profile) {
      return null;
    }
    const site = websiteUrl(profile.website);
    const facts = [
      { label: 'Name', value: profile.name }, { label: 'Industry', value: profile.industry },
      { label: 'Country', value: profile.country }, { label: 'First traded', value: profile.ipoDate ? formatDay(profile.ipoDate) : undefined },
      { label: 'Market cap', value: profile.marketCapitalization === undefined ? undefined
        : formatOfferSize(profile.marketCapitalization * 1_000_000, 'USD') },
      { label: 'Website', value: site ?? undefined },
    ].filter((fact): fact is { label: string; value: string } => !!fact.value);
    return { logo: websiteUrl(profile.logo), facts };
  });

  readonly offerFacts = computed(() => {
    const detail = this.indiaDetail();
    if (!detail) {
      return [];
    }
    return [
      { label: 'Face value', value: detail.faceValue === undefined ? undefined : formatPrice(detail.faceValue, 'INR') },
      { label: 'Cut-off price', value: detail.cutOffPrice === undefined ? undefined : formatPrice(detail.cutOffPrice, 'INR') },
      { label: 'Listing on', value: detail.listingExchange?.replace(/,/g, ', ') },
      { label: 'Bidding hours', value: detail.dailyStartTime && detail.dailyEndTime
        ? `${detail.dailyStartTime.slice(0, 5)} – ${detail.dailyEndTime.slice(0, 5)}` : undefined },
      { label: 'ISIN', value: this.listing().isin },
    ].filter((fact): fact is { label: string; value: string } => !!fact.value);
  });

  readonly registrarSite = computed(() => websiteUrl(this.indiaDetail()?.registrar?.website));

  readonly links = computed<Link[]>(() => {
    const ipo = this.listing();
    const name = encodeURIComponent(ipo.name);
    if (ipo.market === 'US') {
      return [
        { label: 'SEC filings (EDGAR)', url: `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&company=${name}&type=424B4` },
        { label: 'News and discussion', url: `https://www.google.com/search?q=${name}+IPO+prospectus+review` },
      ];
    }
    const detail = this.indiaDetail();
    return [
      ...(websiteUrl(detail?.rhpUrl) ? [{ label: 'Red herring prospectus (RHP)', url: websiteUrl(detail?.rhpUrl) as string }] : []),
      ...(websiteUrl(detail?.drhpUrl) ? [{ label: 'Draft prospectus (DRHP)', url: websiteUrl(detail?.drhpUrl) as string }] : []),
      { label: 'Reviews, GMP and subscription news', url: `https://www.google.com/search?q=${name}+IPO+review+GMP+subscription` },
    ];
  });

  constructor() {
    toObservable(this.listing).pipe(
      tap(() => {
        this.usDetail.set(null);
        this.indiaDetail.set(null);
        this.error.set('');
      }),
      switchMap((ipo) => this.retry$.pipe(startWith(undefined), switchMap(() => this.load(ipo)))),
      takeUntilDestroyed(),
    ).subscribe();
  }

  retry(): void {
    this.retry$.next();
  }

  /** A US IPO without a symbol (not priced or filed only) has nothing more to load. */
  private load(ipo: IpoListing): Observable<unknown> {
    if (ipo.market === 'US' && !ipo.symbol) {
      this.isLoading.set(false);
      return of(null);
    }
    this.isLoading.set(true);
    this.error.set('');
    const request: Observable<unknown> = ipo.market === 'US'
      ? this.ipoService.getUsDetail(ipo.symbol as string).pipe(tap((detail) => this.usDetail.set(detail)))
      : this.ipoService.getIndiaDetail(ipo.id).pipe(tap((detail) => this.indiaDetail.set(detail)));
    return request.pipe(
      catchError((failure: unknown) => {
        this.error.set(ipoErrorMessage(failure, 'The details could not be loaded.'));
        return of(null);
      }),
      tap(() => this.isLoading.set(false)),
    );
  }
}
