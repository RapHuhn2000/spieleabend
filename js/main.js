// Verdrahtung: Startseite, Sitzung (Gastgeber oder Gast), Lobby, Chat, Router.
import { $, el, store } from './ui/dom.js';
import { play } from './ui/sound.js';
import { initSettings } from './ui/settings.js';
import { toast, confetti } from './ui/effects.js';
import { showPodium, closePodium } from './ui/podium.js';
import { renderLobby } from './ui/lobby.js';
import './ui/tilt.js';
import './ui/fit.js';
import { showHelp } from './ui/help.js';
import { bookMatch, showStats, deleteStats } from './ui/stats.js';
import { screenMode, setupTv, isApp, keepAwake, qrImage } from './ui/screen.js';
import { createChat } from './ui/chat.js';
import { createRouter } from './core/router.js';
import { createRoom, restore, cleanName, AVATARS, COLORS } from './core/room.js';
import { newCode, newToken, normalizeCode, shortCode } from './core/codes.js';
import { getGame } from './games/registry.js';
import { startHost } from './net/host.js';
import { joinHost } from './net/guest.js';
import { startLocal, localRoom } from './net/local.js';

const SEAT = 'spa-seat';       // je Tab (sessionStorage): übersteht Neuladen
const PROFILE = 'spa-profile'; // je Gerät (localStorage)
const RESUME = 'spa-resume';   // je Gerät: Weg zurück, wenn der Tab zu war
const RESUME_HOURS = 6;

let session = null;
let last = null;

const send = (msg) => session?.send(msg);
const chat = createChat(send);
let moves = 0;
const router = createRouter($('game-root'), {
  send: (move) => send({ t: 'move', move, n: last?.match?.n, mid: `${Date.now().toString(36)}-${++moves}` }),
  skip: () => send({ t: 'skip' }),
  isHost: () => !!session?.isHost,
  sound: play,
  win: () => { confetti(); play('win'); },
});

const saved = store.get('localStorage', PROFILE);
const profile = {
  name: cleanName(saved?.name),
  avatar: AVATARS.includes(saved?.avatar) ? saved.avatar : AVATARS[Math.floor(Math.random() * AVATARS.length)],
  color: COLORS.includes(saved?.color) ? saved.color : COLORS[Math.floor(Math.random() * COLORS.length)],
};

/* ---------- Startseite ---------- */
function renderPickers() {
  const picker = (id, values, key, paint) => {
    $(id).replaceChildren(...values.map((value, i) => {
      const button = el('button', 'pick');
      button.type = 'button';
      button.setAttribute('aria-pressed', profile[key] === value);
      paint(button, value, i);
      button.onclick = () => {
        profile[key] = value;
        renderPickers();
        play('click');
      };
      return button;
    }));
  };
  picker('avatars', AVATARS, 'avatar', (b, v) => { b.textContent = v; b.setAttribute('aria-label', `Avatar ${v}`); });
  picker('colors', COLORS, 'color', (b, v, i) => { b.style.background = v; b.setAttribute('aria-label', `Farbe ${i + 1}`); });
}

function takeProfile() {
  profile.name = cleanName($('name').value);
  if (!profile.name) {
    $('name').focus();
    $('error').textContent = 'Bitte erst deinen Namen eingeben.';
    return false;
  }
  store.set('localStorage', PROFILE, profile);
  return true;
}

function show(view) {
  $('home').hidden = view !== 'home';
  $('room').hidden = view === 'home';
  $('lobby').hidden = view !== 'lobby';
  $('launch').hidden = view !== 'lobby';
  $('game').hidden = view !== 'game';
  $('leave').hidden = view === 'home';
  if (view !== 'game') $('to-lobby').hidden = true;
}

function goHome(message = '') {
  session = null;
  last = null;
  store.remove('sessionStorage', SEAT);
  router.close();
  countdown(null);
  screenMode(false);
  keepAwake(false);
  renderResume();
  document.body.classList.remove('local');
  holder = null;
  $('handover').hidden = true;
  chat.reset();
  setStatus('online');
  $('error').textContent = message;
  show('home');
}

const inviteLink = (code) => `${location.origin}${location.pathname}?raum=${code}`;

let shown = '';
function invite(code) {
  if (code === shown) return;
  shown = code;
  $('qr').hidden = true;
  qrImage(inviteLink(code))
    .then((url) => { if (shown === code) { $('qr').src = url; $('qr').hidden = false; } })
    .catch(() => { shown = ''; });
}

/* ---------- Zurück in den Raum ---------- */
function remember(kind, entry) {
  const all = store.get('localStorage', RESUME) ?? {};
  if (entry) all[kind] = { ...entry, at: Date.now() };
  else delete all[kind];
  store.set('localStorage', RESUME, all);
}

