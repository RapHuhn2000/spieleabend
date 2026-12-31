// Autoritativer Raumzustand. Läuft ausschließlich beim Gastgeber.
// Kein DOM, kein Netzwerk – dadurch mit Node testbar.
import { getGame, DEFAULT_GAME } from '../games/registry.js';
import { RoomError } from './errors.js';

export const AVATARS = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐵', '🐧', '🐯', '🐨', '🤖', '👾'];
// Jeder Bot bekommt ein eigenes Zeichen, damit man sie auseinanderhält
const BOT_ICONS = ['🤖', '👾', '👽', '🎃', '🐲', '🦖', '🛸', '🦉', '🐺', '🦝', '🐬', '🦜'];
export const COLORS = ['#ff4d6d', '#ffb020', '#2ec4a6', '#4f8cff', '#a66bff', '#ff7a45', '#35c759', '#ff6bd6', '#19c3e6', '#c9b037'];
const freeColor = (players, wanted) => {
  const taken = new Set(players.map((p) => p.color));
  return [wanted, ...COLORS].find((c) => c && !taken.has(c)) ?? COLORS[0];
};
export const REACTIONS = ['👍', '😂', '😮', '😭', '🔥', '🎉', '😡', '❤️', '🖕'];
export const MAX_PLAYERS = 10;
export const OFFLINE_AFTER = 20000;
// Bei Änderungen am Aufbau eines Spielstands erhöhen: alte Runden werden dann verworfen
export const STATE_VERSION = 5;
const CHAT_KEEP = 50;
const CHAT_LENGTH = 200;
export const BOT_DELAY = 1900;
// Zusätzliche Pause, damit man Stich und Auflösung ansehen kann
export const SHOW_PAUSE = 4500;
const BOT_NAMES = ['Bolt', 'Pixel', 'Krümel', 'Zahnrad', 'Flocke', 'Turbo', 'Keks', 'Funke', 'Nudel', 'Rakete'];
const TIME_OPTION = { key: 'time', label: 'Zeit pro Zug', choices: [[0, 'ohne'], [20, '20 s'], [45, '45 s'], [90, '90 s']], default: 0 };

export const optionsOf = (game) => [...(game.options ?? []), ...(game.ownClock ? [] : [TIME_OPTION])];

/** Wer gerade handeln muss (bei manchen Spielen mehrere gleichzeitig). */
export function actorsOf(game, state) {
  if (state.over) return [];
  return game.actors ? game.actors(state) : [game.turnOf(state)].filter(Boolean);
}

// Die Zugzeit startet neu, wenn dieser Schlüssel wechselt – nicht bei jedem Klick
// Wer allein dran ist, bekommt bei jedem neuen Zug neue Zeit, auch wenn er nach „Aussetzen“ gleich wieder dran ist
const clockKey = (game, state) => {
  if (game.clockKey) return game.clockKey(state);
  const actors = actorsOf(game, state);
  // turns zählt nur echte Zugwechsel, nicht einzelne Aktionen wie Würfeln oder Ziehen
  const move = actors.length === 1 ? `${state.round ?? ''}.${state.turns ?? ''}` : '';
  return `${actors.join()}|${state.phase ?? ''}|${move}`;
};
const secondsOf = (game, match) => game.timer?.(match.state) ?? match.limit ?? 0;

function setState(match, state) {
  const game = getGame(match.gameId);
  const before = clockKey(game, match.state);
  match.state = state;
  if (state.over) match.ended ??= Date.now();
  if (clockKey(game, state) !== before) {
    match.turn += 1;
    match.since = null;
  }
}

/** Gewählte Einstellungen eines Spiels, mit Standardwerten aufgefüllt. */
export function settingsFor(room, gameId) {
  const chosen = room.options?.[gameId] ?? {};
  return Object.fromEntries(optionsOf(getGame(gameId)).map((o) => [o.key, chosen[o.key] ?? o.default]));
}

export { RoomError };
const fail = (text) => { throw new RoomError(text); };

export function cleanName(name) {
  return String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 14);
}

