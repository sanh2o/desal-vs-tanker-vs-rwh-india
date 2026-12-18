import { chrome, loadData, fmt, COL, clear, hBars, rainBars, defaults, evaluate } from './common.js';
import { PARAMS } from './model.js';
chrome('calc');
const data = await loadData(), $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search);
const state = { c: data.byId[q.get('c')] ? q.get('c') : 'chennai', p: defaults() };
for (const k of Object.keys(PARAMS)) if (q.has(k) && isFinite(+q.get(k))) state.p[k] = +q.get(k);

$('c').innerHTML = data.cities.map((c) => `<option value="${c.id}">${c.name} (${c.state})</option>`).join('');
const host = $('params');
for (const [k, [, lo, hi, step, unit, , label, kind, note]] of Object.entries(PARAMS)) {
  const d = document.createElement('div'); d.className = 'ctl';
  d.innerHTML = `<label for="p-${k}">${label} <span class="v" id="pv-${k}"></span></label><input type="range" id="p-${k}" min="${lo}" max="${hi}" step="${step}"><div class="src"><span class="kind ${kind}">${kind}</span> ${note}</div>`;
  host.appendChild(d);
  $('p-' + k).oninput = () => { state.p[k] = +$('p-' + k).value; render(); };
}
$('c').onchange = () => { state.c = $('c').value; render(); };
$('reset').onclick = () => { state.p = defaults(); render(); };

function render() {
  $('c').value = state.c;
  for (const [k, [, , , , unit]] of Object.entries(PARAMS)) {
    $('p-' + k).value = state.p[k];
    $('pv-' + k).textContent = unit === 'share' ? fmt.pct(state.p[k], 0) : `${fmt.n(state.p[k], state.p[k] % 1 ? 2 : 0)} ${unit}`;
  }
  const base = defaults(), u = new URLSearchParams({ c: state.c });
  for (const [k, v] of Object.entries(state.p)) if (v !== base[k]) u.set(k, v);
  history.replaceState(null, '', '?' + u.toString());

  const city = data.byId[state.c], r = evaluate(city, state.p);
  $('title').textContent = `${city.name}, ${city.state}`;
  $('lede').textContent = `${city.note} (IMD ${city.annual_rain_mm} mm/yr, ${city.elev_m} m DEM elevation, ${city.coastal_dist_km} km from coast).`;
  const kpis = [
    [`₹${Math.round(r.stpRsKl)}/kL`, 'apartment STP reuse cost', 'good'],
    [`₹${Math.round(r.rwhRsKl)}/kL`, `rooftop RWH (${fmt.n(r.rwh.reliabilityPct, 1)}% of demand)`, r.rwhRsKl < r.tankerRsKl ? 'good' : 'warn'],
    [`₹${Math.round(r.desalDeliveredRsKl)}/kL`, `delivered coastal desal (${fmt.n(r.pumpKwhKl, 1)} kWh lift)`, ''],
    [`₹${r.tankerRsKl}/kL`, 'private summer tanker', 'bad'],
    [`${fmt.n(r.rwh.capturedKl, 0)} kL/yr`, `captured (${fmt.n(r.rwh.overflowKl, 0)} kL overflow)`, ''],
    [`₹${r.muniRsKl}/kL`, 'subsidized municipal piped tariff', ''],
  ];
  $('kpis').innerHTML = kpis.map(([b, s, c]) => `<div class="kpi ${c}"><b>${b}</b><span>${s}</span></div>`).join('');

  hBars(clear($('cost-chart')), [
    ['Municipal Piped', r.muniRsKl, COL.indigo, 'Utility piped rate (when available)'],
    ['Apartment STP Reuse', r.stpRsKl, COL.sage, '55% non-potable recycling'],
    ['Rooftop RWH', r.rwhRsKl, COL.teal, `${fmt.n(r.rwh.capturedKl, 0)} kL/yr captured from ${state.p.tank_kl} kL sump`],
    ['Delivered Coastal Desal', r.desalDeliveredRsKl, COL.ochre, `SWRO ₹${state.p.desal_plant_rs_kl} + lift + pipe`],
    ['Private Summer Tanker', r.tankerRsKl, COL.terra, 'Reported dry-season private tanker price'],
  ], { W: 540, left: 165, unit: (v) => `₹${Math.round(v)}/kL` });
  rainBars(clear($('rain-chart')), city, { W: 540, H: 200 });
}
render();
