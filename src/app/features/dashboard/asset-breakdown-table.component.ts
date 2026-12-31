import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { PortfolioAssetSummary, PortfolioSubAssetSummary, currencyOf } from '../../core/portfolio/portfolio-entries.models';
import { WatchlistMarket } from '../../core/portfolio/wealth.models';
import { DeleteButtonComponent } from '../../shared/components/delete-button/delete-button.component';
import { injectAmountMask } from '../../shared/state/amount-privacy';
import { HeldAssetType, ValueSource, ValueSources } from './portfolio-valuation';
import { MISSING, formatMoney, formatShare, formatSignedMoney, formatSignedPercent, gainClass } from './dashboard-format';

/** An asset type or sub asset type whose delete icon was used. */
export interface DeleteTarget {
  code: string;
  name: string;
  /** Sub asset types that are deleted with it. */
  subCount: number;
}

/** The user switched an asset type between the holdings and the typed amount. */
export interface SourceChange {
  assetType: string;
  manual: boolean;
}

/** One asset type, or one of its sub asset types (then assetName is only its parent). */
interface BreakdownRow {
  code: string;
  assetName: string;
  subName: string;
  subCount: number;
  amounts: PortfolioAssetSummary | PortfolioSubAssetSummary;
  /** Static icon of the asset type (relative path, so it works under any route). */
  icon: string;
  share: number | null;
}

const ICON_DIR = 'asset-icons/';
const ICON_FILES: Record<string, string> = {
  STOCKS: 'stocks',
  MUTUAL_FUNDS: 'mutual-funds',
  ETFS: 'etfs',
  RESIDENTIAL_PROPERTY: 'residential-property',
  COMMERCIAL_PROPERTY: 'commercial-property',
  LAND: 'land',
  REITS: 'reits',
  BONDS_FIXED_INCOME: 'bonds',
  CASH: 'cash',
  CRYPTO: 'crypto',
  GOLD_COMMODITIES: 'gold-commodities',
};

/** The icon of an asset type code; user-made (CUSTOM_...) types use a generic one. */
export function assetIcon(code: string): string {
  return `${ICON_DIR}${ICON_FILES[code] ?? 'custom'}.svg`;
}

/** One country's asset types, each followed by its sub asset types. */
@Component({
  selector: 'app-asset-breakdown-table',
  standalone: true,
  imports: [DeleteButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './asset-breakdown-table.component.html',
  styleUrl: './asset-breakdown-table.component.scss',
})
export class AssetBreakdownTableComponent {
  readonly market = input.required<WatchlistMarket>();
  readonly assets = input.required<PortfolioAssetSummary[]>();
  /** Names the table for screen readers. */
  readonly label = input.required<string>();
  /** The country's total value; needed for the shares of sub asset types. */
  readonly totalValue = input<number | null>(null);
  readonly showShare = input(false);
  /** Shows Edit, except for asset types that are the total of sub asset types. */
  readonly editable = input(false);
  /** Adds a delete icon next to Edit. */
  readonly deletable = input(false);
  readonly deleting = input(false);
  /** Where Stocks, ETFs and Mutual funds get their amounts; empty when nothing is held. */
  readonly sources = input<ValueSources>({});
  readonly sourceChange = output<SourceChange>();
  /** Emits the code of the asset type or sub asset type to edit. */
  readonly edit = output<string>();
  readonly remove = output<DeleteTarget>();

  readonly percent = formatSignedPercent;
  readonly gain = gainClass;

  private readonly mask = injectAmountMask();
  private readonly currency = computed(() => currencyOf(this.market()));

  readonly rows = computed<BreakdownRow[]>(() =>
    this.assets().flatMap((asset) => [
      {
        code: asset.assetType,
        assetName: asset.name,
        subName: '',
        subCount: asset.subAssets.length,
        amounts: asset,
        icon: assetIcon(asset.assetType),
        share: asset.allocationPercent ?? null,
      },
      ...asset.subAssets.map((sub) => ({
        code: sub.subAssetType,
        assetName: asset.name,
        subName: sub.name,
        subCount: 0,
        amounts: sub,
        icon: '',
        share: this.shareOf(sub.currentValue),
      })),
    ]),
  );

  deleteTarget(row: BreakdownRow): DeleteTarget {
    return { code: row.code, name: row.subName || row.assetName, subCount: row.subCount };
  }

  money(value: number): string {
    return this.mask(formatMoney(value, this.currency()));
  }

  signedMoney(value: number): string {
    return this.mask(formatSignedMoney(value, this.currency()));
  }

  sourceOf(row: BreakdownRow): ValueSource | null {
    return row.subName ? null : (this.sources()[row.code as HeldAssetType] ?? null);
  }

  shareText(share: number | null): string {
    return share === null ? MISSING : formatShare(share);
  }

  private shareOf(value: number): number | null {
    const total = this.totalValue();
    return total ? (value / total) * 100 : null;
  }
}
