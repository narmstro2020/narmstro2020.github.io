#!/usr/bin/env node
// Runs every test of the site against local Firebase emulators. Nothing here touches the live
// project, and every person in the tests is invented.
//
//   cd tools/tests && npm install      once
//   npm test                           everything
//   npm test -- rules                  only the files whose name contains "rules"
//
// Needs the Firebase command line tool, Java and Google Chrome. The page tests build the real
// courses, so they also need the private content folders named in tools/publish.local.json.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, '../..');
const records = path.resolve(site, '../pathway-planning');   // private; its test is skipped without it
const only = process.argv.slice(2).filter(a => /^[\w.-]+$/.test(a));

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  const again = 'node "' + fileURLToPath(import.meta.url) + '" ' + only.join(' ');
  const run = spawnSync('firebase', ['emulators:exec', '--only', 'auth,firestore', '--project', 'walker-cs', '--config', path.join(site, 'firebase.json'), again], { stdio: 'inherit', cwd: here });
  if (run.error) console.error('Could not start the emulators: ' + run.error.message);
  process.exit(run.status === null ? 1 : run.status);
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
function serve(root, port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      if (!fs.existsSync(file)) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    server.on('error', reject);
    server.listen(port, 'localhost', () => resolve(server));
  });
}
async function emptyEmulators() {
  const ask = (url) => fetch(url, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
  await ask('http://localhost:8085/emulator/v1/projects/walker-cs/databases/(default)/documents');
  await ask('http://localhost:9099/emulator/v1/projects/walker-cs/accounts');
}

const servers = [await serve(site, 8791)];
const haveRecords = fs.existsSync(path.join(records, 'records.html'));
if (haveRecords) servers.push(await serve(records, 8792));
fs.mkdirSync(path.join(here, 'output'), { recursive: true });

const results = [];
for (const file of fs.readdirSync(here).filter(f => f.endsWith('.test.mjs')).sort()) {
  if (only.length && !only.some(word => file.includes(word))) continue;
  if (file === 'records-page.test.mjs' && !haveRecords) { results.push([file, 'skipped']); continue; }
  await emptyEmulators();
  console.log('\n===== ' + file);
  // Screenshots go to output/, which is not committed.
  const code = await new Promise(resolve => spawn('node', [path.join(here, file), path.join(site, 'firestore.rules')],
    { stdio: ['ignore', 'inherit', file.includes('rules') ? 'ignore' : 'inherit'], cwd: path.join(here, 'output'), env: { ...process.env, SITE: site } }).on('close', resolve));
  results.push([file, code === 0 ? 'passed' : 'FAILED']);
}
servers.forEach(s => s.close());
console.log('\n' + results.map(([file, result]) => result.padEnd(8) + file).join('\n'));
process.exit(results.some(r => r[1] === 'FAILED') || !results.length ? 1 : 0);