function renderResume() {
  const all = store.get('localStorage', RESUME) ?? {};
  const fresh = (entry) => entry && Date.now() - entry.at < RESUME_HOURS * 3600000;
  const button = (text, go) => {
    const node = el('button', 'btn gold w-full mt-2', text);
    node.type = 'button';
    node.onclick = go;
    return node;
  };
  const list = [];
  if (fresh(all.host) && all.host.room) {
    list.push(button(`↩ Eigenen Raum ${shortCode(all.host.room.code)} fortsetzen`, () => { if (online()) host(restore(all.host.room), false); }));
  }
  if (fresh(all.guest)) {
    list.push(button(`↩ Zurück in ${shortCode(all.guest.code)} als ${all.guest.name}`, () => { if (online() && takeProfile()) guest(all.guest.code, all.guest.token, true); }));
  }
  $('resume').replaceChildren(...list);
}

/* ---------- Sitzung ---------- */
function setStatus(status) {
  const banner = $('banner');
  banner.hidden = status === 'online';
  banner.textContent = status === 'connecting'
    ? '⏳ Verbinde…'
    : session?.isHost === false
      ? '📡 Gastgeber nicht erreichbar – verbinde neu…'
      : '📡 Verbindung zur Vermittlung weg – verbinde neu…';
}

// Zeigt die restliche Zugzeit; entschieden wird beim Gastgeber
let clock = { key: '', timer: 0 };
function countdown(match) {
  const key = match && match.limit && !match.state.over ? `${match.n}:${match.turn}` : '';
  if (key === clock.key) return;
  clearInterval(clock.timer);
  clock = { key, timer: 0 };
  $('timer').hidden = !key;
  if (!key) return;
  const end = Date.now() + match.limit * 1000;
  const paint = () => { $('timer').textContent = `⏱ ${Math.max(0, Math.ceil((end - Date.now()) / 1000))} s`; };
  paint();
  clock.timer = setInterval(paint, 500);
}

function onState(snapshot) {
  const before = last;
  last = snapshot;
  $('code').textContent = shortCode(snapshot.code);
  screenMode(!!snapshot.players.find((p) => p.id === snapshot.me)?.screen);
  const local = !!session?.local;
  keepAwake(!!session?.isHost);
  document.body.classList.toggle('local', local);
  if (!local) invite(snapshot.code);
  $('lock').hidden = local || !session?.isHost;
  $('lock').textContent = snapshot.locked ? '🔒 Niemand kommt mehr rein' : '🔓 Raum ist offen';
  $('lock').setAttribute('aria-pressed', snapshot.locked);
  if (local) handover(snapshot);
  chat.render(snapshot);
  const inGame = !!snapshot.match;
  show(inGame ? 'game' : 'lobby');
  if (inGame) {
    const game = getGame(snapshot.match.gameId);
    $('game-title').textContent = `${game.emoji} ${game.name}`;
    if (!before?.match) play('turn');
    router.render(snapshot);
    $('game').dataset.game = snapshot.match.gameId;
    $('game').dataset.cat = getGame(snapshot.match.gameId)?.category ?? '';
    if (snapshot.match.state.over) count(snapshot);
    countdown(snapshot.match);
    showPodium(snapshot.match, snapshot.players);
    $('to-lobby').hidden = !session?.isHost;
    renderManage(snapshot);
    $('again').hidden = !session?.isHost || !snapshot.match.state.over;
  } else {
    router.close();
    countdown(null);
    closePodium();
    renderLobby(snapshot, send);
  }
}

// Gastgeber kann auch mitten im Spiel jemanden entfernen
function renderManage(snapshot) {
  const others = snapshot.players.filter((p) => !p.screen && p.id !== snapshot.me);
  const box = $('manage');
  box.hidden = !session?.isHost || !!session.local || !others.length;
  if (box.hidden) return;
  const off = others.filter((p) => !p.online);
  $('manage-title').textContent = off.length ? `👥 Spieler verwalten – ${off.map((p) => p.name).join(', ')} offline` : '👥 Spieler verwalten';
  $('manage-list').replaceChildren(...others.map((player) => {
    const item = el('li', player.online ? 'player' : 'player off');
    item.style.setProperty('--c', player.color);
    const kick = el('button', 'btn', 'Entfernen');
    kick.type = 'button';
    kick.onclick = () => { if (confirm(`${player.name} aus der Runde entfernen?`)) send({ t: 'kick', id: player.id }); };
    item.append(el('span', 'avatar', player.avatar), el('span', 'pname', player.name), el('span', 'tags', player.online ? '' : 'offline'), kick);
    return item;
  }));
}

// Online zählt nur der eigene Platz, am gemeinsamen Gerät alle Menschen
function count(snapshot) {
  const mine = session?.local ? snapshot.players.filter((p) => !p.bot) : snapshot.players.filter((p) => p.id === snapshot.me);
  bookMatch(snapshot.match, Object.fromEntries(mine.map((p) => [p.id, p.name])));
}

// Beim Weiterreichen erst verdecken, damit niemand fremde Karten sieht
let holder = null;
function handover(snapshot) {
  const match = snapshot.match;
  if (!match) holder = null;
  if (!match || match.state.over) { $('handover').hidden = true; return; }
  if (holder === snapshot.me) return;
  holder = snapshot.me;
  router.close();
  $('handover-name').textContent = snapshot.players.find((p) => p.id === snapshot.me)?.name ?? '';
  $('handover').hidden = false;
  $('handover-ok').focus();
}

