/* The delivered page contains its own CSS, artwork and scripts. No module loader. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
function build() {
  const read = name => fs.readFileSync(path.join(__dirname, 'src', name), 'utf8').trimEnd();
  const notice = fs.readFileSync(path.join(__dirname, 'LICENSE'), 'utf8').trimEnd();
  return read('page.html.in').replace('@@license@@', notice).replace(/@@(style.css|ledger.js|app.js)@@/g, (_, name) => read(name)) + '\n';
}
if (require.main === module) fs.writeFileSync(path.join(__dirname, 'index.html'), build());
module.exports = build;
