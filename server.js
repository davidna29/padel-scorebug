'use strict';

/**
 * server.js — Padel Scorebug System
 *
 * Single-file, dependency-free HTTP server. Server-authoritative state,
 * replicated to clients by polling. See PRODUCT.md and DESIGN.md.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');
const score = require('./score');

const APP_VER = '1.5.0';
const PORT = parseInt(process.env.PORT || '3000', 10);
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const ASSETS_DIR = path.join(ROOT, 'assets');
const ASSET_WHITELIST = new Set(['lowerthird.svg']);
const STATE_FILE = path.join(DATA_DIR, 'matches.json');
const MAX_MATCHES = 8;
const BODY_LIMIT = 64 * 1024;
const BRAND_BODY_LIMIT = 512 * 1024;
const LOGO_LIMIT = 200 * 1024;
const MAX_UNDO = 30;
const MAX_HISTORY = 40;

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,23}$/;
const RESERVED_SLUGS = new Set([
  'api', 'assets', 'fonts', 'controller', 'overlay', 'timer', 'data.js', 'favicon'
]);

const MUTATING_ACTIONS = new Set([
  'point', 'tbPoint', 'game', 'set', 'tb', 'serve', 'format', 'names',
  'visible', 'layout', 'lowerThird', 'reset', 'resetAll'
]);

// Presentation-only actions update state but never consume a score undo slot.
const NON_UNDO_ACTIONS = new Set(['visible', 'layout', 'lowerThird']);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf'
};

let persistError = false;
let saveTimer = null;
let dirty = false;

const undoStacks = new Map();
const redoStacks = new Map();

let STATE = {
  schema: 1,
  rev: 1,
  matches: {},
  history: { pairings: [], names: [] },
  brand: { logoFile: null, logoHash: null, handle: '@THEPADELGUY' }
};

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */

function ensureDataDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function normalizeState(raw) {
  const next = raw && typeof raw === 'object' ? raw : {};
  if (!next.matches || typeof next.matches !== 'object') next.matches = {};
  if (!next.history || typeof next.history !== 'object') next.history = { pairings: [], names: [] };
  if (!Array.isArray(next.history.pairings)) next.history.pairings = [];
  if (!Array.isArray(next.history.names)) next.history.names = [];
  if (!next.brand || typeof next.brand !== 'object') next.brand = {};
  if (typeof next.brand.handle !== 'string') next.brand.handle = '@THEPADELGUY';
  if (next.brand.logoFile && typeof next.brand.logoFile !== 'string') next.brand.logoFile = null;
  if (next.brand.logoHash && typeof next.brand.logoHash !== 'string') next.brand.logoHash = null;
  next.schema = 1;
  next.rev = Number.isFinite(next.rev) ? next.rev : 1;

  for (const slug of Object.keys(next.matches)) {
    const m = next.matches[slug];
    const base = score.createMatch('', '');
    if (!m || typeof m !== 'object') {
      next.matches[slug] = base;
      continue;
    }
    if (!Array.isArray(m.teams) || m.teams.length !== 2) m.teams = base.teams;
    m.teams = m.teams.map((t, i) => ({
      name: score.sanitizeName(t && t.name),
      players: Array.isArray(t && t.players) ? t.players.slice(0, 4) : [],
      games: Number.isFinite(t && t.games) ? Math.max(0, Math.trunc(t.games)) : 0,
      points: score.POINTS.includes(t && t.points) ? t.points : '0',
      tbPoints: Number.isFinite(t && t.tbPoints) ? Math.max(0, Math.trunc(t.tbPoints)) : 0
    }));
    if (!Array.isArray(m.sets)) m.sets = [];
    m.sets = m.sets
      .filter((s) => s && Number.isFinite(s.a) && Number.isFinite(s.b))
      .map((s) => ({ a: s.a, b: s.b }));
    m.serving = m.serving === 1 ? 1 : 0;
    m.tiebreak = Boolean(m.tiebreak);
    m.visible = m.visible === undefined ? true : Boolean(m.visible);
    m.layout = (m.layout === 'sets2' || m.layout === 'sets3') ? m.layout : 'standard';
    const lt = m.lowerThird && typeof m.lowerThird === 'object' ? m.lowerThird : {};
    m.lowerThird = {
      visible: lt.visible === undefined ? false : Boolean(lt.visible),
      kicker: score.sanitizeText(lt.kicker, 28),
      title: score.sanitizeText(lt.title, 60),
      subtitle: score.sanitizeText(lt.subtitle, 80)
    };
    const ltHasContent = m.lowerThird.title || m.lowerThird.subtitle || m.teams.some((t) => t && t.name);
    if (!ltHasContent) m.lowerThird.visible = false;
    m.phase = ['playing', 'setBreak', 'matchOver'].includes(m.phase) ? m.phase : 'playing';
    m.lastOverlaySeen = Number.isFinite(m.lastOverlaySeen) ? m.lastOverlaySeen : 0;
    m.rev = Number.isFinite(m.rev) ? m.rev : 1;
    const fmt = m.format && typeof m.format === 'object' ? m.format : {};
    m.format = {
      advantage: fmt.advantage === undefined ? true : Boolean(fmt.advantage),
      gamesPerSet: (Number.isFinite(fmt.gamesPerSet) && fmt.gamesPerSet >= 4 && fmt.gamesPerSet <= 9)
        ? Math.trunc(fmt.gamesPerSet)
        : 6,
      superTiebreak: fmt.superTiebreak === undefined ? true : Boolean(fmt.superTiebreak),
      tbTarget: (Number.isFinite(fmt.tbTarget) && fmt.tbTarget >= 5 && fmt.tbTarget <= 15)
        ? Math.trunc(fmt.tbTarget)
        : 7
    };
  }
  return next;
}

