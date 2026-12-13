#!/usr/bin/env node
// FDG Solar — signed over-the-air update manifest generator (WS5).
//
// Release (see docs/FDG-SOLAR-RELEASE-HANDOVER.md):
//   1. bump release.json (appVersion, buildNumber YYYYMMDD-NNN, releaseDate, releaseNotes), commit.
//   2. node tools/release/make-update.mjs --commit HEAD
//        → updates/stable/manifest.json + manifest.json.sig, files pinned to that commit
//   3. commit updates/stable/*, push. Phones fetch the manifest from main, verify the
//      signature with the public key built into the APK, then fetch each file from the pinned
//      commit and check its SHA-256 before anything is used.
//
// One-time key setup (private key stays OUTSIDE the repo, never commit it):
//   node tools/release/make-update.mjs --init-key
//        → %USERPROFILE%/.fdg-android/fdg-update-signing.pem   (private, back it up)
//        → android/update-public-key.pem                       (public, committed, built into the APK)
//
// Other modes:
//   --verify [dir]                verify an existing manifest + signature + file hashes
//   --from-dir <dir> --base-url <url> --out <dir> --key <pem>   (tests: sign files from a folder)
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OWNER_REPO = 'guinoome/Libo-WiFi';
const DEFAULT_KEY = join(homedir(), '.fdg-android', 'fdg-update-signing.pem');
const PUBLIC_KEY = join(REPO, 'android', 'update-public-key.pem');
const SAFE = /^[A-Za-z0-9_][A-Za-z0-9._-]*(\/[A-Za-z0-9_][A-Za-z0-9._-]*)*$/;

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const has = name => args.includes(name);
const sha256 = b => createHash('sha256').update(b).digest('hex');
const die = m => { console.error('make-update: ' + m); process.exit(1); };

if (has('--init-key')) initKey();
else if (has('--verify')) verifyMode(resolve(opt('--verify') && !opt('--verify').startsWith('--') ? opt('--verify') : join(REPO, 'updates', 'stable')));
else build();

