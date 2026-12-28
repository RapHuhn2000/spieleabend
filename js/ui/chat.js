// Chat und Reaktionen. Nachrichten haben laufende Nummern, damit nichts doppelt erscheint.
import { $, el } from './dom.js';
import { floatReaction } from './effects.js';
import { play } from './sound.js';
import { REACTIONS } from '../core/room.js';

export function createChat(send) {
  let lastChat = 0;
  let lastReaction = null;

  $('reactions').replaceChildren(...REACTIONS.map((emoji) => {
    const button = el('button', 'react', emoji);
    button.type = 'button';
    button.setAttribute('aria-label', `Reaktion ${emoji}`);
    button.onclick = () => send({ t: 'react', emoji });
    return button;
  }));

  $('chat-form').onsubmit = (event) => {
    event.preventDefault();
    const input = $('chat-input');
    if (!input.value.trim()) return;
    send({ t: 'chat', text: input.value });
    input.value = '';
  };

  function render(snapshot) {
    const list = $('chat-list');
    const fresh = snapshot.chat.filter((entry) => entry.id > lastChat);
    for (const entry of fresh) {
      const item = el('li', entry.from ? (entry.from === snapshot.me ? 'own' : '') : 'system');
      if (entry.from) {
        const who = el('b', '', `${entry.name}: `);
        who.style.color = entry.color;
        item.append(who);
      }
      item.append(document.createTextNode(entry.text));
      list.append(item);
    }
    while (list.children.length > 50) list.firstChild.remove();
    if (fresh.length) {
      list.scrollTop = list.scrollHeight;
      if (lastChat && fresh.some((e) => e.from !== snapshot.me)) play(fresh.some((e) => e.from) ? 'chat' : 'join');
      lastChat = fresh.at(-1).id;
    }

    const newest = snapshot.reactions.at(-1)?.id ?? 0;
    // Beim ersten Stand nur merken, nicht nachspielen
    if (lastReaction !== null) {
      for (const r of snapshot.reactions) if (r.id > lastReaction) floatReaction(r.emoji, r.name);
    }
    lastReaction = Math.max(lastReaction ?? 0, newest);
  }

  function reset() {
    lastChat = 0;
    lastReaction = null;
    $('chat-list').replaceChildren();
  }

  return { render, reset };
}
