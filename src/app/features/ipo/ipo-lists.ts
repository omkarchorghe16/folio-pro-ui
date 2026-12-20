import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { IpoListing, IpoMarket } from '../../core/ipo/ipo.models';
import { IpoService } from '../../core/ipo/ipo.service';
import { IPO_STATUS_TABS, ipoErrorMessage } from './ipo-view';

/** The IPOs of one market by status. */
export interface IpoLists {
  byStatus: Record<string, IpoListing[]>;
  /** Why lists could not be loaded, one reason for each. */
  failures: string[];
}

/** The US calendar is one request split by status; India is one request per status, and each can fail on its own. */
export function loadIpoLists(ipoService: IpoService, market: IpoMarket): Observable<IpoLists> {
  if (market === 'US') {
    return ipoService.listUsIpos().pipe(
      map((rows): IpoLists => ({
        byStatus: Object.fromEntries(IPO_STATUS_TABS.US.map((tab) => [tab.status, rows.filter((ipo) => ipo.status === tab.status)])),
        failures: [],
      })),
      catchError((error: unknown) =>
        of<IpoLists>({
          byStatus: {},
          failures: [ipoErrorMessage(error, 'The US IPOs could not be loaded.')],
        }),
      ),
    );
  }
  const requests = IPO_STATUS_TABS.India.map((tab) =>
    ipoService.listIndiaIpos(tab.status).pipe(
      map((rows) => ({ status: tab.status, rows, failure: '' })),
      catchError((error: unknown) =>
        of({
          status: tab.status,
          rows: [] as IpoListing[],
          failure: ipoErrorMessage(error, `The ${tab.label.toLowerCase()} IPOs could not be loaded.`),
        }),
      ),
    ),
  );
  return forkJoin(requests).pipe(
    map((results): IpoLists => ({
      byStatus: Object.fromEntries(results.map((result) => [result.status, result.rows])),
      failures: results.map((result) => result.failure).filter(Boolean),
    })),
  );
}