function initKey() {
  const priv = resolve(opt('--key', DEFAULT_KEY));
  if (existsSync(priv)) die(`signing key already exists at ${priv} — refusing to overwrite it (devices trust only its public half).`);
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  mkdirSync(dirname(priv), { recursive: true });
  writeFileSync(priv, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  const pubOut = resolve(opt('--public-out', PUBLIC_KEY));
  writeFileSync(pubOut, publicKey.export({ type: 'spki', format: 'pem' }));
  console.log(`private key: ${priv}  (never commit; back it up — losing it means a new APK for every device)`);
  console.log(`public key:  ${pubOut}`);
}

// Files of the web app: index.html, every ./local file it links, and release.json —
// the same set android/build.ps1 bundles into the APK.
function webFiles(read) {
  const html = read('index.html').toString('utf8');
  const refs = new Set(['index.html', 'release.json']);
  for (const m of html.matchAll(/(?:src|href)="\.\/([^"?#:]+)/g)) refs.add(m[1]);
  return [...refs].sort();
}

function build() {
  const fromDir = opt('--from-dir');
  let commit = null, read, files;
  if (fromDir) {
    const dir = resolve(fromDir);
    read = p => readFileSync(join(dir, p));
    files = listDir(dir);
  } else {
    const ref = opt('--commit', 'HEAD');
    commit = git('rev-parse', ref).trim();
    read = p => execFileSync('git', ['-C', REPO, 'show', `${commit}:${p}`], { maxBuffer: 64 << 20 });
    files = webFiles(read).filter(p => { try { read(p); return true; } catch { console.warn(`  skip (not in commit): ${p}`); return false; } });
  }
  const rel = JSON.parse(read('release.json').toString('utf8'));
  for (const k of ['appVersion', 'buildNumber', 'releaseDate', 'dataSchemaVersion', 'minimumSupportedVersion', 'updateChannel'])
    if (rel[k] === undefined || rel[k] === null || rel[k] === '') die(`release.json is missing ${k}`);
  if (!/^\d{8}-\d{3}$/.test(rel.buildNumber)) die('buildNumber must be YYYYMMDD-NNN');
  const baseUrl = opt('--base-url', commit ? `https://raw.githubusercontent.com/${OWNER_REPO}/${commit}/` : null);
  if (!baseUrl || !baseUrl.endsWith('/')) die('--base-url must end with /');

  const assetManifest = [], assetHashes = {};
  for (const p of files) {
    if (!SAFE.test(p)) die(`unsafe path ${p}`);
    const b = read(p);
    assetManifest.push({ path: p, size: b.length });
    assetHashes[p] = sha256(b);
  }
  const manifest = {
    manifestVersion: 1,
    appName: rel.appName || 'FDG Solar Visayas',
    appVersion: rel.appVersion,
    buildNumber: rel.buildNumber,
    commitSha: commit,
    releaseDate: rel.releaseDate,
    dataVersion: rel.dataSchemaVersion,
    schemaVersion: rel.dataSchemaVersion,
    minimumSupportedVersion: rel.minimumSupportedVersion,
    minimumShellVersionCode: rel.minimumShellVersionCode || 0,
    updateChannel: rel.updateChannel,
    releaseNotes: rel.releaseNotes || [],
    baseUrl,
    generatedAt: new Date().toISOString(),
    assetManifest,
    assetHashes
  };
  const body = Buffer.from(JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  const keyPath = resolve(opt('--key', DEFAULT_KEY));
  if (!existsSync(keyPath)) die(`no signing key at ${keyPath}. Run --init-key once.`);
  const key = createPrivateKey(readFileSync(keyPath));
  const sig = sign('sha256', body, key).toString('hex');     // DER ECDSA, hex
  // Never publish a manifest the APK's public key would reject.
  const pubPath = opt('--public', fromDir ? null : PUBLIC_KEY);
  const pub = pubPath ? createPublicKey(readFileSync(pubPath)) : createPublicKey(key);
  if (!verify('sha256', body, pub, Buffer.from(sig, 'hex'))) die('signature does not verify with ' + (pubPath || 'the key pair') + ' — wrong key?');
  const out = resolve(opt('--out', join(REPO, 'updates', rel.updateChannel)));
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'manifest.json'), body);
  writeFileSync(join(out, 'manifest.json.sig'), sig + '\n');
  const total = assetManifest.reduce((s, a) => s + a.size, 0);
  console.log(`manifest ${rel.appVersion} build ${rel.buildNumber}: ${files.length} files, ${(total / 1024).toFixed(0)} KB${commit ? ', commit ' + commit.slice(0, 12) : ''}`);
  console.log(`  → ${relative(process.cwd(), join(out, 'manifest.json'))} (+ .sig)`);
}

function verifyMode(dir) {
  const body = readFileSync(join(dir, 'manifest.json'));
  const sig = Buffer.from(readFileSync(join(dir, 'manifest.json.sig'), 'utf8').trim(), 'hex');
  const pub = createPublicKey(readFileSync(resolve(opt('--public', PUBLIC_KEY))));
  if (!verify('sha256', body, pub, sig)) die('SIGNATURE INVALID');
  const m = JSON.parse(body.toString('utf8'));
  let bad = 0;
  if (m.commitSha) {
    for (const a of m.assetManifest) {
      const b = execFileSync('git', ['-C', REPO, 'show', `${m.commitSha}:${a.path}`], { maxBuffer: 64 << 20 });
      if (b.length !== a.size || sha256(b) !== m.assetHashes[a.path]) { bad++; console.error('  hash mismatch: ' + a.path); }
    }
  }
  if (bad) die(`${bad} file(s) do not match`);
  console.log(`OK — signature valid; ${m.assetManifest.length} files match commit ${String(m.commitSha).slice(0, 12)}; ${m.appVersion} build ${m.buildNumber}`);
}

function listDir(dir) {
  const out = [];
  (function walk(d) {
    for (const n of readdirSync(d)) {
      const f = join(d, n);
      if (statSync(f).isDirectory()) walk(f); else out.push(relative(dir, f).split(sep).join('/'));
    }
  })(dir);
  return out.sort();
}

function git(...a) { return execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }); }
