import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { StockHoldingAssetType } from './stock-holdings.models';
import { WatchlistMarket } from './wealth.models';

const FILES_URL = '/api/ai/holdings-files';

/** The kinds of file an import reads. PNG and WebP count as screenshots, JPEG as photos. */
export type HoldingsFileType = 'CSV' | 'EXCEL' | 'PDF' | 'SCREENSHOT' | 'PHOTO';

/** An admin switches each kind on or off. */
export interface HoldingsFileSwitch {
  type: HoldingsFileType;
  name: string;
  enabled: boolean;
}

/** One holding as the AI read it. Missing numbers are not in the file. */
export interface FileHolding {
  /** Empty when the file shows only a name that is not in our symbol list. */
  symbol: string;
  name: string;
  assetType: StockHoldingAssetType;
  quantity?: number | null;
  averageCost?: number | null;
  /** In our symbol list of the country. */
  listed: boolean;
}

export interface HoldingsFileResult {
  fileType: HoldingsFileType;
  holdings: FileHolding[];
  /** What the AI left out or was not sure of; may be empty. */
  notes: string;
  /** The file was too long to read whole. */
  shortened: boolean;
}

/** Reads the holdings out of a broker's file with AI, in folio-market-feed-svc. Nothing is saved there. */
@Injectable({ providedIn: 'root' })
export class HoldingsFileService {
  private readonly http = inject(HttpClient);

  /** @param ownName the person's full name, which the service takes out of the text before the AI gets it */
  readFile(market: WatchlistMarket, file: File, ownName: string): Observable<HoldingsFileResult> {
    const form = new FormData();
    form.append('file', file, 'holdings');
    // In the body, so that the name is in no address or log.
    if (ownName) {
      form.append('ownName', ownName);
    }
    return this.http.post<HoldingsFileResult>(`${FILES_URL}/${market.toLowerCase()}`, form);
  }

  listTypes(): Observable<HoldingsFileSwitch[]> {
    return this.http.get<HoldingsFileSwitch[]>(`${FILES_URL}/types`);
  }

  /** Admin only. */
  setType(type: HoldingsFileType, enabled: boolean): Observable<HoldingsFileSwitch[]> {
    return this.http.put<HoldingsFileSwitch[]>(`${FILES_URL}/types/${type}`, { enabled });
  }
}
