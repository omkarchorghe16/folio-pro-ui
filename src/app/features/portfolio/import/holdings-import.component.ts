import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, from, switchMap } from 'rxjs';
import { currentUserId } from '../../../core/auth/current-user';
import { ProfileService } from '../../../core/auth/profile.service';
import { apiErrorMessage } from '../../../core/http/api-error';
import { HoldingsFileResult, HoldingsFileService, HoldingsFileType } from '../../../core/portfolio/holdings-file.service';
import { currencyOf } from '../../../core/portfolio/portfolio-entries.models';
import { StockHolding } from '../../../core/portfolio/stock-holdings.models';
import { StockHoldingsService } from '../../../core/portfolio/stock-holdings.service';
import { WatchlistMarket } from '../../../core/portfolio/wealth.models';
import { researchErrorMessage } from '../../../core/sectors/sector-research.service';
import { injectAmountMask } from '../../../shared/state/amount-privacy';
import { ConfirmComponent, ConfirmState } from '../../../shared/ui/confirm-dialog.component';
import { DialogComponent } from '../../../shared/ui/dialog.component';
import { ErrorBannerComponent } from '../../../shared/ui/error-banner.component';
import { formatMoney } from '../../dashboard/dashboard-format';
import { ImportRow, emptyRow, investedIn, remarkOn, symbolOf, toImportRow, toRequests } from './import-rows';
import { preparePicture } from './picture-file';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const NAMED_REMOVALS = 5;
/** What the file chooser offers for each type. */
const ACCEPT: Record<HoldingsFileType, string> = {
  CSV: '.csv,.txt,text/csv',
  EXCEL: '.xlsx,.xls',
  PDF: '.pdf,application/pdf',
  SCREENSHOT: 'image/png,image/webp',
  PHOTO: 'image/jpeg',
};
const ALL_TYPES = Object.keys(ACCEPT) as HoldingsFileType[];

/**
 * Import from a broker's file: the AI reads the holdings, the person checks and edits them in a table, and only Save stores
 * them. When the country has holdings already, a second question comes first, because the list replaces them.
 */
