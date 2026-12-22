import { API_COVERAGE } from './api-coverage';
import { ENDPOINT_CATALOG } from './endpoint-catalog';
import { iosCaller } from './ios-endpoint-usage';

/** Who calls an endpoint today. */
export type EndpointUse = 'both' | 'web' | 'ios' | 'none';

export const ENDPOINT_USE_LABEL: Readonly<Record<EndpointUse, string>> = {
  both: 'Web and iOS',
  web: 'Web only',
  ios: 'iOS only',
  none: 'Neither',
};

/** One endpoint with what it does and who calls it, for the Admin > Endpoints page. */
export interface EndpointRow {
  service: string;
  method: string;
  path: string;
  area: string;
  /** What it does, in one line. */
  summary: string;
  /** The longer explanation of the backend, or an empty text. */
  description: string;
  parameters: readonly string[];
  body: string;
  answers: readonly string[];
  /** The file of the web app that calls it (under `src/app/core/`), or null. */
  web: string | null;
  /** The file of the iOS app that calls it (under `Sources/FolioKit/`), or null. */
  ios: string | null;
  /** Why no screen of the web app calls it, when none does. */
  webNote: string;
  use: EndpointUse;
}

export function endpointKey(row: { service: string; method: string; path: string }): string {
  return `${row.service} ${row.method} ${row.path}`;
}

export function useOf(web: string | null, ios: string | null): EndpointUse {
  if (web && ios) {
    return 'both';
  }
  return web ? 'web' : ios ? 'ios' : 'none';
}

/** Every endpoint of the three backends, with the web and iOS callers beside what it does. */
export function endpointRows(): EndpointRow[] {
  const web = new Map(
    API_COVERAGE.flatMap((entry) =>
      entry.endpoints.map((endpoint) => [endpointKey({ service: entry.service, ...endpoint }), endpoint] as const),
    ),
  );
  return ENDPOINT_CATALOG.map((detail) => {
    const known = web.get(endpointKey(detail));
    const webFile = known?.calledFrom ?? null;
    const iosFile = iosCaller(detail.method, detail.path);
    return {
      ...detail,
      summary: known?.summary || detail.summary,
      web: webFile,
      ios: iosFile,
      webNote: known?.note ?? '',
      use: useOf(webFile, iosFile),
    };
  });
}

export type EndpointDecision = 'undecided' | 'keep' | 'delete';

export const ENDPOINT_DECISIONS_KEY = 'folio-pro.endpoint-decisions';

/** The owner's marks (keep or delete), kept in this browser only; empty when there are none or the value is unreadable. */
export function readDecisions(storage: Storage = localStorage): Record<string, EndpointDecision> {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(ENDPOINT_DECISIONS_KEY) ?? '{}');
    if (typeof parsed !== 'object' || parsed === null) {
      return {};
    }
    return Object.fromEntries(Object.entries(parsed).filter(([, value]) => value === 'keep' || value === 'delete')) as Record<
      string,
      EndpointDecision
    >;
  } catch (error) {
    if (error instanceof SyntaxError) {
      return {};
    }
    throw error;
  }
}

export function writeDecisions(decisions: Readonly<Record<string, EndpointDecision>>, storage: Storage = localStorage): void {
  storage.setItem(ENDPOINT_DECISIONS_KEY, JSON.stringify(decisions));
}
