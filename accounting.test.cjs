'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('./src/ledger.js');
const reconcile = require('./reconcile.cjs');
const sample = require('./sample.cjs');
const {economics, study} = require('./study.cjs');

const request = (amount = 8000, scope = 'all', policy = 'bundle', payer = 'individual') =>
  ({payer, scope, amount, policy});
const ids = plan => plan.lines.map(l => l.id).join('');
const quote = (...args) => C.quote(C.opening(), request(...args));

test('Goals use itemized synthetic quantities and prices in whole sen', () => {
  assert.equal(C.goal, 50000);
  assert.deepEqual(C.bills.map(b => b.units * b.price), [8000, 4500, 3500, 10000, 6000, 18000]);
  assert.equal(new Set(C.bills.map(b => b.id)).size, C.bills.length);
  assert.ok(C.bills.every(b => C.partners[b.partner]));
});

test('Strict cents, malformed and negative amounts, invalid selectors and balance bounds', () => {
  for (const [raw, sen] of [['0.01',1], ['10.9',1090], ['123',12300], ['0.10',10], ['500.00',50000]]) {
    assert.equal(C.parseAmount(raw), sen);
  }
  assert.equal(C.money(1), 'RM 0.01');
  for (const raw of ['', ' 1', '1 ', 'NaN', '3.141', '4.', '-1', '1e3', '+1', '00', '5,00',
    '0.00', '0', '0.0', '.50', '1000000', '5\n', '<b>1</b>', null, 20]) assert.throws(() => C.parseAmount(raw));
  for (const amount of [-1, 0, 0.1, Infinity, NaN, 50001, '20', 2 ** 60]) assert.throws(() => quote(amount));
  for (const k of ['scope', 'policy', 'payer']) {
    for (const bad of ['constructor', '__proto__', null, undefined, ['all'], 'other']) {
      assert.throws(() => C.quote(C.opening(), {...request(), [k]: bad}));
    }
  }
  for (const A of [-1, 8001, 1.2, null]) assert.throws(() => C.board({...C.opening(), A}));
});

test('Priority gift actually changes the destinations and reveals the trade-off', () => {
  assert.equal(ids(quote()), 'BC');
  assert.equal(quote().score, 5);
  const due = quote(8000, 'all', 'due');
  assert.equal(ids(due), 'A');
  assert.equal(due.score, 3);
  assert.equal(ids(quote(8000, 'all', 'small')), 'CB');
  assert.equal(ids(quote(1)), 'A');
  assert.equal(ids(quote(4501)), 'BA');
  assert.equal(quote(4501).lines[1].sen, 1);
  assert.equal(quote(50000).score, 12);
});

test('All destinations enforce the limits under each policy, including full and 1-sen gifts', () => {
  for (const scope of Object.keys(C.scopes)) {
    const rows = C.bills.filter(b => scope === 'all' || scope === b.id || scope === b.partner);
    const cap = rows.reduce((n, b) => n + b.goal, 0);
    for (const policy of Object.keys(C.policies)) {
      for (const n of [1, cap - 1, cap]) {
        const q = quote(n, scope, policy);
        assert.ok(q.lines.every(l => rows.some(b => b.id === l.id && l.sen <= b.goal)));
        assert.equal(q.lines.reduce((s, l) => s + l.sen, 0), n);
      }
      assert.throws(() => quote(cap + 1, scope, policy));
    }
  }
});

// Independent value-indexed dynamic program: minimum spend to achieve each possible score.
function oracle(rows, amount) {
  const costs = [0, ...Array(12).fill(Infinity)];
  for (const b of rows.filter(b => b.gap)) {
    for (let p = 12; p >= b.points; p--) costs[p] = Math.min(costs[p], costs[p - b.points] + b.gap);
  }
  return costs.reduce((max, cost, p) => cost <= amount ? p : max, 0);
}

