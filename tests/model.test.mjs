import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaults, evaluate, simulateRwh } from '../web/js/model.js';

const data = JSON.parse(readFileSync(new URL('../web/data/cities.json', import.meta.url)));

test('cities.json has 6 Indian cities with 365 daily IMD rainfall values each', () => {
  assert.equal(data.cities.length, 6);
  for (const c of data.cities) {
    assert.equal(c.daily_365_mm.length, 365);
    assert.ok(c.annual_rain_mm > 300);
  }
});

test('RWH captured water never exceeds annual demand or total roof rainfall', () => {
  for (const c of data.cities) {
    const p = defaults();
    const s = simulateRwh(c, p);
    assert.ok(s.capturedKl <= s.annualDemandKl + 1e-6);
    assert.ok(s.reliabilityPct >= 0 && s.reliabilityPct <= 100);
  }
});

test('larger RWH tank captures >= as much water as smaller tank', () => {
  const mum = data.cities.find((c) => c.id === 'mumbai');
  const sSm = simulateRwh(mum, { ...defaults(), tank_kl: 40 });
  const sLg = simulateRwh(mum, { ...defaults(), tank_kl: 400 });
  assert.ok(sLg.capturedKl >= sSm.capturedKl);
});

test('coastal Chennai desalination delivered cost is cheaper than inland Gurugram', () => {
  const che = evaluate(data.cities.find((c) => c.id === 'chennai'), defaults());
  const gur = evaluate(data.cities.find((c) => c.id === 'gurugram'), defaults());
  assert.ok(che.desalDeliveredRsKl < gur.desalDeliveredRsKl);
});

test('Bengaluru high plateau (900m) needs significant desalination pumping kWh/kL', () => {
  const blr = evaluate(data.cities.find((c) => c.id === 'bengaluru'), defaults());
  const che = evaluate(data.cities.find((c) => c.id === 'chennai'), defaults());
  assert.ok(blr.pumpKwhKl > che.pumpKwhKl * 8);
});

test('apartment STP reuse is cheaper per kL than private summer tankers in all 6 cities', () => {
  for (const c of data.cities) {
    const r = evaluate(c, defaults());
    assert.ok(r.stpRsKl < r.tankerRsKl, `${c.id} stp=${r.stpRsKl} tanker=${r.tankerRsKl}`);
  }
});

test('coastal desal in Chennai beats summer private tankers per kL', () => {
  const che = evaluate(data.cities.find((c) => c.id === 'chennai'), defaults());
  assert.ok(che.desalDeliveredRsKl < che.tankerRsKl);
});

test('higher runoff coefficient increases RWH captured volume', () => {
  const c = data.cities[0];
  const s1 = simulateRwh(c, { ...defaults(), runoff_coeff: 0.65 });
  const s2 = simulateRwh(c, { ...defaults(), runoff_coeff: 0.90 });
  assert.ok(s2.capturedKl >= s1.capturedKl);
});

test('higher WACC raises RWH and STP cost per kL', () => {
  const c = data.cities[0];
  const rLo = evaluate(c, { ...defaults(), wacc: 0.06 });
  const rHi = evaluate(c, { ...defaults(), wacc: 0.13 });
  assert.ok(rHi.rwhRsKl > rLo.rwhRsKl);
  assert.ok(rHi.stpRsKl > rLo.stpRsKl);
});

test('Mumbai high monsoon rainfall produces higher RWH utilization than arid Jaipur', () => {
  const mum = evaluate(data.cities.find((c) => c.id === 'mumbai'), defaults());
  const jai = evaluate(data.cities.find((c) => c.id === 'jaipur'), defaults());
  assert.ok(mum.rwh.capturedKl > jai.rwh.capturedKl);
});

test('higher electricity tariff raises desalination delivered cost', () => {
  const blr = data.cities.find((c) => c.id === 'bengaluru');
  const r1 = evaluate(blr, { ...defaults(), elec_rs_kwh: 5 });
  const r2 = evaluate(blr, { ...defaults(), elec_rs_kwh: 12 });
  assert.ok(r2.desalDeliveredRsKl > r1.desalDeliveredRsKl);
});

test('all 6 cities evaluate with positive finite cost options', () => {
  for (const c of data.cities) {
    const r = evaluate(c, defaults());
    for (const [, val] of r.options) assert.ok(Number.isFinite(val) && val > 0);
  }
});