function cleanProfile(profile, index, players = []) {
  return {
    name: cleanName(profile?.name) || `Spieler ${index + 1}`,
    avatar: AVATARS.includes(profile?.avatar) ? profile.avatar : AVATARS[index % AVATARS.length],
    color: freeColor(players, COLORS.includes(profile?.color) ? profile.color : COLORS[index % COLORS.length]),
  };
}

/** screen: der Raum wird auf einem Fernseher geführt, der selbst nicht mitspielt. */
export function createRoom(code, profile, token, now, screen = false) {
  return {
    code,
    v: STATE_VERSION,
    banned: [],
    nextId: 2,
    seq: 1,
    players: [{ id: 'p1', token, seen: now, online: true, ...cleanProfile(profile, 0), ...(screen ? { screen: true, name: 'Fernseher', avatar: '📺' } : {}) }],
    gameId: DEFAULT_GAME,
    options: {},
    match: null,
    matchCount: 0,
    chat: [],
    reactions: [],
  };
}

export const HOST_ID = 'p1';
const find = (room, id) => room.players.find((p) => p.id === id);
const seats = (room) => room.players.filter((p) => !p.screen).length;

function uniqueName(room, name, ownId) {
  const taken = (n) => room.players.some((p) => p.id !== ownId && p.name.toLowerCase() === n.toLowerCase());
  let result = name;
  for (let i = 2; taken(result); i++) result = `${name.slice(0, 11)} ${i}`;
  return result;
}

function system(room, text) {
  room.chat.push({ id: room.seq++, from: null, text });
  room.chat = room.chat.slice(-CHAT_KEEP);
}

/** Beitritt oder Rückkehr (gleicher Schlüssel = gleicher Sitzplatz). */
export function join(room, profile, token, now) {
  if (typeof token !== 'string' || token.length < 8 || token.length > 64) fail('Ungültige Anfrage.');
  const known = room.players.find((p) => p.token === token);
  if (known) {
    known.seen = now;
    known.online = true;
    return known;
  }
  if (room.banned?.includes(token)) fail('Der Gastgeber hat dich aus diesem Raum entfernt.');
  if (room.locked) fail('Dieser Raum ist geschlossen. Bitte den Gastgeber, ihn zu öffnen.');
  // Neues Gerät oder neuer Browser: wer unter demselben Namen wegfiel, bekommt seinen Platz zurück
  const away = room.players.find((p) => !p.bot && !p.screen && p.id !== HOST_ID && !p.online
    && p.name.toLowerCase() === cleanName(profile?.name).toLowerCase());
  if (away) {
    Object.assign(away, { token, seen: now, online: true });
    system(room, `${away.name} ist wieder da.`);
    return away;
  }
  if (room.match) fail('In diesem Raum läuft gerade eine Runde. Wenn du dabei warst: gib denselben Namen ein und versuch es nach ein paar Sekunden nochmal.');
  if (seats(room) >= MAX_PLAYERS) fail(`Der Raum ist voll (${MAX_PLAYERS} Personen).`);
  const data = cleanProfile(profile, room.players.length, room.players);
  const id = `p${room.nextId++}`;
  data.name = uniqueName(room, data.name, id);
  const player = { id, token, seen: now, online: true, ...data };
  room.players.push(player);
  system(room, `${player.name} ist dabei.`);
  return player;
}

export function touch(room, id, now) {
  const player = find(room, id);
  if (player) { player.seen = now; player.online = true; }
}

/** Setzt den Online-Status; true, wenn sich etwas geändert hat. */
export function updatePresence(room, now) {
  let changed = false;
  for (const p of room.players) {
    const online = p.id === HOST_ID || p.bot || now - p.seen < OFFLINE_AFTER;
    if (online !== p.online) { p.online = online; changed = true; }
  }
  return changed;
}

