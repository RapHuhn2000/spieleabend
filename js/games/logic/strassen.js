// Straßenkönig: Straßen kaufen, Häuser bauen, Miete kassieren. Reine Regeln ohne DOM.
import { base, best, copy, drop, end, fail, isInt, shuffle } from './kit.js';

export const COLORS = ['#8d5a3b', '#8ecdf5', '#e0559a', '#f59a2c', '#e2403a', '#f5d32c', '#2ea65a', '#2f55c4'];
const HOUSE_COST = [50, 50, 100, 100, 150, 150, 200, 200];

const street = (group, price, rent) => ({ type: 'street', group, price, rent });
const station = () => ({ type: 'station', price: 200 });
const works = () => ({ type: 'works', price: 150 });
const plain = (type, name, amount) => ({ type, name, amount });
const luck = () => plain('luck', 'Glück');
const hood = () => plain('hood', 'Nachbarschaft');

export const BOARD = [
  plain('start', 'Start'),
  street(0, 60, [2, 10, 30, 90, 160, 250]), hood(), street(0, 60, [4, 20, 60, 180, 320, 450]),
  plain('tax', 'Einkommensteuer', 200), station(),
  street(1, 100, [6, 30, 90, 270, 400, 550]), luck(), street(1, 100, [6, 30, 90, 270, 400, 550]), street(1, 120, [8, 40, 100, 300, 450, 600]),
  plain('visit', 'Gefängnis'),
  street(2, 140, [10, 50, 150, 450, 625, 750]), works(), street(2, 140, [10, 50, 150, 450, 625, 750]), street(2, 160, [12, 60, 180, 500, 700, 900]),
  station(),
  street(3, 180, [14, 70, 200, 550, 750, 950]), hood(), street(3, 180, [14, 70, 200, 550, 750, 950]), street(3, 200, [16, 80, 220, 600, 800, 1000]),
  plain('park', 'Frei Parken'),
  street(4, 220, [18, 90, 250, 700, 875, 1050]), luck(), street(4, 220, [18, 90, 250, 700, 875, 1050]), street(4, 240, [20, 100, 300, 750, 925, 1100]),
  station(),
  street(5, 260, [22, 110, 330, 800, 975, 1150]), street(5, 260, [22, 110, 330, 800, 975, 1150]), works(), street(5, 280, [24, 120, 360, 850, 1025, 1200]),
  plain('gojail', 'Ab ins Gefängnis'),
  street(6, 300, [26, 130, 390, 900, 1100, 1275]), street(6, 300, [26, 130, 390, 900, 1100, 1275]), hood(), street(6, 320, [28, 150, 450, 1000, 1200, 1400]),
  station(), luck(),
  street(7, 350, [35, 175, 500, 1100, 1300, 1500]), plain('tax', 'Luxussteuer', 100), street(7, 400, [50, 200, 600, 1400, 1700, 2000]),
];
const JAIL = 10;
const owned = BOARD.flatMap((f, i) => (f.price ? [i] : []));
export const groupOf = (i) => BOARD.flatMap((f, k) => (f.type === BOARD[i].type && f.group === BOARD[i].group ? [k] : []));

