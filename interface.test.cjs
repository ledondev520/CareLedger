'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM, VirtualConsole} = require('jsdom');
const reconcile = require('./reconcile.cjs');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

function start(t) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', e => errors.push(e.message));
  // Only execute the bundled, local HTML. jsdom's external resource loader stays disabled.
  const dom = new JSDOM(html, {runScripts: 'dangerously', virtualConsole});
  t.after(() => { dom.window.close(); assert.deepEqual(errors, []); });
  const {document, Event} = dom.window;
  const $ = id => {
    const node = document.getElementById(id);
    assert.ok(node, 'Missing ' + id);
    return node;
  };
  function change(id, value) {
    const el = $(id);
    assert.ok(!el.matches(':disabled') && !el.closest('[hidden]'));
    el.value = value;
    assert.equal(el.value, value);
    el.dispatchEvent(new Event(el.tagName === 'INPUT' ? 'input' : 'change', {bubbles: true}));
  }
  function click(id) {
    const el = $(id);
    assert.ok(!el.matches(':disabled') && !el.closest('[hidden]'), 'Unavailable ' + id);
    el.click();
  }
  function button(id, text) {
    const el = [...$(id).querySelectorAll('button')].find(b => b.textContent === text);
    assert.ok(el, text);
    return el;
  }
  return {document, $, change, click, button};
}

