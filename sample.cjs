'use strict';
const C = require('./src/ledger.js');

function sample() {
  const demo = C.createSession();
  const pay = (payer, scope, amount, status) => {
    const row = demo.begin({payer, scope, amount, policy: 'bundle'});
    demo.settle(row.id, status);
  };
  pay('individual', 'all', 8000, 'failed');
  pay('individual', 'all', 8000, 'cancelled');
  pay('individual', 'all', 8000, 'success');
  pay('sponsor', 'A', 1234, 'success');
  pay('sponsor', 'lane', 6766, 'success');
  return demo.exportBook();
}

if (require.main === module) console.log(sample());
module.exports = sample;
