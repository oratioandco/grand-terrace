#!/usr/bin/env node
// Helpers for scripts/testflight.sh (same file as in bounce-champ and closure). No dependencies, Node 22+.
//
//   node testflight.mjs profiles <archive>          ExportOptions provisioningProfiles entries for every bundle in the archive
//   node testflight.mjs testflight <bundleId> <build> <whatToTestFile>
//                                                   wait for the build in App Store Connect, set "What to Test",
//                                                   make sure the internal group exists and holds the build
//   node testflight.mjs self-test                   check the JWT and the profile matching without network or real keys
//
// App Store Connect credentials come only from ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_PATH. The key is read here
// to sign a short-lived token and is never printed or written anywhere.
import { execFileSync } from 'node:child_process';
import { createHash, createPrivateKey, generateKeyPairSync, sign, verify } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const GROUP = process.env.TESTFLIGHT_GROUP || 'Grand Terrace internal';
const PROFILE_DIRS = [
  join(homedir(), 'Library/Developer/Xcode/UserData/Provisioning Profiles'),
  join(homedir(), 'Library/MobileDevice/Provisioning Profiles'),
];

const run = (cmd, args, input) => execFileSync(cmd, args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'ignore'] });
const tryRun = (cmd, args, input) => { try { return run(cmd, args, input).trim(); } catch { return ''; } };

// ---------- provisioning profiles ----------

/** Every app and extension bundle in an .xcarchive, with its bundle id. */
export function archiveBundles(archive) {
  const apps = join(archive, 'Products/Applications');
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (!/\.(app|appex)$/.test(name)) continue;
      const id = tryRun('/usr/libexec/PlistBuddy', ['-c', 'Print :CFBundleIdentifier', join(path, 'Info.plist')]);
      if (id) out.push({ path, id });
      for (const sub of ['PlugIns', 'Extensions']) if (existsSync(join(path, sub))) walk(join(path, sub));
    }
  };
  walk(apps);
  return out;
}

/** SHA-1 hashes of the valid "Apple Distribution" identities in the keychain. */
function distributionIdentities() {
  return tryRun('security', ['find-identity', '-v', '-p', 'codesigning'])
    .split('\n').filter((l) => l.includes('"Apple Distribution')).map((l) => l.trim().split(/\s+/)[1]?.toUpperCase()).filter(Boolean);
}

function readProfile(file) {
  const xml = tryRun('security', ['cms', '-D', '-i', file]);
  if (!xml) return null;
  const get = (key) => tryRun('plutil', ['-extract', key, 'raw', '-o', '-', '-'], xml);
  const certs = [];
  for (let i = 0; ; i++) {
    const b64 = get(`DeveloperCertificates.${i}`);
    if (!b64) break;
    certs.push(createHash('sha1').update(Buffer.from(b64, 'base64')).digest('hex').toUpperCase());
  }
  return {
    file,
    name: get('Name'),
    appId: get('Entitlements.application-identifier'),
    team: get('TeamIdentifier.0'),
    xcodeManaged: get('IsXcodeManaged') === 'true',
    expires: new Date(get('ExpirationDate')),
    devices: get('ProvisionedDevices') !== '' || get('ProvisionsAllDevices') === 'true',
    getTaskAllow: get('Entitlements.get-task-allow') === 'true',
    certs,
  };
}

/**
 * Pick the App Store profile for a bundle id: manual (Xcode-managed ones are tied to cloud certificates the
 * App Manager key can't use), no devices, signed for a distribution identity we have, not expired, newest first.
 */
export function pickProfile(profiles, team, bundleId, identities, now = new Date()) {
  return profiles
    .filter((p) => p && p.appId === `${team}.${bundleId}` && !p.xcodeManaged && !p.devices && !p.getTaskAllow)
    .filter((p) => p.expires > now && p.certs.some((c) => identities.includes(c)))
    .sort((a, b) => b.expires - a.expires)[0];
}

const xml = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function profilesCommand(archive) {
  const team = process.env.TEAM_ID || '6KRSQ2P99Z';
  const identities = distributionIdentities();
  if (!identities.length) { console.error('No "Apple Distribution" identity in the keychain.'); process.exit(2); }
  const installed = PROFILE_DIRS.filter(existsSync)
    .flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.mobileprovision')).map((f) => readProfile(join(d, f))));
  const missing = [];
  const lines = [];
  for (const b of archiveBundles(archive)) {
    const p = pickProfile(installed, team, b.id, identities);
    if (p) lines.push(`    <key>${xml(b.id)}</key><string>${xml(p.name)}</string>`);  // "Surf & Turf …" needs escaping
    else missing.push(b.id);
  }
  if (missing.length) {
    console.error(`No manual App Store profile (Apple Distribution: …(${team})) installed for: ${missing.join(', ')}`);
    console.error('Create one per bundle id in developer.apple.com > Profiles > App Store Connect, then double-click the download.');
    process.exit(3);
  }
  console.log(lines.join('\n'));
}

// ---------- App Store Connect ----------

const b64url = (buf) => Buffer.from(buf).toString('base64url');

