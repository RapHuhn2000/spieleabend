// Gast-Seite: verbindet sich mit dem Gastgeber, sendet Aktionen, empfängt den Stand.
import { peerId, PING_EVERY, HOST_SILENT_AFTER, VERSION } from './config.js';

export function joinHost({ code, token, profile, rejoin, onState, onStatus, onError, onFatal }) {
  let peer = null;
  let conn = null;
  let closed = false;
  let joined = false;
  let lost = !!rejoin;
  let heard = Date.now();
  let started = Date.now();
  let retry = 0;

  const send = (msg) => { if (conn?.open) { conn.send(JSON.stringify(msg)); return true; } return false; };

  function stop(text) {
    if (closed) return;
    close(false);
    onFatal(text);
  }

  function again(delay) {
    if (closed) return;
    lost = true;
    onStatus('reconnecting');
    clearTimeout(retry);
    retry = setTimeout(connect, delay);
  }

  function connect() {
    if (closed) return;
    retry = 0;
    peer?.destroy();
    conn = null;
    started = heard = Date.now();
    const mine = peer = new window.Peer();
    mine.on('open', () => {
      if (closed || peer !== mine) return;
      const link = conn = mine.connect(peerId(code), { reliable: true });
      link.on('open', () => send({ t: 'hello', v: VERSION, token, profile }));
      link.on('data', (data) => { if (!closed && conn === link) receive(data); });
      link.on('close', () => { if (!closed && conn === link) { conn = null; again(2000); } });
    });
    mine.on('error', (error) => {
      if (closed || peer !== mine) return;
      if (error.type === 'browser-incompatible') return stop('Dieser Browser unterstützt keine Direktverbindungen (WebRTC).');
      if (!joined && !lost && error.type === 'peer-unavailable') {
        return stop('Raum nicht gefunden. Stimmt der Code und ist der Gastgeber noch da?');
      }
      // Gastgeber lädt evtl. gerade neu
      again(3000);
    });
  }

  function receive(data) {
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    heard = Date.now();
    if (msg.t === 'state') {
      joined = true;
      lost = false;
      onStatus('online');
      onState(msg.state);
    } else if (msg.t === 'ping') {
      send({ t: 'pong' });
    } else if (msg.t === 'closed') {
      stop('Der Gastgeber hat den Raum geschlossen.');
    } else if (msg.t === 'error') {
      if (msg.fatal) stop(msg.text); else onError(msg.text);
    }
  }

  const beat = setInterval(() => {
    const now = Date.now();
    if (!joined && !lost && now - started > HOST_SILENT_AFTER) {
      return stop('Keine Antwort vom Gastgeber. Manche Netze blockieren Direktverbindungen – probiert dasselbe WLAN.');
    }
    if (retry) return;
    if (conn?.open && now - heard < HOST_SILENT_AFTER) send({ t: 'ping' });
    else if (now - heard >= HOST_SILENT_AFTER) again(0);
  }, PING_EVERY);

  // Netz wieder da oder Handy aufgeweckt: sofort neu verbinden statt auf die Frist zu warten
  const wake = () => {
    if (!closed && globalThis.document?.visibilityState !== 'hidden' && Date.now() - heard > PING_EVERY * 2) again(0);
  };
  globalThis.addEventListener?.('online', wake);
  globalThis.document?.addEventListener?.('visibilitychange', wake);

  function close(sayGoodbye) {
    if (sayGoodbye) send({ t: 'leave' });
    closed = true;
    globalThis.removeEventListener?.('online', wake);
    globalThis.document?.removeEventListener?.('visibilitychange', wake);
    clearInterval(beat);
    clearTimeout(retry);
    const old = peer;
    setTimeout(() => old?.destroy(), sayGoodbye ? 300 : 0);
  }

  onStatus(rejoin ? 'reconnecting' : 'connecting');
  connect();

  return {
    isHost: false,
    send(msg) { if (!send(msg)) onError('Keine Verbindung zum Gastgeber.'); },
    close,
  };
}