const callbacks = {
  onStatus: setStatus,
  onError: (text) => { toast(text); play('error'); },
  onFatal: (text) => { session?.close(false); goHome(text); },
};

function enterRoomView(code) {
  chat.reset();
  $('error').textContent = '';
  $('code').textContent = code;
  $('players').replaceChildren();
  $('games').replaceChildren();
  $('player-count').textContent = '';
  $('lobby-hint').textContent = 'Verbinde…';
  $('start').hidden = true;
  show('lobby');
}

function host(room, fresh) {
  enterRoomView(room.code);
  session = startHost({
    ...callbacks,
    room,
    fresh,
    onState(snapshot, current) {
      store.set('sessionStorage', SEAT, { host: true, room: current });
      remember('host', { room: current });
      onState(snapshot);
    },
  });
}

function guest(code, token, rejoin) {
  enterRoomView(code);
  session = joinHost({
    ...callbacks,
    code,
    token,
    rejoin,
    profile,
    onState(snapshot) {
      store.set('sessionStorage', SEAT, { host: false, code, token });
      remember('guest', { code, token, name: snapshot.players.find((p) => p.id === snapshot.me)?.name ?? profile.name });
      onState(snapshot);
    },
  });
}

function online() {
  if (window.Peer) return true;
  $('error').textContent = 'PeerJS konnte nicht geladen werden. Prüf deine Internetverbindung und lade neu.';
  return false;
}

$('create').onclick = () => {
  if (!online() || !takeProfile()) return;
  host(createRoom(newCode(), profile, newToken(), Date.now()), true);
};

$('screen').onclick = () => {
  if (!online()) return;
  host(createRoom(newCode(), profile, newToken(), Date.now(), true), true);
};

function playLocal(room) {
  enterRoomView(room.code);
  session = startLocal({
    room,
    onError: callbacks.onError,
    onState(snapshot, current) {
      store.set('sessionStorage', SEAT, { local: true, room: current });
      onState(snapshot);
    },
  });
}

$('local').onclick = () => {
  const names = (prompt('Wer spielt mit? Namen mit Komma trennen:', profile.name ? `${profile.name}, ` : '') ?? '')
    .split(',').map(cleanName).filter(Boolean).slice(0, 10);
  if (names.length < 2) {
    $('error').textContent = 'Mindestens zwei Namen, mit Komma getrennt.';
    return;
  }
  playLocal(localRoom(names, profile));
};

$('handover-ok').onclick = () => { $('handover').hidden = true; };
$('lock').onclick = () => send({ t: 'lock' });

$('join-form').onsubmit = (event) => {
  event.preventDefault();
  if (!online() || !takeProfile()) return;
  const code = normalizeCode($('join-code').value);
  if (!code) {
    $('error').textContent = 'Der Raumcode hat vier Zeichen, zum Beispiel K7QM.';
    return;
  }
  // War dieses Gerät schon in dem Raum, gehört ihm derselbe Platz
  const old = store.get('localStorage', RESUME)?.guest;
  guest(code, old?.code === code ? old.token : newToken(), false);
};

$('leave').onclick = () => {
  if (session?.isHost && !confirm(session.local ? 'Spielabend beenden?' : 'Raum schließen? Alle werden getrennt.')) return;
  if (session && !session.local) remember(session.isHost ? 'host' : 'guest', null);
  session?.close(true);
  goHome();
};

$('open-stats').onclick = showStats;
$('stats-delete').onclick = deleteStats;
$('start').onclick = () => send({ t: 'start' });
$('add-bot').onclick = () => send({ t: 'bot' });
$('lobby-help').onclick = () => { if (last) showHelp(getGame(last.gameId)); };
$('game-help').onclick = () => { if (last?.match) showHelp(getGame(last.match.gameId)); };
$('to-lobby').onclick = () => send({ t: 'lobby' });
$('again').onclick = () => send({ t: 'start' });

$('copy').onclick = async () => {
  if (!last) return;
  const link = inviteLink(last.code);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: 'Spieleabend', url: link }); return; } catch { /* abgebrochen */ }
  }
  try {
    await navigator.clipboard.writeText(link);
    toast('Einladungslink kopiert');
  } catch {
    prompt('Link zum Verschicken:', link);
  }
};

initSettings();

/* ---------- Start ---------- */
$('name').value = profile.name;
renderPickers();

const invited = normalizeCode(new URLSearchParams(location.search).get('raum'));
if (invited) $('join-code').value = invited;

const seat = store.get('sessionStorage', SEAT);
// Ein Einladungslink in einen anderen Raum geht vor
const seatCode = seat?.host ? seat.room?.code : seat?.code;
if (seat?.local && !invited) {
  playLocal(restore(seat.room));
} else if (seatCode && (!invited || invited === seatCode) && window.Peer) {
  if (seat.host) host(restore(seat.room), false);
  else guest(seat.code, seat.token, true);
} else {
  renderResume();
  show('home');
}

setupTv();
// In der App geht es ohne Startseite direkt als Fernseher los
if (isApp() && !session) $('screen').click();