// Namen der 28 kaufbaren Felder in Brettreihenfolge, je Brett
const NAMES = [
  ['Entengasse', 'Krähenweg', 'Nordbahnhof', 'Mühlenweg', 'Brunnenstraße', 'Ziegelhof', 'Lindenallee', 'Stromwerk', 'Buchenring', 'Ahornplatz',
    'Westbahnhof', 'Hafenkai', 'Speicherstraße', 'Leuchtturmweg', 'Rosengarten', 'Tulpenstraße', 'Dahlienplatz', 'Südbahnhof', 'Sonnenhügel', 'Mondgasse',
    'Wasserwerk', 'Sternwarte', 'Waldpark', 'Seeblick', 'Bergpromenade', 'Ostbahnhof', 'Goldufer', 'Kronenallee'],
  ['Halde Hoheward', 'Halde Haniel', 'Duisburg Hbf', 'Landschaftspark Duisburg', 'Innenhafen Duisburg', 'Tiger & Turtle', 'Gasometer Oberhausen', 'Emschergenossenschaft', 'CentrO', 'Schloss Oberhausen',
    'Essen Hbf', 'Zeche Zollverein', 'Villa Hügel', 'Baldeneysee', 'Westfalenpark', 'Dortmunder U', 'Signal Iduna Park', 'Dortmund Hbf', 'ZOOM Erlebniswelt', 'Nordsternpark',
    'Ruhrverband', 'Veltins-Arena', 'Henrichshütte Hattingen', 'Altstadt Hattingen', 'Burg Blankenstein', 'Bochum Hbf', 'Jahrhunderthalle', 'Schloss Strünkede'],
  ['Hamme', 'Hofstede', 'Wattenscheid Bf', 'Werne', 'Langendreer', 'Gerthe', 'Weitmar', 'Stadtwerke', 'Linden', 'Dahlhausen',
    'Langendreer Bf', 'Eisenbahnmuseum', 'Burgruine Hardenstein', 'Kemnader See', 'Tierpark', 'Stadtpark', 'Botanischer Garten', 'Dahlhausen Bf', 'Planetarium', 'Bergbau-Museum',
    'Wasserwerk Stiepel', 'Schauspielhaus', 'Ruhr-Universität', 'Ruhrstadion', 'Starlight-Halle', 'Bochum Hbf', 'Kortumstraße', 'Bermuda3Eck'],
  // Für Erwachsene: derber Kneipenhumor, nur Text
  ['Quickie-Gasse', 'Latten-Allee', 'Letzte Bahn zum Ex', 'Busenfreund-Weg', 'Popoklatscher-Pfad', 'Morgenlatten-Markt', 'Stöhnstraße', 'Gummi-Werk', 'Nippelblitzer-Ring', 'Arschversohler-Platz',
    'Taxi der Schande', 'Handschellen-Hinterhof', 'Knebelkai', 'Fessel-mich-Turm', 'Peitschen-Peter-Gasse', 'Dicke-Eier-Damm', 'Wackelpo-Platz', 'Walk of Shame', 'Dreier-Hügel', 'Rammler-Ring',
    'Gleitgel-Quelle', 'Swingerclub Zum Nassen Hirsch', 'Dildo-Discounter', 'Spanner-Spiegelsaal', 'Höhepunkt-Promenade', 'Heimweg ohne Schlüpfer', 'Domina Uschis Keller', 'Puff der Millionäre'],
];
export const BOARD_NAMES = ['Klassisch', 'Ruhrpott', 'Bochum', 'Nachtleben 18+'];
export const nameOf = (s, i) => (BOARD[i].price ? NAMES[s.rules?.board ?? 0][owned.indexOf(i)] : BOARD[i].name);

