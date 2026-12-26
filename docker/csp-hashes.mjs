// Writes the nginx template with the hashes of the built index.html's inline scripts, so the Content-Security-Policy allows
// exactly those scripts. Run by the Dockerfile after the Angular build:
//   node docker/csp-hashes.mjs dist/folio-pro-ui/browser/index.html docker/nginx.conf.template > nginx.conf.template
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PLACEHOLDER = "'self' CSP_SCRIPT_HASHES";
const [indexPath, templatePath] = process.argv.slice(2);
const html = readFileSync(indexPath, 'utf8');
const template = readFileSync(templatePath, 'utf8');

const scripts = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
if (scripts.length === 0) throw new Error(`No inline script in ${indexPath}: the page's theme script is missing.`);
if (/<[^>]+\son[a-z]+=/i.test(html)) throw new Error(`${indexPath} has an inline event handler, which the policy blocks.`);
if (template.split(PLACEHOLDER).length !== 2) throw new Error(`${templatePath} must hold ${PLACEHOLDER} once.`);

const hashes = scripts.map((script) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`);
process.stdout.write(template.replace(PLACEHOLDER, ["'self'", ...hashes].join(' ')));
