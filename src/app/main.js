const { app, BrowserWindow, ipcMain, shell } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');

const crypto = require('crypto');

const IS_WIN = process.platform === 'win32';
const POLL_MS = 30000;
const CHILD_REL = 'System.LinkTypes.Hierarchy-Forward';
const ADO_RESOURCE = '499b84ac-1321-427f-aa17-267ca6975798';
const BATCH_SIZE = 200;

let win;
let timer = null;
let polling = false;
let current = null;
let lastHash = null;
let token = null; // { value, expires }
let defaultOrg = null;

function settingsFile() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function loadSettings() {
  try {
    return JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
  } catch {
    return {};
  }
}

function saveSettings(s) {
  try {
    fs.writeFileSync(settingsFile(), JSON.stringify({ ...loadSettings(), ...s }));
  } catch {}
}

function azOnce(args) {
  return new Promise((resolve, reject) => {
    // shell is required on Windows because az is az.cmd; args are validated before use
    execFile('az', args, { shell: IS_WIN, maxBuffer: 20 * 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
      if (err) {
        const msg = (stderr || err.message).split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('WARNING')).join('\n');
        return reject(new Error(msg || err.message));
      }
      try {
        resolve(JSON.parse(stdout));
      } catch (e) {
        reject(new Error('Could not parse az output'));
      }
    });
  });
}

// az is only spawned for the access token (cached until shortly before expiry) and the default org (cached)
async function getToken(force) {
  if (!force && token && token.expires - Date.now() > 5 * 60 * 1000) return token.value;
  const r = await azOnce(['account', 'get-access-token', '--resource', ADO_RESOURCE, '--output', 'json']);
  token = { value: r.accessToken, expires: r.expires_on ? r.expires_on * 1000 : Date.now() + 30 * 60 * 1000 };
  return token.value;
}

async function getOrg(org) {
  if (org) return org.replace(/\/+$/, '');
  if (!defaultOrg) {
    const out = await new Promise((resolve, reject) =>
      execFile('az', ['devops', 'configure', '--list'], { shell: IS_WIN, windowsHide: true }, (err, stdout) =>
        err ? reject(err) : resolve(stdout)
      )
    );
    const m = /organization\s*=\s*(\S+)/.exec(out);
    if (!m) throw new Error('No default Azure DevOps organization configured (az devops configure -d organization=...)');
    defaultOrg = m[1].replace(/\/+$/, '');
  }
  return defaultOrg;
}

async function fetchBatch(org, ids, retry = true) {
  const res = await fetch(`${org}/_apis/wit/workitemsbatch?api-version=7.1`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await getToken(!retry)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids, $expand: 'relations', errorPolicy: 'omit' })
  });
  if (res.status === 401 && retry) return fetchBatch(org, ids, false);
  if (!res.ok) throw new Error(`Azure DevOps request failed (${res.status}) ${res.statusText}`);
  return (await res.json()).value.filter(Boolean);
}

// Fetches the tree level by level: one request per 200 items instead of one process per item
async function fetchTree(rootId, orgArg) {
  const org = await getOrg(orgArg);
  const items = new Map();
  const seen = new Set([rootId]);
  let level = [rootId];
  while (level.length) {
    const next = [];
    for (let i = 0; i < level.length; i += BATCH_SIZE) {
      for (const item of await fetchBatch(org, level.slice(i, i + BATCH_SIZE))) {
        items.set(item.id, item);
        for (const r of item.relations || []) {
          if (r.rel !== CHILD_REL) continue;
          const c = parseInt(r.url.split('/').pop(), 10);
          if (Number.isInteger(c) && !seen.has(c)) {
            seen.add(c);
            next.push(c);
          }
        }
      }
    }
    level = next;
  }
  if (!items.has(rootId)) throw new Error(`Work item ${rootId} not found`);
  return build(rootId, items, new Set(), org);
}

