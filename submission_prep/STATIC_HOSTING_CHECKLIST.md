# Care Ledger | Static hosting handoff

Local readiness only. No site, public repository, account, payment service or video has been created by this handoff.

## Verified locally

- [x] The complete runtime is the root index.html (44,492 bytes). Copy only that file with its embedded MIT notice into an otherwise empty publish directory. Keep the full source bundle separate.
- [x] The build reproduces the page. Styles, scripts and vector artwork are inline. Navigation uses document fragments. No absolute site root, external resource, analytics, external font, storage API, backend, API key, form or payment endpoint is required.
- [x] The embedded policy blocks connections, forms and external resources. The matching inline scripts and styles must remain executable. The JSON file uses a temporary local Blob URL. The text box remains available for copying.
- [x] Offline DOM tests exercise the packaged file, synthetic ledger and download path. They use jsdom as a development dependency only. Each reload starts a new ledger. The simulation must never receive real donor data.
- [x] Two cold loads for each of 1,000 users imply 0.088984 decimal GB of HTML before headers and compression. No remote inference. Zero additional hosting cost assumes available free capacity. No plan or quota has been reserved.

## Before any publication

- [ ] Choose an authorized static subdirectory ending in a slash, or evaluate GitHub Pages or Cloudflare Pages on an existing free allowance. Verify quota, public visibility and absence of billable overages first. Do not enable billing, paid features, custom domains, tracking, injected scripts or server functions.
- [ ] Use a preview with exactly the same file. Verify HTTP 200, HTML with UTF-8, byte equality, no injected markup and no conflicting response policy. Check a cold load with an empty cache and inspect requests, console and CSP errors. Expect no application requests beyond the document. Inspect host additions separately.
- [ ] At 1280 × 900 and 390 × 844, check the simulation notice, horizontal scroll, keyboard focus, heading order and contrast. Measure Bills, Audit and Reset at least 44 × 44 CSS pixels. Try the longest alerts and enlarged text.
- [ ] Follow the README from a clean tab. Check rejected offers, failure, cancellation, retry, scope exclusions and reset. Verify that Show JSON focuses the box. Save careledger-demo-ledger.json locally and compare with the current inline record. Run `node reconcile.cjs careledger-demo-ledger.json` on the saved file. Expect 25,424 sen posted and 24,576 open after the four-attempt example.
- [ ] Verify the publicly accessible project, a separate clean GitHub source repository and the public Kaggle notebook while signed out. Retain source and attribution notices. Exclude internal reports, machine paths, private files, credentials, downloaded ledgers and unrelated project history.
- [ ] Attach a cover, screenshots and the verified YouTube demo to the media gallery. Supply the live project and source links and attach the matching notebook in Project Files. Check the writeup word limit and final AI credits. Do not attach private materials. No submission is authorized here.
