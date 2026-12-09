// The 1v1 race in real browsers, against the REAL API + Durable Object (wrangler dev) and real builds of the three
// sites. Only the sign-in service is faked (it serves a test public key, and /me from the session cookie).
// See README.md in this folder. Run:  npm test  (or  node versus-e2e.mjs [screenshot-folder] )
import { chromium } from 'playwright-core';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

// This repo, and the API repo next to it (the Durable Object lives there; jose and wrangler come from its node_modules).
const REPO = fileURLToPath(new URL('../../', import.meta.url));
const API_REPO = fileURLToPath(new URL('../../../languages-api/', import.meta.url));
if (!existsSync(path.join(API_REPO, 'node_modules'))) {
  console.error(`Expected the API repo at ${API_REPO} with its dependencies installed (npm install there first).`);
  process.exit(1);
}
const { SignJWT, exportJWK, generateKeyPair } = await import(pathToFileURL(createRequire(path.join(API_REPO, 'package.json')).resolve('jose')).href);

const SITES = { es: 1, fr: 1, it: 1 }; // the languages this run builds
// the Spanish verb data and the app's own answer matching, to type correct answers like a player would
const esData = (await import(pathToFileURL(path.join(REPO, 'src/languages/es/index.js')).href)).default;
const { meanings } = await import(pathToFileURL(path.join(REPO, 'src/lib/text.js')).href);
const answerFor = verb => meanings(esData.verbs.find(v => v.verb === verb).english)[0];
const SHOTS = process.argv[2];
const PORTS = { api: 8798, auth: 8799, es: 9501, fr: 9502, it: 9503 };
const API = `http://localhost:${PORTS.api}`;
const AUTH = `http://localhost:${PORTS.auth}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const expect = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`  ${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : '  -> ' + detail}`); };

const { publicKey, privateKey } = await generateKeyPair('ES256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'test', alg: 'ES256', use: 'sig' };
const token = (sub, name) => new SignJWT({ use: 'session', name }).setProtectedHeader({ alg: 'ES256', kid: 'test' }).setSubject(sub).setIssuer(AUTH).setExpirationTime('2h').sign(privateKey);

// ---- fake auth: JWKS and /me (cookie in, user out), with CORS for credentialed requests
const authServer = http.createServer((q, r) => {
  const origin = q.headers.origin;
  const cors = origin ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true' } : {};
  if (q.url.startsWith('/.well-known/jwks.json')) { r.writeHead(200, { 'Content-Type': 'application/json' }); return r.end(JSON.stringify({ keys: [jwk] })); }
  if (q.url.startsWith('/me')) {
    const cookie = /(?:^|;\s*)session=([^;]+)/.exec(q.headers.cookie || '')?.[1];
    if (!cookie) { r.writeHead(401, cors); return r.end('{}'); }
    const p = JSON.parse(Buffer.from(cookie.split('.')[1], 'base64url').toString());
    r.writeHead(200, { ...cors, 'Content-Type': 'application/json' });
    return r.end(JSON.stringify({ user: { sub: p.sub, name: p.name } }));
  }
  r.writeHead(404); r.end();
}).listen(PORTS.auth);

// ---- build both sites against the local API/auth, and serve them
const out = mkdtempSync(path.join(os.tmpdir(), 'versus-e2e-'));
const sites = {};
for (const lang of Object.keys(SITES)) {
  const dir = path.join(out, lang);
  const b = spawnSync(process.execPath, [path.join(REPO, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', dir, '--emptyOutDir'], {
    cwd: REPO, encoding: 'utf8', env: { ...process.env, VITE_LANG: lang, VITE_API_URL: API, VITE_AUTH_URL: AUTH },
  });
  if (b.status !== 0) { console.log(b.stdout, b.stderr); process.exit(1); }
  sites[lang] = http.createServer((q, r) => {
    let p = new URL(q.url, 'http://x').pathname; if (p === '/') p = '/index.html';
    const f = path.join(dir, p);
    if (!existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
    r.end(readFileSync(f));
  }).listen(PORTS[lang]);
}

// ---- the real API under wrangler dev, with a throwaway database
const wranglerBin = path.join(API_REPO, 'node_modules/wrangler/bin/wrangler.js');
const persist = path.join(out, 'state');
let wrangler;
function cleanup() {
  if (wrangler?.pid) spawnSync('taskkill', ['/pid', String(wrangler.pid), '/T', '/F']);
  authServer.close(); Object.values(sites).forEach(s => s.close());
  try { rmSync(out, { recursive: true, force: true }); } catch {}
}
const m = spawnSync(process.execPath, [wranglerBin, 'd1', 'migrations', 'apply', 'languages', '--local', '--persist-to', persist], { cwd: API_REPO, encoding: 'utf8', input: 'y\n' });
if (m.status !== 0) { console.log(m.stdout, m.stderr); cleanup(); process.exit(1); }
let log = '';
wrangler = spawn(process.execPath, [wranglerBin, 'dev', '--port', String(PORTS.api), '--persist-to', persist, '--var', `AUTH_URL:${AUTH}`, '--var', 'ALLOWED_HOSTS:localhost'], { cwd: API_REPO, stdio: ['ignore', 'pipe', 'pipe'] });
wrangler.stdout.on('data', d => (log += d)); wrangler.stderr.on('data', d => (log += d));
let up = false;
for (let i = 0; i < 120 && !up; i++) { try { up = (await fetch(`${API}/health`)).ok; } catch {} if (!up) await sleep(500); }
if (!up) { console.log('API did not start', log); cleanup(); process.exit(1); }

// ---- browsers
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const SITE = lang => `http://localhost:${PORTS[lang]}`;
async function visitor(sub, name, { width = 900, lang = 'es', scheme = 'light', reducedMotion = 'no-preference' } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion });
  if (sub) await ctx.addCookies([{ name: 'session', value: await token(sub, name), url: 'http://localhost' }]);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: SITE(lang) });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  return { ctx, page, errors, sub, name, lang };
}
const open = async (v, search = '', lang = v.lang) => { await v.page.goto(`${SITE(lang)}/${search}`); await v.page.waitForSelector('#prompt'); await v.page.waitForTimeout(300); };
const text = (v, sel) => v.page.textContent(sel);
// Both players press Ready (the race starts when the second one does).
const readyUp = async (...vs) => {
  for (const v of vs) await v.page.waitForSelector('#readyBtn');
  for (const v of vs) await v.page.click('#readyBtn');
};
const shot = (v, name) => SHOTS && v.page.screenshot({ path: path.join(SHOTS, name) });