// Ereigniskarten: [Text, Art, Wert]; {39} steht für den Namen von Feld 39
const LUCK = [
  ['Rücke vor bis auf Start.', 'to', 0], ['Ausflug: {39}.', 'to', 39], ['Ein Besuch: {21}.', 'to', 21], ['Fahr zum Bahnhof: {15}.', 'to', 15],
  ['Weiter zum nächsten Bahnhof.', 'station'], ['Zum nächsten Werk.', 'works'], ['Du hast deine Schlüssel vergessen: 3 Felder zurück.', 'back', 3], ['Ab ins Gefängnis!', 'jail'],
  ['Du kommst einmal frei aus dem Gefängnis.', 'free'], ['Dein Flohmarktstand lief gut: 150 €.', 'money', 150], ['Die Bank zahlt Zinsen: 50 €.', 'money', 50], ['Zu schnell gefahren: 15 €.', 'money', -15],
  ['Du gibst eine Runde aus: zahl jedem 50 €.', 'each', -50], ['Dächer flicken: 25 € je Haus, 100 € je Hotel.', 'repair', [25, 100]], ['Weiter geht’s: {29}.', 'to', 29], ['Kreuzworträtsel gewonnen: 100 €.', 'money', 100],
];
const HOOD = [
  ['Rücke vor bis auf Start.', 'to', 0], ['Die Bank hat sich verrechnet: 200 € für dich.', 'money', 200], ['Zahnarzt: 50 €.', 'money', -50], ['Du verkaufst dein altes Rad: 50 €.', 'money', 50],
  ['Du kommst einmal frei aus dem Gefängnis.', 'free'], ['Ab ins Gefängnis!', 'jail'], ['Geburtstag! Jeder schenkt dir 10 €.', 'each', 10], ['Steuerrückzahlung: 20 €.', 'money', 20],
  ['Versicherung ausgezahlt: 100 €.', 'money', 100], ['Krankenhaus: 100 €.', 'money', -100], ['Schulfest: 50 € Beitrag.', 'money', -50], ['Du hilfst beim Umzug: 25 €.', 'money', 25],
  ['Die Straße wird erneuert: 40 € je Haus, 115 € je Hotel.', 'repair', [40, 115]], ['Zweiter Platz beim Kuchenwettbewerb: 10 €.', 'money', 10], ['Erbschaft: 100 €.', 'money', 100], ['Sommerfest organisiert: Jeder zahlt dir 25 €.', 'each', 25],
];

export const DEFAULTS = { board: 0, money: 1500, rounds: 0, auction: 1, parking: 0, double: 0, jailrent: 1, even: 1, deal: 0 };

/** Alles, was jemand besitzt, in Euro: Bargeld, Grundstücke und Häuser. */
export function worth(s, id) {
  return owned.reduce((sum, i) => {
    if (s.owner[i] !== id) return sum;
    const f = BOARD[i];
    return sum + (s.mortgaged[i] ? f.price / 2 : f.price) + (s.houses[i] ?? 0) * (f.type === 'street' ? HOUSE_COST[f.group] : 0);
  }, s.money[id] ?? 0);
}

const hasAll = (s, i, id) => groupOf(i).every((k) => s.owner[k] === id);

export function rentOf(s, i, dice = 7) {
  const f = BOARD[i];
  const id = s.owner[i];
  if (!id || s.mortgaged[i]) return 0;
  if (!s.rules.jailrent && s.jail[id] !== undefined) return 0;
  const count = groupOf(i).filter((k) => s.owner[k] === id).length;
  if (f.type === 'station') return 25 * 2 ** (count - 1);
  if (f.type === 'works') return (count === 2 ? 10 : 4) * dice;
  const houses = s.houses[i] ?? 0;
  return houses ? f.rent[houses] : f.rent[0] * (hasAll(s, i, id) ? 2 : 1);
}

const supply = (s) => {
  const built = Object.values(s.houses);
  return { houses: 32 - built.filter((n) => n < 5).reduce((a, b) => a + b, 0), hotels: 12 - built.filter((n) => n === 5).length };
};

export function canBuild(s, id, i) {
  const f = BOARD[i];
  if (f?.type !== 'street' || s.owner[i] !== id || !hasAll(s, i, id) || groupOf(i).some((k) => s.mortgaged[k])) return false;
  const n = s.houses[i] ?? 0;
  if (n >= 5 || s.money[id] < HOUSE_COST[f.group]) return false;
  if (s.rules.even && groupOf(i).some((k) => (s.houses[k] ?? 0) < n)) return false;
  const left = supply(s);
  return n === 4 ? left.hotels > 0 : left.houses > 0;
}

export function canSell(s, id, i) {
  const n = s.houses[i] ?? 0;
  if (s.owner[i] !== id || !n) return false;
  if (s.rules.even && groupOf(i).some((k) => (s.houses[k] ?? 0) > n)) return false;
  // Ein Hotel wird wieder zu vier Häusern – die müssen vorrätig sein
  return n < 5 || supply(s).houses >= 4;
}