test('Every positive sen amount on the opening campaign reaches the independent optimum', () => {
  const paid = C.opening();
  const rows = C.board(paid);
  for (let n = 1; n <= C.goal; n++) {
    const plan = C.quote(paid, request(n));
    assert.equal(plan.score, oracle(rows, n));
    assert.equal(plan.lines.reduce((s, l) => s + l.sen, 0), n);
  }
});

test('Partly paid and closed combinations match the independent optimum for all scopes', () => {
  let checks = 0;
  for (let i = 0; i < 3 ** C.bills.length; i++) {
    let state = i;
    const paid = C.opening();
    for (const b of C.bills) {
      paid[b.id] = [0, Math.floor(b.goal / 3), b.goal][state % 3];
      state = Math.floor(state / 3);
    }
    for (const scope of Object.keys(C.scopes)) {
      const rows = C.board(paid, scope);
      const open = rows.reduce((n, b) => n + b.gap, 0);
      if (!open) {
        assert.throws(() => C.quote(paid, request(1, scope)));
        continue;
      }
      for (const n of [1, Math.ceil(open / 2), open]) {
        const plan = C.quote(paid, request(n, scope));
        assert.equal(plan.score, oracle(rows, n));
        assert.ok(plan.lines.every(l => rows.some(b => b.id === l.id && b.gap >= l.sen)));
        checks++;
      }
    }
  }
  assert.equal(checks, 16764);
});

test('A pending review reserves no funds. Duplicates, conflicts and stale attempts cannot post twice', () => {
  const d = C.createSession();
  const first = d.begin(request());
  assert.equal(first.posted, 0);
  assert.equal(d.read().total, 0);
  assert.throws(() => d.begin(request()));
  assert.throws(() => d.settle(first.id, 'unknown'));
  assert.throws(() => d.settle(first.id + 1, 'success'));
  const ok = d.settle(first.id, 'success');
  assert.equal(d.settle(first.id, 'success').runningTotal, 8000);
  assert.throws(() => d.settle(first.id, 'failed'));
  assert.throws(() => { ok.lines[0].sen = 9000; });
  assert.throws(() => { d.read().paid.A = 1; });
  assert.throws(() => d.begin(request(1, 'B')));
  const second = d.begin(request(1));
  assert.equal(d.settle(first.id, 'success').posted, 8000);
  assert.equal(d.read().receipts.length, 2);
  assert.equal(d.read().total, 8000);
  d.reset();
  const fresh = d.begin(request());
  assert.ok(fresh.id > second.id);
  assert.throws(() => d.settle(second.id, 'success'));
  assert.equal(d.read().total, 0);
  assert.equal(d.read().receipts.length, 1);
});

test('Failures and cancellations post zero. Successful retries reconcile to payer, rescue and invoice', () => {
  const book = JSON.parse(sample());
  const ledger = C.audit(book.attempts);
  assert.deepEqual(ledger.receipts.map(r => r.posted), [0, 0, 8000, 1234, 6766]);
  assert.deepEqual(ledger.receipts.map(r => r.runningTotal), [0, 0, 8000, 9234, 16000]);
  assert.deepEqual(ledger.paid, {A:8000, B:4500, C:3500, D:0, E:0, F:0});
  assert.deepEqual(reconcile(book), {simulation:true, attempts:5, successes:3, postedSen:16000, openSen:34000,
    byPayerSen:{individual:8000, sponsor:8000}, byPartnerSen:{lane:8000, loft:4500, ferry:3500}});
  assert.deepEqual(reconcile(JSON.parse(C.createSession().exportBook())).postedSen, 0);
});

test('All four policies settle an exact final sen and stop at the campaign cap', () => {
  for (const policy of Object.keys(C.policies)) {
    const d = C.createSession();
    d.settle(d.begin(request(49999, 'all', policy)).id, 'success');
    const before = d.exportBook();
    assert.throws(() => d.begin(request(2)));
    assert.equal(before, d.exportBook());
    d.settle(d.begin(request(1, 'all', policy)).id, 'success');
    assert.equal(d.read().closed, 6);
    assert.equal(d.read().total, 50000);
    assert.throws(() => d.begin(request(1)));
    assert.equal(reconcile(JSON.parse(d.exportBook())).openSen, 0);
  }
});

