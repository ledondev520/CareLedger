/* Offline synthetic experiment. Each sample has its own 32-counter block. */
'use strict';
const assert = require('node:assert/strict');
const {statSync} = require('node:fs');
const path = require('node:path');
const C = require('./src/ledger.js');
const starts = {pooled: 1000000, mixed: 2000000, directed: 3000000};
const repetitions = 1000;
const stride = 32;
const amounts = [15, 25, 35, 45, 60, 80, 100, 125];
const destinations = {
  pooled: ['all'],
  mixed: ['all', 'all', 'all', 'lane', 'loft', 'ferry'],
  directed: ['lane', 'loft', 'ferry', 'lane', 'loft', 'ferry', 'A', 'B', 'C', 'D', 'E', 'F']
};
const outcomes = ['success','success','success','success','success','success','cancelled','failed'];
const names = Object.keys(C.policies);
const u64 = x => BigInt.asUintN(64, x);
function draw(counter) {
  let x = u64(BigInt(counter + 1) * 0x9e3779b97f4a7c15n);
  x = u64((x ^ (x >> 30n)) * 0xbf58476d1ce4e5b9n);
  x = u64((x ^ (x >> 27n)) * 0x94d049bb133111ebn);
  return x ^ (x >> 31n);
}

function generate(scenario, index) {
  assert.ok(Object.hasOwn(starts, scenario) && Number.isInteger(index) && index >= 0 && index < repetitions);
  const seed = starts[scenario] + stride * index;
  let counter = seed;
  const pick = items => items[Number((draw(counter++) * BigInt(items.length)) >> 64n)];
  const events = Array.from({length: 5}, () => ({
    amount: 100 * pick(amounts), scope: pick(destinations[scenario]),
    status: pick(outcomes), payer: pick(Object.keys(C.payers))
  }));
  assert.ok(counter - seed <= stride);
  return {seed, events};
}

function play(events, policy) {
  const demo = C.createSession();
  let rejected = 0, lostSen = 0, offeredSen = 0, lines = 0, fChance = false;
  for (const {status, ...request} of events) {
    if (status === 'success') offeredSen += request.amount;
    const {available, eligible} = C.scopeInfo(demo.read().paid, request.scope);
    if (request.amount > available) {
      rejected++;
      if (status === 'success') lostSen += request.amount;
      continue;
    }
    const row = demo.begin({...request, policy});
    const receipt = demo.settle(row.id, status);
    if (receipt.posted && eligible.includes('F')) fChance = true;
    for (const l of receipt.lines) {
      assert.ok(eligible.includes(l.id));
      lines++;
    }
  }
  const result = C.verify(JSON.parse(demo.exportBook()));
  const closed = C.board(result.paid).filter(b => !b.gap);
  const score = closed.reduce((n, b) => n + b.points, 0);
  assert.equal(result.total + lostSen, offeredSen);
  assert.equal(result.total + result.open, 50000);
  assert.equal(result.receipts.reduce((n, r) => n + (r.posted ? r.score : 0), 0), score);
  const f = result.paid.F;
  return {
    score, closed: closed.length, urgent: closed.filter(b => b.days === 1).length,
    urgentGapSen: 12500 - result.paid.A - result.paid.B,
    fZero: Number(f === 0), fNoChance: Number(!fChance), fAtLeast10Pct: Number(f >= 1800),
    fClosed: Number(f === 18000), fSen: f, totalSen: result.total, rejected, lostSen, lines,
    ...Object.fromEntries(Object.entries(result.byPartner).map(([key, n]) => [key + 'Sen', n]))
  };
}

const sum = arr => arr.reduce((s, x) => s + x, 0);
const round = x => Number(x.toFixed(6));
function paired(a, b) {
  const delta = a.map((x, i) => x - b[i]);
  const avg = sum(delta) / delta.length;
  const se = Math.sqrt(sum(delta.map(d => (d - avg) ** 2)) / (delta.length * (delta.length - 1)));
  return {mean: round(avg), se: round(se), positive: delta.filter(d => d > 0).length,
    negative: delta.filter(d => d < 0).length};
}

function compare(scenario) {
  const trials = Array.from({length: repetitions}, (_, i) => generate(scenario, i).events);
  const samples = Object.fromEntries(names.map(name => [name, trials.map(events => play(events, name))]));
  const metrics = Object.keys(samples.balanced[0]);
  const totals = Object.fromEntries(names.map(name => [name, Object.fromEntries(metrics.map(m =>
    [m, sum(samples[name].map(r => r[m]))]))]));
  const differences = Object.fromEntries(metrics.map(m => [m,
    paired(samples.balanced.map(r => r[m]), samples.bundle.map(r => r[m]))]));
  return {totals, balancedMinusBundle: differences};
}

// Currency here is MYR, unlike the ledger which uses sen. Illustrative prices only.
function economics(bytes, overrides = {}) {
  const inputs = {active: 1000, loads: 2, startRate: 0.04, successRate: 0.75,
    meanGift: 40, campaigns: 3, fixed: 0, perGB: 0, perRequest: 0,
    previewsPerActive: 3, perQuote: 0, feeRate: 0, ...overrides};
  const {active, loads, startRate, successRate, meanGift, campaigns, fixed, perGB,
    perRequest, previewsPerActive, perQuote, feeRate} = inputs;
  const GB = bytes * active * loads / 1e9;
  const requests = active * loads;
  const quotes = active * previewsPerActive * Object.keys(C.policies).length;
  const hosting = fixed + GB * perGB + requests * perRequest;
  const inference = quotes * perQuote;
  const demand = active * startRate * successRate * meanGift;
  const capacity = campaigns * C.goal / 100;
  const gross = Math.min(demand, capacity);
  const fees = gross * feeRate;
  return {inputs, GB, requests, quotes, demand, capacity, gross, hosting, inference, fees,
    afterModeledCosts: gross - hosting - inference - fees};
}

function study() {
  const bytes = statSync(path.join(__dirname, 'index.html')).size;
  const paid = {fixed: 10, perGB: 0.5, perRequest: 0.00001, feeRate: 0.03};
  const scenarios = {
    base: {}, singleCampaign: {campaigns: 1}, conservative: {startRate: .01, successRate: .6, meanGift: 25},
    highDemand: {startRate: .1, successRate: .9, meanGift: 60},
    paidHosting: paid, remoteWhatIf: {...paid, perQuote: .002},
    downside: {...paid, perQuote: .002, startRate: .001, successRate: .5, meanGift: 20}
  };
  return {synthetic: true, repetitions, starts, stride, amounts, destinations, outcomes,
    scenarios: Object.fromEntries(Object.keys(starts).map(name => [name, compare(name)])),
    bytes, monthlyMYR: Object.fromEntries(Object.entries(scenarios).map(([name, settings]) =>
      [name, economics(bytes, settings)]))};
}
if (require.main === module) console.log(JSON.stringify(study(), null, 2));
module.exports = {economics, generate, play, study, compare, starts, stride, repetitions};