export function leave(room, id, reason = 'ist gegangen') {
  const player = find(room, id);
  if (!player || id === HOST_ID) return;
  room.players = room.players.filter((p) => p.id !== id);
  system(room, `${player.name} ${reason}.`);
  const match = room.match;
  if (match && match.players.includes(id)) {
    const game = getGame(match.gameId);
    match.players = match.players.filter((p) => p !== id);
    if (match.players.length < game.min) {
      room.match = null;
      system(room, 'Zu wenige Mitspielende – zurück in die Lobby.');
    } else {
      const running = !match.state.over;
      setState(match, game.removePlayer(match.state, id));
      // Endet die Runde nur, weil jemand geht, zählt sie nicht für die Statistik
      if (running && match.state.over) match.aborted = true;
    }
  }
}

function startMatch(room, rnd) {
  if (room.match && !room.match.state.over) fail('Es läuft schon eine Runde.');
  const game = getGame(room.gameId);
  if (game.soon) fail(`${game.name} ist noch nicht fertig.`);
  const ready = room.players.filter((p) => p.online && !p.screen);
  if (game.bots === false && ready.some((p) => p.bot)) fail(`${game.name} geht nicht mit Bots – entferne sie.`);
  if (ready.length < game.min) fail(`${game.name} braucht mindestens ${game.min} Personen.`);
  if (ready.length > game.max) fail(`${game.name} geht nur mit höchstens ${game.max} Personen.`);
  const ids = ready.map((p) => p.id);
  const settings = settingsFor(room, game.id);
  room.match = {
    n: ++room.matchCount,
    // Eindeutig über Räume hinweg, damit keine Runde doppelt gezählt wird
    id: `${Date.now().toString(36)}-${Math.floor(rnd() * 1e9).toString(36)}`,
    started: Date.now(),
    gameId: game.id,
    players: ids,
    state: game.create(ids, rnd, settings),
    limit: settings.time,
    turn: 1,
    since: null,
  };
  for (const p of room.players) p.ready = false;
}

function addBot(room) {
  if (room.match) fail('Bots kommen nur in der Lobby dazu.');
  if (seats(room) >= MAX_PLAYERS) fail(`Der Raum ist voll (${MAX_PLAYERS}).`);
  const number = room.nextId++;
  const name = uniqueName(room, `${BOT_NAMES[number % BOT_NAMES.length]} (Bot)`, null);
  room.players.push({ id: `p${number}`, bot: true, seen: 0, online: true, name, avatar: BOT_ICONS.find((icon) => !room.players.some((p) => p.avatar === icon)) ?? '🤖', color: freeColor(room.players, COLORS[number % COLORS.length]) });
  system(room, `${name} spielt mit.`);
}

function play(room, actor, move, rnd) {
  const match = room.match;
  setState(match, getGame(match.gameId).action(match.state, actor, move, rnd));
}

/** Automatischer Zug; Fehler eines Spiels dürfen den Raum nicht anhalten. */
function autoPlay(room, actor, rnd) {
  const game = getGame(room.match.gameId);
  try {
    play(room, actor, game.auto(room.match.state, actor, rnd), rnd);
    return true;
  } catch (error) {
    console.error(game.id, error);
    return false;
  }
}

/** Alle genannten Personen erledigen, was gerade von ihnen verlangt ist. */
function finish(room, ids, rnd) {
  const match = room.match;
  const game = getGame(match.gameId);
  const turn = match.turn;
  let changed = false;
  for (let i = 0; i < 60 && match.turn === turn; i++) {
    const id = actorsOf(game, match.state).find((a) => ids.includes(a));
    if (!id || !autoPlay(room, id, rnd)) break;
    changed = true;
  }
  return changed;
}

