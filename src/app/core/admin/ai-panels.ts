/**
 * The panels of the Grafana dashboard "Folio Pro AI analysis" (`k8s/logging/folio-ai-dashboard.json`, uid `folio-ai`) that
 * Admin > Metrics shows in the page. Keep `panel` equal to the panel ids in that file. The metrics come from
 * folio-market-feed-svc (`AiMetrics`: folio_ai_request_seconds, folio_ai_wait_seconds, folio_ai_job_seconds,
 * folio_ai_fallback_total); the last panels read the log line "AI request finished". Prometheus and Loki keep 30 days.
 */
import { environment } from '../../../environments/environment';

export const AI_DASHBOARD_URL = `${environment.logsBaseUrl}/d/folio-ai`;

export interface AiPanel {
  /** Panel id in the dashboard JSON. */
  panel: number;
  title: string;
  /** Height in pixels of the embedded panel. */
  height: number;
  /** A full-width panel, else half width on a wide screen. */
  wide?: boolean;
}

export interface AiPanelGroup {
  title: string;
  note: string;
  panels: AiPanel[];
}

export const AI_PANEL_GROUPS: AiPanelGroup[] = [
  {
    title: 'How long an AI analysis takes',
    note: 'One request to Gemini or Groq, from asking to the full answer. A sector analysis can be several requests (one per part).',
    panels: [
      { panel: 2, title: 'Median request time', height: 120 },
      { panel: 3, title: '95th percentile request time', height: 120 },
      { panel: 4, title: 'Requests in the range', height: 120 },
      { panel: 5, title: 'Share that gave an answer', height: 120 },
      { panel: 6, title: 'Request time by provider', height: 260 },
      { panel: 7, title: 'Request time by kind of analysis', height: 260 },
    ],
  },
  {
    title: 'Outcomes and fallbacks',
    note: 'Why requests fail (a provider limit, a busy provider, an answer that did not fit) and how often the second provider was needed.',
    panels: [
      { panel: 9, title: 'Requests per minute by outcome', height: 260 },
      { panel: 10, title: 'Failed requests by provider', height: 260 },
      { panel: 11, title: 'Fallbacks to a second provider', height: 120 },
      { panel: 12, title: 'Gemini fallback model used', height: 120 },
    ],
  },
  {
    title: 'A whole analysis, and the queue',
    note: 'From the request to the saved analysis, and how long requests wait for a free slot at their provider.',
    panels: [
      { panel: 14, title: 'Whole analysis time by kind', height: 260 },
      { panel: 15, title: 'Waiting for a free slot', height: 260 },
      { panel: 16, title: 'Analyses started by kind', height: 260 },
      { panel: 17, title: 'Provider requests per day', height: 260 },
    ],
  },
  {
    title: 'From the logs',
    note: 'The same requests read from the log line "AI request finished". Logs are kept for 30 days.',
    panels: [
      { panel: 19, title: 'Average request time from the logs', height: 260 },
      { panel: 20, title: 'Latest AI requests', height: 360 },
      { panel: 21, title: 'AI warnings and errors', height: 320, wide: true },
    ],
  },
];

export const AI_RANGES = [
  { label: '1 hour', from: 'now-1h' },
  { label: '6 hours', from: 'now-6h' },
  { label: '24 hours', from: 'now-24h' },
  { label: '7 days', from: 'now-7d' },
  { label: '30 days', from: 'now-30d' },
];

/** The address of one panel on its own (Grafana's "d-solo"), for an iframe or a new tab. */
export function aiPanelUrl(panel: number, from: string, theme: 'light' | 'dark', solo = true): string {
  const params = new URLSearchParams({ orgId: '1', from, to: 'now', theme, refresh: '30s' });
  if (!solo) {
    params.set('viewPanel', `panel-${panel}`);
    params.delete('theme');
    return `${AI_DASHBOARD_URL}?${params.toString()}`;
  }
  params.set('panelId', String(panel));
  return `${environment.logsBaseUrl}/d-solo/folio-ai/ai?${params.toString()}`;
}
