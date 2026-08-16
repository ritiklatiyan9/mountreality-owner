import { chromium } from 'playwright';
import fs from 'fs';

const TOKEN = (process.env.OWNER_TOKEN || '').trim();
if (!TOKEN) { console.error('Set OWNER_TOKEN to a valid owner JWT.'); process.exit(1); }
const BASE = 'http://localhost:5174';
const OUT = './_shots';
fs.mkdirSync(OUT, { recursive: true });

const PAGES = [
  ['login', '/login', false],
  ['dashboard', '/', true],
  ['companies', '/companies', true],
  ['register', '/register', true],
  ['kyc', '/kyc', true],
  ['billing', '/billing', true],
  ['plans', '/plans', true],
  ['payments', '/payments', true],
  ['usage', '/usage', true],
  ['support', '/support', true],
  ['analytics', '/analytics', true],
  ['reports', '/reports', true],
  ['security', '/security', true],
  ['settings', '/settings', true],
  ['integrations', '/integrations', true],
  ['announcements', '/announcements', true],
  ['flags', '/flags', true],
  ['data', '/data', true],
  ['health', '/health', true],
  ['company-detail', '/companies/6', true],
  ['audit', '/audit', true],
  ['team', '/team', true],
  ['document-imprest', '/document-imprest', true],
];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });

// Collect console errors and failed requests per page.
const problems = [];
let current = 'startup';
ctx.on('console', (m) => {
  if (m.type() === 'error') problems.push(`[${current}] console: ${m.text().slice(0, 160)}`);
});
ctx.on('requestfailed', (r) => {
  problems.push(`[${current}] request failed: ${r.url().slice(0, 110)} — ${r.failure()?.errorText}`);
});

// Seed the token before ANY page script runs, on every navigation. Setting it after
// load races with client.js, which clears the token and reloads on a 401 — one failed
// request then cascaded into every later page rendering the login screen instead.
await ctx.addInitScript((t) => {
  try { window.localStorage.setItem('ownerToken', t); } catch { /* pre-navigation */ }
}, TOKEN);

const page = await ctx.newPage();

for (const [name, path, needsAuth] of PAGES) {
  current = name;
  // The init script re-seeds the token on every navigation; the login page clears it.
  if (!needsAuth) await page.evaluate(() => localStorage.removeItem('ownerToken')).catch(() => {});

  await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1200);

  // Does the page have real content, or did it render an empty shell?
  const info = await page.evaluate(() => ({
    text: document.body.innerText.trim().length,
    h2: document.querySelector('h2')?.innerText || document.querySelector('h1')?.innerText || '',
    skeletons: document.querySelectorAll('[class*="animate-pulse"]').length,
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }));

  if (info.scrollW > info.clientW + 2) {
    problems.push(`[${name}] horizontal overflow: ${info.scrollW}px in ${info.clientW}px viewport`);
  }
  if (info.text < 120) problems.push(`[${name}] page looks empty (${info.text} chars of text)`);
  if (info.skeletons > 0) problems.push(`[${name}] ${info.skeletons} skeleton(s) still showing after load`);

  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  console.log(`${name.padEnd(18)} title="${info.h2}" text=${info.text} skeletons=${info.skeletons}`);
}

await browser.close();

console.log('\n=== PROBLEMS ===');
if (problems.length === 0) console.log('none detected');
else problems.forEach((p) => console.log(' ', p));
