'use strict';

/**
 * score.js — Padel score transition engine.
 *
 * Pure data operations on a single match object. The HTTP server owns
 * persistence, the undo stack, revisions, and history. Everything here is
 * synchronous and side-effect free apart from mutating the match passed in.
 */

const POINTS = Object.freeze(['0', '15', '30', '40', 'AD']);
const SETS_TO_WIN = 2; // best of three sets

function sanitizeName(value) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
}

function sanitizeText(value, max) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function createLowerThird() {
  return { visible: false, kicker: '', title: '', subtitle: '' };
}

function createTeam(name) {
  return {
    name: sanitizeName(name),
    players: [],
    games: 0,
    points: '0',
    tbPoints: 0
  };
}

function createMatch(nameA, nameB) {
  return {
    rev: 1,
    teams: [createTeam(nameA), createTeam(nameB)],
    sets: [],
    serving: 0,
    tiebreak: false,
    format: {
      advantage: true,
      gamesPerSet: 6,
      superTiebreak: true,
      tbTarget: 7
    },
    phase: 'playing',
    visible: true,
    lowerThird: createLowerThird(),
    lastOverlaySeen: 0
  };
}

/** Deep copy of the fields that undo restores. */
function snapshot(match) {
  return JSON.parse(JSON.stringify({
    teams: match.teams,
    sets: match.sets,
    serving: match.serving,
    tiebreak: match.tiebreak,
    format: match.format,
    phase: match.phase
  }));
}

function restore(match, snap) {
  match.teams = snap.teams;
  match.sets = snap.sets;
  match.serving = snap.serving;
  match.tiebreak = snap.tiebreak;
  match.format = snap.format;
  match.phase = snap.phase;
}

/** Sets won per team, derived only from the sets array. */
function setWins(match) {
  let a = 0;
  let b = 0;
  for (const set of match.sets) {
    if (set.a > set.b) a += 1;
    else if (set.b > set.a) b += 1;
  }
  return [a, b];
}

function resetScores(match, clearNames) {
  match.sets = [];
  match.serving = 0;
  match.tiebreak = false;
  match.phase = 'playing';
  match.teams.forEach((team) => {
    team.games = 0;
    team.points = '0';
    team.tbPoints = 0;
    if (clearNames) team.name = '';
  });
}

function ok() {
  return { ok: true };
}

function bad(error, message) {
  return { ok: false, error, message };
}

/**
 * Apply one operator action.
 * @param {object} match
 * @param {object} body  { action, team?, value?, on?, format?, names?, name?, visible? }
 * @returns {{ok:true}|{ok:false,error:string,message:string}}
 */