export const canMortgage = (s, id, i) => s.owner[i] === id && !s.mortgaged[i] && !groupOf(i).some((k) => s.houses[k]);
export const redeemCost = (i) => Math.ceil(BOARD[i].price * 0.55);
export const canRedeem = (s, id, i) => s.owner[i] === id && !!s.mortgaged[i] && s.money[id] >= redeemCost(i);
export const tradeable = (s, id, i) => s.owner[i] === id && !groupOf(i).some((k) => s.houses[k]);
export const houseCost = (i) => HOUSE_COST[BOARD[i].group];

function tally(s) {
  s.worth = {};
  for (const id of s.order) {
    s.worth[id] = worth(s, id);
    const places = owned.filter((i) => s.owner[i] === id).length;
    s.tally[id] = `${s.money[id]} € · ${places} 🏠${s.jail[id] !== undefined ? ' · 🔒' : ''}${s.free[id] ? ' · 🔑' : ''}`;
  }
}

export function create(ids, rnd, settings = {}) {
  const rules = { ...DEFAULTS, ...settings };
  const s = {
    ...base(ids), rules, pos: {}, money: {}, jail: {}, free: {}, owner: {}, houses: {}, mortgaged: {},
    dice: [1, 1], rollNo: 0, doubles: 0, rolled: false, buy: null, auction: null, queue: [], debts: [], walk: null,
    offer: null, offered: 0, pot: 0, card: null, phase: 'roll', round: 1, turns: 0, luck: [], hood: [], worth: {}, log: [],
  };
  for (const id of ids) { s.pos[id] = 0; s.money[id] = rules.money; s.free[id] = 0; }
  if (rules.deal) {
    const pile = shuffle([...owned], rnd);
    for (const id of ids) for (let k = 0; k < rules.deal && pile.length; k++) s.owner[pile.pop()] = id;
  }
  s.msg = `{${ids[0]}} beginnt.`;
  tally(s);
  return s;
}

export function actors(s) {
  if (s.over) return [];
  if (s.phase === 'debt') return [s.debts[0].who];
  if (s.phase === 'auction') return [s.auction.turn];
  if (s.phase === 'trade') return [s.offer.to];
  return [s.order[s.turn]];
}

const say = (s, text) => { s.log.push(text); s.msg = s.log.slice(-3).join(' '); };

/** Zahlung an eine Person oder an die Bank (to = null). Reicht das Geld nicht, bleibt eine Schuld offen. */
function pay(s, who, amount, to = null, pot = false) {
  if (amount <= 0) return;
  if (s.money[who] < amount) { s.debts.push({ who, amount, to, pot }); return; }
  s.money[who] -= amount;
  if (to) s.money[to] += amount;
  else if (pot && s.rules.parking) s.pot += amount;
}

function jail(s, id) {
  s.pos[id] = JAIL;
  s.jail[id] = 0;
  s.doubles = 0;
  say(s, `{${id}} muss ins Gefängnis.`);
}

function arrive(s, id, to) {
  const from = s.pos[id];
  s.pos[id] = to;
  if (to <= from) {
    const salary = to === 0 && s.rules.double ? 400 : 200;
    s.money[id] += salary;
    say(s, `{${id}} kommt über Start: +${salary} €.`);
  }
}

function land(s, id, rnd, factor = 0) {
  const i = s.pos[id];
  const f = BOARD[i];
  const dice = s.dice[0] + s.dice[1];
  if (f.price) {
    const owner = s.owner[i];
    if (!owner) { s.buy = i; return; }
    if (owner === id) return;
    let rent = rentOf(s, i, dice);
    // Über eine Karte angekommen: Bahnhof doppelt, Werk zehnfach
    if (factor && rent) rent = f.type === 'works' ? 10 * dice : rent * 2;
    if (rent) {
      say(s, `{${id}} zahlt ${rent} € Miete an {${owner}}.`);
      pay(s, id, rent, owner);
    }
    return;
  }
  if (f.type === 'tax') { say(s, `{${id}} zahlt ${f.amount} € ${f.name}.`); pay(s, id, f.amount, null, true); }
  else if (f.type === 'gojail') jail(s, id);
  else if (f.type === 'park' && s.pot) { s.money[id] += s.pot; say(s, `{${id}} räumt den Jackpot ab: ${s.pot} €.`); s.pot = 0; }
  else if (f.type === 'luck' || f.type === 'hood') draw(s, id, f.type, rnd);
}

