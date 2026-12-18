import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { defaults, evaluate } from '../web/js/model.js';

const root = new URL('..', import.meta.url);
const data = JSON.parse(readFileSync(new URL('web/data/cities.json', root)));
const P0 = defaults();
const rows = data.cities.map((c) => {
  const r = evaluate(c, P0);
  return {
    id: c.id, name: c.name, elev_m: c.elev_m, rain_mm: c.annual_rain_mm,
    rwh_reliability_pct: r.rwh.reliabilityPct.toFixed(1),
    muni_rs_kl: r.muniRsKl, stp_rs_kl: Math.round(r.stpRsKl),
    rwh_rs_kl: Math.round(r.rwhRsKl), desal_rs_kl: Math.round(r.desalDeliveredRsKl),
    tanker_rs_kl: r.tankerRsKl,
  };
});

mkdirSync(new URL('results/', root), { recursive: true });
const keys = Object.keys(rows[0]);
writeFileSync(new URL('results/results.csv', root), [keys.join(','), ...rows.map((r) => keys.map((k) => r[k]).join(','))].join('\n') + '\n');
let md = `# Reference Results — Tanker vs. Rainwater vs. STP vs. Desal · India\n\n| City | Elev | Rain | RWH share | Muni | STP reuse | RWH | Desal (delivered) | Tanker |\n|---|---|---|---|---|---|---|---|---|\n`;
for (const r of rows) md += `| ${r.name} | ${r.elev_m} m | ${r.rain_mm} mm | ${r.rwh_reliability_pct}% | ₹${r.muni_rs_kl} | ₹${r.stp_rs_kl} | ₹${r.rwh_rs_kl} | ₹${r.desal_rs_kl} | ₹${r.tanker_rs_kl} |\n`;
writeFileSync(new URL('results/RESULTS.md', root), md);
console.log(`wrote ${rows.length} rows`);