function applyAction(match, body) {
  const action = body && body.action;
  const team = body && body.team;
  const validTeam = team === 0 || team === 1;

  switch (action) {
    case 'point': {
      if (!validTeam) return bad('bad_action', 'Tim tidak valid.');
      const value = String(body.value);
      if (!POINTS.includes(value)) return bad('bad_action', 'Nilai poin tidak valid.');
      if (value === 'AD' && !match.format.advantage) {
        return bad('bad_action', 'Mode golden point tidak memakai AD.');
      }
      match.teams[team].points = value;
      match.phase = 'playing';
      return ok();
    }

    case 'tbPoint': {
      if (!validTeam) return bad('bad_action', 'Tim tidak valid.');
      if (!match.tiebreak) return bad('bad_action', 'Mode tie-break tidak aktif.');
      match.teams[team].tbPoints += 1;
      match.phase = 'playing';
      return ok();
    }

    case 'game': {
      if (!validTeam) return bad('bad_action', 'Tim tidak valid.');
      match.teams[team].games += 1;
      match.teams[0].points = '0';
      match.teams[1].points = '0';
      match.teams[0].tbPoints = 0;
      match.teams[1].tbPoints = 0;
      match.tiebreak = false;
      match.serving = 1 - match.serving;
      match.phase = 'playing';
      return ok();
    }

    case 'set': {
      if (!validTeam) return bad('bad_action', 'Tim tidak valid.');
      let a;
      let b;
      if (match.tiebreak) {
        a = match.teams[0].tbPoints;
        b = match.teams[1].tbPoints;
      } else {
        a = match.teams[0].games;
        b = match.teams[1].games;
      }
      // The operator's team button breaks a tie so every recorded set is
      // decisive, which keeps sets-won derivation unambiguous.
      if (a === b) {
        if (team === 0) a += 1;
        else b += 1;
      }
      match.sets.push({ a, b });
      match.teams.forEach((t) => {
        t.games = 0;
        t.points = '0';
        t.tbPoints = 0;
      });
      match.tiebreak = false;
      const wins = setWins(match);
      match.phase = (wins[0] >= SETS_TO_WIN || wins[1] >= SETS_TO_WIN)
        ? 'matchOver'
        : 'setBreak';
      return ok();
    }

    case 'tb': {
      const on = body.on === undefined ? !match.tiebreak : Boolean(body.on);
      match.tiebreak = on;
      if (on) {
        match.teams[0].tbPoints = 0;
        match.teams[1].tbPoints = 0;
      }
      match.phase = 'playing';
      return ok();
    }

    case 'serve': {
      if (validTeam) match.serving = team;
      else match.serving = 1 - match.serving;
      return ok();
    }

    case 'format': {
      const patch = body.format && typeof body.format === 'object' ? body.format : body;
      if (patch.advantage !== undefined) {
        match.format.advantage = Boolean(patch.advantage);
      }
      if (patch.gamesPerSet !== undefined) {
        const n = parseInt(patch.gamesPerSet, 10);
        if (!(n >= 4 && n <= 9)) return bad('bad_action', 'Games per set harus 4–9.');
        match.format.gamesPerSet = n;
      }
      if (patch.superTiebreak !== undefined) {
        match.format.superTiebreak = Boolean(patch.superTiebreak);
      }
      if (patch.tbTarget !== undefined) {
        const n = parseInt(patch.tbTarget, 10);
        if (!(n >= 5 && n <= 15)) return bad('bad_action', 'Target tie-break harus 5–15.');
        match.format.tbTarget = n;
      }
      match.phase = 'playing';
      return ok();
    }

    case 'names': {
      if (Array.isArray(body.names)) {
        if (body.names[0] !== undefined) {
          match.teams[0].name = sanitizeName(body.names[0]);
        }
        if (body.names[1] !== undefined) {
          match.teams[1].name = sanitizeName(body.names[1]);
        }
      } else if (validTeam) {
        match.teams[team].name = sanitizeName(body.name);
      } else {
        return bad('bad_action', 'Nama tim tidak valid.');
      }
      return ok();
    }

    case 'visible': {
      match.visible = body.visible === undefined ? !match.visible : Boolean(body.visible);
      return ok();
    }

    case 'lowerThird': {
      const lt = match.lowerThird || (match.lowerThird = createLowerThird());
      if (body.kicker !== undefined) lt.kicker = sanitizeText(body.kicker, 28);
      if (body.title !== undefined) lt.title = sanitizeText(body.title, 60);
      if (body.subtitle !== undefined) lt.subtitle = sanitizeText(body.subtitle, 80);
      const on = body.visible === undefined ? !lt.visible : Boolean(body.visible);
      if (on) {
        const hasTeam = match.teams.some((t) => t && t.name);
        if (!lt.title && !lt.subtitle && !hasTeam) {
          return bad('bad_action', 'Isi nama tim atau teks lower third dulu.');
        }
      }
      lt.visible = on;
      return ok();
    }

    case 'reset': {
      resetScores(match, false);
      return ok();
    }

    case 'resetAll': {
      resetScores(match, true);
      return ok();
    }

    default:
      return bad('bad_action', 'Aksi tidak dikenal.');
  }
}

module.exports = {
  POINTS,
  SETS_TO_WIN,
  sanitizeName,
  sanitizeText,
  createTeam,
  createLowerThird,
  createMatch,
  snapshot,
  restore,
  setWins,
  applyAction
};