/** ES256 token for the App Store Connect API, valid for 15 minutes. */
export function ascToken({ keyId, issuerId, privateKey, now = Math.floor(Date.now() / 1000) }) {
  const header = b64url(JSON.stringify({ alg: 'ES256', kid: keyId, typ: 'JWT' }));
  const payload = b64url(JSON.stringify({ iss: issuerId, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' }));
  const sig = sign('sha256', Buffer.from(`${header}.${payload}`), { key: privateKey, dsaEncoding: 'ieee-p1363' });
  return `${header}.${payload}.${b64url(sig)}`;
}

function ascClient() {
  const { ASC_KEY_ID: keyId, ASC_ISSUER_ID: issuerId, ASC_KEY_PATH: keyPath } = process.env;
  if (!keyId || !issuerId || !keyPath) throw new Error('ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_PATH must be set');
  const privateKey = createPrivateKey(readFileSync(keyPath));
  return async (method, path, body) => {
    const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
      method,
      headers: { Authorization: `Bearer ${ascToken({ keyId, issuerId, privateKey })}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path.split('?')[0]} → ${res.status} ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : {};
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function testflightCommand(bundleId, build, notesFile) {
  const api = ascClient();
  const whatsNew = (existsSync(notesFile) ? readFileSync(notesFile, 'utf8') : '').trim().slice(0, 3900) || 'Latest main.';

  const apps = await api('GET', `/v1/apps?filter[bundleId]=${encodeURIComponent(bundleId)}&fields[apps]=primaryLocale,name`);
  const app = apps.data?.[0];
  if (!app) throw new Error(`No app record for ${bundleId} in App Store Connect`);

  // The build shows up a few minutes after the upload and then processes; "What to Test" can be set before it is done.
  let b;
  for (let i = 0; i < 60 && !b; i++) {
    const res = await api('GET', `/v1/builds?filter[app]=${app.id}&filter[version]=${encodeURIComponent(build)}&fields[builds]=processingState,version`);
    b = res.data?.[0];
    if (!b) await sleep(30_000);
  }
  if (!b) throw new Error(`Build ${build} did not appear in App Store Connect within 30 minutes`);

  const locs = await api('GET', `/v1/builds/${b.id}/betaBuildLocalizations`);
  if (locs.data?.length) {
    for (const l of locs.data) await api('PATCH', `/v1/betaBuildLocalizations/${l.id}`, { data: { type: 'betaBuildLocalizations', id: l.id, attributes: { whatsNew } } });
  } else {
    await api('POST', '/v1/betaBuildLocalizations', { data: { type: 'betaBuildLocalizations', attributes: { locale: app.attributes.primaryLocale || 'en-US', whatsNew },
      relationships: { build: { data: { type: 'builds', id: b.id } } } } });
  }
  console.log('What to Test set.');

  const groups = await api('GET', `/v1/apps/${app.id}/betaGroups?limit=200`);
  let group = groups.data?.find((g) => g.attributes.name === GROUP);
  if (!group) {
    group = (await api('POST', '/v1/betaGroups', { data: { type: 'betaGroups', attributes: { name: GROUP, isInternalGroup: true, hasAccessToAllBuilds: true },
      relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data;
    console.log(`Created internal TestFlight group "${GROUP}". Add yourself to it once in App Store Connect.`);
  }
  if (!group.attributes?.hasAccessToAllBuilds) {
    // Internal groups without automatic access need each build added; wait until processing has finished.
    for (let i = 0; i < 60; i++) {
      const s = (await api('GET', `/v1/builds/${b.id}?fields[builds]=processingState`)).data.attributes.processingState;
      if (s === 'VALID') break;
      if (s === 'FAILED' || s === 'INVALID') throw new Error(`Build ${build} processing ${s}`);
      await sleep(30_000);
    }
    await api('POST', `/v1/betaGroups/${group.id}/relationships/builds`, { data: [{ type: 'builds', id: b.id }] });
  }
  const testers = await api('GET', `/v1/betaGroups/${group.id}/betaTesters?limit=1`);
  console.log(`Build ${build} is in "${GROUP}"${testers.data?.length ? '' : ' (the group has no testers yet)'}.`);
}

// ---------- self-test ----------

function selfTest() {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const token = ascToken({ keyId: 'TESTKEY', issuerId: 'issuer', privateKey, now: 1000 });
  const [h, p, s] = token.split('.');
  const header = JSON.parse(Buffer.from(h, 'base64url'));
  const payload = JSON.parse(Buffer.from(p, 'base64url'));
  const ok = verify('sha256', Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
  const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } };
  assert(ok, 'signature verifies');
  assert(Buffer.from(s, 'base64url').length === 64, 'raw 64-byte ES256 signature');
  assert(header.alg === 'ES256' && header.kid === 'TESTKEY', 'header');
  assert(payload.aud === 'appstoreconnect-v1' && payload.exp - payload.iat === 900, 'payload');

  const now = new Date('2026-12-17');
  const base = { appId: 'T.app.x', xcodeManaged: false, devices: false, getTaskAllow: false, certs: ['A'], expires: new Date('2027-12-01') };
  const ps = [
    { ...base, name: 'managed', xcodeManaged: true, expires: new Date('2028-01-01') },
    { ...base, name: 'adhoc', devices: true },
    { ...base, name: 'othercert', certs: ['B'] },
    { ...base, name: 'expired', expires: new Date('2026-01-01') },
    { ...base, name: 'old', expires: new Date('2027-06-01') },
    { ...base, name: 'good' },
  ];
  assert(pickProfile(ps, 'T', 'app.x', ['A'], now)?.name === 'good', 'picks the newest valid manual App Store profile');
  assert(!pickProfile(ps, 'T', 'app.y', ['A'], now), 'no profile for another bundle id');
  console.log('self-test ok');
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'profiles') profilesCommand(args[0]);
else if (cmd === 'testflight') testflightCommand(...args).catch((e) => { console.error(e.message); process.exit(1); });
else if (cmd === 'self-test') selfTest();
else { console.error('usage: testflight.mjs profiles <archive> | testflight <bundleId> <build> <notesFile> | self-test'); process.exit(64); }