function draw(s, id, kind, rnd) {
  const cards = kind === 'luck' ? LUCK : HOOD;
  if (!s[kind].length) s[kind] = shuffle([...cards.keys()], rnd);
  const [raw, what, value] = cards[s[kind].pop()];
  const text = raw.replace(/\{(\d+)\}/g, (_, field) => nameOf(s, Number(field)));
  s.card = { title: kind === 'luck' ? 'Glück' : 'Nachbarschaft', text, by: id };
  const others = s.order.filter((o) => o !== id);
  if (what === 'money') {
    if (value > 0) s.money[id] += value;
    else pay(s, id, -value, null, true);
  } else if (what === 'each') {
    for (const other of others) {
      if (value > 0) pay(s, other, value, id);
      else pay(s, id, -value, other);
    }
  } else if (what === 'repair') {
    const cost = owned.filter((i) => s.owner[i] === id).reduce((sum, i) => sum + (s.houses[i] === 5 ? value[1] : (s.houses[i] ?? 0) * value[0]), 0);
    pay(s, id, cost, null, true);
  } else if (what === 'free') s.free[id] += 1;
  else if (what === 'jail') jail(s, id);
  else if (what === 'back') { s.pos[id] = (s.pos[id] + 40 - value) % 40; land(s, id, rnd); }
  else if (what === 'to') { arrive(s, id, value); land(s, id, rnd); }
  else {
    const to = owned.find((i) => BOARD[i].type === what && i > s.pos[id]) ?? owned.find((i) => BOARD[i].type === what);
    arrive(s, id, to);
    land(s, id, rnd, 2);
  }
}

function walk(s, id, steps, rnd) {
  arrive(s, id, (s.pos[id] + steps) % 40);
  land(s, id, rnd);
}

const fresh = { doubles: 0, rolled: false, buy: null, offered: 0, card: null };

function nextTurn(s) {
  s.turn = (s.turn + 1) % s.order.length;
  if (s.turn === 0) s.round += 1;
  s.turns += 1;
  Object.assign(s, fresh);
}

function finishByWorth(s, msg) {
  tally(s);
  end(s, best(s.order, (id) => s.worth[id]), msg);
}

function openAuction(s, field) {
  const bidders = [...s.order.slice(s.turn), ...s.order.slice(0, s.turn)];
  s.auction = { field, high: 0, leader: null, bidders, turn: bidders[0] };
}

/** Nach jedem Zug: was ist als Nächstes dran? */
function settle(s, rnd) {
  if (s.over) return;
  if (s.order.length < 2) { s.phase = 'over'; end(s, [...s.order], 'Alle anderen sind pleite.'); return; }
  if (s.debts.length) { s.phase = 'debt'; return; }
  if (s.walk) {
    const { id, steps } = s.walk;
    s.walk = null;
    walk(s, id, steps, rnd);
    settle(s, rnd);
    return;
  }
  if (s.buy !== null) { s.phase = 'buy'; return; }
  if (!s.auction && s.queue.length) openAuction(s, s.queue.shift());
  if (s.auction) { s.phase = 'auction'; return; }
  const id = s.order[s.turn];
  // Ein Pasch gibt einen weiteren Wurf, außer man sitzt inzwischen fest
  s.phase = !s.rolled || (s.doubles && s.jail[id] === undefined) ? 'roll' : 'end';
}