test('Shipped page rebuilds exactly and contains all assets, labels and anchors', t => {
  assert.equal(html, require('./build.cjs')());
  const {document, $} = start(t);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /@@|\bsrc=|https?:|\bfetch\s*\(|WebSocket|XMLHttpRequest|@import|url\(|localStorage|sessionStorage|sendBeacon|<form\b/i);
  for (const a of document.links) $(a.hash.slice(1));
  const nodes = [...document.querySelectorAll('[id]')];
  assert.equal(new Set(nodes.map(el => el.id)).size, nodes.length);
  for (const el of document.querySelectorAll('input, textarea, select')) assert.equal(el.labels.length, 1);
  for (const attr of ['aria-controls','aria-labelledby','aria-describedby']) {
    for (const el of document.querySelectorAll('[' + attr + ']')) el.getAttribute(attr).split(' ').forEach($);
  }
  assert.equal($('policy').value, 'balanced');
  assert.equal($('scope').options.length, 10);
  assert.match($('split').textContent, /F · Transport cratesRM 5.76/);
  assert.match($('after').textContent, /Newly funded B\. Urgent still open A\. Large still open D, F/);
  assert.equal($('needs').querySelectorAll('article').length, 6);
  assert.match($('alternatives').textContent, /B RM 45.00 · C RM 35.00/);
  assert.match($('alternatives').textContent, /Earliest due firstA RM 80.00/);
});

test('Alert thresholds, projected versus posted, scope explanation and live audit', t => {
  const {document, $, change, click, button} = start(t);
  assert.match($('urgent').textContent, /A, B$/);
  assert.match($('large').textContent, /D, F$/);
  click('tune');
  assert.ok($('settings').open);
  change('days', '3');
  change('size', '15000');
  assert.match($('urgent').textContent, /A, B, C, D$/);
  assert.match($('large').textContent, /· F$/);
  change('scope', 'lane');
  assert.match($('scopeNote').textContent, /A, E.*excludes B, C, D, F/);
  assert.doesNotMatch($('split').textContent, /Fern Ferry|Lantern/);
  assert.equal($('needs').querySelectorAll('article .large').length, 1);
  assert.match($('needs').lastElementChild.textContent, /Outside scope/);
  change('amount', '140.01');
  assert.equal($('review').disabled, true);
  assert.match($('error').textContent, /Only RM 140.00/);
  assert.equal($('split').textContent, '');
  click('fill');
  assert.equal($('amount').value, '140.00');
  click('review');
  assert.equal(document.activeElement, $('heading'));
  assert.ok(button('needs', 'Choose F').disabled);
  change('days', '1');
  assert.match($('after').textContent, /Urgent still open B\./);
  assert.match($('urgent').textContent, /A, B$/);
  click('export');
  const review = JSON.parse($('json').value);
  assert.equal(reconcile(review).postedSen, 0);
  assert.equal(review.attempts[0].status, 'pending');
  button('actions','Simulate success').click();
  assert.equal(document.activeElement, $('feedback'));
  assert.match($('urgent').textContent, /· B$/);
  assert.equal(reconcile(JSON.parse($('json').value)).byPartnerSen.lane, 14000);
  click('verify');
  assert.match($('checked').textContent, /Difference 0 sen.*140.00.*360.00/);
  click('next');
  change('scope','lane');
  assert.ok($('fill').disabled && $('review').disabled);
  assert.match($('error').textContent, /Fully funded/);
});

test('Failure, cancellation, stale and duplicate events, sponsor, last sen, reset and isolated tabs', t => {
  const {$, change, click, button} = start(t);
  change('amount', '1.001');
  assert.equal($('amount').getAttribute('aria-invalid'), 'true');
  assert.ok($('review').disabled);
  change('amount', '80');
  change('policy', 'bundle');
  for (const status of ['Simulate failure','Cancel']) {
    click('review');
    button('actions',status).click();
    assert.equal($('progress').value, 0);
  }
  click('review');
  const post = button('actions','Simulate success');
  post.click();
  post.click();
  assert.equal($('progress').value, 8000);
  button('needs','Choose A').click();
  change('payer','sponsor');
  change('amount','12.34');
  click('review');
  post.click();
  assert.ok(!$('checkout').hidden);
  assert.match($('pending').textContent, /corner shop · RM 12.34 · A/);
  button('actions','Simulate success').click();
  button('needs','Choose A').click();
  assert.equal($('amount').value, '67.66');
  click('review');
  button('actions','Simulate success').click();
  click('export');
  const out = reconcile(JSON.parse($('json').value));
  assert.equal(out.attempts, 5);
  assert.equal(out.postedSen, 16000);
  assert.deepEqual(out.byPayerSen, {individual:8000, sponsor:8000});
  assert.match($('receipts').textContent, /Cancelled · RM 0.00 posted/);
  assert.match($('receipts').textContent, /Failed · RM 0.00 posted/);
  click('next');
  change('policy','balanced');
  change('amount','339.99');
  click('review');
  button('actions','Simulate success').click();
  click('next');
  assert.equal($('amount').value,'0.01');
  click('review');
  button('actions','Simulate success').click();
  assert.equal(reconcile(JSON.parse($('json').value)).openSen,0);
  assert.match($('heading').textContent,/All six bills funded/);
  assert.match($('large').textContent,/none/);
  assert.equal($('needs').querySelectorAll('button').length,0);
  assert.equal(start(t).$('progress').value, 0);
  click('reset');
  click('keep');
  assert.equal($('progress').value, 50000);
  click('reset');
  click('clear');
  assert.equal($('progress').value, 0);
  assert.equal($('json').value, '');
  assert.ok($('data').hidden);
  assert.equal($('policy').value,'balanced');
});

test('Reset while pending invalidates the old button, even during a new review', t => {
  const {$, button, click} = start(t);
  click('review');
  const stale = button('actions','Simulate success');
  click('reset');
  click('clear');
  click('review');
  stale.click();
  assert.equal($('progress').value, 0);
  assert.ok($('choices').disabled);
  button('actions','Simulate success').click();
  click('verify');
  assert.match($('checked').textContent, /Replayed 1 attempt/);
  assert.match($('destinations').textContent, /Fern Ferry FosterRM 6.88/);
  assert.equal($('progress').value,8000);
});

test('Swapping policies changes the review and each preview bar sums to the exact gift', t => {
  const {$,change,click,button} = start(t);
  for (const policy of ['due','small','bundle','balanced']) {
    change('policy',policy);
    const strips = [...$('alternatives').querySelectorAll('.strip')];
    assert.equal(strips.length, 4);
    for (const strip of strips) {
      assert.equal([...strip.children].reduce((n,el) => n + Number(el.style.flexGrow),0), 8000);
    }
    const text = $('split').textContent;
    click('review');
    assert.equal($('split').textContent,text);
    button('actions','Cancel').click();
  }
  click('export');
  assert.equal(reconcile(JSON.parse($('json').value)).postedSen,0);
});

test('Invalid amounts clear the visible review price and valid edits restore it immediately', t => {
  const {$, change, click} = start(t);
  for (const value of ['500.01', '', '0', '-1', '1.001', 'abc']) {
    change('amount', value);
    assert.ok($('review').disabled);
    assert.equal($('review').closest('[hidden]'), null);
    assert.equal($('review').textContent, 'Enter a valid amount');
    assert.equal($('split').textContent, '');
    change('amount', '9.07');
    assert.equal($('review').disabled, false);
    assert.equal($('review').textContent, 'Review simulated gift · RM 9.07');
  }
  change('amount', '200');
  change('scope', 'F');
  assert.equal($('review').textContent, 'Enter a valid amount');
  click('fill');
  assert.match($('review').textContent, /RM 180\.00$/);
});

test('Every section control has a 44px minimum on both axes', t => {
  const {document} = start(t);
  const controls = [...document.querySelectorAll('header nav > *')];
  assert.deepEqual(controls.map(el => el.textContent), ['Bills', 'Audit', 'Reset']);
  for (const el of controls) {
    const css = document.defaultView.getComputedStyle(el);
    assert.equal(css.minWidth, '44px');
    assert.equal(css.minHeight, '44px');
  }
});

test('Mobile watch groups both lists and settings in one grid row at 390px', t => {
  const {document, $, change} = start(t);
  // jsdom has no layout. Inspect the shipped breakpoint rules and live content separately.
  const media = [...document.styleSheets[0].cssRules].filter(rule => rule.media);
  const at390 = media.filter(rule => {
    const max = rule.conditionText.match(/max-width:\s*([\d.]+)rem/);
    return max && Number(max[1]) * 16 >= 390;
  }).flatMap(rule => [...rule.cssRules]);
  const watch = at390.findLast(rule => rule.selectorText === '.watch').style;
  assert.equal(watch.display, 'grid');
  assert.equal(watch.getPropertyValue('grid-template-columns'), '1fr 1fr auto');
  assert.equal(parseFloat(watch.gap), .35);
  assert.deepEqual([...document.querySelector('.watch').children].map(el => el.id), ['urgent','large','tune']);
  assert.equal($('tune').getAttribute('href'), '#settings');
  change('days', '6');
  assert.equal($('urgent').querySelector('span').textContent, 'A, B, C, D, E, F');
  assert.equal($('large').textContent, 'Large open · D, F');
});

test('Download uses a fresh JSON Blob, preserves inline state and releases the URL', async t => {
  const {document, $, click, button, change} = start(t);
  const win = document.defaultView;
  let blob, release;
  const clicks = [], revoked = [];
  win.URL.createObjectURL = file => { blob = file; return 'blob:demo'; };
  win.URL.revokeObjectURL = url => revoked.push(url);
  win.HTMLAnchorElement.prototype.click = function () {
    clicks.push([this.href, this.download, this.isConnected]);
  };
  const timer = win.setTimeout;
  win.setTimeout = (fn, ms) => {
    if (ms === 1000) { release = fn; return 1; }
    return timer(fn, ms);
  };
  for (const action of ['Simulate failure', 'Cancel', 'Simulate success']) {
    click('review');
    button('actions', action).click();
    assert.equal($('review').hidden, action === 'Simulate success');
  }
  button('needs', 'Choose F').click();
  change('payer', 'sponsor');
  change('amount', '174.25');
  assert.match($('error').textContent, /Only RM 174.24/);
  assert.ok($('review').disabled);
  assert.doesNotMatch($('review').textContent, /RM|\d/);
  click('fill');
  assert.equal($('review').textContent, 'Review simulated gift · RM 174.24');
  click('review');
  button('actions', 'Simulate success').click();
  change('size', '15000');
  change('days', '3');
  assert.equal($('large').textContent, 'Large open · none');
  assert.equal($('urgent').textContent, 'Urgent open · A, C, D');
  click('verify');
  assert.match($('checked').textContent, /Replayed 4 attempts. Difference 0 sen/);
  click('download');
  assert.ok($('data').hidden);
  assert.deepEqual(clicks, [['blob:demo', 'careledger-demo-ledger.json', true]]);
  assert.equal(document.querySelector('a[download]'), null);
  assert.ok(blob instanceof win.Blob);
  assert.equal(blob.type, 'application/json');
  assert.deepEqual(revoked, []);
  release();
  assert.deepEqual(revoked, ['blob:demo']);
  const text = await new Promise((resolve, reject) => {
    const reader = new win.FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
  click('export');
  assert.equal(document.activeElement, $('json'));
  assert.equal($('json').value, text);
  const record = JSON.parse(text);
  assert.equal(record.simulation, true);
  assert.deepEqual(reconcile(record), {
    simulation: true, attempts: 4, successes: 2, postedSen: 25424, openSen: 24576,
    byPayerSen: {individual: 8000, sponsor: 17424},
    byPartnerSen: {lane: 2492, loft: 4820, ferry: 18112}
  });
  assert.equal($('export').textContent, 'Hide JSON');
  click('export');
  assert.ok($('data').hidden);
  assert.equal($('export').textContent, 'Show JSON');
});

test('Missing file APIs fall back to focused JSON and the UI safely skips a missing DOM', t => {
  const {document, $, click} = start(t);
  click('download');
  assert.equal(document.activeElement, $('json'));
  assert.equal(reconcile(JSON.parse($('json').value)).postedSen, 0);
  click('export');
  const win = document.defaultView;
  win.URL.revokeObjectURL = () => {};
  win.URL.createObjectURL = () => { throw new Error('Blocked'); };
  click('download');
  assert.equal(document.activeElement, $('json'));
  assert.equal($('export').getAttribute('aria-expanded'), 'true');
  assert.doesNotThrow(() => require('./src/app.js'));
});
