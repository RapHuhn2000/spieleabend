// Gastgeber-Seite: nimmt Verbindungen an, führt den Raum und verteilt den Stand.
import { peerId, PING_EVERY, MAX_MESSAGE, VERSION } from './config.js';
import { join, touch, leave, handle, snapshot, updatePresence, tick, RoomError, HOST_ID } from '../core/room.js';
import { newCode, random } from '../core/codes.js';

/**
 * @param {object} options
 * @param {object} options.room     Raumzustand (neu oder nach Neuladen wiederhergestellt)
 * @param {boolean} options.fresh   true: bei belegtem Code einen neuen wählen
 * @param options.onState           (snapshot, room)
 * @param options.onStatus          ('connecting' | 'online' | 'reconnecting')
 * @param options.onError           (text) – Hinweis
 * @param options.onFatal           (text) – Sitzung beendet
 */
export function startHost({ room, fresh, onState, onStatus, onError, onFatal }) {
  const links = new Map(); // conn -> { id, last }
  let peer = null;
  let closed = false;
  let retry = 0;
  let tries = 0;
  let ownLast = '';

  const send = (conn, msg) => { if (conn.open) conn.send(JSON.stringify(msg)); };

  function publish() {
    if (closed) return;
    updatePresence(room, Date.now());
    for (const [conn, link] of links) {
      if (!link.id) continue;
      if (!room.players.some((p) => p.id === link.id)) {
        send(conn, { t: 'error', fatal: true, text: 'Der Gastgeber hat dich entfernt.' });
        links.delete(conn);
        continue;
      }
      const state = JSON.stringify(snapshot(room, link.id));
      if (state !== link.last && conn.open) {
        link.last = state;
        conn.send(`{"t":"state","state":${state}}`);
      }
    }
    const mine = snapshot(room, HOST_ID);
    const key = JSON.stringify(mine);
    if (key !== ownLast) {
      ownLast = key;
      onState(mine, room);
    }
  }

  function receive(conn, data) {
    if (closed || typeof data !== 'string' || data.length > MAX_MESSAGE) return;
    const link = links.get(conn);
    if (!link) return;
    // Mehr als 40 Nachrichten je Sekunde sind kein Mensch mehr
    const second = Math.floor(Date.now() / 1000);
    if (link.second !== second) { link.second = second; link.count = 0; }
    if (++link.count > 40) return;
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    const now = Date.now();
    try {
      if (msg?.t === 'hello') {
        if (msg.v !== VERSION) throw new RoomError('Spiel wurde aktualisiert. Bitte bei beiden die Seite neu laden.');
        const player = join(room, msg.profile, msg.token, now);
        // Alte Verbindung desselben Platzes ersetzen (z. B. nach Neuladen)
        for (const [other, info] of links) {
          if (other !== conn && info.id === player.id) { links.delete(other); other.close(); }
        }
        link.id = player.id;
        link.last = '';
      } else {
        if (!link.id) return;
        if (!room.players.some((p) => p.id === link.id)) return;
        touch(room, link.id, now);
        if (msg?.t === 'ping' || msg?.t === 'pong') {
          if (msg.t === 'ping') send(conn, { t: 'pong' });
        } else if (msg?.t === 'leave') {
          leave(room, link.id);
          links.delete(conn);
        } else {
          handle(room, link.id, msg, now, random);
        }
      }
      publish();
    } catch (error) {
      if (!(error instanceof RoomError)) { console.error(error); return; }
      send(conn, { t: 'error', text: error.message, fatal: !link.id });
    }
  }

  function open() {
    if (closed) return;
    onStatus('connecting');
    peer = new window.Peer(peerId(room.code));
    const mine = peer;
    mine.on('open', () => { if (!closed && peer === mine) { tries = 0; fresh = false; onStatus('online'); publish(); } });
    mine.on('connection', (conn) => {
      // Fremde ohne Anmeldung nicht sammeln
      if ([...links.values()].filter((l) => !l.id).length >= 12) { conn.on('open', () => conn.close()); return; }
      links.set(conn, { id: null, last: '' });
      setTimeout(() => { if (links.get(conn)?.id === null) { links.delete(conn); conn.close(); } }, 10000);
      conn.on('data', (data) => receive(conn, data));
      conn.on('close', () => links.delete(conn));
    });
    mine.on('disconnected', () => {
      if (closed || peer !== mine) return;
      onStatus('reconnecting');
      retry = setTimeout(() => { if (!closed && !mine.destroyed) mine.reconnect(); }, 2000);
    });
    mine.on('error', (error) => {
      if (closed || peer !== mine) return;
      if (error.type === 'unavailable-id') {
        mine.destroy();
        if (++tries > 15) return onFatal('Der Raumcode ist belegt. Bitte einen neuen Raum erstellen.');
        if (fresh) room.code = newCode();
        // Nach einem Neuladen ist der alte Code noch kurz belegt
        retry = setTimeout(open, fresh ? 100 : 2000);
      } else if (error.type === 'browser-incompatible') {
        onFatal('Dieser Browser unterstützt keine Direktverbindungen (WebRTC).');
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(error.type)) {
        onStatus('reconnecting');
        if (mine.destroyed) retry = setTimeout(open, 3000);
      } else if (error.type !== 'peer-unavailable') {
        console.warn('PeerJS', error.type, error);
      }
    });
  }

  const beat = setInterval(() => {
    for (const [conn, link] of links) if (link.id) send(conn, { t: 'ping' });
    publish();
  }, PING_EVERY);

  const clock = setInterval(() => {
    try {
      if (tick(room, Date.now(), random)) publish();
    } catch (error) {
      console.error(error);
    }
  }, 100);

  // Nach Funkloch oder Ruhezustand merkt die Vermittlung oft nichts: neu anmelden, die Verbindungen bleiben
  const wake = () => {
    if (closed || !peer || peer.destroyed || globalThis.document?.visibilityState === 'hidden') return;
    if (peer.disconnected) peer.reconnect(); else peer.disconnect();
  };
  globalThis.addEventListener?.('online', wake);
  globalThis.document?.addEventListener?.('visibilitychange', wake);

  open();

  return {
    isHost: true,
    send(msg) {
      try {
        handle(room, HOST_ID, msg, Date.now(), random);
        publish();
      } catch (error) {
        if (error instanceof RoomError) onError(error.message); else throw error;
      }
    },
    /** notify=true: Gäste erfahren, dass der Raum geschlossen wurde. */
    close(notify) {
      if (notify) for (const conn of links.keys()) send(conn, { t: 'closed' });
      closed = true;
      globalThis.removeEventListener?.('online', wake);
      globalThis.document?.removeEventListener?.('visibilitychange', wake);
      clearInterval(beat);
      clearInterval(clock);
      clearTimeout(retry);
      const old = peer;
      // Kurz warten, damit die Abschiedsnachricht noch rausgeht
      setTimeout(() => old?.destroy(), notify ? 300 : 0);
    },
  };
}