function roll(s, id, rnd) {
  const dice = [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)];
  const steps = dice[0] + dice[1];
  const pasch = dice[0] === dice[1];
  s.dice = dice;
  s.rollNo += 1;
  s.rolled = true;
  s.card = null;
  s.log = [`{${id}} würfelt ${dice[0]} + ${dice[1]}.`];
  s.msg = s.log[0];
  if (s.jail[id] !== undefined) {
    s.doubles = 0;
    if (pasch) { delete s.jail[id]; say(s, `Pasch! {${id}} ist frei.`); walk(s, id, steps, rnd); return; }
    s.jail[id] += 1;
    if (s.jail[id] < 3) return;
    delete s.jail[id];
    say(s, `{${id}} zahlt 50 € und kommt frei.`);
    pay(s, id, 50, null, true);
    s.walk = { id, steps };
    return;
  }
  s.doubles = pasch ? s.doubles + 1 : 0;
  if (s.doubles === 3) { jail(s, id); return; }
  walk(s, id, steps, rnd);
}

/** Jemanden aus der Runde nehmen (pleite oder gegangen). */
function leaveTable(s, who, creditor) {
  const free = [];
  for (const i of owned.filter((k) => s.owner[k] === who)) {
    delete s.houses[i];
    if (creditor) s.owner[i] = creditor;
    else { delete s.owner[i]; delete s.mortgaged[i]; free.push(i); }
  }
  if (s.offer && (s.offer.to === who || s.offer.from === who)) { s.phase = s.offer.back; s.offer = null; }
  s.debts = s.debts.filter((d) => d.who !== who).map((d) => (d.to === who ? { ...d, to: null } : d));
  if (s.walk?.id === who) s.walk = null;
  const was = drop(s, who);
  delete s.money[who];
  delete s.pos[who];
  delete s.jail[who];
  delete s.free[who];
  const a = s.auction;
  if (a) {
    a.bidders = a.bidders.filter((b) => b !== who);
    if (a.leader === who) { a.leader = null; a.high = 0; }
    if (!a.bidders.length) s.auction = null;
    else if (a.turn === who) [a.turn] = a.bidders;
  }
  // Frei gewordene Grundstücke werden versteigert
  if (s.rules.auction) s.queue.push(...free);
  if (was) {
    s.turns += 1;
    Object.assign(s, fresh);
  }
}

function bankrupt(s) {
  const { who, to } = s.debts[0];
  // Häuser gehen zum halben Preis zurück an die Bank
  for (const i of owned.filter((k) => s.owner[k] === who && s.houses[k])) s.money[who] += (s.houses[i] * houseCost(i)) / 2;
  const creditor = to && s.order.includes(to) ? to : null;
  if (creditor) { s.money[creditor] += s.money[who]; s.free[creditor] += s.free[who]; }
  say(s, `{${who}} ist pleite${creditor ? ` – alles geht an {${creditor}}` : ''}.`);
  leaveTable(s, who, creditor);
}

/** Höchstgebot bekommt den Zuschlag, sobald niemand sonst mehr bietet. */
function auctionStep(s, id, passed) {
  const a = s.auction;
  const at = a.bidders.indexOf(id);
  if (passed) a.bidders.splice(at, 1);
  const done = !a.bidders.length || (a.leader && a.bidders.length === 1 && a.bidders[0] === a.leader);
  if (done) {
    // Wer inzwischen nicht mehr zahlen kann, bekommt den Zuschlag nicht
    if (a.leader && s.money[a.leader] >= a.high) {
      s.money[a.leader] -= a.high;
      s.owner[a.field] = a.leader;
      say(s, `{${a.leader}} ersteigert ${nameOf(s, a.field)} für ${a.high} €.`);
    } else say(s, `Niemand bekommt ${nameOf(s, a.field)}.`);
    s.auction = null;
    return;
  }
  a.turn = a.bidders[(passed ? at : at + 1) % a.bidders.length];
}

