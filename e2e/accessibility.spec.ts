import { AxeBuilder } from '@axe-core/playwright';
import { appendFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { stubBackends } from './support';

/**
 * Accessibility check with axe (WCAG 2.0 and 2.1, levels A and AA) on every screen, in both themes, with the backends answering
 * with empty data. A screen may only have the violations listed in KNOWN (rule id per screen and theme, each a to-do in
 * docs/long-term-todo.md); a new rule on a screen, or a rule that is fixed but still listed, fails the test.
 */
const SCREENS: { route: string; admin?: boolean }[] = [
  { route: '/dashboard' },
  { route: '/portfolio' },
  { route: '/portfolio?tab=allocation' },
  { route: '/portfolio?tab=rebalance' },
  { route: '/portfolio?tab=performance' },
  { route: '/portfolio?tab=us-holdings' },
  { route: '/portfolio?tab=mutual-funds' },
  { route: '/portfolio?tab=calculators' },
  { route: '/watchlists/us' },
  { route: '/watchlists/india' },
  { route: '/sectors/us' },
  { route: '/ipo' },
  { route: '/etfs/us' },
  { route: '/crypto' },
  { route: '/mutual-funds' },
  { route: '/compare' },
  { route: '/notes' },
  { route: '/stocks' },
  { route: '/profile' },
  { route: '/settings' },
  { route: '/about' },
  { route: '/disclaimer' },
  { route: '/privacy' },
  { route: '/terms' },
  { route: '/admin', admin: true },
  { route: '/admin/architecture', admin: true },
  { route: '/admin/metrics', admin: true },
  { route: '/admin/ai-providers', admin: true },
  { route: '/admin/status', admin: true },
  { route: '/admin/alerts', admin: true },
  { route: '/admin/jobs', admin: true },
  { route: '/admin/design', admin: true },
  { route: '/admin/features', admin: true },
  { route: '/admin/endpoints', admin: true },
  { route: '/admin/logs', admin: true },
  { route: '/admin/access', admin: true },
  { route: '/admin/links', admin: true },
  { route: '/admin/install', admin: true },
];

/** `route|theme` to the rule ids axe may still report there. */
const KNOWN: Record<string, string[]> = {
  // The orange service badge on the Admin > Logs cards, in the light theme: 4.4:1 where 4.5:1 is needed.
  '/admin/logs|light': ['color-contrast'],
};

for (const theme of ['dark', 'light'] as const) {
  for (const { route, admin } of SCREENS) {
    test(`${route} has no new accessibility violations (${theme} theme)`, async ({ page }) => {
      await stubBackends(page, [], { role: admin ? 'ADMIN' : 'USER' });
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      // No CSS transitions or animations, so the colours axe reads are the final ones right after the theme switch (no fixed wait).
      await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('iframe').analyze();
      const found = [...new Set(result.violations.map((violation) => violation.id))].sort();
      const details = result.violations.map(
        (violation) => `${violation.id} (${violation.nodes.length}): ${violation.nodes[0]?.target.join(' ')}`,
      );
      if (process.env['AXE_RECORD']) {
        appendFileSync(process.env['AXE_RECORD'], `${JSON.stringify({ key: `${route}|${theme}`, found })}\n`);
        return;
      }
      expect(found, details.join('\n')).toEqual([...(KNOWN[`${route}|${theme}`] ?? [])].sort());
    });
  }
}