test('Replay fails on inconsistent amounts, scope, destination, order, status, score or policy', () => {
  for (const change of [
    b => b.totalSen++, b => b.bills[0].goal++, b => b.simulation = false,
    b => b.attempts[1].id = 1, b => b.attempts[1].status = 'pending',
    b => b.attempts[1].status = 'invalid', b => b.attempts[2].scope = 'lane',
    b => b.attempts[2].lines[0].partner = 'ferry', b => b.attempts[3].lines[0].before++,
    b => b.attempts[2].lines[0].after++, b => b.attempts[2].lines.push(b.attempts[2].lines[0]),
    b => b.attempts[2].amount++, b => b.attempts[2].score++, b => b.attempts[2].policy = 'due'
  ]) {
    const book = JSON.parse(sample());
    change(book);
    assert.throws(() => reconcile(book));
  }
});

test('Cost scenarios include supply limits, zero demand, decimal transfer and adverse margin', () => {
  const base = economics(25000);
  assert.equal(base.gross, 1200);
  assert.equal(base.hosting + base.inference, 0);
  assert.equal(base.GB, .05);
  assert.equal(base.quotes, 12000);
  assert.equal(economics(25000, {campaigns:1}).gross, 500);
  assert.equal(economics(25000, {successRate:0}).gross, 0);
  const risk = economics(25000, {perQuote:.002, startRate:0, fixed:10, perGB:1});
  assert.equal(risk.afterModeledCosts, -34.05);
});

test('Replaying every paired study and checking actual asset sizes reproduces the saved report', () => {
  assert.deepEqual(study(), require('./results.json'));
});

test('Independent counter ranges and distinct five-intent schedules, paired only within each sample', () => {
  const {starts, stride, repetitions, generate} = require('./study.cjs');
  const counters = new Set(), schedules = new Set();
  for (const key of Object.keys(starts)) {
    for (let i = 0; i < repetitions; i++) {
      const {seed, events} = generate(key, i);
      assert.equal(events.length, 5);
      for (let n = seed; n < seed + stride; n++) {
        assert.ok(!counters.has(n));
        counters.add(n);
      }
      schedules.add(JSON.stringify(events));
    }
  }
  assert.equal(schedules.size, 3000);
});

test('Balanced reserve uses low coverage and larger goal ties without bypassing donor choice', () => {
  const q = quote(8000, 'all', 'balanced');
  assert.deepEqual(Object.fromEntries(q.lines.map(l => [l.id, l.levelSen])),
    {A:256, B:144, C:112, D:320, E:192, F:576});
  assert.deepEqual(C.projected(C.opening(), q), {A:2300, B:4500, C:112, D:320, E:192, F:576});
  const held = C.opening();
  for (const id of ['F','D','A','E','B','C']) {
    const p = C.quote(held, request(1,'all','balanced'));
    assert.equal(ids(p), id);
    held[id]++;
  }
  const q2 = C.quote({...held,F:17999}, request(11,'ferry','balanced'));
  assert.equal(q2.lines.find(l => l.id === 'C').levelSen, 3);
  assert.equal(q2.lines.find(l => l.id === 'F').levelSen, 0);
  assert.equal(ids(quote(1,'lane','balanced')), 'A');
  assert.equal(ids(quote(1,'C','balanced')), 'C');
});

test('Coverage reserve over 729 partial balance patterns, every scope and boundary', () => {
  for (let i = 0; i < 729; i++) {
    const paid = Object.fromEntries(C.bills.map((b, j) => [b.id, [0, b.goal - 1, b.goal][Math.floor(i / 3 ** j) % 3]]));
    for (const scope of Object.keys(C.scopes)) {
      const {available, eligible} = C.scopeInfo(paid, scope);
      assert.throws(() => C.quote(paid, request(available + 1, scope, 'balanced')));
      if (!available) continue;
      for (const n of [1, Math.ceil(available / 2), available]) {
        const plan = C.quote(paid, request(n, scope, 'balanced'));
        assert.equal(new Set(plan.lines.map(l => l.id)).size, plan.lines.length);
        assert.equal(plan.lines.reduce((t,l) => t + l.sen,0), n);
        assert.equal(plan.lines.reduce((t,l) => t + l.levelSen,0), Math.ceil(n/5));
        assert.ok(plan.lines.every(l => eligible.includes(l.id) && l.before === paid[l.id] &&
          l.after - l.before === l.sen && l.after <= C.bills.find(b => b.id === l.id).goal));
      }
    }
  }
});