const validList = (s, list, id) => Array.isArray(list) && new Set(list).size === list.length && list.every((i) => tradeable(s, id, i));

export function action(state, id, move, rnd) {
  if (state.over) fail('Die Runde ist vorbei.');
  if (!actors(state).includes(id)) fail('Du bist nicht dran.');
  const s = copy(state);
  const type = move?.type;
  const i = move?.field;
  const managing = ['roll', 'end', 'debt'].includes(s.phase);
  const turnFree = s.phase === 'roll' || s.phase === 'end';

  if (managing && type === 'build') {
    if (s.phase === 'debt' || !canBuild(s, id, i)) fail('Hier kannst du gerade nicht bauen.');
    s.money[id] -= houseCost(i);
    s.houses[i] = (s.houses[i] ?? 0) + 1;
    say(s, `{${id}} baut: ${nameOf(s, i)}.`);
  } else if (managing && type === 'sell') {
    if (!canSell(s, id, i)) fail('Hier kannst du gerade nicht verkaufen.');
    s.money[id] += houseCost(i) / 2;
    s.houses[i] -= 1;
    if (!s.houses[i]) delete s.houses[i];
  } else if (managing && type === 'mortgage') {
    if (!canMortgage(s, id, i)) fail('Das kannst du nicht beleihen.');
    s.mortgaged[i] = true;
    s.money[id] += BOARD[i].price / 2;
  } else if (managing && type === 'redeem') {
    if (s.phase === 'debt' || !canRedeem(s, id, i)) fail('Das kannst du gerade nicht auslösen.');
    delete s.mortgaged[i];
    s.money[id] -= redeemCost(i);
  } else if (turnFree && type === 'offer') {
    const { to, give = [], take = [], money = 0 } = move;
    if (to === id || !s.order.includes(to)) fail('Mit wem willst du tauschen?');
    if (s.offered >= 3) fail('Höchstens drei Angebote pro Zug.');
    if (!validList(s, give, id) || !validList(s, take, to) || !isInt(money, -100000, 100000)) fail('Dieses Angebot geht nicht.');
    if (money > s.money[id] || -money > s.money[to]) fail('So viel Geld ist nicht da.');
    if (!give.length && !take.length) fail('Wähl mindestens ein Grundstück.');
    s.offer = { from: id, to, give, take, money, back: s.phase };
    s.offered += 1;
    s.phase = 'trade';
  } else if (s.phase === 'trade' && (type === 'accept' || type === 'reject')) {
    const { from, to, give, take, money, back } = s.offer;
    if (type === 'accept') {
      for (const k of give) s.owner[k] = to;
      for (const k of take) s.owner[k] = from;
      s.money[from] -= money;
      s.money[to] += money;
      say(s, `{${to}} und {${from}} tauschen.`);
    } else say(s, `{${to}} lehnt ab.`);
    s.offer = null;
    s.phase = back;
  } else if (s.phase === 'roll' && type === 'roll') {
    roll(s, id, rnd);
    settle(s, rnd);
  } else if (s.phase === 'roll' && (type === 'bail' || type === 'card') && s.jail[id] !== undefined) {
    if (type === 'card') {
      if (!s.free[id]) fail('Du hast keine Freikarte.');
      s.free[id] -= 1;
    } else {
      if (s.money[id] < 50) fail('Dafür reicht dein Geld nicht.');
      pay(s, id, 50, null, true);
    }
    delete s.jail[id];
    say(s, `{${id}} ist wieder frei.`);
  } else if (s.phase === 'buy' && type === 'buy') {
    const { price } = BOARD[s.buy];
    if (s.money[id] < price) fail('Dafür reicht dein Geld nicht.');
    s.money[id] -= price;
    s.owner[s.buy] = id;
    say(s, `{${id}} kauft ${nameOf(s, s.buy)}.`);
    s.buy = null;
    settle(s, rnd);
  } else if (s.phase === 'buy' && type === 'decline') {
    if (s.rules.auction) openAuction(s, s.buy);
    s.buy = null;
    settle(s, rnd);
  } else if (s.phase === 'auction' && type === 'bid') {
    if (!isInt(move.amount, s.auction.high + 1, s.money[id])) fail('Dieses Gebot geht nicht.');
    s.auction.high = move.amount;
    s.auction.leader = id;
    say(s, `{${id}} bietet ${move.amount} €.`);
    auctionStep(s, id, false);
    settle(s, rnd);
  } else if (s.phase === 'auction' && type === 'pass') {
    auctionStep(s, id, true);
    settle(s, rnd);
  } else if (s.phase === 'debt' && type === 'pay') {
    const debt = s.debts[0];
    if (s.money[id] < debt.amount) fail('Noch reicht es nicht.');
    s.debts.shift();
    pay(s, id, debt.amount, debt.to, debt.pot);
    say(s, `{${id}} hat bezahlt.`);
    settle(s, rnd);
  } else if (s.phase === 'debt' && type === 'bankrupt') {
    bankrupt(s);
    settle(s, rnd);
  } else if (s.phase === 'end' && type === 'end') {
    nextTurn(s);
    s.log = [];
    s.msg = `{${s.order[s.turn]}} ist dran.`;
    const limit = s.rules.rounds || 200;
    if (s.round > limit) { s.round = limit; finishByWorth(s, 'Die letzte Runde ist gespielt – das größte Vermögen gewinnt.'); }
    else settle(s, rnd);
  } else fail('Das geht gerade nicht.');
  tally(s);
  return s;
}

