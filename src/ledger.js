/* Care Ledger. All examples are synthetic. Monetary amounts are integer MYR sen. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CareLedger = api;
})(globalThis, function () {
  'use strict';

  function check(ok, message) {
    if (!ok) throw new Error(message);
  }

  function freeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }

  const partners = freeze({
    lane: 'Puddle Lane Rescue',
    loft: 'Lantern Loft Rescue',
    ferry: 'Fern Ferry Foster'
  });
  const payers = freeze({individual: 'Sample neighbour', sponsor: 'Sample corner shop'});
  const policies = freeze({
    balanced: 'Balance coverage', bundle: 'Close priority bills',
    due: 'Earliest due first', small: 'Smallest gap first'
  });
  const bills = freeze([
    // id, recipient, group, simulated days to deadline, service, units, unit price in sen
    ['A', 'lane', 'Dogs', 1, 'Post-op checks', 2, 4000],
    ['B', 'loft', 'Cats', 1, 'Wound dressing', 1, 4500],
    ['C', 'ferry', 'Mixed', 2, 'Foster food packs', 7, 500],
    ['D', 'loft', 'Cats', 3, 'Vaccine vouchers', 4, 2500],
    ['E', 'lane', 'Dogs', 5, 'Recovery collars', 3, 2000],
    ['F', 'ferry', 'Mixed', 6, 'Transport crates', 6, 3000]
  ].map(([id, partner, group, days, item, units, price]) => ({
    id, partner, group, days, item, units, price,
    goal: units * price, points: days === 1 ? 3 : days <= 3 ? 2 : 1
  })));
  const sum = (rows, fn) => rows.reduce((n, row) => n + fn(row), 0);
  const goal = sum(bills, b => b.goal);
  const scopes = freeze({
    all: 'All six bills',
    ...partners,
    ...Object.fromEntries(bills.map(b => [b.id, b.id + ' · ' + b.item]))
  });
  const known = (map, key) => typeof key === 'string' && Object.hasOwn(map, key);
  const inScope = (b, scope) => scope === 'all' || b.partner === scope || b.id === scope;
  const outcomes = ['success', 'cancelled', 'failed'];
  const byId = (a, b) => a.id < b.id ? -1 : a.id === b.id ? 0 : 1;
  const dueFirst = (a, b) => a.days - b.days || byId(a, b);

  function parseAmount(raw) {
    check(typeof raw === 'string' && /^(0|[1-9][0-9]{0,5})(\.[0-9]{1,2})?$/.test(raw),
      'Use an amount like 20 or 20.50 without a currency sign or commas.');
    const [whole, fraction = ''] = raw.split('.');
    const amount = 100 * Number(whole) + Number(fraction.padEnd(2, '0'));
    check(amount > 0, 'Enter at least RM 0.01.');
    return amount;
  }

  function money(sen) {
    check(Number.isSafeInteger(sen), 'Expected whole sen.');
    return (sen < 0 ? '−' : '') + 'RM ' + (Math.abs(sen) / 100).toFixed(2);
  }

  function opening() {
    return Object.fromEntries(bills.map(b => [b.id, 0]));
  }

  function board(paid, scope = 'all') {
    check(known(scopes, scope), 'Unknown destination.');
    return bills.filter(b => inScope(b, scope)).map(b => {
      const n = paid[b.id];
      check(Number.isSafeInteger(n) && n >= 0 && n <= b.goal, 'Balance outside the bill limit.');
      return {...b, paid: n, gap: b.goal - n};
    });
  }

  function scopeInfo(paid, scope) {
    const rows = board(paid);
    check(known(scopes, scope), 'Unknown destination.');
    const matching = rows.filter(b => inScope(b, scope) && b.gap);
    return {
      available: sum(matching, b => b.gap),
      eligible: matching.map(b => b.id),
      excluded: rows.filter(b => b.gap && !inScope(b, scope)).map(b => b.id)
    };
  }

  // Alert labels describe open bills across the entire campaign. They are never permissions.
  function alerts(paid, scope, largeSen = 10000, days = 1) {
    check(Number.isSafeInteger(largeSen) && largeSen > 0 && Number.isSafeInteger(days) && days >= 1,
      'Use a positive bill size and a whole number of days.');
    const {eligible} = scopeInfo(paid, scope);
    const open = board(paid).filter(b => b.gap).map(b => ({...b, eligible: eligible.includes(b.id)}));
    return {large: open.filter(b => b.goal >= largeSen), urgent: open.filter(b => b.days <= days)};
  }

  function projected(paid, plan) {
    const copy = {...paid};
    for (const line of plan.lines) copy[line.id] = line.after;
    return copy;
  }

  // Reserve one fifth, rounded up. Compare fractions by exact cross multiplication.
  // Temporary rows are private to the quote. No balances change until success.
  function level(rows, budget) {
    for (let i = 0; i < budget; i++) {
      let best;
      for (const b of rows) {
        if (!b.gap) continue;
        if (!best || b.paid * best.goal < best.paid * b.goal ||
          (b.paid * best.goal === best.paid * b.goal && b.goal > best.goal)) best = b;
      }
      best.paid++;
      best.gap--;
    }
  }

  // Candidates are already in due/date and ID order. At equal score and count,
  // prefer the lexicographically earliest list of ranks (one digit per rank).
  function bestSubset(rows, amount) {
    let best = {score: 0, count: 0, ranks: ''};
    for (let mask = 1; mask < (1 << rows.length); mask++) {
      let cost = 0, score = 0, ranks = '';
      for (let i = 0; i < rows.length; i++) {
        if (mask & (1 << i)) {
          cost += rows[i].gap;
          score += rows[i].points;
          ranks += i;
        }
      }
      const count = ranks.length;
      if (cost <= amount && (score > best.score ||
        (score === best.score && (count > best.count ||
          (count === best.count && ranks < best.ranks))))) {
        best = {score, count, ranks};
      }
    }
    return new Set([...best.ranks].map(i => rows[i].id));
  }

  function quote(paid, {payer, scope, amount, policy}) {
    check(known(payers, payer) && known(policies, policy), 'Select a payer and a strategy.');
    check(known(scopes, scope), 'Select a destination.');
    const rows = board(paid, scope).filter(b => b.gap).sort(dueFirst);
    const available = sum(rows, b => b.gap);
    check(available > 0, 'Fully funded. Choose another destination or reset the demo.');
    check(Number.isSafeInteger(amount) && amount > 0, 'Amount must be positive whole sen.');
    check(amount <= available, 'Only ' + money(available) + ' remains here. Lower the gift or change destination.');
    const reserve = policy === 'balanced' ? Math.ceil(amount / 5) : 0;
    if (reserve) level(rows, reserve);
    let left = amount - reserve;
    const open = rows.filter(b => b.gap);
    if (policy === 'small') open.sort((a, b) => a.gap - b.gap || dueFirst(a, b));
    if (policy === 'bundle' || policy === 'balanced') {
      const chosen = bestSubset(open, left);
      open.sort((a, b) => Number(chosen.has(b.id)) - Number(chosen.has(a.id)) || dueFirst(a, b));
    }
    const lines = [];
    // Preserve spending order for the three baselines. Combine both passes for each bill.
    for (const b of [...open, ...rows.filter(b => !b.gap)]) {
      const extra = Math.min(left, b.gap);
      left -= extra;
      const before = paid[b.id], after = b.paid + extra;
      if (after > before) lines.push({id: b.id, partner: b.partner, before, sen: after - before,
        levelSen: b.paid - before, after, points: after === b.goal ? b.points : 0});
    }
    check(left === 0 && sum(lines, l => l.sen) === amount, 'Unallocated amount.');
    return freeze({payer, scope, amount, policy, lines, score: sum(lines, l => l.points)});
  }

  // Independent accounting replay. An attempt's "lines" describe its proposed
  // split. Only successful attempts move the balances. No external side effects.
  function audit(attempts) {
    check(Array.isArray(attempts), 'Expected an attempt list.');
    const paid = opening();
    const receipts = [];
    let total = 0, lastId = 0, successes = 0;
    for (const [i, a] of attempts.entries()) {
      check(Number.isSafeInteger(a.id) && a.id > lastId, 'Duplicate or unordered attempt ID.');
      lastId = a.id;
      check(outcomes.includes(a.status) || (a.status === 'pending' && i === attempts.length - 1),
        'Unknown or misplaced payment status.');
      check(known(payers, a.payer) && known(scopes, a.scope) && known(policies, a.policy),
        'Unknown account, destination or strategy.');
      check(Array.isArray(a.lines) && a.lines.length && Number.isSafeInteger(a.amount) && a.amount > 0,
        'Invalid proposal.');
      const seen = new Set();
      let subtotal = 0, score = 0, leveled = 0;
      for (const line of a.lines) {
        const b = bills.find(row => row.id === line.id);
        check(b && b.partner === line.partner && inScope(b, a.scope) && !seen.has(b.id),
          'Invalid, repeated or out-of-scope bill.');
        seen.add(b.id);
        check(line.before === paid[b.id] && Number.isSafeInteger(line.sen) && line.sen > 0 &&
          line.before + line.sen === line.after && line.after <= b.goal, 'Split or balance mismatch.');
        check(line.points === (line.after === b.goal ? b.points : 0), 'Line score mismatch.');
        check(Number.isSafeInteger(line.levelSen) && line.levelSen >= 0 && line.levelSen <= line.sen,
          'Invalid coverage share.');
        leveled += line.levelSen;
        subtotal += line.sen;
        score += line.points;
        if (a.status === 'success') paid[b.id] = line.after;
      }
      check(leveled === (a.policy === 'balanced' ? Math.ceil(a.amount / 5) : 0), 'Coverage share mismatch.');
      check(a.amount === subtotal && a.score === score, 'Proposal total or points mismatch.');
      const posted = a.status === 'success' ? a.amount : 0;
      if (posted) successes++;
      total += posted;
      receipts.push({...a, posted, runningTotal: total});
    }
    const rows = board(paid);
    const byPartner = Object.fromEntries(Object.keys(partners).map(key =>
      [key, sum(rows.filter(b => b.partner === key), b => b.paid)]));
    const byPayer = Object.fromEntries(Object.keys(payers).map(key =>
      [key, sum(receipts.filter(r => r.payer === key), r => r.posted)]));
    const open = sum(rows, b => b.gap);
    check(total === goal - open && sum(Object.values(byPartner), n => n) === total &&
      sum(Object.values(byPayer), n => n) === total, 'Ledger does not balance.');
    return freeze({paid, byPartner, byPayer, total, goal, open, successes, receipts,
      closed: rows.filter(b => !b.gap).length});
  }

  function sameData(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' ||
        Array.isArray(a) !== Array.isArray(b)) return false;
    return Object.keys(a).length === Object.keys(b).length &&
      Object.keys(a).every(key => Object.hasOwn(b, key) && sameData(a[key], b[key]));
  }

  // Verify a parsed export independently of the current session, including each quoted policy.
  function verify(book) {
    const {attempts, totalSen, ...header} = book;
    check(sameData(header, {simulation: true, version: 2, currency: 'MYR',
      bills, partners, payers, policies, scopes}), 'Unknown demo or catalog.');
    const result = audit(attempts);
    let paid = opening();
    for (const a of attempts) {
      const expected = quote(paid, a);
      check(sameData(a, {...expected, id: a.id, status: a.status}), 'Proposal differs from policy.');
      if (a.status === 'success') paid = projected(paid, expected);
    }
    check(sameData(paid, result.paid) && result.total === totalSen, 'Posted total differs from replay.');
    return result;
  }

  function createSession() {
    let sequence = 0;
    let attempts = [];
    let snapshot = audit(attempts);
    const pending = () => attempts.at(-1)?.status === 'pending' ? attempts.at(-1) : null;
    function commit(next) {
      const result = audit(next);
      attempts = next;
      snapshot = result;
      return snapshot.receipts.at(-1);
    }
    function begin(request) {
      check(!pending(), 'Finish or cancel the current checkout first.');
      const proposal = quote(snapshot.paid, request);
      return commit([...attempts, {...proposal, id: ++sequence, status: 'pending'}]);
    }
    function settle(id, status) {
      check(outcomes.includes(status), 'Unknown simulation outcome.');
      const row = snapshot.receipts.find(r => r.id === id);
      check(row, 'Unknown or expired checkout.');
      if (row.status === status) return row;
      check(row.status === 'pending' && pending()?.id === id, 'This checkout has already ended.');
      return commit([...attempts.slice(0, -1), {...pending(), status}]);
    }
    return freeze({
      read: () => snapshot, begin, settle,
      reset: () => { commit([]); }, // Never recycle an ID while this page lives.
      exportBook: () => JSON.stringify({simulation: true, version: 2, currency: 'MYR',
        bills, partners, payers, policies, scopes, attempts, totalSen: snapshot.total}, null, 2)
    });
  }

  return freeze({partners, payers, bills, policies, scopes, goal, parseAmount, money, opening,
    board, scopeInfo, alerts, projected, quote, audit, verify, createSession});
});