function loadState() {
  ensureDataDir();
  if (!fs.existsSync(STATE_FILE)) {
    STATE.matches.match1 = score.createMatch('TIM A', 'TIM B');
    saveState();
    return;
  }
  try {
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    STATE = normalizeState(parsed);
    if (Object.keys(STATE.matches).length === 0) {
      STATE.matches.match1 = score.createMatch('TIM A', 'TIM B');
    }
  } catch (err) {
    const corrupt = `${STATE_FILE}.corrupt-${Date.now()}`;
    try {
      fs.renameSync(STATE_FILE, corrupt);
    } catch (_) { /* best effort */ }
    console.error(`[boot] matches.json rusak -> ${path.basename(corrupt)} (${err.message})`);
    STATE = normalizeState({ matches: { match1: score.createMatch('TIM A', 'TIM B') } });
  }
  saveState();
}

function saveState() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  const tmp = `${STATE_FILE}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(STATE));
    fs.renameSync(tmp, STATE_FILE);
    persistError = false;
  } catch (err) {
    persistError = true;
    console.error('[persist] gagal menulis state:', err.message);
  }
  dirty = false;
}

function scheduleSave() {
  dirty = true;
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveState();
  }, 400);
}

function flush() {
  if (dirty || saveTimer) saveState();
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function now() {
  return Date.now();
}

function publicBrand() {
  const b = STATE.brand;
  return {
    logoFile: b.logoFile || null,
    logoHash: b.logoHash || null,
    logoUrl: b.logoFile && b.logoHash ? `/brand/logo?v=${b.logoHash}` : null,
    handle: b.handle || ''
  };
}

function publicMatch(slug, match) {
  const wins = score.setWins(match);
  return {
    slug,
    rev: match.rev,
    teams: match.teams.map((t) => ({
      name: t.name,
      players: t.players,
      games: t.games,
      points: t.points,
      tbPoints: t.tbPoints
    })),
    sets: match.sets,
    setsWon: wins,
    serving: match.serving,
    tiebreak: match.tiebreak,
    format: match.format,
    phase: match.phase,
    visible: match.visible,
    layout: match.layout || 'standard',
    lowerThird: match.lowerThird,
    lastOverlaySeen: match.lastOverlaySeen
  };
}

function matchSummary(slug, match) {
  return {
    slug,
    rev: match.rev,
    teamA: match.teams[0].name,
    teamB: match.teams[1].name,
    gamesA: match.teams[0].games,
    gamesB: match.teams[1].games,
    pointsA: match.teams[0].points,
    pointsB: match.teams[1].points,
    tbA: match.teams[0].tbPoints,
    tbB: match.teams[1].tbPoints,
    sets: match.sets,
    setsA: score.setWins(match)[0],
    setsB: score.setWins(match)[1],
    serving: match.serving,
    tiebreak: match.tiebreak,
    advantage: match.format.advantage,
    phase: match.phase,
    visible: match.visible,
    layout: match.layout || 'standard',
    canUndo: (undoStacks.get(slug) || []).length > 0,
    canRedo: (redoStacks.get(slug) || []).length > 0,
    ltVisible: Boolean(match.lowerThird && match.lowerThird.visible),
    live: match.lastOverlaySeen > 0 && now() - match.lastOverlaySeen < 3000
  };
}

function sortedSlugs() {
  return Object.keys(STATE.matches).sort((a, b) => {
    const na = parseInt(a.replace(/\D/g, ''), 10) || 0;
    const nb = parseInt(b.replace(/\D/g, ''), 10) || 0;
    if (na !== nb) return na - nb;
    return a.localeCompare(b);
  });
}

/** Freshness map used by the master poll even when the global rev is unchanged. */
function liveMap() {
  const out = {};
  const t = now();
  for (const slug of Object.keys(STATE.matches)) {
    const m = STATE.matches[slug];
    out[slug] = m.lastOverlaySeen > 0 && t - m.lastOverlaySeen < 3000;
  }
  return out;
}

/** Reject cross-site browser mutations (CSRF) without breaking LAN scripts. */
function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers.host;
  if (!host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch (_) {
    return false;
  }
}

function autoSlug() {
  let n = 1;
  while (STATE.matches[`match${n}`]) n += 1;
  return `match${n}`;
}

function validSlug(slug) {
  return typeof slug === 'string' && SLUG_RE.test(slug) && !RESERVED_SLUGS.has(slug);
}

function lanIPs() {
  const out = [];
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const addr of ifaces[name] || []) {
      if (addr.family === 'IPv4' && !addr.internal) out.push(addr.address);
    }
  }
  return out;
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, Object.assign({}, CORS, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  }));
  res.end(body);
}

function sendError(res, status, error, message) {
  sendJson(res, status, { ok: false, error, message });
}

function sendHtml(res, file) {
  fs.readFile(path.join(ROOT, file), (err, buf) => {
    if (err) {
      sendError(res, 500, 'internal', 'Halaman tidak dapat dibaca.');
      return;
    }
    res.writeHead(200, Object.assign({}, CORS, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': buf.length
    }));
    res.end(buf);
  });
}

function readBody(req, res, limit, cb) {
  let size = 0;
  let tooLarge = false;
  const chunks = [];
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size > limit) {
      tooLarge = true;
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    if (tooLarge) {
      sendError(res, 413, 'body_too_large', 'Body melebihi batas ukuran.');
      return;
    }
    const buf = Buffer.concat(chunks);
    if (buf.length === 0) {
      cb(null, {});
      return;
    }
    try {
      cb(null, JSON.parse(buf.toString('utf8')));
    } catch (_) {
      cb('bad_json');
    }
  });
  req.on('error', () => {
    if (!res.headersSent) sendError(res, 400, 'bad_json', 'Gagal membaca body.');
  });
}

/* ------------------------------------------------------------------ */
/* History                                                             */
/* ------------------------------------------------------------------ */

function pushUnique(list, value, keyOf) {
  const key = keyOf(value);
  const idx = list.findIndex((item) => keyOf(item) === key);
  if (idx !== -1) list.splice(idx, 1);
  list.unshift(value);
  if (list.length > MAX_HISTORY) list.length = MAX_HISTORY;
}

function recordHistory(match) {
  const a = score.sanitizeName(match.teams[0].name);
  const b = score.sanitizeName(match.teams[1].name);
  if (a && b) {
    pushUnique(STATE.history.pairings, [a, b], (p) => `${p[0]}\u0000${p[1]}`);
  }
  for (const n of [a, b]) {
    if (n) pushUnique(STATE.history.names, n, (x) => x.toLowerCase());
  }
}

/* ------------------------------------------------------------------ */
/* Match mutations                                                     */
/* ------------------------------------------------------------------ */

function applyMatchAction(slug, match, body) {
  const action = body && body.action;
  if (action === 'undo' || action === 'redo') {
    const isUndo = action === 'undo';
    const from = isUndo ? (undoStacks.get(slug) || []) : (redoStacks.get(slug) || []);
    const to = isUndo ? (redoStacks.get(slug) || []) : (undoStacks.get(slug) || []);
    if (from.length) {
      const snap = from.pop();
      to.push(score.snapshot(match));
      while (to.length > MAX_UNDO) to.shift();
      if (isUndo) redoStacks.set(slug, to);
      else undoStacks.set(slug, to);
      score.restore(match, snap);
      match.rev += 1;
      STATE.rev += 1;
      scheduleSave();
    }
    return { ok: true };
  }
  if (!MUTATING_ACTIONS.has(action)) {
    return { ok: false, error: 'bad_action', message: 'Aksi tidak dikenal.' };
  }

  const undoable = !NON_UNDO_ACTIONS.has(action);
  let stack = null;
  if (undoable) {
    stack = undoStacks.get(slug) || [];
    stack.push(score.snapshot(match));
    while (stack.length > MAX_UNDO) stack.shift();
    undoStacks.set(slug, stack);
  }

  const result = score.applyAction(match, body);
  if (!result.ok) {
    if (stack) stack.pop();
    return result;
  }

  // A fresh score action starts a new branch, so any redo trail is stale.
  if (undoable) redoStacks.delete(slug);
  if (action === 'names') recordHistory(match);

  match.rev += 1;
  STATE.rev += 1;
  scheduleSave();
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* API handlers                                                        */
/* ------------------------------------------------------------------ */

function handleMatches(req, res, url) {
  const revParam = url.searchParams.get('rev');
  if (revParam !== null && Number(revParam) === STATE.rev) {
    sendJson(res, 200, {
      unchanged: true,
      rev: STATE.rev,
      serverNow: now(),
      appVer: APP_VER,
      persistError,
      live: liveMap()
    });
    return;
  }
  sendJson(res, 200, {
    matches: sortedSlugs().map((slug) => matchSummary(slug, STATE.matches[slug])),
    history: STATE.history,
    brand: publicBrand(),
    rev: STATE.rev,
    serverNow: now(),
    appVer: APP_VER,
    persistError
  });
}

function handleMatchState(req, res, url, rawSlug) {
  // route() already decoded the pathname; decoding again could throw on a
  // stray percent and turn a bad slug into a 500.
  const slug = rawSlug;
  if (!validSlug(slug)) {
    sendError(res, 400, 'slug_invalid', 'Slug tidak valid.');
    return;
  }
  const match = STATE.matches[slug];
  if (!match) {
    sendError(res, 404, 'unknown_match', 'Match tidak ditemukan.');
    return;
  }

  if (req.method === 'GET') {
    if (url.searchParams.get('view') === 'overlay') {
      match.lastOverlaySeen = now();
    }
    const revParam = url.searchParams.get('rev');
    if (revParam !== null && Number(revParam) === STATE.rev) {
      sendJson(res, 200, { unchanged: true, rev: STATE.rev, serverNow: now(), appVer: APP_VER, persistError });
      return;
    }
    sendJson(res, 200, {
      match: publicMatch(slug, match),
      brand: publicBrand(),
      rev: STATE.rev,
      serverNow: now(),
      appVer: APP_VER,
      persistError,
      canUndo: (undoStacks.get(slug) || []).length > 0,
      canRedo: (redoStacks.get(slug) || []).length > 0
    });
    return;
  }

  if (req.method === 'POST') {
    readBody(req, res, BODY_LIMIT, (error, body) => {
      if (error === 'bad_json') {
        sendError(res, 400, 'bad_json', 'JSON tidak valid.');
        return;
      }
      if (!body || typeof body !== 'object') {
        sendError(res, 400, 'bad_json', 'Body harus objek JSON.');
        return;
      }
      const result = applyMatchAction(slug, match, body);
      if (!result.ok) {
        const status = result.error === 'bad_action' ? 400 : 400;
        sendError(res, status, result.error, result.message);
        return;
      }
      sendJson(res, 200, {
        match: publicMatch(slug, match),
        brand: publicBrand(),
        rev: STATE.rev,
        serverNow: now(),
        appVer: APP_VER,
        persistError,
        canUndo: (undoStacks.get(slug) || []).length > 0,
        canRedo: (redoStacks.get(slug) || []).length > 0
      });
    });
    return;
  }

  sendError(res, 405, 'bad_action', 'Metode tidak didukung.');
}

function handleCreateMatch(req, res) {
  readBody(req, res, BODY_LIMIT, (error, body) => {
    if (error === 'bad_json') {
      sendError(res, 400, 'bad_json', 'JSON tidak valid.');
      return;
    }
    body = body && typeof body === 'object' ? body : {};
    const nameA = score.sanitizeName(body.nameA);
    const nameB = score.sanitizeName(body.nameB);
    if (!nameA || !nameB) {
      sendError(res, 400, 'bad_action', 'Nama kedua tim wajib diisi.');
      return;
    }
    if (Object.keys(STATE.matches).length >= MAX_MATCHES) {
      sendError(res, 409, 'match_limit', `Maksimal ${MAX_MATCHES} lapangan.`);
      return;
    }

    let slug = body.slug ? String(body.slug).trim() : '';
    if (slug && !SLUG_RE.test(slug)) {
      sendError(res, 400, 'slug_invalid', 'Slug tidak valid.');
      return;
    }
    if (slug && RESERVED_SLUGS.has(slug)) {
      sendError(res, 400, 'slug_invalid', 'Slug tidak diizinkan.');
      return;
    }
    if (!slug || STATE.matches[slug]) slug = autoSlug();

    const match = score.createMatch(nameA, nameB);
    if (body.format && typeof body.format === 'object') {
      score.applyAction(match, Object.assign({ action: 'format' }, body.format));
    }
    STATE.matches[slug] = match;
    STATE.rev += 1;
    recordHistory(match);
    saveState();
    sendJson(res, 201, { ok: true, slug });
  });
}

function handleDeleteMatch(req, res, rawSlug) {
  const slug = rawSlug;
  if (!validSlug(slug)) {
    sendError(res, 400, 'slug_invalid', 'Slug tidak valid.');
    return;
  }
  if (!STATE.matches[slug]) {
    sendError(res, 404, 'unknown_match', 'Match tidak ditemukan.');
    return;
  }
  if (Object.keys(STATE.matches).length <= 1) {
    sendError(res, 409, 'last_match', 'Match terakhir tidak dapat dihapus.');
    return;
  }
  delete STATE.matches[slug];
  undoStacks.delete(slug);
  redoStacks.delete(slug);
  STATE.rev += 1;
  saveState();
  sendJson(res, 200, { ok: true });
}

function handleBrand(req, res) {
  readBody(req, res, BRAND_BODY_LIMIT, (error, body) => {
    if (error === 'bad_json') {
      sendError(res, 400, 'bad_json', 'JSON tidak valid.');
      return;
    }
    body = body && typeof body === 'object' ? body : {};
    const hasHandle = body.handle !== undefined;
    let nextHandle;
    if (hasHandle) {
      nextHandle = String(body.handle)
        .replace(/[\u0000-\u001F\u007F]/g, '')
        .trim()
        .slice(0, 40);
    }

    // Decode and write the logo first; never commit a partial brand update.
    let nextLogo = null;
    if (body.logoDataUrl !== undefined && body.logoDataUrl !== null && body.logoDataUrl !== '') {
      const parsed = decodeLogo(body.logoDataUrl);
      if (!parsed.ok) {
        sendError(res, parsed.error === 'too_large' ? 413 : 400,
          parsed.error === 'too_large' ? 'body_too_large' : 'bad_image',
          parsed.message);
        return;
      }
      const { buffer, ext } = parsed;
      const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 8);
      const filename = `brand.${ext}`;
      const target = path.join(DATA_DIR, filename);
      const tmp = `${target}.tmp`;
      try {
        fs.writeFileSync(tmp, buffer);
        if (!verifyLogo(tmp, ext)) {
          throw new Error('verifikasi gagal');
        }
        fs.renameSync(tmp, target);
      } catch (err) {
        try { fs.unlinkSync(tmp); } catch (_) { /* ignore */ }
        sendError(res, 400, 'bad_image', `Logo gagal disimpan: ${err.message}`);
        return;
      }
      nextLogo = { filename, hash, oldFile: STATE.brand.logoFile };
    }

    if (!hasHandle && !nextLogo) {
      sendError(res, 400, 'bad_action', 'Tidak ada perubahan brand.');
      return;
    }

    if (hasHandle) STATE.brand.handle = nextHandle;
    if (nextLogo) {
      STATE.brand.logoFile = nextLogo.filename;
      STATE.brand.logoHash = nextLogo.hash;
      if (nextLogo.oldFile && nextLogo.oldFile !== nextLogo.filename) {
        try { fs.unlinkSync(path.join(DATA_DIR, path.basename(nextLogo.oldFile))); } catch (_) { /* ignore */ }
      }
    }

    STATE.rev += 1;
    saveState();
    sendJson(res, 200, { ok: true, brand: publicBrand() });
  });
}

function handleBrandDelete(req, res) {
  if (STATE.brand.logoFile) {
    try {
      fs.unlinkSync(path.join(DATA_DIR, path.basename(STATE.brand.logoFile)));
    } catch (_) { /* ignore */ }
  }
  STATE.brand.logoFile = null;
  STATE.brand.logoHash = null;
  STATE.rev += 1;
  saveState();
  sendJson(res, 200, { ok: true, brand: publicBrand() });
}

function decodeLogo(dataUrl) {
  if (typeof dataUrl !== 'string') {
    return { ok: false, error: 'bad', message: 'Logo tidak valid.' };
  }
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|svg\+xml);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    return { ok: false, error: 'bad', message: 'Format data URL tidak didukung.' };
  }
  const kind = match[1].toLowerCase();
  let buffer;
  try {
    buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  } catch (_) {
    return { ok: false, error: 'bad', message: 'Base64 tidak valid.' };
  }
  if (!buffer.length) {
    return { ok: false, error: 'bad', message: 'Logo kosong.' };
  }
  if (buffer.length > LOGO_LIMIT) {
    return { ok: false, error: 'too_large', message: 'Logo maksimal 200KB.' };
  }

  if (kind === 'png') {
    if (!(buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47)) {
      return { ok: false, error: 'bad', message: 'Magic bytes PNG tidak cocok.' };
    }
    return { ok: true, buffer, ext: 'png' };
  }
  if (kind === 'jpeg' || kind === 'jpg') {
    if (!(buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff)) {
      return { ok: false, error: 'bad', message: 'Magic bytes JPEG tidak cocok.' };
    }
    return { ok: true, buffer, ext: 'jpg' };
  }
  // SVG: text-only, reject scripting vectors. A slash/colon before `on…=`
  // would otherwise slip past a plain whitespace test (`<svg/onload=…>`).
  const svg = buffer.toString('utf8');
  if (!/<svg[\s>]/i.test(svg)) {
    return { ok: false, error: 'bad', message: 'SVG tidak valid.' };
  }
  const dangerousTag = /<\s*(script|foreignObject|iframe|embed|object)\b/i;
  const eventAttr = /(?:^|[\s/<])on[a-z]+\s*=/i;
  const scriptScheme = /(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/i;
  if (dangerousTag.test(svg) || eventAttr.test(svg) || scriptScheme.test(svg)) {
    return { ok: false, error: 'bad', message: 'SVG berisi skrip dan ditolak.' };
  }
  return { ok: true, buffer, ext: 'svg' };
}

function verifyLogo(file, ext) {
  const buf = fs.readFileSync(file);
  if (!buf.length) return false;
  if (ext === 'png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (ext === 'jpg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (ext === 'svg') return /<svg[\s>]/i.test(buf.toString('utf8', 0, 512));
  return false;
}

function handleLogo(req, res, url) {
  const version = url.searchParams.get('v');
  if (!STATE.brand.logoFile || !STATE.brand.logoHash || version !== STATE.brand.logoHash) {
    sendError(res, 404, 'unknown_match', 'Logo tidak ditemukan.');
    return;
  }
  const filename = path.basename(STATE.brand.logoFile);
  const file = path.join(DATA_DIR, filename);
  fs.readFile(file, (err, buf) => {
    if (err) {
      sendError(res, 404, 'unknown_match', 'Logo tidak ditemukan.');
      return;
    }
    const ext = path.extname(filename).toLowerCase();
    const headers = Object.assign({}, CORS, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Length': buf.length,
      'X-Content-Type-Options': 'nosniff'
    });
    if (ext === '.svg') {
      // The logo is also reachable by direct navigation; sandbox it so a
      // submitted SVG can never run script in this origin.
      headers['Content-Security-Policy'] =
        "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox";
      headers['Content-Disposition'] = 'inline; filename="brand.svg"';
    }
    res.writeHead(200, headers);
    res.end(buf);
  });
}

function handleServerInfo(req, res) {
  sendJson(res, 200, {
    ok: true,
    appVer: APP_VER,
    port: PORT,
    ips: lanIPs(),
    pid: process.pid,
    uptime: Math.floor(process.uptime()),
    persistError,
    matches: Object.keys(STATE.matches).length,
    maxMatches: MAX_MATCHES
  });
}

function handleShutdown(req, res) {
  sendJson(res, 200, { ok: true });
  flush();
  setTimeout(() => process.exit(0), 120);
}

function handleRestart(req, res) {
  sendJson(res, 200, { ok: true });
  flush();
  setTimeout(() => {
    try {
      spawn(process.execPath, [__filename], {
        detached: true,
        stdio: 'ignore',
        cwd: __dirname,
        windowsHide: true,
        env: Object.assign({}, process.env, { PADEL_RESTART: '1' })
      }).unref();
    } catch (err) {
      console.error('[restart] gagal spawn:', err.message);
    }
    process.exit(0);
  }, 120);
}

/* ------------------------------------------------------------------ */
/* Static + pages                                                      */
/* ------------------------------------------------------------------ */

function serveFont(req, res, pathname) {
  const rel = pathname.replace(/^\/fonts\//, '');
  const fontsDir = path.join(ROOT, 'fonts');
  const file = path.join(fontsDir, rel);
  const normalized = path.normalize(file);
  if (!normalized.startsWith(fontsDir + path.sep)) {
    sendError(res, 403, 'internal', 'Akses ditolak.');
    return;
  }
  fs.readFile(normalized, (err, buf) => {
    if (err) {
      sendError(res, 404, 'unknown_match', 'Berkas tidak ditemukan.');
      return;
    }
    const ext = path.extname(normalized).toLowerCase();
    res.writeHead(200, Object.assign({}, CORS, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Length': buf.length
    }));
    res.end(buf);
  });
}

function serveAsset(req, res, pathname) {
  const rel = pathname.replace(/^\/assets\//, '');
  if (!ASSET_WHITELIST.has(rel)) {
    sendError(res, 404, 'unknown_match', 'Aset tidak ditemukan.');
    return;
  }
  const file = path.join(ASSETS_DIR, rel);
  const normalized = path.normalize(file);
  if (!normalized.startsWith(ASSETS_DIR + path.sep)) {
    sendError(res, 403, 'internal', 'Akses ditolak.');
    return;
  }
  fs.readFile(normalized, (err, buf) => {
    if (err) {
      sendError(res, 404, 'unknown_match', 'Aset tidak ditemukan.');
      return;
    }
    const ext = path.extname(normalized).toLowerCase();
    res.writeHead(200, Object.assign({}, CORS, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Length': buf.length
    }));
    res.end(buf);
  });
}

function notFoundPage(res, message) {
  const safe = String(message || 'Halaman tidak ditemukan.');
  const html = `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tidak ditemukan — Padel Scorebug</title>
