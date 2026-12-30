// Statistik auf diesem Gerät: reine Funktionen, ohne DOM und ohne Server.
import { totals } from '../games/kniffel/logic.js';

export const emptyStats = () => ({ booked: [], people: {} });

export function winnersOf(gameId, state) {
  if (gameId === 'kniffel') {
    const top = Math.max(...state.order.map((id) => totals(state.sheets[id]).total));
    return state.order.filter((id) => totals(state.sheets[id]).total === top);
  }
  return state.winners ?? (state.winner ? [state.winner] : []);
}

/** Spielpunkte, soweit das Spiel welche kennt. */
export function scoreOf(gameId, state, id) {
  if (gameId === 'kniffel') return totals(state.sheets[id]).total;
  const value = state.score?.[id] ?? state.wins?.[id] ?? (gameId === 'uno' && state.target ? state.points[id] : undefined);
  return Number.isFinite(value) ? value : null;
}

// Bei diesen Spielen sind Punkte Strafpunkte
const LOWER_IS_BETTER = ['phase10'];

const blank = () => ({ played: 0, wins: 0, losses: 0, draws: 0, points: 0, scored: 0, best: null, seconds: 0, streak: 0, longest: 0 });

/**
 * Bucht eine beendete Runde genau einmal. names: Sitzplätze, die auf diesem Gerät zählen ({ id: Name }).
 * Abgebrochene Runden zählen nicht. Liefert den neuen Stand oder null, wenn nichts zu buchen war.
 */
export function book(stats, match, names, now) {
  const { state } = match ?? {};
  if (!state?.over || match.aborted || !match.id || stats.booked.includes(match.id)) return null;
  const seats = Object.keys(names).filter((id) => match.players.includes(id));
  if (!seats.length) return null;
  const next = structuredClone(stats);
  next.booked = [...next.booked, match.id].slice(-500);
  const winners = winnersOf(match.gameId, state);
  const draw = !winners.length || (winners.length === match.players.length && match.players.length > 1);
  for (const id of seats) {
    const person = (next.people[names[id]] ??= { games: {}, streak: 0, longest: 0, since: now });
    const game = (person.games[match.gameId] ??= blank());
    game.played += 1;
    game.seconds += match.seconds ?? 0;
    const won = !draw && winners.includes(id);
    if (draw) game.draws += 1;
    else if (won) game.wins += 1;
    else game.losses += 1;
    person.streak = won ? person.streak + 1 : 0;
    person.longest = Math.max(person.longest, person.streak);
    const score = scoreOf(match.gameId, state, id);
    if (score !== null) {
      game.points += score;
      game.scored += 1;
      const pick = LOWER_IS_BETTER.includes(match.gameId) ? Math.min : Math.max;
      game.best = game.best === null ? score : pick(game.best, score);
    }
  }
  return next;
}

export function summary(person) {
  const games = Object.entries(person.games);
  const sum = (key) => games.reduce((n, [, g]) => n + g[key], 0);
  const played = sum('played');
  const favorite = [...games].sort((a, b) => b[1].played - a[1].played)[0]?.[0] ?? null;
  return { played, wins: sum('wins'), losses: sum('losses'), draws: sum('draws'), seconds: sum('seconds'), rate: played ? Math.round((100 * sum('wins')) / played) : 0, favorite, kinds: games.length };
}

export const ACHIEVEMENTS = [
  ['🥇', 'Erster Sieg', (s) => s.wins >= 1],
  ['🏆', '10 Siege', (s) => s.wins >= 10],
  ['🔥', '3 Siege in Folge', (s, p) => p.longest >= 3],
  ['🎮', '25 Runden gespielt', (s) => s.played >= 25],
  ['🧭', '10 verschiedene Spiele', (s) => s.kinds >= 10],
  ['⏳', '5 Stunden am Tisch', (s) => s.seconds >= 18000],
];
