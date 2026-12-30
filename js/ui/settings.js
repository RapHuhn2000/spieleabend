// Einstellungen für Ton und Bewegung, gespeichert auf diesem Gerät.
import { $, store } from './dom.js';
import { soundPrefs, setSound } from './sound.js';

const CALM = 'spa-calm';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Wahr, wenn nichts Verzierendes bewegt werden soll (Einstellung oder Systemwunsch). */
export const calm = () => reduced() || store.get('localStorage', CALM) === true;

const paintCalm = () => document.documentElement.classList.toggle('calm', store.get('localStorage', CALM) === true);

export function initSettings() {
  paintCalm();
  const paintButton = () => { $('mute').textContent = soundPrefs().muted ? '🔇' : '🔊'; };
  const boxes = { 'set-sound': ['muted', true], 'set-effects': ['effects'], 'set-alerts': ['alerts'], 'set-music': ['music'] };
  paintButton();
  $('mute').onclick = () => {
    const prefs = soundPrefs();
    for (const [id, [key, inverted]] of Object.entries(boxes)) $(id).checked = inverted ? !prefs[key] : prefs[key];
    $('set-volume').value = prefs.volume;
    $('set-motion').checked = store.get('localStorage', CALM) !== true;
    $('settings-dialog').showModal();
  };
  for (const [id, [key, inverted]] of Object.entries(boxes)) {
    $(id).onchange = () => { setSound(key, inverted ? !$(id).checked : $(id).checked); paintButton(); };
  }
  $('set-volume').oninput = () => setSound('volume', Number($('set-volume').value));
  $('set-motion').onchange = () => { store.set('localStorage', CALM, !$('set-motion').checked); paintCalm(); };
}
