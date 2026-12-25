# Care Ledger | Methods and limitations

## Decision and inputs

The prototype answers a payer's question about one gift at a time. It knows only the current fictional bills and paid balances. The selected scope can include the whole campaign, one rescue or one bill. Payer type has no influence on priorities.

| Bill | Rescue | Expense | Units × RM | Goal RM | Days left | Closure points |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| A | Puddle Lane | Post-op checks | 2 × 40 | 80 | 1 | 3 |
| B | Lantern Loft | Wound dressing | 1 × 45 | 45 | 1 | 3 |
| C | Fern Ferry | Foster food packs | 7 × 5 | 35 | 2 | 2 |
| D | Lantern Loft | Vaccine vouchers | 4 × 25 | 100 | 3 | 2 |
| E | Puddle Lane | Recovery collars | 3 × 20 | 60 | 5 | 1 |
| F | Fern Ferry | Transport crates | 6 × 30 | 180 | 6 | 1 |

These goals total RM 500. Days are fixed and prices are invented. There are no live invoices, species-based priorities, historic listing records, popularity scores or medical recommendations. All outcomes, including shop participation, are hypothetical.

## Rules common to every strategy

- Each amount is parsed as decimal digits into positive integer sen. RM 1 is 100 sen. The application rejects extra precision, signs, scientific notation, zero and amounts above the sum of the eligible gaps. No automatic trimming, retry or redirection occurs.
- All eligible open bills and excluded open letters are visible. A closed bill is unavailable. An explicit change of destination starts a different proposal. The split for an existing review stays fixed.
- Alerts use the **original goal** for large bills and the **time remaining** for urgent bills. Defaults are at least RM 100 and at most one day, inclusive. A large bill with one sen left stays visible. A bill may appear on both lists. Adjusting either threshold changes only the display. The watch list shows actual session balances. The proposal separately shows what would remain open after success.
- One pending review reserves no money. Success posts every line, while failure and cancellation post zero. An identical outcome for an existing attempt is idempotent. Conflicts and expired attempt numbers cannot move money. Reset clears the ledger and keeps the local sequence advancing. Reload creates an independent session.
- Replay checks the catalog, currency, order, status, unique bill lines, scope, payer, exact sums, caps, coverage shares, before and after values, and points. It recomputes each proposal in order. Total successful sen must equal both payer and rescue totals, plus open gaps must bring the sum to 50,000 sen. This verifies arithmetic consistency only. It cannot authenticate the payer, prove that an attempt was omitted or establish settlement.

## Four transparent allocation policies

**Balance coverage** is the new demonstration default. For amount m in sen, reserve ceil(m / 5). Give each reserved sen to the eligible open bill with the lowest paid fraction, updating that fraction each time. Compare fractions by integer cross-products. Ties favor larger goals, then fewer days, then bill letter. Use the priority algorithm below on the new gaps and remaining budget. Merge both passes into one line per bill and show how much came from the reserve.

For an unrestricted opening RM 80, RM 16 goes toward leveling coverage. Each bill reaches 3.2% before the second pass. B takes another RM 43.56 and A another RM 20.44. In A–F order the final shares are RM 23, 45, 1.12, 3.20, 1.92 and 5.76. All RM 80 are accounted for.

One fifth is an illustrative design choice. It was fixed before this experiment. It is neither optimized nor a guaranteed minimum per recipient. Rounding assigns the whole of a one-sen gift to coverage. Repeated eligible gifts favor bills that have waited at zero, yet an excluded bill can still receive nothing. The policy has no clock or waiting-time target. Restriction compliance takes precedence.

**Close priority bills** is the previous default. Enumerate subsets of eligible gaps whose total fits the gift. Maximize the sum of points earned on full closure, then number of closures, then earliest ordered list by deadline and letter. Pay the chosen gaps and apply any remainder in deadline order. Positive weights imply another affordable closure would contradict optimality. Partial payments earn no points. The exact objective holds for one decision and for the second pass of Balance after fixing the reserve.

**Earliest due first** pays in ascending deadline and letter order. **Smallest gap first** pays in ascending current gap, then deadline and letter order.

For n open bills, exact search takes O(n × 2^n) time. Coverage adds O(n × ceil(m / 5)). This demo bounds those operations at 64 subsets and 10,000 reserve steps. A production-scale catalog would need a different solver, shared transactional storage, review of large payments, concurrency controls and reconciliation with the payment provider.

## Paired synthetic design