<style>
:root{color-scheme:dark}
*{box-sizing:border-box}
html,body{height:100%}
body{margin:0;background:#0E0C0A;color:#EFE9DA;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;display:grid;place-items:center}
.box{max-width:420px;padding:32px;border:1px solid rgba(239,233,218,.14);border-radius:2px;background:#15120E}
.k{font:600 10px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.18em;text-transform:uppercase;color:#8A8274}
h1{margin:14px 0 8px;font-size:24px;letter-spacing:-.02em}
p{margin:0 0 22px;color:#B9B1A2;font-size:14px;line-height:1.5}
a{display:inline-block;padding:11px 18px;background:#EFE9DA;color:#0B0B0B;text-decoration:none;border-radius:2px;font:600 12px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.08em;text-transform:uppercase}
a:focus-visible{outline:2px solid #EFE9DA;outline-offset:3px}
</style></head>
<body><main class="box"><div class="k">Padel Scorebug · 404</div>
<h1>${safe.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))}</h1>
<p>Lapangan ini mungkin sudah dihapus, atau alamatnya salah.</p>
<a href="/">Buka master console</a></main></body></html>`;
  res.writeHead(404, Object.assign({}, CORS, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store'
  }));
  res.end(html);
}

function route(req, res, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch (_) {
    sendError(res, 400, 'slug_invalid', 'Path tidak valid.');
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }

  // Browsers send Origin on cross-site POST/DELETE; reject those so another
  // page cannot reset or delete LAN matches. Non-browser clients send none.
  if ((req.method === 'POST' || req.method === 'DELETE') &&
      pathname.startsWith('/api/') && !originAllowed(req)) {
    sendError(res, 403, 'forbidden', 'Permintaan lintas situs ditolak.');
    return;
  }

  if (pathname === '/api/matches' && req.method === 'GET') return handleMatches(req, res, url);
  if (pathname === '/api/match' && req.method === 'POST') return handleCreateMatch(req, res);
  if (pathname === '/api/server' && req.method === 'GET') return handleServerInfo(req, res);
  if (pathname === '/api/server/shutdown' && req.method === 'POST') return handleShutdown(req, res);
  if (pathname === '/api/server/restart' && req.method === 'POST') return handleRestart(req, res);
  if (pathname === '/api/brand' && req.method === 'POST') return handleBrand(req, res);
  if (pathname === '/api/brand/logo' && req.method === 'DELETE') return handleBrandDelete(req, res);

  let m;
  if ((m = pathname.match(/^\/api\/m\/([^/]+)\/state$/))) {
    return handleMatchState(req, res, url, m[1]);
  }
  if ((m = pathname.match(/^\/api\/m\/([^/]+)$/)) && req.method === 'DELETE') {
    return handleDeleteMatch(req, res, m[1]);
  }
  if (pathname.startsWith('/api/')) {
    return sendError(res, 404, 'unknown_match', 'Endpoint tidak ditemukan.');
  }

  if (pathname === '/favicon.ico') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }

  if (pathname === '/') return sendHtml(res, 'master.html');
  if (pathname.startsWith('/fonts/')) return serveFont(req, res, pathname);
  if (pathname.startsWith('/assets/')) return serveAsset(req, res, pathname);
  if (pathname === '/brand/logo' && req.method === 'GET') return handleLogo(req, res, url);

  if ((m = pathname.match(/^\/([^/]+)\/control$/))) {
    const slug = m[1];
    if (!validSlug(slug) || !STATE.matches[slug]) {
      notFoundPage(res, 'Match tidak ditemukan');
      return;
    }
    return sendHtml(res, 'controller.html');
  }

  if ((m = pathname.match(/^\/([^/]+)\/lowerthird$/))) {
    const slug = m[1];
    if (!validSlug(slug) || !STATE.matches[slug]) {
      notFoundPage(res, 'Match tidak ditemukan');
      return;
    }
    return sendHtml(res, 'lowerthird.html');
  }

  if ((m = pathname.match(/^\/([^/]+)$/))) {
    const slug = m[1];
    if (!validSlug(slug) || !STATE.matches[slug]) {
      notFoundPage(res, 'Match tidak ditemukan');
      return;
    }
    return sendHtml(res, 'overlay.html');
  }

  notFoundPage(res, 'Halaman tidak ditemukan');
}

/* ------------------------------------------------------------------ */
/* Lifecycle                                                           */
/* ------------------------------------------------------------------ */

loadState();

const server = http.createServer((req, res) => {
  try {
    route(req, res, new URL(req.url, 'http://localhost'));
  } catch (err) {
    console.error('[request]', err);
    if (!res.headersSent) sendError(res, 500, 'internal', 'Kesalahan internal.');
  }
});

const CAN_RETRY_BIND = process.env.PADEL_RESTART === '1';
let listenAttempts = 0;

function announce() {
  const ips = lanIPs();
  console.log('');
  console.log(`  PADEL SCOREBUG  v${APP_VER}`);
  console.log(`  Master    http://localhost:${PORT}/`);
  if (ips.length) {
    console.log(`  LAN       ${ips.map((ip) => `http://${ip}:${PORT}/`).join('   ')}`);
  }
  console.log(`  Data      ${STATE_FILE}`);
  console.log('  Ctrl+C untuk berhenti.');
  console.log('');
}

function listen() {
  server.listen(PORT, announce);
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    // A restart child can briefly race the parent's port release; retry a few
    // times before giving up.
    if (CAN_RETRY_BIND && listenAttempts < 12) {
      listenAttempts += 1;
      setTimeout(listen, 300);
      return;
    }
    console.error(`\n  Port ${PORT} sedang dipakai.`);
    console.error('  Matikan proses lama dulu, atau jalankan dengan PORT lain.\n');
    process.exit(1);
  }
  console.error(err);
  process.exit(1);
});

listen();

function shutdown(signal) {
  console.log(`\n[${signal}] menyimpan state...`);
  flush();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 400).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('beforeExit', () => flush());
