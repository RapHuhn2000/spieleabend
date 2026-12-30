// Ansicht zu „Wo ist das?“: Foto aus Wikipedia und Karte von OpenStreetMap (Leaflet).
import { standard, el } from './kit.js';

const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist/';
const AUSSCHNITT = { welt: [[25, 10], 1], europa: [[50, 10], 3], deutschland: [[51.2, 10.4], 5] };

let loading = null;
function leaflet() {
  loading ??= new Promise((resolve, reject) => {
    const style = el('link');
    style.rel = 'stylesheet';
    style.href = `${LEAFLET}leaflet.css`;
    const script = el('script');
    script.src = `${LEAFLET}leaflet.js`;
    script.onload = () => resolve(window.L);
    script.onerror = () => { loading = null; reject(new Error('Karte')); };
    document.head.append(style, script);
  });
  return loading;
}

const photos = new Map();
function photo(title) {
  if (!photos.has(title)) {
    photos.set(title, fetch(`https://de.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replaceAll(' ', '_'))}`)
      .then((r) => r.json())
      .then((d) => d.thumbnail.source.replace(/\/\d+px-/, '/960px-')));
  }
  return photos.get(title);
}

export const geoView = standard(({ keep, api }) => {
  const picture = el('img', 'geofoto');
  picture.alt = 'Gesuchter Ort';
  const holder = el('div', 'geokarte');
  const confirm = el('button', 'btn primary big', 'Hier ist es!');
  confirm.type = 'button';
  const next = el('button', 'btn primary', 'Weiter');
  next.type = 'button';
  next.onclick = () => api.send({ type: 'next' });
  const wrap = el('div', 'geo');
  wrap.append(picture, holder);
  keep.append(wrap, confirm, next);

  let map = null;
  let marks = null;
  let pin = null;
  let current = '';
  let ctx = null;
  confirm.onclick = () => { if (pin) api.send({ type: 'guess', lat: pin.getLatLng().lat, lon: pin.getLatLng().lng }); };

  const show = () => {
    if (!map || !ctx) return;
    const L = window.L;
    const { state, name, player } = ctx;
    marks.clearLayers();
    if (state.ort) {
      pin = null;
      const goal = [state.ort.lat, state.ort.lon];
      L.circleMarker(goal, { radius: 10, color: '#fff', fillColor: '#22c55e', fillOpacity: 1 }).addTo(marks).bindTooltip(state.ort.title, { permanent: true });
      const spots = [goal];
      for (const [id, guess] of Object.entries(state.guesses)) {
        if (!guess) continue;
        spots.push(guess);
        L.circleMarker(guess, { radius: 8, color: '#fff', fillColor: player(id)?.color ?? '#f43f5e', fillOpacity: 1 }).addTo(marks).bindTooltip(name(id));
        L.polyline([guess, goal], { color: player(id)?.color ?? '#f43f5e', dashArray: '6 6' }).addTo(marks);
      }
      map.fitBounds(spots, { padding: [40, 40], maxZoom: 9 });
    } else if (pin) pin.addTo(marks);
  };

  return (data) => {
    ctx = data;
    const { state, me, mine, stage, name } = data;
    wrap.hidden = state.over && !state.ort;
    confirm.hidden = !(mine && state.phase === 'guess');
    confirm.disabled = !pin;
    next.hidden = !(mine && state.phase === 'reveal');
    stage.append(el('p', 'caption', `Runde ${state.round}/${state.rounds}`));
    if (state.ort) {
      for (const [id, r] of Object.entries(state.result).sort((a, b) => b[1].points - a[1].points)) {
        stage.append(el('p', 'caption', `${name(id)}: ${r.km} km · +${r.points}`));
      }
    } else if (state.guesses[me]) stage.append(el('p', 'caption', '✓ Tipp abgegeben'));

    const key = `${state.round}|${state.foto}`;
    const fresh = key !== current;
    if (fresh) {
      current = key;
      pin = null;
      picture.removeAttribute('src');
      photo(state.foto).then((url) => { if (current === key) picture.src = url; }).catch(() => { picture.alt = 'Foto konnte nicht geladen werden'; });
    }
    leaflet().then((L) => {
      if (!map) {
        map = L.map(holder, { worldCopyJump: true });
        L.tileLayer('https://tile.openstreetmap.de/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap-Mitwirkende' }).addTo(map);
        marks = L.layerGroup().addTo(map);
        map.on('click', (event) => {
          if (ctx.state.phase !== 'guess' || !ctx.mine) return;
          const at = event.latlng.wrap();
          if (pin) pin.setLatLng(at);
          else pin = L.circleMarker(at, { radius: 9, color: '#fff', fillColor: '#f43f5e', fillOpacity: 1 }).addTo(marks);
          confirm.disabled = false;
        });
        map.setView(...AUSSCHNITT[ctx.state.map]);
      } else if (fresh) map.setView(...AUSSCHNITT[ctx.state.map]);
      requestAnimationFrame(() => { map.invalidateSize(); show(); });
    }).catch(() => { holder.textContent = 'Die Karte konnte nicht geladen werden.'; });
  };
});
