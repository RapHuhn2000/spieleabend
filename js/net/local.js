// Ein Gerät für alle: derselbe Raum wie online, nur ohne Netz. Das Handy wird herumgereicht.
import { createRoom, join, handle, snapshot, tick, actorsOf, RoomError, HOST_ID } from '../core/room.js';
import { newToken, random } from '../core/codes.js';
import { getGame } from '../games/registry.js';

export function localRoom(names, profile) {
  const now = Date.now();
  const room = createRoom('LOKAL', { ...profile, name: names[0] }, newToken(), now);
  for (const name of names.slice(1)) join(room, { name }, newToken(), now);
  room.local = true;
  return room;
}

export function startLocal({ room, onState, onError }) {
  let viewer = HOST_ID;
  let last = '';

  function publish() {
    const match = room.match;
    // Wer als Nächstes handeln muss, bekommt das Gerät; Bots brauchen es nicht
    const next = match && actorsOf(getGame(match.gameId), match.state).find((id) => !room.players.find((p) => p.id === id)?.bot);
    viewer = match ? next ?? viewer : HOST_ID;
    const mine = snapshot(room, viewer);
    const key = JSON.stringify(mine);
    if (key !== last) {
      last = key;
      onState(mine, room);
    }
  }

  const clock = setInterval(() => {
    try {
      if (tick(room, Date.now(), random)) publish();
    } catch (error) {
      console.error(error);
    }
  }, 100);
  queueMicrotask(publish);

  return {
    isHost: true,
    local: true,
    send(msg) {
      try {
        if (msg.t === 'start' && getGame(room.gameId).online) throw new RoomError(`${getGame(room.gameId).name} braucht für jede Person ein eigenes Gerät.`);
        handle(room, msg.t === 'move' ? viewer : HOST_ID, msg, Date.now(), random);
        publish();
      } catch (error) {
        if (error instanceof RoomError) onError(error.message); else throw error;
      }
    },
    close() { clearInterval(clock); },
  };
}
