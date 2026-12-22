/**
 * The service level objectives shown on Admin > Metrics, and the links into the Grafana dashboard that measures them
 * (`k8s/logging/folio-slo-dashboard.json`, uid `folio-slo`). The targets are internal objectives for a one-person dev
 * stack, not a contract with anyone: there is no SLA until there is a hosted production environment (`docs/slos.md`).
 * Keep `panel` in step with the panel ids in the dashboard JSON, and this list with `docs/slos.md`.
 */
import { environment } from '../../../environments/environment';

export const SLO_DASHBOARD_URL = `${environment.logsBaseUrl}/d/folio-slo`;

export interface SloItem {
  /** What is measured (the service level indicator). */
  sli: string;
  /** How it is calculated. */
  definition: string;
  /** The objective. */
  target: string;
  /** Panel id in the dashboard that shows it; null while not measured yet. */
  panel: number | null;
}

export interface SloGroup {
  title: string;
  note: string;
  items: SloItem[];
}

export const SLO_GROUPS: SloGroup[] = [
  {
    title: "Measured now (Prometheus, from each backend's /actuator/prometheus)",
    note: 'Per backend: folio-accounts-api, folio-portfolio-api and folio-market-feed-svc. Prometheus keeps 30 days, so a range is at most a month.',
    items: [
      {
        sli: 'Availability',
        definition: '1 minus the share of requests that ended in a 5xx (actuator calls left out).',
        target: '99.5%',
        panel: 2,
      },
      {
        sli: 'Error budget left',
        definition: '1 minus (failure share divided by the allowed 0.5%). Zero or less means the objective is missed.',
        target: 'above 0%',
        panel: 6,
      },
      {
        sli: 'Burn rate (1 hour and 6 hours)',
        definition: 'How fast the budget is used: failure share of the window divided by 0.5%.',
        target: 'below 1 (above 14 needs action)',
        panel: 9,
      },
      {
        sli: 'Latency, fast requests',
        definition: 'Share of requests answered in under 500 ms (histogram bucket).',
        target: '95%',
        panel: 12,
      },
      {
        sli: 'Latency, slow requests',
        definition: 'Share of requests answered in under 2.5 s (histogram bucket).',
        target: '99%',
        panel: 15,
      },
      {
        sli: 'Provider calls (market feed)',
        definition:
          'Share of outgoing calls to Finnhub, FMP, Tapetide, Upstox, Gemini and Groq that did not fail. A 429 counts as a failure.',
        target: '90%',
        panel: 21,
      },
      { sli: 'Running', definition: 'Prometheus could scrape the backend.', target: 'always 1', panel: 25 },
    ],
  },
  {
    title: 'Not measured yet (in the to-do list)',
    note: 'These need a metric the code does not record today.',
    items: [
      {
        sli: 'AI analysis finished',
        definition: 'Share of analyses that return within 3 minutes, and how often Gemini fell back to Groq.',
        target: '95% in 3 minutes, 90% succeed',
        panel: null,
      },
      {
        sli: 'Scheduled jobs and syncs',
        definition: "Last successful run is no older than the job's interval plus a margin; success rate.",
        target: 'per job',
        panel: null,
      },
      { sli: 'Data freshness', definition: 'Age of the newest price shown during market hours.', target: 'to be set', panel: null },
      {
        sli: 'Web experience',
        definition: 'Core Web Vitals: LCP under 2.5 s, INP under 200 ms, CLS under 0.1.',
        target: 'as listed',
        panel: null,
      },
    ],
  },
];

/** A link to the SLO dashboard, optionally with one panel open, for the given Grafana time range. */
export function sloUrl(panel: number | null = null, from = 'now-6h'): string {
  const params = new URLSearchParams({ from, to: 'now' });
  if (panel !== null) {
    params.set('viewPanel', `panel-${panel}`);
  }
  return `${SLO_DASHBOARD_URL}?${params.toString()}`;
}