@Component({
  selector: 'app-holdings-import',
  standalone: true,
  imports: [ConfirmComponent, DialogComponent, ErrorBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './holdings-import.component.html',
  styleUrl: './holdings-import.component.scss',
})
export class HoldingsImportComponent implements OnInit {
  readonly markets = input.required<readonly WatchlistMarket[]>();
  readonly startMarket = input.required<WatchlistMarket>();
  readonly closed = output<void>();
  readonly saved = output<WatchlistMarket>();

  protected readonly market = signal<WatchlistMarket>('US');
  protected readonly types = signal<{ type: HoldingsFileType; name: string }[] | null>(null);
  protected readonly accept = computed(() => (this.types()?.map(({ type }) => type) ?? ALL_TYPES).map((type) => ACCEPT[type]).join(','));
  protected readonly fileNames = computed(
    () =>
      this.types()
        ?.map(({ name }) => name)
        .join(', ') ?? 'CSV, Excel, PDF or picture',
  );
  protected readonly fileName = signal('');
  protected readonly reading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  /** Null until a file was read. */
  protected readonly result = signal<HoldingsFileResult | null>(null);
  protected readonly rows = signal<ImportRow[]>([]);
  protected readonly checked = computed(() => this.rows().map((row) => ({ row, remark: remarkOn(row, this.rows(), this.market()) })));
  protected readonly toCorrect = computed(() => this.checked().filter(({ remark }) => remark?.blocks).length);
  protected readonly invested = computed(() => this.mask(formatMoney(investedIn(this.rows()), this.currency())));
  protected readonly currency = computed(() => currencyOf(this.market()));
  protected readonly confirm = new ConfirmState();

  private readonly files = inject(HoldingsFileService);
  private readonly holdings = inject(StockHoldingsService);
  private readonly profile = inject(ProfileService);
  private readonly mask = injectAmountMask();
  private readonly destroyRef = inject(DestroyRef);
  private ownName = '';
  private nextId = 1;
  private request?: Subscription;

  ngOnInit(): void {
    this.market.set(this.startMarket());
    this.files
      .listTypes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (types) => this.types.set(types.filter(({ enabled }) => enabled)),
        // The service checks the type again and says what it accepts.
        error: () => this.types.set(null),
      });
    this.profile
      .getProfile()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ firstName, lastName }) => (this.ownName = [firstName, lastName].filter(Boolean).join(' ')),
        // Labelled names are taken out without it.
        error: () => undefined,
      });
  }

  protected chooseMarket(event: Event): void {
    this.market.set((event.target as HTMLSelectElement).value as WatchlistMarket);
  }

  protected chooseFile(event: Event): void {
    const box = event.target as HTMLInputElement;
    const file = box.files?.[0];
    // The same file can be chosen again after a failure.
    box.value = '';
    if (file) {
      this.read(file);
    }
  }

  private read(file: File): void {
    this.error.set('');
    this.fileName.set(file.name);
    this.reading.set(true);
    this.request = from(preparePicture(file))
      .pipe(
        switchMap((prepared) => {
          if (prepared.size > MAX_FILE_BYTES) {
            throw new RangeError('too large');
          }
          return this.files.readFile(this.market(), prepared, this.ownName);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (result) => {
          this.reading.set(false);
          if (!result.holdings.length) {
            this.error.set(`No ${this.market()} stocks or ETFs were found in this file. ${result.notes}`.trim());
            return;
          }
          this.rows.set(result.holdings.map((holding) => toImportRow(this.nextId++, holding)));
          this.result.set(result);
        },
        error: (failure: unknown) => {
          this.reading.set(false);
          this.error.set(
            failure instanceof RangeError
              ? 'The file is larger than 5 MB.'
              : researchErrorMessage(failure, 'The file could not be read. Nothing was saved.'),
          );
        },
      });
  }

  protected stopReading(): void {
    this.request?.unsubscribe();
    this.reading.set(false);
  }

  protected startAgain(): void {
    this.result.set(null);
    this.rows.set([]);
    this.error.set('');
  }

  protected edit(row: ImportRow, field: 'symbol' | 'name' | 'quantity' | 'averageCost' | 'assetType', event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLSelectElement).value;
    // A symbol that the person typed is theirs; the remark was about what the AI read.
    const change = { [field]: value, ...(field === 'symbol' ? { listed: true } : {}) };
    this.rows.update((rows) => rows.map((other) => (other.id === row.id ? { ...other, ...change } : other)));
    this.error.set('');
  }

  protected remove(row: ImportRow): void {
    this.rows.update((rows) => rows.filter(({ id }) => id !== row.id));
  }

  protected add(): void {
    this.rows.update((rows) => [...rows, emptyRow(this.nextId++)]);
  }

  /** Looks at the saved holdings first: nothing is replaced without a yes to the question that names them. */
  protected save(): void {
    if (!this.rows().length || this.toCorrect()) {
      return;
    }
    this.error.set('');
    this.saving.set(true);
    this.holdings
      .listHoldings(currentUserId(), this.market())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (existing) => {
          if (!existing.length) {
            this.store(false);
            return;
          }
          this.saving.set(false);
          this.askToReplace(existing);
        },
        error: (failure: unknown) => this.saveFailed(failure),
      });
  }

  private askToReplace(existing: StockHolding[]): void {
    const kept = new Set(this.rows().map(symbolOf));
    const gone = existing.map(({ symbol }) => symbol).filter((symbol) => !kept.has(symbol));
    const more = gone.length - NAMED_REMOVALS;
    const names = gone.slice(0, NAMED_REMOVALS).join(', ') + (more > 0 ? ` and ${more} more` : '');
    this.confirm.ask({
      heading: `Replace your ${this.market()} holdings?`,
      text:
        `This deletes all ${existing.length} ${this.market()} holdings you have now and saves the ${this.rows().length} from this list instead. ` +
        (gone.length ? `Not in the new list: ${names}. ` : '') +
        'The stocks you sold stay. This cannot be undone.',
      action: 'Delete and replace',
      onConfirm: () => this.store(true),
    });
  }

  private store(replaceExisting: boolean): void {
    this.saving.set(true);
    this.holdings
      .replaceHoldings(currentUserId(), this.market(), toRequests(this.rows()), replaceExisting)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.saved.emit(this.market()),
        error: (failure: unknown) => this.saveFailed(failure),
      });
  }

  private saveFailed(failure: unknown): void {
    this.saving.set(false);
    this.error.set(apiErrorMessage(failure, 'The holdings could not be saved; nothing was changed.'));
  }
}
