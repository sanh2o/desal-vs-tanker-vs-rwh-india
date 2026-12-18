// Canonical 365-day RWH cistern mass-balance, apartment STP reuse, tanker & coastal desalination cost model.

export const PARAMS = {
  roof_m2:          [1200, 100,  5000, 100,  'm²',     'bldg',   'Apartment / building roof area',  'ours',    'Total roof catchment (1,200 m² ≈ 60-flat apartment block)'],
  demand_kl_day:    [30,   2,    120,  2,    'kL/day', 'ours',   'Daily building water demand',     'sourced', '60 flats × 4 pax × 135 LPCD ≈ 32 kL/day'],
  tank_kl:          [120,  10,   1000, 10,   'kL',     'ours',   'RWH storage cistern size',        'ours',    'Underground/rooftop rainwater sump volume'],
  runoff_coeff:     [0.82, 0.65, 0.92, 0.02, 'share',  'sourced','Roof runoff collection coeff.',   'sourced', 'RCC terrace runoff minus first-flush & splash loss'],
  rwh_capex_rs_kl:  [9500, 4000, 22000,500,  '₹/kL',   'sourced','RWH cistern + filter CapEx',      'sourced', 'Civil sump + first-flush + sand/carbon filter per kL capacity'],
  stp_capex_lakh:   [22,   8,    60,   2,    '₹ lakh', 'sourced','Apartment STP CapEx (for 30 kLD)','ours',    'MBBR/SBR greywater treatment plant scaled to building demand'],
  stp_opex_rs_kl:   [24,   12,   48,   2,    '₹/kL',   'sourced','STP electricity + consumables',     'sourced', 'Aeration, UV/UF membrane & operator O&M per kL reused'],
  desal_plant_rs_kl:[58,   40,   95,   2,    '₹/kL',   'sourced','Coastal SWRO plant gate cost',    'sourced', 'CapEx + 3.6 kWh/kL energy + RO membrane replacement at sea'],
  pipe_capex_cr_km: [14,   6,    30,   1,    '₹ cr/km','sourced','Bulk transmission pipeline',      'ours',    'Large-bore pumping main from coast inland (amortized)'],
  elec_rs_kwh:      [8.5,  5.0,  13.0, 0.5,  '₹/kWh',  'sourced','Bulk water pumping power tariff', 'sourced', 'Utility HT pumping electricity rate'],
  wacc:             [0.09, 0.05, 0.14, 0.01, 'share',  'ours',   'Real discount rate',              'ours',    'Real municipal / RWA cost of capital'],
};

export function defaults() {
  const o = {};
  for (const [k, v] of Object.entries(PARAMS)) o[k] = v[0];
  return o;
}

export function simulateRwh(city, p) {
  let storage = 0;
  let capturedKl = 0;
  let overflowKl = 0;
  const dailySupplyKl = [];
  for (let d = 0; d < city.daily_365_mm.length; d++) {
    const rainMm = city.daily_365_mm[d];
    const inflowKl = (rainMm * p.roof_m2 * p.runoff_coeff) / 1000; // 1 mm on 1 m2 = 1 L = 0.001 kL
    storage += inflowKl;
    if (storage > p.tank_kl) {
      overflowKl += storage - p.tank_kl;
      storage = p.tank_kl;
    }
    const drawn = Math.min(storage, p.demand_kl_day);
    storage -= drawn;
    capturedKl += drawn;
    dailySupplyKl.push(drawn);
  }
  const annualDemandKl = p.demand_kl_day * 365;
  const reliabilityPct = (capturedKl / annualDemandKl) * 100;
  return { capturedKl, overflowKl, annualDemandKl, reliabilityPct };
}

export function evaluate(city, p = defaults()) {
  const rwh = simulateRwh(city, p);
  const crf25 = (p.wacc * Math.pow(1 + p.wacc, 25)) / (Math.pow(1 + p.wacc, 25) - 1);
  const crf15 = (p.wacc * Math.pow(1 + p.wacc, 15)) / (Math.pow(1 + p.wacc, 15) - 1);

  // 1. RWH full cost per kL actually captured & used
  const rwhCapexRs = p.tank_kl * p.rwh_capex_rs_kl + 35000;
  const rwhAnnRs = rwhCapexRs * crf25 + rwhCapexRs * 0.025;
  const rwhRsKl = rwh.capturedKl > 10 ? rwhAnnRs / rwh.capturedKl : 999;

  // 2. Apartment STP recycling (recovers ~55% of total water demand as flushing/cooling/landscape non-potable supply)
  const stpKlYr = rwh.annualDemandKl * 0.55;
  const stpScale = p.demand_kl_day / 30;
  const stpCapexRs = p.stp_capex_lakh * 1e5 * Math.pow(Math.max(0.15, stpScale), 0.78);
  const stpAnnRs = stpCapexRs * crf15 + stpKlYr * p.stp_opex_rs_kl;
  const stpRsKl = stpAnnRs / stpKlYr;

  // 3. Coastal Desalination delivered to city (SWRO gate + hydraulic lift + friction head pumping + inland pipe amortization)
  // Static lift = city.elev_m; friction head ≈ 1.8 m/km over coastal_dist_km; pump eff 0.76
  const totalHeadM = city.elev_m + city.coastal_dist_km * 1.8;
  const pumpKwhKl = (1000 * 9.81 * totalHeadM) / 3.6e6 / 0.76;
  const pumpEnergyRsKl = pumpKwhKl * p.elec_rs_kwh;
  // Assume 100 MLD trunk main (36.5M kL/yr) amortizing inland pipe CapEx
  const pipeCapexRs = city.coastal_dist_km * p.pipe_capex_cr_km * 1e7;
  const pipeRsKl = (pipeCapexRs * crf25) / 36500000;
  const desalDeliveredRsKl = p.desal_plant_rs_kl + pumpEnergyRsKl + pipeRsKl;

  const tankerRsKl = city.tanker_rs_kl;
  const muniRsKl = city.muni_rs_kl;

  const options = [
    ['Municipal Piped', muniRsKl],
    ['Apartment STP Reuse', stpRsKl],
    ['Rooftop RWH', rwhRsKl],
    ['Delivered Coastal Desal', desalDeliveredRsKl],
    ['Private Summer Tanker', tankerRsKl],
  ];
  const cheapestOffGrid = stpRsKl <= rwhRsKl ? 'STP Reuse' : 'Rooftop RWH';

  return {
    city, p, rwh,
    rwhRsKl,
    stpRsKl,
    desalDeliveredRsKl,
    pumpKwhKl,
    pipeRsKl,
    tankerRsKl,
    muniRsKl,
    cheapestOffGrid,
    options,
  };
}