/** Bots ziehen lassen und abgelaufene Zeit auswerten. Regelmäßig vom Gastgeber aufgerufen. */
export function tick(room, now, rnd) {
  const match = room.match;
  if (!match || match.state.over) return false;
  const game = getGame(match.gameId);
  // Echtzeit-Spiele rechnen in jedem Takt selbst weiter
  if (game.step) {
    setState(match, game.step(match.state, rnd));
    return true;
  }
  if (match.since === null) {
    match.since = now;
    match.botAt = now;
    return false;
  }
  // Voller Stich oder neue Auflösung: die Bots warten einen Moment
  const { show, trick, order } = match.state;
  const moment = `${show?.n ?? 0}|${trick && trick.length === order.length ? JSON.stringify(trick) : ''}`;
  if (moment !== (match.moment ?? '0|')) {
    match.moment = moment;
    if (moment !== `${show?.n ?? 0}|`) match.botAt = now + SHOW_PAUSE / 2;
    else if (show) match.botAt = now + SHOW_PAUSE;
  }
  const actors = actorsOf(game, match.state);
  const bot = actors.find((id) => find(room, id)?.bot);
  if (bot && now - match.botAt >= BOT_DELAY) {
    match.botAt = now;
    return autoPlay(room, bot, rnd);
  }
  const seconds = secondsOf(game, match);
  if (!seconds || now - match.since < seconds * 1000) return false;
  if (game.expire) {
    setState(match, game.expire(match.state, rnd));
    return true;
  }
  return finish(room, actors, rnd);
}

const hostOnly = (id) => { if (id !== HOST_ID) fail('Das darf nur der Gastgeber.'); };
const recent = (list, id, now, span) => list.filter((e) => e.from === id && now - e.at < span).length;

/** Verarbeitet eine Nachricht eines Sitzplatzes. Wirft RoomError bei Ungültigem. */
export function handle(room, id, msg, now, rnd) {
  const player = find(room, id);
  if (!player || !msg || typeof msg.t !== 'string') fail('Ungültige Anfrage.');
  switch (msg.t) {
    case 'chat': {
      const text = String(msg.text ?? '').replace(/\s+/g, ' ').trim().slice(0, CHAT_LENGTH);
      if (!text) return;
      if (recent(room.chat, id, now, 5000) >= 5) fail('Nicht so schnell.');
      room.chat.push({ id: room.seq++, from: id, name: player.name, color: player.color, text, at: now });
      room.chat = room.chat.slice(-CHAT_KEEP);
      return;
    }
    case 'react': {
      if (!REACTIONS.includes(msg.emoji)) fail('Unbekannte Reaktion.');
      if (recent(room.reactions, id, now, 3000) >= 6) return;
      room.reactions.push({ id: room.seq++, from: id, name: player.name, emoji: msg.emoji, at: now });
      room.reactions = room.reactions.slice(-12);
      return;
    }
    case 'select': {
      hostOnly(id);
      if (room.match) fail('Erst zurück in die Lobby.');
      if (!getGame(msg.gameId)) fail('Dieses Spiel gibt es nicht.');
      room.gameId = msg.gameId;
      return;
    }
    case 'option': {
      hostOnly(id);
      if (room.match) fail('Erst zurück in die Lobby.');
      const option = optionsOf(getGame(room.gameId)).find((o) => o.key === msg.key);
      if (!option || !option.choices.some(([value]) => value === msg.value)) fail('Diese Einstellung gibt es nicht.');
      room.options[room.gameId] = { ...room.options[room.gameId], [msg.key]: msg.value };
      return;
    }
    case 'lock':
      hostOnly(id);
      room.locked = !room.locked;
      return;
    case 'ready':
      // Nur eine Anzeige; starten darf der Gastgeber jederzeit
      if (room.match) return;
      player.ready = !player.ready;
      return;
    case 'bot':
      hostOnly(id);
      addBot(room);
      return;
    case 'seat': {
      // Bots in der Sitzreihenfolge verschieben; sie bestimmt, wer nach wem dran ist
      hostOnly(id);
      if (room.match) fail('Umsetzen geht nur in der Lobby.');
      const people = room.players.filter((p) => !p.screen);
      const at = people.findIndex((p) => p.id === String(msg.id));
      const other = people[at + (msg.dir < 0 ? -1 : 1)];
      if (!people[at]?.bot || !other) return;
      const [a, b] = [room.players.indexOf(people[at]), room.players.indexOf(other)];
      [room.players[a], room.players[b]] = [room.players[b], room.players[a]];
      return;
    }
    case 'start':
      hostOnly(id);
      startMatch(room, rnd);
      return;
    case 'lobby':
      hostOnly(id);
      room.match = null;
      return;
    case 'kick':
      hostOnly(id);
      const gone = find(room, String(msg.id));
      // Wer nur die Verbindung verloren hat, darf später wiederkommen
      if (gone?.token && gone.id !== HOST_ID && gone.online) room.banned = [...(room.banned ?? []), gone.token].slice(-20);
      leave(room, String(msg.id), 'wurde entfernt');
      return;
    case 'move': {
      const match = room.match;
      if (!match) fail('Gerade läuft kein Spiel.');
      // Nachzügler aus der vorigen Runde und doppelt zugestellte Züge still verwerfen
      if (msg.n !== undefined && msg.n !== match.n) return;
      if (typeof msg.mid === 'string') {
        const key = `${id}:${msg.mid.slice(0, 24)}`;
        match.seen ??= [];
        if (match.seen.includes(key)) return;
        match.seen = [...match.seen.slice(-60), key];
      }
      const game = getGame(match.gameId);
      let actor = id;
      // Der Gastgeber darf für jemanden weiterspielen, der die Verbindung verloren hat.
      const actors = actorsOf(game, match.state);
      if (id === HOST_ID && !game.actors && !actors.includes(id) && find(room, actors[0])?.online === false) actor = actors[0];
      // Manches muss das Gastgeber-Gerät auch ohne eigenen Platz liefern (z. B. Musik)
      const service = id === HOST_ID && player.screen && game.hostMove?.(msg.move);
      if (!service && !match.players.includes(actor)) fail('Du spielst in dieser Runde nicht mit.');
      play(room, actor, msg.move, rnd);
      return;
    }
    case 'skip': {
      hostOnly(id);
      const match = room.match;
      if (!match) fail('Gerade läuft kein Spiel.');
      finish(room, actorsOf(getGame(match.gameId), match.state).filter((a) => find(room, a)?.online === false), rnd);
      return;
    }
    default:
      fail('Unbekannte Anfrage.');
  }
}

