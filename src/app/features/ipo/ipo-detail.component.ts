import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, of, startWith, switchMap, tap } from 'rxjs';
import { IndiaIpoDetail, IpoListing, UsIpoDetail } from '../../core/ipo/ipo.models';
import { IpoService } from '../../core/ipo/ipo.service';
import { FeatureFlagsService } from '../../core/features/feature-flags.service';
import { IPO_GROUP, linkSwitch, websiteUrl } from '../../shared/utils/research-links';
import { IpoAnalysisComponent } from './ipo-analysis.component';
import {
  changeFrom,
  describeTiming,
  formatDay,
  formatOfferSize,
  formatPercent,
  formatPrice,
  formatPriceRange,
  issuePrice,
  ipoErrorMessage,
  minimumInvestment,
  parseDay,
} from './ipo-view';
import { numberLocale } from '../../core/preferences/display-format';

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
  templateUrl: './ipo-detail.component.html',
})
export class IpoDetailComponent {
  readonly listing = input.required<IpoListing>();

  readonly isLoading = signal(false);
  readonly error = signal('');
  readonly usDetail = signal<UsIpoDetail | null>(null);
  readonly indiaDetail = signal<IndiaIpoDetail | null>(null);

  private readonly ipoService = inject(IpoService);
  private readonly features = inject(FeatureFlagsService);
  private readonly retry$ = new Subject<void>();

  readonly subtitle = computed(() => {
    const ipo = this.listing();
    return [
      ipo.symbol,
      ipo.exchange ?? this.indiaDetail()?.listingExchange,
      ipo.industry ?? this.usDetail()?.industry,
      ipo.market === 'US' ? 'US' : 'India',
    ]
      .filter(Boolean)
      .join(' · ');
  });

  readonly timing = computed(() => describeTiming(this.listing(), new Date()));

  readonly tiles = computed<Tile[]>(() => {
    const ipo = this.listing();
    const tiles: Tile[] = [
      { label: ipo.market === 'US' ? 'Offer price' : 'Price band', value: formatPriceRange(ipo) },
      { label: ipo.market === 'US' ? 'Offer size' : 'Issue size', value: formatOfferSize(ipo.offerSize, ipo.currency) },
    ];
    if (ipo.market === 'US') {
      tiles.push({ label: 'Shares', value: ipo.shares === undefined ? '—' : ipo.shares.toLocaleString(numberLocale(false)) });
      const quote = this.usDetail();
      const change = changeFrom(ipo.priceHigh, quote?.currentPrice);
      if (quote?.currentPrice !== undefined) {
        tiles.push({
          label: 'Trading now',
          value: formatPrice(quote.currentPrice, 'USD'),
          note: change === null ? undefined : `${formatPercent(change)} from the offer price`,
        });
      }
      return tiles;
    }
    const detail = this.indiaDetail();
    tiles.push({ label: 'Subscribed', value: ipo.subscription === undefined ? '—' : `${ipo.subscription}×` });
    if (detail) {
      const lot = detail.lotSize ?? detail.minimumQuantity;
      const minimum = minimumInvestment(detail);
      tiles.push({
        label: 'Lot size',
        value: lot === undefined ? '—' : `${lot} shares`,
        note: minimum === null ? undefined : `${formatPrice(minimum, 'INR')} minimum`,
      });
      const issue = issuePrice(detail);
      if (detail.listingPrice !== undefined) {
        const gain = changeFrom(issue, detail.listingPrice);
        tiles.push({
          label: 'Listing price',
          value: formatPrice(detail.listingPrice, 'INR'),
          note: gain === null ? undefined : `${formatPercent(gain)} on listing day`,
        });
      }
      if (detail.currentPrice !== undefined) {
        const now = changeFrom(issue, detail.currentPrice);
        tiles.push({
          label: 'Trading now',
          value: formatPrice(detail.currentPrice, 'INR'),
          note: now === null ? undefined : `${formatPercent(now)} from the issue price`,
        });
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
      ['Pre-apply opens', timeline.preApplyStartDate],
      ['Bidding opens', timeline.applicationStartDate],
      ['Bidding closes', timeline.applicationEndDate],
      ['Allotment', timeline.allotmentDate],
      ['Refunds start', timeline.refundInitiationDate],
      ['Listing', timeline.listingDate],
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
      { label: 'Name', value: profile.name },
      { label: 'Industry', value: profile.industry },
      { label: 'Country', value: profile.country },
      { label: 'First traded', value: profile.ipoDate ? formatDay(profile.ipoDate) : undefined },
      {
        label: 'Market cap',
        value: profile.marketCapitalization === undefined ? undefined : formatOfferSize(profile.marketCapitalization * 1_000_000, 'USD'),
      },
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
      {
        label: 'Bidding hours',
        value:
          detail.dailyStartTime && detail.dailyEndTime
            ? `${detail.dailyStartTime.slice(0, 5)} – ${detail.dailyEndTime.slice(0, 5)}`
            : undefined,
      },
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
        ...this.googleSearch('us-google', 'News and discussion', name),
      ];
    }
    const detail = this.indiaDetail();
    return [
      ...(websiteUrl(detail?.rhpUrl) ? [{ label: 'Red herring prospectus (RHP)', url: websiteUrl(detail?.rhpUrl) as string }] : []),
      ...(websiteUrl(detail?.drhpUrl) ? [{ label: 'Draft prospectus (DRHP)', url: websiteUrl(detail?.drhpUrl) as string }] : []),
      ...this.googleSearch('india-google', 'Reviews, GMP and subscription news', name),
    ];
  });

  constructor() {
    toObservable(this.listing)
      .pipe(
        tap(() => {
          this.usDetail.set(null);
          this.indiaDetail.set(null);
          this.error.set('');
        }),
        switchMap((ipo) =>
          this.retry$.pipe(
            startWith(undefined),
            switchMap(() => this.load(ipo)),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  /** None when an admin switched it off for the person's role (Admin > Page and website access). */
  private googleSearch(id: string, label: string, name: string): Link[] {
    return IPO_GROUP.sites
      .filter((site) => site.id === id && this.features.isEnabled(linkSwitch(IPO_GROUP, site)))
      .map((site) => ({ label, url: site.urlTemplate.replace('{name}', name) }));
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
    const request: Observable<unknown> =
      ipo.market === 'US'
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
