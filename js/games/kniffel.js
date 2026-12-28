// Kniffel: Regeln in kniffel/logic.js, Oberfläche in kniffel/view.js.
import { create, action, auto, view, turnOf, removePlayer } from './kniffel/logic.js';
import mount from './kniffel/view.js';

export default {
  id: 'kniffel',
  category: 'wuerfel',
  name: 'Kniffel',
  emoji: '🎲',
  tagline: 'Würfeln, festhalten, punkten',
  min: 2,
  max: 8,
  create, action, auto, view, turnOf, removePlayer, mount,
};
