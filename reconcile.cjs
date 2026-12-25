/* Check a copied demo JSON record offline. This cannot authenticate a payment. */
'use strict';
const fs = require('node:fs');
const C = require('./src/ledger.js');

function reconcile(book) {
  const checked = C.verify(book);
  return {simulation: true, attempts: book.attempts.length, successes: checked.successes,
    postedSen: checked.total, openSen: checked.open, byPayerSen: checked.byPayer, byPartnerSen: checked.byPartner};
}
if (require.main === module) {
  try {
    const book = JSON.parse(fs.readFileSync(process.argv[2] || 0, 'utf8'));
    console.log(JSON.stringify(reconcile(book), null, 2));
  } catch {
    console.error('Invalid demo export or ledger mismatch.');
    process.exitCode = 1;
  }
}
module.exports = reconcile;
