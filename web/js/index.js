import { chrome, loadData, fmt, COL, hBars, rainBars, defaults, evaluate } from './common.js';
chrome('index');
const data = await loadData(), P0 = defaults();
const rows = data.cities.map((c) => ({ c, r: evaluate(c, P0) }));

hBars(document.getElementById('tanker-chart'), rows.map(({ c, r }) => [
  c.name, r.tankerRsKl, COL.terra, `<b>${c.name}</b><br>Summer private tanker ₹${r.tankerRsKl}/kL vs STP ₹${Math.round(r.stpRsKl)}/kL`,
]), { W: 540, left: 105, unit: (v) => `₹${v}/kL` });

hBars(document.getElementById('desal-chart'), rows.map(({ c, r }) => [
  c.name, r.desalDeliveredRsKl, r.desalDeliveredRsKl < r.tankerRsKl ? COL.teal : COL.ochre,
  `<b>${c.name}</b><br>Coastal SWRO + ${c.coastal_dist_km} km / ${c.elev_m} m pumping = ₹${Math.round(r.desalDeliveredRsKl)}/kL`,
]), { W: 540, left: 105, unit: (v) => `₹${Math.round(v)}/kL` });

const host = document.getElementById('cards');
for (const { c, r } of rows) {
  const el = document.createElement('article'); el.className = 'card cor';
  el.innerHTML = `<div><span class="chip ${r.desalDeliveredRsKl < r.tankerRsKl ? 'good' : 'warn'}">${c.coastal_dist_km < 30 ? 'coastal desal viable' : 'inland lift barrier'}</span>
    <h3 style="margin-top:8px">${c.name}, ${c.state}</h3><div class="where">${c.elev_m} m elev · ${c.annual_rain_mm} mm/yr IMD rain</div></div>
    <div class="mini"></div><p class="small">${c.note}</p>
    <div class="stats">
      <div class="stat"><b>₹${Math.round(r.stpRsKl)}</b><span>STP reuse / kL</span></div>
      <div class="stat"><b>₹${Math.round(r.rwhRsKl)}</b><span>RWH / kL (${fmt.n(r.rwh.reliabilityPct, 0)}%)</span></div>
      <div class="stat"><b>₹${r.tankerRsKl}</b><span>tanker / kL</span></div>
    </div>
    <div><a class="btn ghost" href="calculator.html?c=${c.id}">Size apartment tank &amp; STP →</a></div>`;
  rainBars(el.querySelector('.mini'), c);
  host.appendChild(el);
}

document.getElementById('findings').innerHTML = [
  ['1. Apartment STP reuse beats tankers everywhere', 'Treating 55% of apartment wastewater on-site costs ₹40–60/kL full cost—a fraction of ₹130–220/kL summer tankers across all six cities.'],
  ['2. Monsoon burstiness limits standalone RWH', 'Even in wet Mumbai (3,400+ mm/yr), 90% of rain falls in 120 days; a 120 kL apartment sump fills and overflows quickly without deeper seasonal storage.'],
  ['3. Desalination stops at the plateau rim', 'In coastal Chennai and Mumbai, SWRO + short pumping costs ~₹70–75/kL. Lifting desalinated sea water 900 m up and 320 km inland to Bengaluru pushes delivered cost well above STP reuse.'],
].map(([t, b]) => `<div class="card"><h3>${t}</h3><p class="small" style="color:var(--ink2)">${b}</p></div>`).join('');