test('Large by original goal, urgent by fixed days, open only, both keep out-of-scope context', () => {
  const paid = {...C.opening(), A:8000, F:17999};
  const {urgent,large} = C.alerts(paid,'B',18000,6);
  assert.deepEqual(large.map(b => [b.id,b.gap,b.eligible]), [['F',1,false]]);
  assert.deepEqual(urgent.map(b => b.id).join(''),'BCDEF');
  assert.deepEqual(urgent.filter(b => b.eligible).map(b => b.id),['B']);
  assert.throws(() => C.alerts(paid,'all',0,1));
  assert.throws(() => C.alerts(paid,'all',10000,1.1));
  assert.throws(() => C.alerts(paid,'bad'));
});

test('Replay rejects a one-sen transfer even when both grand total and reserve still agree', () => {
  const demo = C.createSession();
  demo.settle(demo.begin(request(8000, 'all', 'balanced')).id,'success');
  const book = JSON.parse(demo.exportBook());
  const [a, f] = ['A','F'].map(id => book.attempts[0].lines.find(l => l.id === id));
  a.sen--; a.after--; f.sen++; f.after++;
  assert.equal(C.audit(book.attempts).total, 8000);
  assert.throws(() => reconcile(book), /policy/);
  const changed = JSON.parse(demo.exportBook());
  changed.attempts[0].lines[0].levelSen++;
  assert.throws(() => reconcile(changed));
});

test('Judge tables agree with the policy totals and the actual delivered asset', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
  const result = require('./results.json');
  const methods = read('METHODS.md');
  for (const doc of [methods, read('README.md')]) {
    assert.ok(doc.includes(result.bytes.toLocaleString('en-US')));
    assert.ok(doc.includes(String(result.monthlyMYR.base.GB)));
    for (const [, url] of doc.matchAll(/\]\(([^)]+)\)/g)) {
      if (!url.startsWith('https://')) assert.ok(fs.existsSync(path.join(__dirname, url.split('#')[0])));
    }
  }
  const names = {Balance:'balanced', Priority:'bundle', Earliest:'due', Smallest:'small'};
  const rows = methods.split('\n').filter(r => /^\| (Pooled|Mixed|Directed) \| (Balance|Priority|Earliest|Smallest) \|/.test(r));
  const seen = new Set();
  for (const row of rows) {
    const [scenario, rule, ...cells] = row.split('|').slice(1,-1).map(c => c.trim());
    const d = result.scenarios[scenario.toLowerCase()].totals[names[rule]];
    seen.add(scenario + rule);
    assert.deepEqual(cells.map(v => Number(v.replaceAll(',',''))), [d.fZero,d.fAtLeast10Pct,d.fClosed,
      d.urgent/1000,d.closed/1000,d.score/1000,d.totalSen/100000,d.rejected]);
  }
  assert.equal(seen.size,12);
  const costs = methods.split('## Monthly costs')[1].split('\n').filter(r => /^\| [A-Z]/.test(r)).slice(1);
  assert.equal(costs.length, Object.keys(result.monthlyMYR).length);
  costs.forEach((line,i) => {
    const scenario = Object.values(result.monthlyMYR)[i];
    assert.deepEqual(line.split('|').slice(2,-1).map(n => Number(n.trim().replaceAll(',','').replace('−','-'))),
      ['demand','gross','hosting','inference','fees','afterModeledCosts'].map(k => Number(scenario[k].toFixed(2))));
  });
});
