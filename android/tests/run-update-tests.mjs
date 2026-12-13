#!/usr/bin/env node
// Runs android/tests/UpdateEngineTest.java against manifests signed by tools/release/make-update.mjs.
//   node android/tests/run-update-tests.mjs
// Needs a JDK (JAVA_HOME, or Android Studio's bundled jbr). Uses throwaway keys in a temp folder.
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..', '..');
const MAKE = join(REPO, 'tools', 'release', 'make-update.mjs');
const jdk = [process.env.JAVA_HOME, 'C:/Program Files/Android/Android Studio/jbr'].find(p => p && existsSync(p));
if (!jdk) { console.error('JDK not found (set JAVA_HOME)'); process.exit(2); }
const bin = n => join(jdk, 'bin', n + (process.platform === 'win32' ? '.exe' : ''));

const T = mkdtempSync(join(tmpdir(), 'fdg-ota-'));
const port = await new Promise(r => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const keys = {};
for (const k of ['trusted', 'other']) {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  writeFileSync(keys[k] = join(T, k + '-signing.pem'), privateKey.export({ type: 'pkcs8', format: 'pem' }));
  writeFileSync(join(T, k + '-public.pem'), publicKey.export({ type: 'spki', format: 'pem' }));
}
const rel = (build, ver, extra = {}) => JSON.stringify({ appVersion: ver, buildNumber: build, releaseDate: '2026-12-14', dataSchemaVersion: 1, minimumSupportedVersion: '3.8.0', updateChannel: 'stable', releaseNotes: ['test ' + ver], ...extra });
function site(name, files) { const d = join(T, 'srv', name); for (const [p, c] of Object.entries(files)) { mkdirSync(dirname(join(d, p)), { recursive: true }); writeFileSync(join(d, p), c); } return d; }
function manifest(m, siteName, key = keys.trusted, commit) {
  execFileSync(process.execPath, [MAKE, '--from-dir', join(T, 'srv', siteName), '--base-url', `http://127.0.0.1:${port}/${siteName}/`, '--out', join(T, 'srv', m), '--key', key], { stdio: 'pipe' });
  if (commit) { const f = join(T, 'srv', m, 'manifest.json'); const j = JSON.parse(readFileSync(f, 'utf8')); j.commitSha = commit; resign(f, j, key); }
}
function resign(file, obj, key = keys.trusted) {
  const body = Buffer.from(JSON.stringify(obj, null, 2) + '\n');
  writeFileSync(file, body);
  writeFileSync(file + '.sig', sign('sha256', body, readFileSync(key, 'utf8')).toString('hex') + '\n');
}

// built-in (what the APK carries)
site('../builtin', { 'index.html': 'v1', 'resources/app.js': 'same', 'release.json': rel('20261214-001', '3.8.0') });
site('v2', { 'index.html': 'v2', 'resources/app.js': 'same', 'resources/new.js': 'new', 'release.json': rel('20261215-001', '3.8.1') });
manifest('m2', 'v2', keys.trusted, 'testcommit2');
site('v3', { 'index.html': 'v3', 'resources/app.js': 'same', 'release.json': rel('20261216-001', '3.8.2') });
manifest('m3', 'v3');
site('v3t', { 'index.html': 'v3t', 'release.json': rel('20261216-002', '3.8.2') });
manifest('m3tamper', 'v3t');
writeFileSync(join(T, 'srv', 'v3t', 'index.html'), 'v3t-EVIL');                 // changed after signing
cpSync(join(T, 'srv', 'm3'), join(T, 'srv', 'm3badsig'), { recursive: true });
const bs = join(T, 'srv', 'm3badsig', 'manifest.json');
writeFileSync(bs, readFileSync(bs, 'utf8').replace('"3.8.2"', '"3.8.9"'));     // edited, old signature kept
manifest('m3wrongkey', 'v3', keys.other);
site('v4', { 'index.html': 'v4', 'release.json': rel('20261217-001', '3.9.0', { minimumShellVersionCode: 999 }) });
manifest('m4apk', 'v4');
site('v5', { 'index.html': 'v5', 'release.json': rel('20261218-001', '3.9.1') });
manifest('m5trav', 'v5');
const tf = join(T, 'srv', 'm5trav', 'manifest.json'); const tj = JSON.parse(readFileSync(tf, 'utf8'));
tj.assetManifest.push({ path: '../evil.js', size: 4 }); tj.assetHashes['../evil.js'] = '0'.repeat(64); resign(tf, tj);
site('v6', { 'index.html': 'v6', 'release.json': rel('20261219-001', '3.9.2') });
manifest('m6http', 'v6');
site('v0', { 'index.html': 'v0', 'release.json': rel('20261201-001', '3.7.0') });
manifest('m0old', 'v0');

const out = join(T, 'classes');
const src = join(REPO, 'android', 'src', 'com', 'fdgsolar', 'visayas');
execFileSync(bin('javac'), ['-encoding', 'UTF-8', '-d', out, join(src, 'MiniJson.java'), join(src, 'UpdateEngine.java'), join(HERE, 'UpdateEngineTest.java')], { stdio: 'inherit' });
let code = 0;
try { execFileSync(bin('java'), ['-cp', out, 'com.fdgsolar.visayas.UpdateEngineTest', T, String(port), join(T, 'trusted-public.pem')], { stdio: 'inherit' }); }
catch (e) { code = e.status || 1; }
rmSync(T, { recursive: true, force: true });
process.exit(code);