/** Sicht eines Sitzplatzes: ohne fremde Schlüssel, Spielstand durch game.view gefiltert. */
export function snapshot(room, id) {
  const match = room.match;
  return JSON.parse(JSON.stringify({
    code: room.code,
    me: id,
    host: HOST_ID,
    locked: !!room.locked,
    gameId: room.gameId,
    settings: settingsFor(room, room.gameId),
    players: room.players.map(({ id: pid, name, avatar, color, online, bot, screen, ready }) => ({ id: pid, name, avatar, color, online, bot: !!bot, screen: !!screen, ready: !!ready })),
    match: match && {
      n: match.n,
      id: match.id,
      aborted: !!match.aborted,
      seconds: match.ended ? Math.round((match.ended - match.started) / 1000) : 0,
      gameId: match.gameId,
      players: match.players,
      limit: getGame(match.gameId).hideClock ? 0 : secondsOf(getGame(match.gameId), match),
      // Bei geheimen Zügen erfährt jede Person nur, ob sie selbst dran ist
      actors: actorsOf(getGame(match.gameId), match.state).filter((a) => a === id || !getGame(match.gameId).secretTurns?.(match.state)),
      turn: match.turn,
      state: getGame(match.gameId).view(match.state, id),
    },
    chat: room.chat.map(({ at, ...entry }) => entry),
    reactions: room.reactions.map(({ at, ...entry }) => entry),
  }));
}

/** Gespeicherten Raum nach dem Neuladen bereinigen: Spiele können inzwischen anders heißen. */
export function restore(room) {
  room.options ??= {};
  room.banned ??= [];
  // Runden aus einer älteren Fassung passen nicht mehr zu den Regeln
  if (room.v !== STATE_VERSION) { room.match = null; room.v = STATE_VERSION; }
  if (!getGame(room.gameId)) room.gameId = DEFAULT_GAME;
  if (room.match && !getGame(room.match.gameId)) room.match = null;
  return room;
}