try {
  console.log('\nSigned out');
  {
    const v = await visitor(null);
    await open(v);
    expect('the 1v1 button is in the header', (await v.page.locator('#versusBtn').count()) === 1);
    await v.page.click('#versusBtn');
    await v.page.waitForSelector('dialog#versus[open]');
    const href = await v.page.getAttribute('#vsSignIn', 'href');
    expect('asks you to sign in, returning to this page', href.startsWith(`${AUTH}/login?return_to=${encodeURIComponent(SITE('es'))}`), href);
    expect('no create form for visitors', (await v.page.locator('#createMatch').count()) === 0);
    await v.page.click('dialog#versus .sb-head button'); await v.page.waitForTimeout(200);
    expect('Close closes it', (await v.page.locator('dialog#versus').count()) === 0);

    await open(v, '?match=ABC234');
    await v.page.waitForSelector('dialog#versus[open]');
    expect('an invite link opens the dialog by itself', (await text(v, '#vsMessage')).includes('to join this match'), await text(v, '#vsMessage'));
    expect('and the sign-in link keeps the invite', decodeURIComponent(await v.page.getAttribute('#vsSignIn', 'href')).includes('?match=ABC234'), await v.page.getAttribute('#vsSignIn', 'href'));

    await open(v, '?match=nope');
    expect('a junk code is ignored: no dialog', (await v.page.locator('dialog#versus').count()) === 0);
    expect('no page errors', v.errors.length === 0, v.errors.join('; '));
    await v.ctx.close();
  }

  console.log('\nCreating a match, and the waiting room');
  const host = await visitor('host-1', 'rob@private.example');
  await open(host);
  await host.page.click('#versusBtn');
  await host.page.click('#chooseHost');
  await host.page.waitForSelector('#createMatch');
  expect('the create form shows the rules', (await text(host, 'dialog#versus')).includes('5 answers ahead'));
  expect('Top 300 is the default', await host.page.isChecked('input[value="300"]'));
  await host.page.check('input[value="100"]');
  await shot(host, 'create.png');
  await host.page.click('#createMatch');
  await host.page.waitForSelector('#matchLink');
  const link = await host.page.inputValue('#matchLink');
  const code = /match=([A-Z0-9]{6})$/.exec(link)?.[1];
  expect('the invite link is this site with the match code', link === `${SITE('es')}/?match=${code}` && /^[A-HJKMNP-Z2-9]{6}$/.test(code), link);
  expect('the address bar now has the code too', host.page.url() === link, host.page.url());
  expect('says to wait for the opponent', (await text(host, 'dialog#versus')).includes('Waiting for your opponent'));
  await host.page.click('#copyLink'); await host.page.waitForTimeout(200);
  expect('Copy says Copied', (await text(host, '#copyLink')) === 'Copied');
  expect('and the clipboard has the link', (await host.page.evaluate(() => navigator.clipboard.readText())) === link);
  await shot(host, 'waiting.png');

  console.log('\nThe opponent joins');
  const guest = await visitor('guest-1', 'gus@private.example');
  await open(guest, `?match=${code}`);
  await host.page.waitForSelector('#readyBtn'); await guest.page.waitForSelector('#readyBtn');
  expect('both are shown, not ready, and nothing starts by itself', (await text(host, '#readyYou')) === 'Not ready' && (await text(host, '#readyThem')) === 'Not ready' && (await host.page.locator('#race').count()) === 0);
  await host.page.click('#readyBtn');
  await guest.page.waitForSelector('#readyThem.on');
  expect("the guest sees that the host is ready", (await text(guest, '#readyThem')) === 'Ready');
  await guest.page.click('#readyBtn');
  await guest.page.waitForSelector('#race');
  await host.page.waitForSelector('#race');
  expect('both are shown the countdown first', (await guest.page.locator('#raceCountdown').count()) + (await host.page.locator('#raceCountdown').count()) >= 1);
  await guest.page.waitForSelector('#raceAnswer'); await host.page.waitForSelector('#raceAnswer');
  const hostText = await text(host, '#race'), guestText = await text(guest, '#race');
  expect("the host sees Player 1 against Player 2", hostText.includes('Player 1') && hostText.includes('Player 2') && hostText.indexOf('Player 1') < hostText.indexOf('Player 2'), hostText);
  expect('the guest sees themselves first', guestText.indexOf('Player 2') < guestText.indexOf('Player 1'), guestText);
  expect("nobody's account name or email is shown to the other", !hostText.includes('gus@') && !guestText.includes('rob@') && !(await text(guest, 'dialog#versus')).includes('rob@private'), guestText);
  expect('the clock counts down from 0:30', /^0:(30|29|28)$/.test(await text(guest, '#raceClock')), await text(guest, '#raceClock'));
  await shot(guest, 'underway.png');

  console.log('\nOthers who open the link');
  {
    const third = await visitor('third-1', 'third');
    await open(third, `?match=${code}`);
    await third.page.waitForSelector('#vsMessage');
    expect('a third person is told the match is full', (await text(third, '#vsMessage')).includes('This match is full.'), await text(third, '#vsMessage'));
    await third.ctx.close();

    const lost = await visitor('host-1', 'rob@private.example');
    await open(lost, '?match=AAAAAA');
    await lost.page.waitForSelector('#vsMessage');
    expect('a code nobody created: "no such match"', (await text(lost, '#vsMessage')).includes('no such match'), await text(lost, '#vsMessage'));
    await lost.ctx.close();

    const sameTab = await host.ctx.newPage(); sameTab.setDefaultTimeout(8000);
    await sameTab.goto(link); await sameTab.waitForSelector('#race');
    await host.page.waitForFunction(() => document.querySelector('#vsMessage')?.textContent.includes('another tab'));
    expect('the host opening a second tab takes over; the first is told', (await text(host, '#vsMessage')).includes('another tab'), await text(host, '#vsMessage'));
    await sameTab.close();
  }

  console.log('\nLeaving and coming back');
  {
    // the host's first tab is closed-out; reload it and the match picks up where it is
    await host.page.reload(); await host.page.waitForSelector('#race');
    expect('reloading the page rejoins the match in progress', /^\d:\d\d$/.test(await text(host, '#raceClock')), await text(host, '#raceClock'));

    let native = 0; // the browser's own pop-ups: there must be none now, the question is our own modal
    guest.page.on('dialog', d => { native++; d.dismiss(); });
    await guest.page.click('dialog#versus .sb-head button'); await guest.page.waitForSelector('#confirm');
    expect('Leave during a race asks first, in a modal', (await text(guest, '#confirm')).includes('Leave the match?') && native === 0);
    expect('and "Stay" is the button that has the focus', await guest.page.evaluate(() => document.activeElement.id) === 'confirmNo');
    await guest.page.click('#confirmNo'); await guest.page.waitForTimeout(300);
    expect('Stay keeps you in the match', (await guest.page.locator('#confirm').count()) === 0 && (await guest.page.locator('dialog#versus[open]').count()) === 1);
    await guest.page.keyboard.press('Escape'); await guest.page.waitForSelector('#confirm');
    expect('Esc during a race asks too (and does not close the race)', (await guest.page.locator('dialog#versus[open]').count()) === 1);
    await guest.page.keyboard.press('Escape'); await guest.page.waitForTimeout(300);
    expect('Esc on the question answers "no"', (await guest.page.locator('#confirm').count()) === 0 && (await guest.page.locator('dialog#versus[open]').count()) === 1);
    await guest.page.click('dialog#versus .sb-head button'); await guest.page.waitForSelector('#confirm');
    await guest.page.click('#confirmYes'); await guest.page.waitForTimeout(300);
    expect('Leave leaves: the dialog closes and the address is clean', (await guest.page.locator('dialog#versus').count()) === 0 && !guest.page.url().includes('match='), guest.page.url());
    expect('no browser pop-up appeared at any point', native === 0, String(native));
    await host.page.waitForSelector('#raceResult');
    expect('no rematch is offered, and the result stays on screen after the room closes', (await host.page.locator('#rematch').count()) === 0 && (await host.page.locator('#raceBack').count()) === 1);
    expect('the opponent is told straight away and wins', (await text(host, '#raceHeadline')) === 'You won!' && (await text(host, '#raceDetail')).includes('left the match'), await text(host, '#raceDetail'));
  }

  console.log('\nA link for the wrong language');
  {
    const h2 = await visitor('host-2', 'h2');
    await open(h2); await h2.page.click('#versusBtn'); await h2.page.click('#chooseHost'); await h2.page.click('#createMatch'); await h2.page.waitForSelector('#matchLink');
    const code2 = /match=([A-Z0-9]{6})$/.exec(await h2.page.inputValue('#matchLink'))[1];
    const g2 = await visitor('guest-2', 'g2', { lang: 'fr' });
    await open(g2, `?match=${code2}`, 'fr');
    await g2.page.waitForSelector('#vsMessage');
    expect('the French site says this is a Spanish match', (await text(g2, '#vsMessage')).includes('This is a Spanish match'), await text(g2, '#vsMessage'));
    expect("with a link to the Spanish site's invite", (await g2.page.getAttribute('#vsMessage a', 'href')) === `https://es.robdev.uk/?match=${code2}`, await g2.page.getAttribute('#vsMessage a', 'href'));
    await shot(g2, 'wrong-language.png');
    // the wrong-site visitor did not take the guest seat: the right guest can still join
    const g3 = await visitor('guest-3', 'g3');
    await open(g3, `?match=${code2}`);
    await readyUp(h2, g3);
    await g3.page.waitForSelector('#race');
    expect('the seat was not taken, so the right guest can still join', true);
    expect('no page errors on any of these', [h2, g2, g3].every(v => v.errors.length === 0), [h2, g2, g3].flatMap(v => v.errors).join('; '));
    await Promise.all([h2.ctx.close(), g2.ctx.close(), g3.ctx.close()]);
  }

  console.log('\nShared names');
  {
    const named = await visitor('named-1', 'secret@private.example');
    await open(named);
    const put = await named.page.evaluate(async api => (await fetch(`${api}/me/profile`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ displayName: 'Hana', public: true }) })).status, API);
    await named.page.reload(); await named.page.waitForSelector('#prompt');
    await named.page.click('#versusBtn'); await named.page.click('#chooseHost'); await named.page.click('#createMatch'); await named.page.waitForSelector('#matchLink');
    const code3 = /match=([A-Z0-9]{6})$/.exec(await named.page.inputValue('#matchLink'))[1];
    const other = await visitor('other-1', 'other');
    await open(other, `?match=${code3}`);
    await readyUp(named, other);
    await other.page.waitForSelector('#race');
    const t = await text(other, '#race');
    expect('profile saved', put === 200, String(put));
    expect('a player who shared a scoreboard name shows as that name', t.includes('Hana') && t.includes('Player 2'), t);
    expect('and the account name or email never appears', !(await other.page.content()).includes('secret@private'), '');
    await Promise.all([named.ctx.close(), other.ctx.close()]);
  }

  console.log('\nJoin with a code');
  {
    const h = await visitor('code-h', 'code-h@private.example');
    await open(h); await h.page.click('#versusBtn'); await h.page.click('#chooseHost'); await h.page.click('#createMatch'); await h.page.waitForSelector('#matchLink');
    const code4 = /match=([A-Z0-9]{6})$/.exec(await h.page.inputValue('#matchLink'))[1];
    expect('the host sees the code to read out, not only the link', (await text(h, '#matchCode')) === code4, await text(h, '#matchCode'));
    const g = await visitor('code-g', 'code-g@private.example');
    await open(g); await g.page.click('#versusBtn'); await g.page.click('#chooseJoin');
    await g.page.waitForSelector('#joinCode');
    for (const [what, typed] of [['a malformed', 'nope'], ['a well-formed but unknown', 'ZZZZZZ']]) {
      await g.page.fill('#joinCode', typed); await g.page.click('#joinMatch');
      await g.page.waitForSelector('.vs-join .sb-error');
      expect(`${what} code says "Match not found" and keeps you on the same screen`,
        (await text(g, '.vs-join .sb-error')).startsWith('Match not found') && (await g.page.locator('#joinCode').count()) === 1
        && (await g.page.locator('#race, #vsMessage').count()) === 0 && !g.page.url().includes('match='), await text(g, '.vs-join .sb-error'));
    }
    expect('the error sits under the box, not squeezed beside the input',
      await g.page.evaluate(() => document.querySelector('.vs-join .sb-error').getBoundingClientRect().top >= document.querySelector('#joinCode').getBoundingClientRect().bottom));
    await shot(g, 'join-error.png');
    await g.page.fill('#joinCode', ` ${code4.toLowerCase()} `); await g.page.click('#joinMatch');
    await readyUp(g, h);
    await Promise.all([g.page.waitForSelector('#race'), h.page.waitForSelector('#race')]);
    // (reaching #race on both pages above is the proof that typing the code, in any case, joined the match)
    expect('the address bar follows, so a refresh rejoins', g.page.url().endsWith(`?match=${code4}`), g.page.url());
    await Promise.all([h.ctx.close(), g.ctx.close()]);
  }

  // ------------------------------------------------------------ the race itself
  // Two players in a fresh match, both at the answer box. The host first answers a card on the main page, so that
  // page is in its "answered" state (its Enter key handler must not swallow Enter inside the dialog).
  async function startRace(tag, { hostOptions = {}, guestOptions = {} } = {}) {
    const h = await visitor(`${tag}-h`, `${tag}@private.example`, hostOptions);
    await open(h);
    await h.page.fill('#answer', 'whatever'); await h.page.keyboard.press('Enter'); await h.page.waitForSelector('#result');
    await h.page.click('#versusBtn'); await h.page.click('#chooseHost'); await h.page.click('#createMatch'); await h.page.waitForSelector('#matchLink');
    const c = /match=([A-Z0-9]{6})$/.exec(await h.page.inputValue('#matchLink'))[1];
    const g = await visitor(`${tag}-g`, `${tag}-g@private.example`, guestOptions);
    await open(g, `?match=${c}`);
    await readyUp(h, g);
    await Promise.all([h.page.waitForSelector('#raceAnswer'), g.page.waitForSelector('#raceAnswer')]);
    return { h, g, code: c };
  }
  // Types the right (or a wrong) answer for the card on screen and presses Enter; returns the verb.
  async function play(v, right = true) {
    await v.page.waitForSelector('#raceAnswer:not([disabled])');
    const verb = await text(v, '#raceVerb');
    await v.page.fill('#raceAnswer', right ? answerFor(verb) : 'zzzz');
    await v.page.keyboard.press('Enter');
    return verb;
  }
  const marker = async v => ({ tug: Number(await v.page.getAttribute('#tugMarker', 'data-tug')), left: parseFloat(await v.page.evaluate(() => document.querySelector('#tugMarker').style.left)) });
  const GAP = 700; // a little over the 600 ms the app waits between answers

  console.log('\nThe race: a win by 5 ahead');
  {
    const { h, g } = await startRace('r1');
    expect('(setup) the page behind the dialog is in its "answered" state, so its Enter handler is live', (await h.page.locator('#result').count()) === 1);
    expect('the 3-2-1 was shown first, and the question has a verb', (await text(h, '#raceVerb')).length > 0);
    expect('it asks in the language and expects English', (await text(h, '#race .tag')).includes('Spanish → English'), await text(h, '#race .tag'));
    expect('the cursor is in the answer box', await h.page.evaluate(() => document.activeElement.id) === 'raceAnswer');
    expect('the bar starts at a draw, in the middle', JSON.stringify(await marker(h)) === JSON.stringify({ tug: 0, left: 50 }) && (await text(h, '#raceLead')) === 'Drawing');
    await shot(h, 'race-start.png');

    // a wrong answer costs nothing, and the next card is there at once
    const first = await text(g, '#raceVerb');
    await play(g, false);
    await g.page.waitForFunction(old => document.querySelector('#raceVerb').textContent !== old, first);
    expect('a wrong answer moves straight on to the next card', (await text(g, '#raceVerb')) !== first);
    expect('and shows what the right answer was', (await text(g, '#raceLast')).includes(`✗ ${first} = `), await text(g, '#raceLast'));
    expect('no points for it, for either side', (await text(g, '#raceScore')) === '0' && (await text(h, '#raceTheirScore')) === '0');

    // Enter on an empty box skips the card, like "I don't know"
    await g.page.waitForTimeout(GAP);
    const second = await text(g, '#raceVerb');
    await g.page.fill('#raceAnswer', '');
    await g.page.keyboard.press('Enter');
    await g.page.waitForFunction(old => document.querySelector('#raceVerb').textContent !== old, second);
    expect('Enter on an empty box skips to the next card', (await text(g, '#raceLast')).includes(`✗ ${second} = `), await text(g, '#raceLast'));

    // the host answers 5 right
    const seen = [];
    for (let i = 1; i <= 5; i++) {
      await h.page.waitForTimeout(GAP);
      seen.push(await play(h));
      if (i < 5) {
        await h.page.waitForFunction(n => document.querySelector('#raceScore').textContent === String(n), i);
        const m = await marker(h);
        expect(`${i} ahead: the marker is at +${i} and has moved left (toward you)`, m.tug === i && m.left === 50 - i * 10, JSON.stringify(m));
        if (i === 1) {
          expect('the host is told "You are 1 ahead"', (await text(h, '#raceLead')) === 'You are 1 ahead');
          await g.page.waitForFunction(() => document.querySelector('#raceLead').textContent === 'You are 1 behind');
          const mg = await marker(g);
          expect('the guest sees it from their side: behind, marker moved right', mg.tug === -1 && mg.left === 60, JSON.stringify(mg));
        }
        if (i === 3) {
          expect('during the race the corner button still says Leave', (await text(h, 'dialog#versus .sb-head button')) === 'Leave', await text(h, 'dialog#versus .sb-head button'));
          await g.page.mouse.click(5, 5); await g.page.waitForTimeout(300); // the backdrop: nothing may happen mid-race
          expect('a click outside the dialog does not leave a race', (await g.page.locator('dialog#versus[open]').count()) === 1);
          await shot(h, 'race-plus3.png'); await shot(g, 'race-minus3.png');
        }
      }
    }
    await h.page.waitForSelector('#raceResult'); await g.page.waitForSelector('#raceResult');
    expect('the host won, and is told why', (await text(h, '#raceHeadline')) === 'You won!' && (await text(h, '#raceDetail')).includes('5 answers ahead of'), await text(h, '#raceDetail'));
    expect('the guest lost, and is told why', (await text(g, '#raceHeadline')) === 'You lost' && (await text(g, '#raceDetail')).includes('got 5 answers ahead of you'), await text(g, '#raceDetail'));
    expect('the bar ends at the host\'s goal', (await marker(h)).left === 0 && (await marker(g)).left === 100);
    expect('the question is gone', (await h.page.locator('#raceAnswer').count()) === 0);
    const corner = async v => ({ label: await v.page.textContent('dialog#versus .sb-head button'), aria: await v.page.getAttribute('dialog#versus .sb-head button', 'aria-label') });
    expect('once the match is over the corner button is a cross (not "Leave")', JSON.stringify(await corner(h)) === JSON.stringify({ label: '✕', aria: 'Close' }) && (await corner(g)).label === '✕', JSON.stringify(await corner(h)));
    expect('the result offers a Rematch where Ready was', (await text(h, '#rematch')) === 'Rematch' && (await text(g, '#rematch')) === 'Rematch');
    await shot(h, 'result-win.png'); await shot(g, 'result-lose.png');
    await g.page.mouse.click(5, 5); await g.page.waitForTimeout(300);
    expect('once it is over, a click outside closes the dialog without asking', (await g.page.locator('#confirm').count()) === 0 && (await g.page.locator('dialog#versus').count()) === 0);
    await h.page.click('#raceBack'); await h.page.waitForTimeout(300);
    expect('"Back to practice" closes it without asking (the match is over)', (await h.page.locator('#confirm').count()) === 0 && (await h.page.locator('dialog#versus').count()) === 0);
    expect('no page errors', h.errors.length === 0 && g.errors.length === 0, [...h.errors, ...g.errors].join('; '));
    await Promise.all([h.ctx.close(), g.ctx.close()]);
  }

  console.log('\nThe race: reloading in the middle');
  {
    const { h, g } = await startRace('r2');
    const verbs = [];
    for (let i = 0; i < 2; i++) { await h.page.waitForTimeout(GAP); verbs.push(await play(h)); await h.page.waitForFunction(n => document.querySelector('#raceScore').textContent === String(n), i + 1); }
    const third = await text(h, '#raceVerb');
    await h.page.reload(); await h.page.waitForSelector('#raceVerb');
    expect('after a reload you are on the same card, with the same score', (await text(h, '#raceVerb')) === third && (await text(h, '#raceScore')) === '2', `${await text(h, '#raceVerb')} vs ${third}`);
    expect('and the other side still sees you 2 ahead', (await text(g, '#raceLead')) === 'You are 2 behind');
    await h.page.waitForTimeout(GAP);
    await play(h);
    await h.page.waitForFunction(() => document.querySelector('#raceScore').textContent === '3', null, { timeout: 5000 });
    expect('you can carry on answering after the reload (the score reached 3)', (await text(h, '#raceScore')) === '3');
    await Promise.all([h.ctx.close(), g.ctx.close()]);
  }

  console.log('\nThe race: a win on time, and sudden death (run side by side, about 35 seconds)');
  await Promise.all([
    (async () => {
      const { h, g } = await startRace('r3');
      await h.page.waitForTimeout(GAP); await play(h);
      await g.page.waitForTimeout(GAP); await play(g, false);
      await h.page.waitForSelector('#raceResult', { timeout: 40000 }); await g.page.waitForSelector('#raceResult', { timeout: 5000 });
      expect('time: the one ahead wins, 1 to 0', (await text(h, '#raceHeadline')) === 'You won!' && (await text(h, '#raceDetail')).includes('when time ran out, 1 to 0'), await text(h, '#raceDetail'));
      expect('time: the other loses and is told who was ahead', (await text(g, '#raceHeadline')) === 'You lost' && (await text(g, '#raceDetail')).includes('was ahead when time ran out, 1 to 0'), await text(g, '#raceDetail'));
      expect('the clock says Finished', (await text(h, '#raceClock')) === 'Finished');
      await Promise.all([h.ctx.close(), g.ctx.close()]);
    })(),
    (async () => {
      const { h, g } = await startRace('r4');
      await h.page.waitForTimeout(GAP); await play(h);
      await g.page.waitForTimeout(GAP); await play(g);
      await Promise.all([h.page.waitForSelector('#raceSudden', { timeout: 40000 }), g.page.waitForSelector('#raceSudden', { timeout: 40000 })]);
      expect('drawing at 30 seconds: both are told sudden death', (await text(h, '#raceClock')) === 'Sudden death' && (await text(g, '#raceSudden')).includes('next correct answer wins'));
      await shot(h, 'race-sudden.png');
      await h.page.waitForTimeout(GAP); await play(h, false); // a wrong answer: the match goes on
      await h.page.waitForTimeout(GAP);
      expect('a wrong answer in sudden death does not end it', (await h.page.locator('#raceResult').count()) === 0);
      await g.page.waitForTimeout(300); await play(g);
      await Promise.all([h.page.waitForSelector('#raceResult'), g.page.waitForSelector('#raceResult')]);
      expect('sudden death: the first correct answer wins', (await text(g, '#raceHeadline')) === 'You won!' && (await text(g, '#raceDetail')).includes('first correct answer in sudden death'), await text(g, '#raceDetail'));
      expect('and the other player lost', (await text(h, '#raceHeadline')) === 'You lost');
      await Promise.all([h.ctx.close(), g.ctx.close()]);
    })(),
  ]);

  console.log('\nThe race: looks and accessibility');
  {
    const { h, g } = await startRace('r5', { hostOptions: { scheme: 'dark', reducedMotion: 'reduce' }, guestOptions: { width: 380 } });
    for (let i = 0; i < 2; i++) { await h.page.waitForTimeout(GAP); await play(h); await h.page.waitForFunction(n => document.querySelector('#raceScore').textContent === String(n), i + 1); }
    await g.page.waitForFunction(() => document.querySelector('#raceLead').textContent === 'You are 2 behind');
    expect('the bar is described in words for screen readers', (await h.page.getAttribute('#raceTug', 'aria-label')) === 'You are 2 ahead' && (await h.page.getAttribute('#raceLead', 'aria-live')) === 'polite');
    expect('with reduced motion the marker does not slide', (await h.page.evaluate(() => getComputedStyle(document.querySelector('#tugMarker')).transitionDuration)) === '0s');
    expect('on a phone the race fits without sideways scrolling', !(await g.page.evaluate(() => { const d = document.querySelector('dialog#versus'); return d.scrollWidth > d.clientWidth || document.documentElement.scrollWidth > document.documentElement.clientWidth; })));
    await shot(h, 'race-dark.png'); await shot(g, 'race-phone.png');
    await Promise.all([h.ctx.close(), g.ctx.close()]);
  }

  console.log('\nOn a phone');
  {
    const phone = await visitor('phone-1', 'a.long.account.name@example.com', { width: 380 });
    await open(phone);
    const overflow = await phone.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect('the header (1v1, Scoreboard, name, Sign out) fits without sideways scrolling', !overflow);
    await shot(phone, 'phone-header.png');
    await phone.page.click('#versusBtn'); await phone.page.click('#chooseHost'); await phone.page.waitForSelector('#createMatch');
    const dlg = await phone.page.evaluate(() => { const d = document.querySelector('dialog#versus'); return d.scrollWidth > d.clientWidth; });
    expect('the create dialog fits too', !dlg);
    await shot(phone, 'phone-create.png');
    const signOutVisible = await phone.page.evaluate(() => { const b = document.querySelector('#signoutForm button').getBoundingClientRect(); return b.left >= 0 && b.right <= window.innerWidth; });
    expect('Sign out is on the screen', signOutVisible);
    await phone.ctx.close();

    for (const lang of ['fr', 'it']) {
      const p = await visitor('phone-' + lang, 'a.long.account.name@example.com', { width: 380, lang });
      await open(p, '', lang);
      const bad = await p.page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      const so = await p.page.evaluate(() => { const b = document.querySelector('#signoutForm button').getBoundingClientRect(); return b.left >= 0 && b.right <= window.innerWidth; });
      expect(`${lang} site on a phone: no sideways scrolling and Sign out visible`, !bad && so, `overflow ${bad}, signout ${so}`);
      await shot(p, `phone-header-${lang}.png`);
      await p.ctx.close();
    }
  }

  console.log('\nQuestions are modals, not browser pop-ups');
  {
    const v = await visitor(null);
    let native = 0; v.page.on('dialog', d => { native++; d.dismiss(); });
    await open(v);
    await v.page.fill('#answer', 'zzz qqq'); await v.page.click('#submit'); await v.page.waitForSelector('#result');
    await v.page.click('#reset'); await v.page.waitForSelector('#confirm');
    expect('Reset progress asks in a modal', (await text(v, '#confirm')).includes('Reset all learning progress?') && native === 0);
    expect('with a red Reset button, and Cancel focused', (await v.page.getAttribute('#confirmYes', 'class')) === 'danger' && await v.page.evaluate(() => document.activeElement.id) === 'confirmNo');
    await v.page.keyboard.press('Enter'); await v.page.waitForTimeout(300);
    expect('Enter on the question means Cancel, so nothing is reset (and the page behind did not move on)', (await v.page.locator('#confirm').count()) === 0 && (await v.page.locator('#result').count()) === 1);
    await v.page.click('#reset'); await v.page.waitForSelector('#confirm'); await shot(v, 'confirm.png');
    await v.page.click('#confirmYes'); await v.page.waitForTimeout(300);
    expect('Reset resets: the answered card is gone', (await v.page.locator('#result').count()) === 0);
    expect('and no browser pop-up appeared', native === 0, String(native));
    await v.ctx.close();

    // Signing in with progress made on this device asks whether to add it to the account.
    const imp = await visitor('import-1', 'imp');
    await imp.ctx.addInitScript(([key, value]) => localStorage.setItem(key, value),
      [esData.storageKey, JSON.stringify({ settings: {}, piles: { [esData.verbs[0].verb]: 'always', [esData.verbs[1].verb]: 'dont' }, points: 100, owner: null })]);
    imp.page.on('dialog', d => d.dismiss());
    await imp.page.goto(`${SITE('es')}/`);
    await imp.page.waitForSelector('#confirm');
    const q = await imp.page.evaluate(() => ({
      title: document.querySelector('#confirm .confirm-title')?.textContent,
      items: [...document.querySelectorAll('#confirm .confirm-items li')].map(li => li.textContent),
      note: document.querySelector('#confirm .confirm-note')?.textContent,
      buttons: [...document.querySelectorAll('#confirm button')].map(b => b.textContent),
    }));
    expect('the import question has a title, a list of what would be added, a note, and two clear buttons',
      q.title === "Add this device's progress to your account?" && q.items.join('|') === '2 verbs you sorted|100 points' && q.note?.startsWith('If you discard it') && q.buttons.join('|') === 'Discard it|Add to my account', JSON.stringify(q));
    await imp.page.keyboard.press('Escape'); await imp.page.waitForTimeout(300);
    expect('Esc does not answer it: discarding needs a clear choice', (await imp.page.locator('#confirm').count()) === 1);
    await shot(imp, 'confirm-import.png');
    await imp.page.click('#confirmYes'); await imp.page.waitForTimeout(500);
    expect('adding it closes the question', (await imp.page.locator('#confirm').count()) === 0);
    await imp.ctx.close();
  }

  console.log('\nAnswer reports ("Count as correct")');
  {
    // Signed out: the button still credits the answer locally, but nothing is sent and no thanks is shown.
    const out = await visitor(null);
    const sent = [];
    out.page.on('request', r => { if (r.url().includes('/reports')) sent.push(r.url()); });
    await open(out);
    await out.page.fill('#answer', 'zzz qqq'); await out.page.click('#submit');
    await out.page.waitForSelector('#override'); await out.page.click('#override'); await out.page.waitForTimeout(500);
    expect('signed out: the answer is counted but no report is sent', (await out.page.locator('#override').count()) === 0 && sent.length === 0 && (await out.page.locator('#reported').count()) === 0, sent.join());
    await out.ctx.close();

    // A streak survives a wrong answer that is then counted as correct (it used to restart at 1).
    const streaker = await visitor(null);
    await open(streaker);
    for (let i = 0; i < 2; i++) {
      await streaker.page.fill('#answer', answerFor(await text(streaker, '#prompt'))); await streaker.page.click('#submit');
      await streaker.page.waitForSelector('#next'); await streaker.page.click('#next');
      await streaker.page.waitForSelector('#answer:not([disabled])');
    }
    expect('(setup) two right answers make a streak of 2', (await text(streaker, '#sStreak')) === '2', await text(streaker, '#sStreak'));
    await streaker.page.fill('#answer', 'zzz qqq'); await streaker.page.click('#submit');
    await streaker.page.waitForSelector('#override');
    expect('a wrong answer ends the streak', (await text(streaker, '#sStreak')) === '0', await text(streaker, '#sStreak'));
    await streaker.page.click('#override');
    await streaker.page.waitForFunction(() => document.querySelector('#sStreak').textContent !== '0');
    expect('counting it as correct continues the streak: 3, not 1', (await text(streaker, '#sStreak')) === '3', await text(streaker, '#sStreak'));
    await streaker.ctx.close();

    // Signed in: the same button also sends a report, and says thanks.
    const reporter = await visitor('reporter-1', 'rep');
    await open(reporter);
    const card = await text(reporter, '#prompt');
    await reporter.page.fill('#answer', '  ZZZ   Qqq '); await reporter.page.click('#submit');
    await reporter.page.waitForSelector('#override');
    const [response] = await Promise.all([
      reporter.page.waitForResponse(r => r.url().includes('/reports')),
      reporter.page.click('#override'),
    ]);
    expect('signed in: the report is accepted by the real API', response.status() === 200 && (await response.json()).ok === true, String(response.status()));
    await reporter.page.waitForSelector('#reported');
    expect('and the player is thanked, with the answer counted', (await text(reporter, '#reported')).includes('Thanks') && (await reporter.page.locator('#override').count()) === 0);
    const rows = spawnSync(process.execPath, [wranglerBin, 'd1', 'execute', 'languages', '--local', '--persist-to', persist, '--json', '--command',
      "SELECT user_sub, lang, verb, mode, dir, typed, status FROM answer_reports"], { cwd: API_REPO, encoding: 'utf8' });
    const stored = rows.status === 0 ? JSON.parse(rows.stdout)[0].results : [];
    expect('one report is stored, for this player, cleaned up, waiting for review',
      stored.length === 1 && stored[0].user_sub === 'reporter-1' && stored[0].lang === 'es' && stored[0].mode === 'meaning' && stored[0].dir === 'fr-en' && stored[0].typed === 'zzz qqq' && stored[0].status === 'new',
      JSON.stringify(stored) + ' (card: ' + card + ')');
    const placed = await reporter.page.evaluate(() => {
      const note = document.querySelector('#reported').getBoundingClientRect();
      const buttons = document.querySelector('#actions2').getBoundingClientRect();
      return { below: note.top >= buttons.bottom, own: !document.querySelector('#actions2').contains(document.querySelector('#reported')) };
    });
    expect('the thanks sits on its own line below the buttons, not inside them', placed.below && placed.own, JSON.stringify(placed));
    await shot(reporter, 'reported.png');
    expect('no page errors', reporter.errors.length === 0, reporter.errors.join('; '));
    await reporter.ctx.close();
  }

  expect('the host saw no page errors', host.errors.length === 0, host.errors.join('; '));
  expect('the guest saw no page errors', guest.errors.length === 0, guest.errors.join('; '));
} catch (err) {
  fail++; console.log('\nSTOPPED EARLY:', err.message);
  if (SHOTS) for (const v of [host, guest]) await v?.page.screenshot({ path: path.join(SHOTS, 'failure.png') }).catch(() => {});
} finally {
  await browser.close(); cleanup();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