// The ArtifactLink only has a numeric PR id (no repo URL), so clickable URLs come from GitHub hyperlink relations
function collectPrs(relations) {
  const prs = [];
  const linked = new Set();
  for (const r of relations) {
    const m = r.rel === 'Hyperlink' && /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/(\d+)/i.exec(r.url);
    if (m && !prs.some((p) => p.url === m[0])) {
      prs.push({ number: Number(m[1]), url: m[0] });
      linked.add(Number(m[1]));
    }
  }
  for (const r of relations) {
    if (r.rel !== 'ArtifactLink' || !/^vstfs:\/\/\/GitHub\/PullRequest\//i.test(r.url)) continue;
    const n = parseInt(decodeURIComponent(r.url).split('/').pop(), 10);
    if (Number.isInteger(n) && !linked.has(n)) {
      linked.add(n);
      prs.push({ number: n, url: '' });
    }
  }
  return prs;
}

// AssignedTo is an identity object; show the mail alias, e.g. jdoe for jdoe@example.com
function assigneeAlias(a) {
  if (!a) return '';
  const mail = typeof a === 'string' ? a : a.uniqueName || '';
  return mail.includes('@') ? mail.split('@')[0].toLowerCase() : a.displayName || mail;
}

function build(id, items, path, org) {
  const item = items.get(id);
  const f = item.fields || {};
  const node = {
    id: item.id,
    url: (item._links && item._links.html && item._links.html.href) || `${org}/_workitems/edit/${item.id}`,
    type: f['System.WorkItemType'],
    name: f['System.Title'],
    status: f['System.State'],
    assignee: assigneeAlias(f['System.AssignedTo']),
    prs: collectPrs(item.relations || []),
    children: []
  };
  path.add(id);
  const childIds = (item.relations || [])
    .filter((r) => r.rel === CHILD_REL)
    .map((r) => parseInt(r.url.split('/').pop(), 10))
    .filter((n) => items.has(n) && !path.has(n));
  node.children = [];
  for (const c of childIds) {
    if (!path.has(c)) node.children.push(build(c, items, path, org));
  }
  return node;
}

async function poll() {
  if (polling || !current) return;
  polling = true;
  const target = current;
  try {
    const tree = await fetchTree(target.id, target.org);
    if (target === current) {
      const hash = crypto.createHash('sha1').update(JSON.stringify(tree)).digest('hex');
      const changed = hash !== lastHash;
      lastHash = hash;
      win.webContents.send('tree', { tree: changed ? tree : null, updated: new Date().toISOString() });
    }
  } catch (e) {
    if (target === current) win.webContents.send('error', e.message);
  } finally {
    polling = false;
    if (target !== current) poll();
  }
}

ipcMain.handle('settings', () => loadSettings());

ipcMain.on('open', (_e, url) => {
  if (typeof url === 'string' && /^https:\/\//i.test(url)) shell.openExternal(url);
});

ipcMain.on('start', (_e, { id, org }) => {
  if (!/^\d+$/.test(String(id))) return win.webContents.send('error', 'Work item ID must be a number');
  if (org && !/^https:\/\/[\w.\-\/]+$/.test(org)) return win.webContents.send('error', 'Invalid organization URL');
  current = { id: Number(id), org: org || '' };
  lastHash = null;
  saveSettings({ id: String(id), org: current.org });
  clearInterval(timer);
  poll();
  timer = setInterval(poll, POLL_MS);
});

// Skip polling while the window is hidden/minimized; refresh immediately when it returns
function pause() {
  clearInterval(timer);
  timer = null;
}
function resume() {
  if (!current || timer) return;
  poll();
  timer = setInterval(poll, POLL_MS);
}

app.whenReady().then(() => {
  win = new BrowserWindow({
    width: 900,
    height: 700,
    backgroundColor: '#131313',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#202020', symbolColor: '#b0b0b0', height: 40 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('minimize', pause);
  win.on('hide', pause);
  win.on('restore', resume);
  win.on('show', resume);
});

app.on('window-all-closed', () => {
  clearInterval(timer);
  app.quit();
});
