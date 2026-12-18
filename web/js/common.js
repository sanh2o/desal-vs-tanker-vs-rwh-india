import { renderChrome, fmt, COL, svg, text, scale, hBars, clear, hover } from './kit.js';
import { defaults, evaluate } from './model.js';

export const REPO = 'https://github.com/sanh2o/desal-vs-tanker-vs-rwh-india';
export async function loadData() {
  const d = await (await fetch('data/cities.json')).json();
  d.byId = Object.fromEntries(d.cities.map((c) => [c.id, c]));
  return d;
}
export function chrome(active) {
  renderChrome({
    brandMain: 'Urban Water Cost', brandSub: '· India', repo: REPO,
    tabs: [['index', 'index.html', 'Cities'], ['calc', 'calculator.html', 'Calculator'], ['methods', 'methods.html', 'Methods &amp; sources']],
    active,
    footerHtml: `Independent urban-water study under <a href="https://sanh2o.github.io/">sanh2o / TeraIndia</a>. IMD 0.25° daily rain (2015–2024) + Copernicus DEM. Model in <a href="${REPO}/blob/main/web/js/model.js">model.js</a>. Code MIT, text/data CC BY 4.0.`,
  });
}
export function rainBars(host, city, { W = 420, H = 135 } = {}) {
  const mm = city.monthly_mm, L = 34, R = 8, T = 12, B = 20;
  const mx = Math.max(100, ...mm) * 1.1;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart' });
  const bw = (W - L - R) / 12, yS = scale(0, mx, H - B, T);
  const lbls = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  mm.forEach((v, i) => {
    const x = L + i * bw + 2, w = Math.max(4, bw - 4);
    const b = svg('rect', { x, y: yS(v), width: w, height: H - B - yS(v), rx: 2, fill: COL.teal }, s);
    hover(b, `${city.name} month ${i + 1}: ${v} mm`);
    text(s, x + w / 2, H - 5, lbls[i], { 'text-anchor': 'middle', class: 'lbl' });
  });
  text(s, L - 4, T + 4, `${Math.round(mx)}`, { 'text-anchor': 'end', class: 'lbl' });
  host.appendChild(s);
}
export { fmt, COL, svg, text, scale, hBars, clear, hover, defaults, evaluate };
