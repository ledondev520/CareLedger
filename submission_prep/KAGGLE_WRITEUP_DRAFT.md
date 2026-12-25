# Care Ledger | What should RM 80 do for six rescue bills?

An RM 80 gift can pay for wound dressing and seven packs of foster food. It can also cover two post-op checks. In both cases, the rescue waiting for transport crates gets nothing.

Care Ledger lets a neighbour or a local shop see a third option before committing. It shows exactly which bills would close, which would get a start and which urgent requests would still need help. **Everything is simulated. All six bills and three rescues are fictional. No money changes hands.**

## Data Science & Modeling (30%)

**The decision is how to split one gift with no knowledge of the next.** First, respect the payer's choice of one bill, one rescue or the whole fund. Reject an offer above the remaining eligible amount in full. Then compare four rules on the same open balances, down to the sen.

* **Earliest due first** and **Smallest gap first** provide simple benchmarks.
* **Close priority bills** searches up to 64 subsets. Closing a day-one bill earns three points, days two or three earn two, later bills earn one. Ties favor more closures, then earlier deadlines and bill letters. Any remainder goes in deadline order.
* **Balance coverage** reserves one fifth of the gift, rounded up to a sen. Each reserved sen goes to the eligible bill with the lowest funded fraction. Larger goals win ties, then earlier deadlines and bill letters. Priority handles the rest. The one-fifth share is a design assumption. Rescue staff should challenge it.

We generated 1,000 five-offer sequences in each of three settings. Gifts were unrestricted, mixed between unrestricted and rescue-specific, or entirely directed to rescues or bills. Amounts ranged from RM 15 to RM 125. Six of eight equally likely outcome slots represented success, one failure and one cancellation. Each policy saw the same amounts, scopes, outcomes and payers within a sequence. That gives 3,000 distinct sequences and 12,000 policy runs. Later offers can become infeasible as balances change.

The JavaScript study replays the product engine. A separate Python notebook enumerates combinations and finds the coverage cutoff by binary search. All 12 scenario-by-policy aggregate sets agree.

**Can we warn a rescue after just two offers?** Under Balance, we trained logistic regression on 2,000 additional mixed sequences. It uses only the remaining fractions of the two day-one bills and the whole fund at offer two. The target is either urgent bill still open after offer five. On 1,000 fresh mixed sequences, Brier error was 0.1966 versus 0.2416 for the constant training prevalence.

On 1,000 fresh directed sequences, error dropped to 0.0976, yet the average prediction was 71.9% against 95.3% observed. A rescue relying on that forecast would underestimate how often urgent work remains uncovered. We kept the model in the notebook. The page uses visible deadlines and balances for alerts.

## Impact & Viability (30%)

**Would more transport requests receive meaningful help?** Bill F has the largest goal, RM 180. We measured three outcomes in the 1,000 mixed sequences. RM 18 is a diagnostic threshold. A whole crate costs RM 30 in this example.

| Outcome | Priority | Balance |
| --- | ---: | ---: |
| F received zero | 570 | 32 |
| F reached at least RM 18 | 374 | 538 |
| F fully funded | 5 | 3 |
| Mean urgent bills fully funded | 1.465 | 1.263 |
| Mean simulated amount posted | RM 209.875 | RM 208.970 |

The zero rate fell by 53.8 percentage points (paired Monte Carlo standard error 1.58 points). The price was 0.202 fewer urgent closures per campaign (standard error 0.015). All 32 remaining zero cases lacked an accepted successful gift eligible for F. When every offer was directed, both rules reached RM 18 in exactly 469 campaigns. Respecting restrictions limits what an allocator can change.

For a team focused on closing urgent bills, Earliest led the mixed comparison at 1.496. For a team concerned about repeated exclusion, Balance is worth testing. Neither more donations nor better animal outcomes follow from this simulation.

A first pilot would ask rescue staff and prospective payers to review fictional splits, identify excluded bills and explain what a partial balance can buy. Before any live trial, require verified invoices and recipients, shared transaction records, payment reconciliation, refunds and delivery checks. Compare separate campaigns over equal windows, tracking urgent completions, time to a usable amount, abandonment and actual deliveries. Stop on any misdirected payment or accounting mismatch.

## Functionality & User Experience (20%)

Try RM 80 with **Compare all four splits**. Balance spreads RM 16 first, then finishes wound dressing B and adds to post-op checks A. The final split across A through F is RM 23, 45, 1.12, 3.20, 1.92 and 5.76.

Simulate failure, cancel a second review, then succeed. Only RM 80 posts. Choose F and switch to **Corner shop**, an independent payer with no matching promise. Enter RM 174.25. One sen too much stops the entire offer. **Use maximum** restores RM 174.24. Simulate success.

**Check every split** now reconciles four attempts, two payers and three rescue balances. RM 254.24 posted plus RM 245.76 open equals RM 500. Show or download the JSON before reloading. The ledger lives in one tab. Replay checks arithmetic and allocations. It cannot authenticate a payment or prove care was delivered.

## Operating Cost & Margin (10%)

At 1,000 monthly active users and two uncached loads each, a 44,492-byte page requires 2,000 requests and 0.088984 GB before headers and compression. Assuming free static capacity, incremental hosting is RM 0. All allocation runs locally, so remote inference costs RM 0.

An illustrative 4% start rate × 75% success × RM 40 × 1,000 users gives RM 1,200 monthly demand. One campaign caps gross funds at RM 500. Three equivalent campaigns could accommodate RM 1,200 before restrictions. These funds would belong to rescues. The operator has no revenue stream here.

For sensitivity, RM 10.06 hosting, RM 24 hypothetical remote computation and 3% fees would leave RM 1,129.94 from RM 1,200, or a **RM 24.36 deficit** on RM 10 demand. Labor, compliance, payment setup and support are excluded. Actual receipts and incremental spend are zero.

## Writeup & Demo Video (10%)

Follow the transport line from RM 5.76 in the preview to RM 180 after the shop's gift. Then check the urgent list. Funding the crates still leaves post-op checks open. That is the decision we want a payer to see.

**Reproducibility and disclosure.** Run CareLedger.ipynb for the independent study and forecast, and study.cjs for the product replay. METHODS.md documents the synthetic generator, scoring, uncertainties and costs. No live PetFinder.my data, scraped listings or payment integrations were used. OpenAI Codex assisted with implementation, tests, analysis, writing and recording preparation. No generative model runs in the product.

© 2026 Care Ledger contributors. Original code, tests, artwork and notebook code are licensed under MIT. Original documentation, notebook prose, examples and report text are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit the contributors, link the license and indicate changes.