[study.cjs](study.cjs) replays the same engine, session and export verification as the page. Each of three scenarios receives **1,000 new five-intent streams**. Each stream is paired across four policies. That makes 3,000 streams, 12,000 campaign runs and 60,000 policy-level offers. The latter two counts include repeated interventions on the same draws.

| Scenario | Starting counter | Scope list, sampled uniformly with repetition |
| --- | ---: | --- |
| Pooled | 1,000,000 | All |
| Mixed | 2,000,000 | All three times and each rescue once |
| Directed | 3,000,000 | Each rescue twice and each bill once |

Stream i, zero-based, starts at the scenario counter plus 32i. It uses 20 positions and leaves 12 unused. SplitMix64 is evaluated by counter. Multiply the 64-bit output by the list length and take the upper 64 bits. Four successive draws choose amount (RM 15, 25, 35, 45, 60, 80, 100 or 125), scope, outcome (six successes, one cancellation and one failure) and payer (neighbour or shop). Even a fixed scope consumes a draw. The test checks disjoint counter blocks and all 3,000 distinct realized streams. These are deterministic pseudorandom samples. Earlier prototype draws do not enter these comparisons.

Each campaign starts empty. No policy sees the next intent. Oversized offers count as rejected even if the proposed outcome would have failed. For offers marked successful by the generator, intended sen equal actual simulated postings plus the successful-intent amounts rejected. Differences in later available capacity can change totals across policies.

## Results

Counts for F use 1,000 trials per row. F10 counts trials reaching at least RM 18, including fully funded cases. Urgent is the mean number of A and B fully covered. RM is the mean posted per trial. Rejected counts whole offers out of 5,000. The full [report](results.json) includes rescues, rejected amounts, remaining urgent gaps and paired errors.

| Scenario | Rule | F zero | F10 | F closed | Urgent | Bills closed | Points | RM | Rejected |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pooled | Balance | 0 | 616 | 0 | 1.616 | 2.885 | 7.149 | 230.520 | 1 |
| Pooled | Priority | 835 | 141 | 0 | 1.775 | 3.358 | 8.127 | 230.520 | 1 |
| Pooled | Earliest | 835 | 141 | 0 | 1.837 | 3.153 | 7.965 | 230.520 | 1 |
| Pooled | Smallest | 835 | 141 | 0 | 1.503 | 3.517 | 7.700 | 230.520 | 1 |
| Mixed | Balance | 32 | 538 | 3 | 1.263 | 2.261 | 5.627 | 208.970 | 239 |
| Mixed | Priority | 570 | 374 | 5 | 1.465 | 2.672 | 6.565 | 209.875 | 233 |
| Mixed | Earliest | 587 | 343 | 2 | 1.496 | 2.398 | 6.224 | 207.130 | 269 |
| Mixed | Smallest | 532 | 405 | 9 | 1.040 | 2.755 | 5.875 | 210.760 | 222 |
| Directed | Balance | 382 | 469 | 2 | 0.506 | 1.001 | 2.417 | 146.650 | 1,248 |
| Directed | Priority | 469 | 469 | 2 | 0.600 | 1.159 | 2.806 | 147.520 | 1,236 |
| Directed | Earliest | 469 | 469 | 2 | 0.605 | 1.094 | 2.747 | 147.075 | 1,243 |
| Directed | Smallest | 469 | 469 | 2 | 0.427 | 1.176 | 2.478 | 147.780 | 1,237 |

In Mixed, the 32 Balance trials at zero all lacked an accepted successful gift that could reach F while open. Priority had 570 zero trials, 32 without such an opportunity. Mean F funding rose from RM 28.325 to RM 37.079. Mean coverage by rescue (mean amount divided by goal) moved from 57.5%, 49.2%, 27.0% to 54.2%, 46.5%, 30.5% in table order. Goal size, scope, order and deadline vary together. No group fairness claim follows.

The paired mean difference is Balance minus Priority. Monte Carlo standard error is the sample standard deviation of within-stream differences divided by sqrt(1,000). For Mixed the zero rate fell 53.8 percentage points (SE 1.58), reaching 10% rose 16.4 points (SE 1.27), and urgent closures fell 0.202 (SE 0.015). Points fell 0.938 (SE 0.040). Simulated postings fell RM 0.905 (SE 0.636). Mean urgent shortfall rose by RM 5.62. In Directed, the reduction in zero cases did not increase F10 or full closures. These errors describe this generator alone. Lower starvation can coexist with fewer urgent closures and more fragmented balances.

## Independent reconstruction and model check

