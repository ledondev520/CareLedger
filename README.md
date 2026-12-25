# Care Ledger | Six bills, one rescue fund

A neighbour can put RM 80 towards rescue work. Should it finish two smaller bills today or reach a transport request that keeps getting passed over? Care Ledger shows both outcomes before the payer decides.

**Simulation only.** The people, rescues, bills and gifts are fictional. Real receipts and spending are both zero. The page collects no account, contact or payment details. It has no backend, analytics, remote fonts, API calls or persistent storage.

## Try the product

Open [index.html](index.html) in a modern browser with local JavaScript enabled. The single file contains the interface, original vector artwork and allocator. Copy just that file to try it offline. Every tab has its own temporary campaign.

1. Start with **Neighbour**, **All six bills** and RM 80. Open **Compare all four splits**. Priority closes wound dressing B and food C. Earliest due covers post-op checks A. Balance coverage, the demo default, closes B and sends RM 5.76 to transport crates F. A still needs RM 57.
2. Select **Review simulated gift**. Try failure, then review again and cancel. Both post zero. Review once more and simulate success. The ledger now shows one RM 80 gift with six destinations. Only A remains urgent under the one-day setting.
3. Select **Choose F** under Rescue bills. Switch the payer to **Corner shop**. Enter 174.25. The offer is one sen too large. Nothing is charged, recorded or moved elsewhere. **Use maximum** restores RM 174.24. Review and simulate success. F is funded and the campaign has RM 245.76 left.
4. In **Adjust alerts**, try a minimum original goal of RM 150 and a three-day window. The large list is empty. A, C and D still need funds. Change to a single rescue to see which open bills it excludes. Only a new payer choice can broaden the scope.
5. Under **Audit**, check the payer and rescue totals, expand attempts and use **Check every split**. **Show JSON** exposes the simulation record. Copy it or choose **Download .json** before reset or reload. If file creation is unavailable, use the focused text box. The two successful gifts above add to RM 254.24. A fresh session starts at zero.

## How the money would move

A neighbour or a shop selects one bill, one rescue or the whole campaign. The shop is a second payer with no matching commitment. The prototype credits the chosen rescue balances with the full simulated amount. There are no actual transfers to charities or suppliers. There is no identity verification, settlement, escrow, refund, tax receipt or proof that services were delivered. Anyone can fabricate an internally consistent demo record.

## Evidence for the five judging criteria

| Criterion | Weight | What to inspect |
| --- | ---: | --- |
| Data Science & Modeling | 30 | [Independent Python notebook](CareLedger.ipynb) reproduces the four decision rules. A separate logistic model estimates urgent shortfall on unseen synthetic campaigns and exposes failure under changed restrictions. |
| Impact & Viability | 30 | In 1,000 paired mixed campaigns, F received nothing 32 times under Balance versus 570 under Priority. F closed only 3 versus 5 times. Urgent closures fell from 1.465 to 1.263 per campaign. [Methods](METHODS.md) gives the limits and pilot design. |
| Functionality & User Experience | 20 | Try the restriction, refusal, retry, campaign-wide warnings, allocation review and audit above. The DOM checks exercise this exact page. Real-device layout and assistive technology remain unverified. |
| Operating Cost & Margin | 10 | One 44,492-byte file. At 1,000 monthly active users, two cold loads each imply 0.088984 GB. Local computation and assumed free hosting cost RM 0 extra. Hypothetical RM 1,200 demand exceeds one RM 500 campaign. [Cost scenarios](METHODS.md#monthly-costs-for-1000-active-users) include a loss case. |
| Writeup & Demo Video | 10 | See the [writeup](submission_prep/KAGGLE_WRITEUP_DRAFT.md), [timed recording script](submission_prep/DEMO_VIDEO_STORYBOARD_UNDER_3MIN.md) and [hosting checklist](submission_prep/STATIC_HOSTING_CHECKLIST.md). |

The notebook and writeup are local drafts. No hosted link, public repository, published notebook, screenshots, cover, video or competition submission is included.

## Reproduce the evidence

Use Node.js 22.12+ and Python 3.10+ from this directory. The engine, rebuild, study and notebook use standard libraries. Run all notebook cells independently, or use the last command to compare all 12 sets of aggregate totals with the JavaScript report.

```sh
node --test accounting.test.cjs
node sample.cjs | node reconcile.cjs
node study.cjs | cmp - results.json
python3 -B check_notebook.py
```

The CLI sample repeats the original priority example for regression testing. Five attempts yield three successes, 16,000 sen posted and 34,000 open. To replay a copied simulation use `node reconcile.cjs my-demo.json`. A mismatch returns a nonzero exit code. The byte comparison uses Unix cmp.

For the complete suite including DOM tests, install the development dependency in [package.json](package.json) with `npm install --ignore-scripts --no-audit --no-fund`, then run `npm test`. An existing local jsdom 27.4.0 installation on the Node search path also works. No package is needed to open the page. Verification used Node.js 26.14.0 and Python 3.12.16.

Edit the [page template](src/page.html.in), [styles](src/style.css), [allocator](src/ledger.js) and [handlers](src/app.js). Rebuild with `node build.cjs`. After intentional changes, regenerate [results.json](results.json) with `node study.cjs > results.json` and update the cost figures. The tests compare the page with a fresh build.

## Credits and licenses

Care Ledger contributors, 2026. Adapted from the earlier synthetic Care Ledger prototype. Version 3 adds local JSON downloads, clearer refusal messages and a compact mobile alert layout. The allocation engine and experimental design are unchanged. OpenAI Codex assisted with implementation, testing, analysis and writing.

Original code, tests, artwork and notebook code use the [MIT License](LICENSE). Original documentation, notebook prose, examples and report text are licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Credit Care Ledger contributors, link the license and indicate changes. The same synthetic examples embedded in the program may also be used under MIT.

No competition data, platform assets, historical adoption models, pretrained weights or third-party images are included. Node.js, Python and jsdom are external tools with their own licenses. No endorsement or rights to third-party marks are implied.
