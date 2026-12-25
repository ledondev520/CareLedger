/* Care Ledger. All controls and balances live in this page. */
(function (C, doc) {
  'use strict';
  if (!doc) return;
  const $ = id => doc.getElementById(id);
  const {money, partners, scopes, policies, payers} = C;
  const session = C.createSession();
  const labels = {pending: 'Pending', success: 'Success', cancelled: 'Cancelled', failed: 'Failed'};
  const reasons = {
    balanced: '20% rounded up to a sen goes to bills with the lowest funding percentage. Larger goals win ties. The rest uses priority points. Urgent bills may wait.',
    bundle: 'Close the highest scoring set of bills. Small bills can crowd out a larger one. Any change goes to the earliest open bill.',
    due: 'Pay in deadline order. If two bills are due together, use the bill letter.',
    small: 'Start with the smallest remaining gap. Break ties by deadline, then bill letter.'
  };
  const bill = id => C.bills.find(row => row.id === id);
  const groups = (paid, scope) => C.alerts(paid, scope, Number($('size').value), Number($('days').value));
  const list = rows => rows.map(b => b.id).join(', ') || 'none';
  const ref = row => 'Demo #' + row.id + ' · ' + labels[row.status];
  let completed = false;
  const pending = () => session.read().receipts.at(-1)?.status === 'pending';

  function add(parent, tag, text, css = '') {
    const el = doc.createElement(tag);
    el.textContent = text;
    el.className = css;
    parent.append(el);
    return el;
  }
  function button(parent, text, fn, css = '') {
    const el = add(parent, 'button', text, css);
    el.type = 'button';
    el.addEventListener('click', fn);
    return el;
  }
  function options(id, values) {
    for (const [key, name] of Object.entries(values)) add($(id), 'option', name).value = key;
  }
  function pair(parent, label, amount) {
    const line = add(parent, 'div', '', 'flow line');
    add(line, 'span', label);
    add(line, 'strong', amount);
  }
  function showLines(parent, row) {
    for (const l of row.lines) {
      const b = bill(l.id);
      pair(parent, b.id + ' · ' + b.item, money(l.sen));
      const note = partners[l.partner] + ' · ' + money(l.before) + ' → ' + money(l.after) +
        (l.points ? ' · funded' : ' · ' + money(b.goal - l.after) + ' left');
      add(parent, 'div', note + (l.levelSen ? ' · includes ' + money(l.levelSen) + ' for coverage' : ''), 'muted');
    }
  }
  function showSplit(row) {
    const paid = session.read().paid;
    const projected = C.projected(paid, row);
    const alerts = groups(projected, row.scope);
    const area = $('split');
    area.replaceChildren();
    add(area, 'h3', 'Proposed split · ' + money(row.amount));
    showLines(area, row);
    const closed = list(row.lines.filter(l => l.points));
    $('after').textContent = 'If successful · Newly funded ' + closed + '. Urgent still open ' +
      list(alerts.urgent) + '. Large still open ' + list(alerts.large) + '.';
  }
  function compare(request) {
    const area = $('alternatives');
    area.replaceChildren();
    const paid = session.read().paid;
    for (const [policy, label] of Object.entries(policies)) {
      const result = policy === request.policy ? request : C.quote(paid, {...request, policy});
      const p = add(area, 'p', '');
      add(p, 'strong', label + (policy === request.policy ? ' · selected' : ''));
      const strip = add(p, 'span', '', 'strip');
      strip.setAttribute('aria-hidden', 'true');
      for (const line of result.lines) {
        const slice = add(strip, 'span', '', 'slice-' + line.id);
        slice.style.flexGrow = String(line.sen);
      }
      add(p, 'span', result.lines.map(l => l.id + ' ' + money(l.sen)).join(' · '));
      add(p, 'br', '');
      add(p, 'span', 'Closes ' + list(result.lines.filter(l => l.points)) + ' · ' + result.score +
        ' pts · Urgent still open ' + list(groups(C.projected(paid, result), request.scope).urgent), 'muted');
    }
    add(area, 'p', 'Closing a bill earns 3 points for day one, 2 for days two or three, and 1 later. Equal scores favor more closures, then earlier deadlines and letters. These are planning weights only.', 'muted');
  }
  function preview() {
    if (pending() || completed) return;
    const scope = $('scope').value, policy = $('policy').value;
    const paid = session.read().paid;
    const {available, eligible, excluded} = C.scopeInfo(paid, scope);
    $('scopeNote').textContent = 'Limit ' + money(available) + ' · Open here ' + (eligible.join(', ') || 'none') +
      '. ' + (excluded.length ? 'Your choice excludes ' + excluded.join(', ') + '. No spillover.' : 'No other open bills.');
    $('fill').disabled = !available;
    $('explain').textContent = reasons[policy];
    $('error').hidden = true;
    $('error').textContent = '';
    $('amount').removeAttribute('aria-invalid');
    $('proposal').hidden = true;
    $('review').disabled = true;
    $('review').textContent = available ? 'Enter a valid amount' : 'Choose an open destination';
    $('split').replaceChildren();
    $('alternatives').replaceChildren();
    $('after').textContent = '';
    let row;
    try {
      row = C.quote(paid, {scope, payer: $('payer').value, policy, amount: C.parseAmount($('amount').value)});
    } catch (e) {
      $('amount').setAttribute('aria-invalid', 'true');
      $('error').textContent = e.message + ' Nothing was recorded.';
      $('error').hidden = false;
      return;
    }
    showSplit(row);
    compare(row);
    $('proposal').hidden = false;
    $('review').disabled = false;
    $('review').textContent = 'Review simulated gift · ' + money(row.amount);
    return row;
  }
  function showBills(s) {
    const scope = completed ? 'all' : $('scope').value;
    const {eligible} = C.scopeInfo(s.paid, scope);
    const {urgent, large} = groups(s.paid, scope);
    for (const [id, title, rows] of [['urgent','Urgent',urgent], ['large','Large',large]]) {
      $(id).replaceChildren(title + ' open · ');
      add($(id), 'span', list(rows));
      $(id).classList.toggle('clear', !rows.length);
    }
    const area = $('needs');
    area.replaceChildren();
    for (const b of C.board(s.paid)) {
      const card = add(area, 'article', '');
      const top = add(card, 'div', '', 'flow');
      const name = add(top, 'h3', '');
      add(name, 'span', b.id, 'letter');
      add(name, 'span', b.item);
      const tags = add(top, 'div', '', 'actions tags');
      if (urgent.some(r => r.id === b.id)) add(tags, 'span', 'Urgent', 'tag urgent');
      if (large.some(r => r.id === b.id)) add(tags, 'span', 'Large', 'tag large');
      if (!b.gap) add(tags, 'span', 'Funded', 'tag done');
      if (!tags.childElementCount) tags.remove();
      add(card, 'p', partners[b.partner] + ' · Due in ' + b.days + (b.days === 1 ? ' day' : ' days'), 'muted');
      add(card, 'p', b.units + ' × ' + money(b.price) + ' · ' + money(b.paid) + ' of ' + money(b.goal) + ' funded', 'muted');
      const bar = add(card, 'progress', '');
      bar.max = b.goal;
      bar.value = b.paid;
      bar.setAttribute('aria-label', b.item + ' simulated funding');
      if (!b.gap) continue;
      const bottom = add(card, 'div', '', 'flow');
      const excluded = !eligible.includes(b.id);
      add(bottom, 'strong', money(b.gap) + ' left' + (excluded ? ' · Outside scope' : ''));
      button(bottom, 'Choose ' + b.id, () => {
        if (pending()) return;
        plan(b.id, b.gap);
      }, 'light').disabled = pending();
    }
  }
  function history(s) {
    for (const [id, totals, names] of [['sources', s.byPayer, payers], ['destinations', s.byPartner, partners]]) {
      $(id).replaceChildren();
      for (const [key, sen] of Object.entries(totals)) pair($(id), names[key], money(sen));
    }
    $('balance').textContent = 'Payers ' + money(s.total) + ' = rescue balances ' + money(s.total) +
      ' · ' + s.successes + ' successful · ' + money(s.open) + ' left';
    $('json').value = $('data').hidden ? '' : session.exportBook();
    $('checked').textContent = '';
    $('checked').classList.remove('mismatch');
    const area = $('receipts');
    area.replaceChildren();
    if (!s.receipts.length) add(area, 'p', 'No attempts yet.', 'muted');
    for (const row of s.receipts.slice().reverse()) {
      const entry = add(area, 'details', '');
      entry.open = row === s.receipts.at(-1);
      add(entry, 'summary', ref(row) + ' · ' + money(row.posted) + ' posted');
      add(entry, 'p', payers[row.payer] + ' · ' + scopes[row.scope] + ' · ' + policies[row.policy]);
      if (row.posted) showLines(entry, row);
      else add(entry, 'p', money(row.amount) + ' proposed. No funds posted.');
      add(entry, 'p', 'Simulated total after this attempt · ' + money(row.runningTotal), 'muted');
    }
  }
  function render() {
    const s = session.read(), last = s.receipts.at(-1);
    const locked = pending();
    $('total').textContent = money(s.total);
    $('goal').textContent = 'of ' + money(s.goal);
    $('count').textContent = s.closed + ' of 6 funded';
    $('progress').value = s.total;
    $('remaining').textContent = s.open ? money(s.open) + ' still needed' : 'All bills funded in this simulation';
    $('heading').textContent = locked ? 'Review your split' : completed ?
      (s.open ? 'Gift recorded' : 'All six bills funded') : 'Plan a gift';
    $('choices').disabled = locked;
    $('intro').textContent = completed ? 'This record covers a simulation only. No money moved.' :
      locked ? 'Check the destination and split before choosing an outcome.' :
      'Try a split with fictional funds. Nothing is charged.';
    $('choices').hidden = completed || locked;
    $('review').hidden = locked || completed;
    $('compare').hidden = locked;
    $('checkout').hidden = !locked;
    $('next').hidden = !completed || !s.open;
    $('actions').replaceChildren();
    $('proposal').hidden = completed;
    if (locked) {
      showSplit(last);
      $('pending').textContent = payers[last.payer] + ' · ' + money(last.amount) + ' · ' + scopes[last.scope] +
        ' · ' + policies[last.policy] + '. No real payment.';
      for (const [status, label] of [['success','Simulate success'],['failed','Simulate failure'],['cancelled','Cancel']]) {
        button($('actions'), label, () => settle(last.id, status), status === 'success' ? '' : 'light');
      }
    } else if (!completed) preview();
    showBills(s);
    history(s);
  }
  function settle(id, status) {
    if (!pending() || session.read().receipts.at(-1).id !== id) return;
    const row = session.settle(id, status);
    completed = Boolean(row.posted);
    render();
    $('feedback').textContent = ref(row) + '. ' + (completed ?
      money(row.posted) + ' credited in the simulation. See Audit for the split.' :
      'Nothing posted. Review again to retry.');
    $('feedback').focus();
  }
  function plan(scope, amount) {
    completed = false;
    $('scope').value = scope;
    $('amount').value = (amount / 100).toFixed(2);
    $('feedback').textContent = '';
    $('compare').open = false;
    render();
    $('amount').focus();
  }
  options('scope', scopes);
  options('policy', policies);
  options('payer', {individual: 'Neighbour', sponsor: 'Corner shop'});
  options('size', {5000:'RM 50', 10000:'RM 100', 15000:'RM 150', 18000:'RM 180'});
  options('days', {1:'1 day', 2:'2 days', 3:'3 days', 5:'5 days', 6:'6 days'});
  $('size').value = '10000';
  $('amount').addEventListener('input', preview);
  for (const id of ['payer','policy']) $(id).addEventListener('change', preview);
  for (const id of ['scope','days','size']) $(id).addEventListener('change', () => {
    if (pending()) showSplit(session.read().receipts.at(-1));
    else preview();
    showBills(session.read());
  });
  $('tune').addEventListener('click', () => { $('settings').open = true; });
  $('fill').addEventListener('click', () => {
    const {available} = C.scopeInfo(session.read().paid, $('scope').value);
    $('amount').value = (available / 100).toFixed(2);
    preview();
  });
  $('review').addEventListener('click', () => {
    const row = preview();
    if (!row) return;
    session.begin(row);
    $('feedback').textContent = '';
    render();
    $('heading').focus();
  });
  $('next').addEventListener('click', () => plan('all', Math.min(8000, session.read().open)));
  $('verify').addEventListener('click', () => {
    try {
      const s = C.verify(JSON.parse(session.exportBook()));
      const difference = s.total - Object.values(s.byPartner).reduce((sum, n) => sum + n, 0);
      const unit = s.receipts.length === 1 ? ' attempt. ' : ' attempts. ';
      $('checked').classList.remove('mismatch');
      $('checked').textContent = 'Replayed ' + s.receipts.length + unit + 'Difference ' + difference + ' sen. ' +
        money(s.total) + ' posted + ' + money(s.open) + ' open = ' + money(s.goal) + '. Simulation only.';
    } catch {
      $('checked').classList.add('mismatch');
      $('checked').textContent = 'Replay mismatch. Check the JSON record.';
    }
  });
  function toggleExport(show) {
    $('data').hidden = !show;
    $('export').setAttribute('aria-expanded', String(show));
    $('export').textContent = show ? 'Hide JSON' : 'Show JSON';
    $('json').value = show ? session.exportBook() : '';
    if (show) $('json').focus();
  }
  $('export').addEventListener('click', () => toggleExport($('data').hidden));
  $('download').addEventListener('click', () => {
    const link = doc.createElement('a');
    if (!('download' in link) || !globalThis.Blob || !globalThis.URL?.revokeObjectURL) {
      return toggleExport(true);
    }
    let url;
    try {
      const blob = new Blob([session.exportBook()], {type: 'application/json'});
      url = URL.createObjectURL?.(blob);
      if (!url) return toggleExport(true);
      link.href = url;
      link.download = 'careledger-demo-ledger.json';
      link.hidden = true;
      doc.body.append(link);
      link.click();
    } catch {
      toggleExport(true);
    } finally {
      link.remove();
      // Allow the browser to start reading the local file before releasing it.
      if (url) setTimeout(() => URL.revokeObjectURL?.(url), 1000);
    }
  });
  $('reset').addEventListener('click', () => { $('resetBox').hidden = false; $('keep').focus(); });
  $('keep').addEventListener('click', () => { $('resetBox').hidden = true; $('reset').focus(); });
  $('clear').addEventListener('click', () => {
    session.reset();
    $('resetBox').hidden = true;
    $('policy').value = 'balanced';
    $('payer').value = 'individual';
    $('size').value = '10000';
    $('days').value = '1';
    $('settings').open = false;
    toggleExport(false);
    plan('all', 8000);
  });
  render();
})(globalThis.CareLedger, globalThis.document);
