#!/usr/bin/env node
/**
 * Builds a tailored résumé PDF from an override file (see src/content/tailor.ts).
 *
 *   npm run tailor -- <override.json> [--out <file.pdf>] [--page print|full|plain] [--contract]
 *
 * Defaults: the condensed designed résumé (/print) for the corporate audience,
 * saved to tailored/<override name>/Christian Festa - Resume.pdf.
 *
 * If the override lists the posting's `keywords`, it also writes
 * keyword-report.json next to the PDF: which terms the résumé covers, and
 * which appear in the headline and summary (the part recruiters read first).
 * See docs/TAILORING.md for why.
 *
 * Needs Playwright with Chromium. If it isn't installed:
 *   npm i -g playwright && npx playwright install chromium
 */
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '/resume';
const CONTRACT = '/print/independent-contractor-gj3cva';
const PAGES = { print: '', full: '/full', plain: '/plain' };

function fail(message) {
    console.error(message);
    process.exit(1);
}

const args = process.argv.slice(2);
const options = { page: 'print', contract: false, out: undefined, override: undefined };
for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--out') options.out = args[++i];
    else if (arg === '--page') options.page = args[++i];
    else if (arg === '--contract') options.contract = true;
    else if (!options.override) options.override = arg;
    else fail(`Unexpected argument: ${arg}`);
}
if (!options.override) fail('Usage: npm run tailor -- <override.json> [--out <file.pdf>] [--page print|full|plain] [--contract]');
if (!(options.page in PAGES)) fail(`--page must be one of: ${Object.keys(PAGES).join(', ')}`);

const overrideFile = path.resolve(options.override);
if (!existsSync(overrideFile)) fail(`No override file at ${overrideFile}`);
const name = path.basename(overrideFile, path.extname(overrideFile));
const outFile = path.resolve(options.out ?? path.join(root, 'tailored', name, 'Christian Festa - Resume.pdf'));

// Playwright is resolved from wherever it's installed (project or global), so
// it doesn't need to be a dependency of the site.
let chromium;
try {
    ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
    try {
        ({ chromium } = createRequire(path.join(process.cwd(), 'noop.js'))('playwright'));
    } catch {
        fail('Playwright not found. Install it with: npm i -g playwright && npx playwright install chromium');
    }
}

// 1. Build the site with the tailored content into a temporary folder.
const buildDir = mkdtempSync(path.join(tmpdir(), 'resume-tailor-'));
const vite = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
const build = spawnSync(process.execPath, [vite, 'build', '--outDir', buildDir, '--emptyOutDir', '--logLevel', 'error'], {
    cwd: root,
    env: { ...process.env, RESUME_OVERRIDE: overrideFile },
    stdio: 'inherit',
});
if (build.status !== 0) {
    rmSync(buildDir, { recursive: true, force: true });
    fail('Build failed; no PDF was made.');
}

// 2. Serve it at /resume/ the way GitHub Pages does (unknown paths fall back to index.html).
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
    let file = path.join(buildDir, urlPath.startsWith(`${BASE}/`) ? urlPath.slice(BASE.length) : urlPath);
    if (!file.startsWith(buildDir) || !existsSync(file) || statSync(file).isDirectory()) file = path.join(buildDir, 'index.html');
    res.setHeader('Content-Type', types[path.extname(file)] ?? 'application/octet-stream');
    createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

// 3. Print the résumé page to PDF, the same as "Print / Save as PDF" in Chrome.
const route = `${options.contract ? CONTRACT : '/print'}${PAGES[options.page]}`;
const browser = await chromium.launch();
try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${port}${BASE}${route}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.dr-page, .pp-screen');
    await page.evaluate(() => document.fonts.ready);
    const fontLoaded = await page.evaluate(() => document.fonts.check('1em "Alfa Slab One"'));
    if (!fontLoaded) throw new Error('The display font (Alfa Slab One) did not load, so the PDF would not match. No PDF was saved.');
    mkdirSync(path.dirname(outFile), { recursive: true });
    await page.pdf({ path: outFile, printBackground: true, preferCSSPageSize: true });
    console.log(`Saved ${path.relative(process.cwd(), outFile)} (${route})`);

    const keywords = JSON.parse(readFileSync(overrideFile, 'utf-8')).keywords ?? [];
    if (keywords.length) {
        const { all, top } = await page.evaluate(() => ({
            all: document.body.innerText,
            top: [...document.querySelectorAll('.dr-band, .dr-summary, .pp-head-main, .pp-summary')]
                .map((element) => element.innerText).join('\n'),
        }));
        const has = (text, term) => text.toLowerCase().includes(term.toLowerCase());
        const rows = keywords.map((term) => ({ term, inResume: has(all, term), inTop: has(top, term) }));
        const covered = rows.filter((row) => row.inResume).length;
        const report = { route, covered, total: rows.length, inTop: rows.filter((row) => row.inTop).length, rows };
        writeFileSync(path.join(path.dirname(outFile), 'keyword-report.json'), `${JSON.stringify(report, null, 2)}\n`);
        console.log(`Keywords: ${covered}/${rows.length} in the résumé, ${report.inTop} in the headline and summary.`);
        for (const row of rows) console.log(`  ${row.inTop ? 'top ' : row.inResume ? 'body' : '--  '}  ${row.term}`);
    }
} finally {
    await browser.close();
    server.close();
    rmSync(buildDir, { recursive: true, force: true });
}
