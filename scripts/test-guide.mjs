// Walks through every chapter of the guide in a real browser, forward and also one step back from
// everywhere, and fails when a step doesn't find what it lights up or presses. Needs no server:
// the guide runs on made-up data (src/lib/practice). Run it after changing a page or the guide:
//   npm run test:guide                       (needs Playwright with Chromium on this computer)
//   SHOTS=/tmp/shots npm run test:guide      also saves a picture of every step
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const MEMBER = ['inventory.move', 'inventory.adjust'];
const ALL = [...MEMBER, 'inventory.edit_all', 'inventory.pack', 'inventory.manage', 'users.approve', 'users.edit_membership', 'users.grant_permissions'];
const CHAPTERS = (process.env.CHAPTERS ?? 'welcome,find,take,keep,pack,event,home,build,manage,site').split(',');
const FOR_MEMBERS = ['welcome', 'find', 'take', 'keep', 'pack', 'event', 'home', 'site'];
const RUNS = [
  { name: 'computer', viewport: { width: 1280, height: 800 }, can: ALL, chapters: CHAPTERS },
  { name: 'phone', viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true, can: ALL, chapters: CHAPTERS },
  { name: 'phone-member', viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, can: MEMBER, chapters: CHAPTERS.filter((c) => FOR_MEMBERS.includes(c)) },
];
const shots = process.env.SHOTS;

const server = await preview({ preview: { port: Number(process.env.PORT ?? 4179) } });
const site = server.resolvedUrls.local[0];
const browser = await chromium.launch();
let problems = 0;
const complain = (where, what) => { problems++; console.error(`✗ ${where}: ${what}`); };

async function walk({ name, can, chapters: _, ...device }, chapter) {
  const context = await browser.newContext({ deviceScaleFactor: shots ? 2 : 1, ...device, locale: 'he-IL', reducedMotion: 'reduce' });
  const page = await context.newPage();
  let where = `${name}/${chapter}`;
  page.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('guide:')) complain(where, m.text()); });
  page.on('pageerror', (e) => complain(where, e.message));
  page.on('request', (r) => { if (!/^(data|blob):/.test(r.url()) && !r.url().startsWith(site)) complain(where, `asked the network for ${r.url()}`); });
  const start = JSON.stringify({ chapter, permissions: can });
  await page.route('**/practice-test', (route) => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"><script>addEventListener('message', (e) => { window.news = e.data.teamlayPractice; })</script>
      <iframe name='teamlay-practice:${start}' src="${site}?practice" style="border:0;width:100vw;height:100vh;display:block"></iframe>`,
  }));
  await page.goto(`${site}practice-test`);
  const frame = page.frameLocator('iframe');
  const title = frame.locator('.tour-card h2');
  const at = () => frame.locator('.tour-bar .on').count();
  const until = async (n) => { for (let i = 0; i < 200 && await at() !== n; i++) await page.waitForTimeout(30); if (await at() !== n) throw new Error(`${where}: at step ${await at()} and not ${n}`); await page.waitForTimeout(130); };
  await title.waitFor({ timeout: 10_000 });
  const count = await frame.locator('.tour-bar i').count();
  for (let n = 1; n <= count; n++) {
    await until(n);
    where = `${name}/${chapter} ${n} "${await title.textContent()}"`;
    if (shots) { await page.waitForTimeout(1600); await page.screenshot({ path: `${shots}/${name}/${chapter}-${String(n).padStart(2, '0')}.png` }); }
    const card = await frame.locator('.tour-card').boundingBox();
    if (card.y < 0 || card.y + card.height > device.viewport.height) complain(where, `the card is outside the screen: ${Math.round(card.y)} to ${Math.round(card.y + card.height)}`);
    const error = frame.locator('.error');
    if (await error.count()) complain(where, `the page shows an error: ${await error.first().textContent()}`);
    if (n > 1 && name !== 'phone-member' && !shots) {   // back and forth
      await frame.getByRole('button', { name: 'הקודם' }).click(); await until(n - 1);
      await frame.getByRole('button', { name: 'הבא' }).click(); await until(n);
    }
    const spot = frame.locator('.tour-spot.press');   // press the lit thing where there is one, as a person would
    if (n < count && await spot.count()) await spot.click({ position: { x: 8, y: 8 }, force: true });
    else await frame.locator('.tour-card .primary').click();
  }
  await page.waitForFunction(() => window.news === 'finish', null, { timeout: 5000 }).catch(() => complain(where, 'did not finish'));
  console.log(`  ${name}/${chapter}: ${count} steps`);
  await context.close();
}

// several at once: most of the time is spent waiting for the guide's own pace
const jobs = RUNS.flatMap((run) => run.chapters.map((chapter) => [run, chapter]));
if (shots) for (const { name } of RUNS) mkdirSync(`${shots}/${name}`, { recursive: true });
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    await walk(...job).catch((e) => complain(`${job[0].name}/${job[1]}`, `stopped. ${e.message.split('\n')[0]}`));
  }
}));
await browser.close();
await server.close();
console.log(problems ? `${problems} problems` : 'the guide is fine');
process.exit(problems ? 1 : 0);
