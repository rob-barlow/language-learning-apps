// Review players' reports of wrongly marked answers (decision 0008, spec answer-feedback.md).
//
//   node review.mjs list           [--local | --remote]
//   node review.mjs accept 12 15   [--local | --remote]   adds them to src/languages/<code>/extra-answers.js
//   node review.mjs reject 13      [--local | --remote]
//
// --remote is the real database (run it yourself: wrangler needs your Cloudflare login); --local is the dev database
// (add --persist-to <folder> to point at another one). Numbers are the #ids that `list` prints.
// It uses the sibling API repo's wrangler to reach the database, and writes the extra-answers files in this repo.

import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { addExtra, formatList, groupReports, planDecision, renderExtras } from './review-lib.mjs';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const API_REPO = fileURLToPath(new URL('../../../languages-api/', import.meta.url));
const wranglerBin = path.join(API_REPO, 'node_modules/wrangler/bin/wrangler.js');
const LANGS = ['fr', 'it', 'es'];

const args = process.argv.slice(2);
const flag = name => args.includes(name);
const persistTo = flag('--persist-to') ? args[args.indexOf('--persist-to') + 1] : null;
const positional = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--persist-to');
const [command, ...rest] = positional;

function stop(message) {
  console.error(message);
  process.exit(1);
}
if (!['list', 'accept', 'reject'].includes(command) || flag('--local') === flag('--remote')) {
  stop('Usage: node review.mjs list|accept <#...>|reject <#...>  --local|--remote   (say which database, on purpose)');
}
if (!existsSync(wranglerBin)) stop(`Expected the API repo at ${API_REPO} with its dependencies installed (npm install there).`);
const ids = rest.map(Number);
if (command !== 'list' && (ids.length === 0 || ids.some(n => !Number.isInteger(n) || n < 1))) stop(`${command} needs one or more report numbers from the list.`);

// Runs SQL against the database through wrangler. -> the rows of the (last) statement.
function sql(statement) {
  const where = flag('--remote') ? ['--remote'] : ['--local', ...(persistTo ? ['--persist-to', path.resolve(persistTo)] : [])];
  const run = spawnSync(process.execPath, [wranglerBin, 'd1', 'execute', 'languages', ...where, '--json', '--command', statement], { cwd: API_REPO, encoding: 'utf8' });
  if (run.status !== 0) stop(`wrangler could not run the query:\n${run.stdout}${run.stderr}`);
  return JSON.parse(run.stdout)[0].results;
}

const languages = {};
for (const code of LANGS) languages[code] = (await import(pathToFileURL(path.join(REPO, `src/languages/${code}/index.js`)).href)).default;

const rows = sql("SELECT id, user_sub, lang, deck, verb, mode, dir, tense, person, typed, status FROM answer_reports WHERE status IN ('new', 'rejected') ORDER BY id");
const groups = groupReports(rows);

if (command === 'list') {
  console.log(formatList(groups, languages));
  process.exit(0);
}

const plan = planDecision(command, ids, groups, languages);
if (plan.problems.length) stop(`Nothing was changed.\n${plan.problems.join('\n')}`);

// Write the files first: if marking fails afterwards, running the command again finds the answers already there.
const changed = new Set();
for (const { lang, key, typed } of plan.additions) {
  const file = path.join(REPO, `src/languages/${lang}/extra-answers.js`);
  languages[lang] = { ...languages[lang], extraAnswers: addExtra(languages[lang].extraAnswers, key, typed) };
  changed.add(lang);
  console.log(`  ${lang}: ${key} += "${typed}"`);
}
for (const lang of changed) writeFileSync(path.join(REPO, `src/languages/${lang}/extra-answers.js`), renderExtras(languages[lang].extraAnswers));
for (const note of plan.notes) console.log(`  ${note}`);

const status = command === 'accept' ? 'accepted' : 'rejected';
sql(`UPDATE answer_reports SET status = '${status}' WHERE status = 'new' AND id IN (${plan.markIds.join(',')})`);
console.log(`Marked ${plan.markIds.length} report${plan.markIds.length === 1 ? '' : 's'} ${status}.`);
if (changed.size) console.log(`Changed: ${[...changed].map(l => `src/languages/${l}/extra-answers.js`).join(', ')}.\nNext: npm test, commit, and deploy the sites.`);