/** Zug für Bots und bei abgelaufener Zeit. */
export function auto(state, seat) {
  const id = seat ?? actors(state)[0];
  const mine = owned.filter((i) => state.owner[i] === id);
  const money = state.money[id];
  if (state.phase === 'debt') {
    if (money >= state.debts[0].amount) return { type: 'pay' };
    const house = mine.find((i) => canSell(state, id, i));
    if (house !== undefined) return { type: 'sell', field: house };
    const pledge = mine.find((i) => canMortgage(state, id, i));
    if (pledge !== undefined) return { type: 'mortgage', field: pledge };
    return { type: 'bankrupt' };
  }
  if (state.phase === 'trade') {
    const value = (list) => list.reduce((sum, i) => sum + BOARD[i].price * (hasAll(state, i, state.owner[i]) ? 2 : 1), 0);
    const { give, take, money: extra } = state.offer;
    return { type: value(give) + extra >= value(take) * 1.3 ? 'accept' : 'reject' };
  }
  if (state.phase === 'auction') {
    const { field, high } = state.auction;
    const bid = high + 10;
    return bid <= Math.min(BOARD[field].price, money - 100) ? { type: 'bid', amount: bid } : { type: 'pass' };
  }
  if (state.phase === 'buy') return { type: money - BOARD[state.buy].price >= 80 ? 'buy' : 'decline' };
  if (state.phase === 'roll' && state.jail[id] !== undefined) {
    if (state.free[id]) return { type: 'card' };
    if (money > 500) return { type: 'bail' };
  }
  const build = mine.find((i) => canBuild(state, id, i) && money - houseCost(i) > 300);
  if (build !== undefined) return { type: 'build', field: build };
  const redeem = mine.find((i) => canRedeem(state, id, i) && money - redeemCost(i) > 500);
  if (redeem !== undefined) return { type: 'redeem', field: redeem };
  return { type: state.phase === 'roll' ? 'roll' : 'end' };
}

export function removePlayer(state, id) {
  const s = copy(state);
  if (!s.order.includes(id)) return s;
  leaveTable(s, id, null);
  if (s.order.length < 2) end(s, [...s.order], 'Die anderen sind gegangen.');
  else if (s.phase !== 'trade') {
    if (s.buy !== null && s.owner[s.buy]) s.buy = null;
    settle(s, Math.random);
  }
  tally(s);
  return s;
}