[CareLedger.ipynb](CareLedger.ipynb) reconstructs priorities using Python combinations and locates the reserve cutoff on an integer scale by binary search. Its totals match every aggregate of all 12 JavaScript policy groups. The script [check_notebook.py](check_notebook.py) runs all code cells and checks those totals.

A separate experiment uses the state after two offers to predict whether A or B will still be open after five under Balance. Inputs are the remaining fractions of A, B and the campaign. These are known at prediction time. The target includes the future three offers. Counter blocks start at 4,000,000 for 2,000 mixed training campaigns, 5,000,000 for 1,000 mixed validation campaigns and 6,000,000 for 1,000 directed stress campaigns. None enter the main experiment.

The logistic regression starts at zero, runs 180 full-batch gradient steps of size 0.8 and applies L2 coefficient 0.01 to slopes. Compare mean squared probability error to the constant training prevalence 0.6195. Lower Brier score is better.

| Evaluation | n | Observed | Mean prediction | Model Brier | Constant Brier |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mixed | 1,000 | 0.595 | 0.617 | 0.1966 | 0.2416 |
| Mixed with urgent bills still open at offer two | 950 | 0.626 | 0.636 | 0.2033 | 0.2341 |
| Directed | 1,000 | 0.953 | 0.719 | 0.0976 | 0.1560 |
| Directed with urgent bills still open at offer two | 993 | 0.960 | 0.722 | 0.0978 | 0.1544 |

The model beats the fixed reference but underestimates directed shortfall by 23.4 percentage points. Overall error alone hides this shift. The model remains a notebook diagnostic. **No model chooses recipients or controls the page alerts.** The app has no ONNX, training dependency or paid inference.

## Monthly costs for 1,000 active users

The only runtime asset is 44,492 bytes. Two uncached loads per user imply 2,000 page requests and 0.088984 decimal GB before compression, headers, browser extras or caching. Hosting assumptions are free capacity or an illustrative RM 10 fixed plus RM 0.50 per GB and RM 0.00001 per request, yielding RM 10.064492. No host was provisioned. Local execution has zero incremental hosting and inference charges.

Three complete comparisons per active user at four policies each imply 12,000 quotes. Actual edits and reviews trigger more calculations. The hypothetical remote rate of RM 0.002 per quote adds RM 24. The page has no remote inference path.

Modeled demand equals users × start rate × success rate × average gift. Gross is capped at RM 500 per campaign. After costs equals gross less assumed fees, hosting and inference. The base case assumes 4% start, 75% success and RM 40 per successful gift. Three independent campaigns would provide RM 1,500 capacity. Only one campaign exists in the demo.

| Monthly scenario | Demand RM | Gross RM | Hosting RM | Inference RM | Fees RM | After modeled costs RM |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Free capacity, three campaigns | 1,200 | 1,200 | 0 | 0 | 0 | 1,200 |
| Free capacity, single campaign | 1,200 | 500 | 0 | 0 | 0 | 500 |
| Low, 1% × 60% × RM 25 | 150 | 150 | 0 | 0 | 0 | 150 |
| High, 10% × 90% × RM 60 | 5,400 | 1,500 | 0 | 0 | 0 | 1,500 |
| Paid hosting, 3% fee | 1,200 | 1,200 | 10.06 | 0 | 36 | 1,153.94 |
| Paid hosting, remote, 3% fee | 1,200 | 1,200 | 10.06 | 24 | 36 | 1,129.94 |
| Same costs, 0.1% × 50% × RM 20 | 10 | 10 | 10.06 | 24 | 0.30 | −24.36 |

These scenarios are assumptions, with no provider quote or observed conversion. Capping mean demand optimistically ignores variability and restrictions. Gross represents hypothetical funds for rescue work. It is never operator revenue. Operator costs would need separate funding. There are no modeled labor, development, compliance, identity, storage, payment setup, tax, refund, energy, hardware, support or domain costs. Actual donations and cash spending are zero.

## What to validate before a pilot

Check mobile and desktop loading, keyboard flow, screen-reader announcements, failure recovery and the exact restriction language. Ask rescue staff to justify weights and the coverage share. In an independently authorized study, compare policies across non-overlapping campaigns with fixed observation windows. Track confirmed deliveries, urgent closures, time to first meaningful funding, abandonment, restricted rejections and recipient-level gaps. Stop on any misdirection or accounting error. Keep staff review for urgent cases. No uplift, welfare benefit or sustained financial margin has been established.

Care Ledger contributors, 2026. Original prose and results licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit the authors, link the license and indicate changes.
