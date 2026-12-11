// Starts the local development servers together, in one terminal, with each line of output labelled:
//
//   npm run dev:all                 French site (8788) + sign-in service (8787) + API (8789)   <- the usual set
//   npm run dev:all -- it es home   pick services by name instead: fr it es hi home auth api
//
// Each one is just that project's own `npm run dev`, started in its own folder (the sign-in service and the API are
// the sibling repos, see CLAUDE.md). Ctrl+C stops them all. The sign-in service prints the emailed login code in its
// own lines when no email key is set (see its README), so watch the [auth] lines when you sign in by email.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const SIBLING = name => path.resolve(REPO, '..', name);

// `port` is only used to check it is free before starting (the real port is in each project's own dev script).
const SERVICES = {
  fr: { cwd: REPO, script: 'dev', port: 8788, color: 36 },
  it: { cwd: REPO, script: 'dev:it', port: 8790, color: 36 },
  es: { cwd: REPO, script: 'dev:es', port: 8791, color: 36 },
  hi: { cwd: REPO, script: 'dev:hi', port: 8793, color: 36 },
  home: { cwd: REPO, script: 'dev:home', port: 8792, color: 35 },
  auth: { cwd: SIBLING('auth'), script: 'dev', port: 8787, color: 33 },
  api: { cwd: SIBLING('languages-api'), script: 'dev', port: 8789, color: 32 },
};
const DEFAULT = ['fr', 'auth', 'api'];

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT;
const unknown = wanted.filter(name => !SERVICES[name]);
if (unknown.length) {
  console.error(`Unknown: ${unknown.join(', ')}. Choose from: ${Object.keys(SERVICES).join(' ')}`);
  process.exit(1);
}

// Fail early, and clearly, if a folder is missing or a port is taken. (Vite would quietly move to the next free port,
// which could be the API's.)
const isFree = port =>
  new Promise(resolve => {
    const probe = net.createServer().once('error', () => resolve(false)).once('listening', () => probe.close(() => resolve(true)));
    probe.listen(port);
  });

const problems = [];
for (const name of wanted) {
  const { cwd, port } = SERVICES[name];
  if (!existsSync(path.join(cwd, 'package.json'))) problems.push(`${name}: expected the project at ${cwd}`);
  else if (!existsSync(path.join(cwd, 'node_modules'))) problems.push(`${name}: run npm install in ${cwd}`);
  else if (!(await isFree(port))) problems.push(`${name}: port ${port} is already in use (is it running in another terminal?)`);
}
if (problems.length) {
  console.error(problems.map(p => `  ${p}`).join('\n'));
  process.exit(1);
}

const width = Math.max(...wanted.map(n => n.length));
const label = name => `\x1b[${SERVICES[name].color}m${name.padEnd(width)} |\x1b[0m`;
const children = new Map();

// Prints whole lines, each with its label; a partial line waits for the rest of it.
function pipeLines(stream, name) {
  let rest = '';
  stream.on('data', chunk => {
    const lines = (rest + chunk).split(/\r?\n/);
    rest = lines.pop();
    for (const line of lines) console.log(`${label(name)} ${line}`);
  });
  stream.on('end', () => rest && console.log(`${label(name)} ${rest}`));
}

function stopAll() {
  for (const child of children.values()) {
    // Windows: killing the shell would leave wrangler and Vite running, so end the whole tree.
    if (child.pid) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  }
}

for (const name of wanted) {
  const { cwd, script } = SERVICES[name];
  const child = spawn('npm', ['run', script], { cwd, shell: true, env: { ...process.env, FORCE_COLOR: '1' } });
  children.set(name, child);
  pipeLines(child.stdout, name);
  pipeLines(child.stderr, name);
  child.on('exit', code => {
    children.delete(name);
    console.log(`${label(name)} stopped${code ? ` (exit code ${code})` : ''}`);
    if (children.size === 0) process.exit(code ?? 0);
  });
}

console.log(`Starting: ${wanted.join(', ')}. Press Ctrl+C to stop them all.\n`);
let stopping = false;
const shutdown = () => {
  if (stopping) return;
  stopping = true;
  stopAll();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
