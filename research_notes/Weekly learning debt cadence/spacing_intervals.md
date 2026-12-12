# Optimal spacing intervals for long-term retention (for a weekly review cadence)

Current as of December 2026. FSRS status: **FSRS-6** (21 parameters) is what Anki ships. **FSRS-7** (34 parameters) is documented on the open-spaced-repetition wiki and has third-party ports, but no official Anki release includes it as of mid-2026. Anki's "Compute minimum recommended retention" tool was removed in Anki 25.07.

## 1. Cepeda et al. (2006, 2008): optimal gap as a share of the retention interval

### Takeaway
The best gap between study sessions grows with the retention interval (RI), but as a *share* of the RI it shrinks. Cepeda 2008's own figures are about 20% for RIs of a few weeks, falling to about 5–7% at one year. The often-quoted "10–20%" is a midpoint summary, not a constant. A gap that is too short costs far more than one that is too long.

### Cited Findings
- Cepeda, Pashler, Vul, Wixted & Rohrer (2006), *Psychological Bulletin* 132(3):354–380, meta-analysed 839 assessments of distributed practice from 317 experiments in 184 articles. The ISI (inter-study interval) that gave the best retention increased as the RI increased. — [PubMed 16719566](https://pubmed.ncbi.nlm.nih.gov/16719566/)
- The "10–20% of the RI" rule of thumb is attributed to Cepeda 2006/2008 by secondary sources. The 2006 abstract itself gives no percentage, so cite the 2008 paper for ratios. — [PubMed 16719566](https://pubmed.ncbi.nlm.nih.gov/16719566/); [CMU Eberly Center summary](https://www.cmu.edu/teaching/resources/instructionalstrategies/activelearningstrategies/spacedopractice/)
- Cepeda, Vul, Rohrer, Wixted & Pashler (2008), *Psychological Science* 19:1095–1102. The study had 1,354 participants learning obscure facts, gaps up to 3.5 months and test delays (RIs) of 7, 35, 70 and 350 days. — [eScholarship preprint](https://escholarship.org/uc/item/0kp5q19x); [PubMed 19076480](https://pubmed.ncbi.nlm.nih.gov/19076480/)
- In the preprint abstract, "The optimum gap value was about 20% of the test delay for delays of a few weeks, falling to about 5% when delay was one year." The PubMed abstract instead gives "20–40% of a 1-week test delay to about 5–10% of a 1-year test delay." — [eScholarship preprint](https://escholarship.org/uc/item/0kp5q19x); [PubMed](https://pubmed.ncbi.nlm.nih.gov/19076480/)
- Optimal gaps among those tested, for recall:
  - RI 7 days: 1-day gap (≈14%)
  - RI 35 days: 11 days (≈31%)
  - RI 70 days: 21 days (30%)
  - RI 350 days: 21 days (6%)
  - For recognition the optimal gaps were 1, 7, 7 and 21 days.
  - The fitted surface puts the optimal gap for RI = 350 at 23 days, "just 7% of the RI."
  — [Cepeda 2008 preprint](https://escholarship.org/uc/item/0kp5q19x)
- Size of the effect: with study time held fixed, the optimal gap raised final recall by 64% (d = 1.1) and recognition by 26% (d = 1.5) compared with a zero-day gap. — [Cepeda 2008](https://escholarship.org/uc/item/0kp5q19x)
  - Recall gains over a zero gap at RIs of 7, 35, 70 and 350 days were 10%, 59%, 111% and 77%.
  - Recognition gains at the same RIs were 1%, 10%, 31% and 60%.
- Asymmetry: "while there are costs to using a gap that is longer than the optimal value, these costs are much smaller than the costs of using too small a gap value… as gap increases, accuracy increases steeply and then declines much more gradually." — [Cepeda 2008](https://escholarship.org/uc/item/0kp5q19x)
- Authors' guidance: to retain material for several years, "a delayed review of at least several months" is likely to give a highly favourable return, "potentially doubling the amount ultimately remembered." They also warn that cramming a topic into one week gives "misleadingly high levels of immediate mastery." — [Cepeda 2008](https://escholarship.org/uc/item/0kp5q19x)
- An earlier lab benchmark (6-month RI, gaps from 10 minutes to 6 months) found the best recall at a 1-month gap, "much worse recall for shorter gaps and slightly poorer recall for longer ones." — [Cepeda 2008](https://escholarship.org/uc/item/0kp5q19x)
- In Bahrick et al. (1993), the largest gap tested was only 15% of the RI (56/365 days). Cepeda says this is probably why that study saw only monotonic gains. — [Cepeda 2008](https://escholarship.org/uc/item/0kp5q19x)

### Inferences
- For a developer's retention horizons, the Cepeda ratios give the following *single-review* gaps:
  - **1-month RI:** about 6–10 days, so 1 week fits.
  - **3-month RI:** about 2–3 weeks.
  - **1-year RI:** about 3–4 weeks for the gap, and a second, later review is worthwhile.
- Because of the asymmetry, when in doubt round the gap *up* (longer), not down. A weekly slot that pushes a review a few days late is on the gentle side of the ridgeline.
- Cepeda's design has exactly two study sessions. Multi-review schedules such as SRS chain these gaps, with each review resetting the clock. The ratios therefore apply most directly to the *first* re-study after shipping.

### Gaps
- I could not fully read the 2006 full text, so its per-RI optimal-ISI table is not reproduced here.
- Cepeda's material is trivia facts and names. No spacing ridgeline study on code or procedural software knowledge was found.

## 2. Expanding vs uniform spacing

### Takeaway
Neither schedule reliably wins. Expanding intervals help short-term (minutes) retention. Equal spacing did better on 2-day tests in Karpicke & Roediger (2007), and later work and meta-analysis find little or no difference. What matters most is **how long you wait before the first retrieval**: wait long enough to make it effortful but still succeed.

### Cited Findings
- Karpicke & Roediger (2007), *JEP:LMC* 33(4):704–719, "Expanding Retrieval Practice Promotes Short-Term Retention, but Equally Spaced Retrieval Enhances Long-Term Retention." Expanding schedules did better on a test 10 minutes later. Equally spaced schedules did better 2 days later, with or without feedback. — [Karpicke & Roediger 2007 PDF](https://www.gwern.net/doc/psychology/spaced-repetition/2007-karpicke.pdf); [WUSTL profile](https://profiles.wustl.edu/en/publications/expanding-retrieval-practice-promotes-short-term-retention-but-eq/)
- Their explanation was that delaying the *first* retrieval improves long-term retention whatever the later spacing, because it makes the first retrieval harder. — [Karpicke & Roediger 2007](https://www.gwern.net/doc/psychology/spaced-repetition/2007-karpicke.pdf)
- Karpicke & Roediger (2010) on text materials: repeated retrieval improved long-term retention, but the spacing schedule did not matter. — [PubMed 19966244](https://pubmed.ncbi.nlm.nih.gov/19966244/)
- Kang, Lindsey, Mozer & Pashler (2014), *Psychonomic Bulletin & Review*, revisited expanding versus equal retrieval. — [Kang et al. 2014 PDF](https://home.cs.colorado.edu/~mozer/Research/Selected%20Publications/reprints/KangLindseyMozerPashler2014.pdf); [DOI](https://www.doi.org/10.3758/s13423-014-0636-z)
- Latimier, Peyre & Ramus (2021), *Educational Psychology Review* 33:959–987, meta-analysed 29 studies. Spaced retrieval practice beat massed with g = 0.74 (I² = 49%). — [Springer](https://link.springer.com/10.1007/s10648-020-09572-8); [PMC review citing it](https://pmc.ncbi.nlm.nih.gov/articles/PMC10950551)
  - Expanding versus uniform was reportedly g ≈ 0.034 (not significant), but that figure comes from a secondary source and is unverified.
- Kang (2016), *Policy Insights from the Behavioral and Brain Sciences* (DOI 10.1177/2372732215624708), reviews spaced repetition as a low-cost way to improve memory, problem solving and generalisation. — [Altmetric record](https://www.altmetric.com/details.php?citation_id=5731798); [UniMelb record](https://findanexpert.unimelb.edu.au/scholarlywork/1402004-spaced-repetition-promotes-efficient-and-effective-learning--policy-implications-for-instruction)

### Inferences
- In practice, adaptive SRS schedules expand, because intervals scale with stability after each success. The lab result does not argue against expanding schedules. It argues against a *very short first gap*.
- For a weekly tool, the shape (expanding or uniform) matters less than (a) a first review that is not immediate and (b) more than one spaced review for year-long retention.

### Gaps
- I did not verify the g = 0.034 expanding-versus-uniform figure against the Latimier full text.
- I did not retrieve the Kang 2014 effect sizes.

## 3. How FSRS and SM-2 schedule reviews

### Takeaway
SM-2 uses fixed rules: 1 day, then 6 days, then the previous interval × EF (EF starts at 2.5). FSRS models each item's stability S, which is the interval at which recall probability falls to 90%. It schedules the next review for when predicted recall drops to the *desired retention* (default 0.90). FSRS-6's default first interval after "Good" is about 2.3 days.

### Cited Findings
- **SM-2** (Wozniak 1990): I(1) = 1 day, I(2) = 6 days, and for n > 2, I(n) = I(n−1) × EF. Every item starts at EF = 2.5 and EF never drops below 1.3. A failed answer resets the repetition count. Anki uses a modified SM-2. — [Wozniak SM-2 description (archived)](https://www.gwern.net/docs/www/www.supermemo.com/89c4aa4e8e1fada3b52b9f6ceccda5a327f56037.html); [Wikipedia: SuperMemo](https://en.wikipedia.org/wiki/SuperMemo)
- **Anki's SM-2 defaults:** — [Anki manual: deck options](https://docs.ankiweb.net/deck-options.html)
  - Starting ease is 2.50, so "Good" multiplies the interval by about 2.5.
  - Interval modifier is 1.00.
  - Easy bonus is 1.30.
  - The example learning steps are "1m 10m 1d".
- **FSRS forgetting curves by version:** — [FSRS wiki: The Algorithm](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm)
  - v3: R = 0.9^(t/S).
  - v4: R = (1 + t/(9S))^−1, with interval I = 9S(1/r − 1).
  - FSRS-4.5 and FSRS-5: R = (1 + (19/81)·t/S)^−0.5.
  - FSRS-6: R = (1 + f·t/S)^−w20, where f = 0.9^(−1/w20) − 1 and the decay w20 is trainable (default 0.1542).
  - FSRS-7: blends a short-term and a long-term curve, supports fractional (same-day) intervals, and computes intervals iteratively.
- **Default initial stability** (w0–w3, the days until R reaches 0.90 for a first rating of Again/Hard/Good/Easy): — [FSRS wiki: The Algorithm](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm)

| Version | Again | Hard | Good | Easy |
|---|---|---|---|---|
| v4 | 0.4 | 0.6 | 2.4 | 5.8 |
| FSRS-4.5 | 0.49 | 1.40 | 3.71 | 13.8 |
| FSRS-5 | 0.40 | 1.18 | 3.17 | 15.7 |
| FSRS-6 | 0.21 | 1.29 | 2.31 | 8.30 |
| FSRS-7 | 0.11 | 2.24 | 3.92 | 11.8 |

- **Desired retention defaults:** — [Anki manual: deck options](https://docs.ankiweb.net/deck-options.html)
  - The default is 0.90, "a good balance of retention and workload."
  - "Above 90% the workload increases very quickly, and above 97% the workload can be overwhelming."
- **Workload against retention:** the official wiki says higher desired retention means more reviews. Very low retention also raises workload, because forgotten cards have to be relearned. The workload/knowledge curve has a minimum whose position differs between learners. — [FSRS wiki: The optimal retention](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-optimal-retention)
  - The wiki's graphs have no numeric axes.
  - Its only numbers (30 minutes/day at 80% against 31 minutes/day at 90%) are explicitly a hypothetical "exaggerated example."
  - From Anki 24.04 the goal is to minimise workload/knowledge. Before that it was to maximise knowledge.
- A RemNote explainer claims workload "explodes" above about 93%, but gives no source. — [RemNote FSRS retention calculator](https://www.remnote.com/fsrs-retention-calculator)

### Inferences (computed from the published formulas, not from measured data)
- Interval length relative to S (the 0.90 interval) at each desired retention:

| Desired retention | FSRS-4.5/5 | FSRS-6 default (w20 = 0.1542) |
|---|---|---|
| 0.95 | 0.46×S | 0.40×S |
| 0.90 | 1.00×S | 1.00×S |
| 0.85 | 1.64×S | 1.91×S |
| 0.80 | 2.40×S | 3.32×S |
| 0.70 | 4.44×S | 9.29×S |

- Moving from 0.9 to 0.8 therefore roughly **2.4–3.3× lengthens each interval**, so it cuts scheduled reviews by about that factor before counting extra lapses.
- SM-2 with default ease gives a clean series: 1 → 6 → 15 → ~38 → ~94 → ~234 days. Five reviews cover about 6 months, and about 6–7 reviews cover a year.

### Gaps
- I found no authoritative measured workload figure (reviews/day) for 0.8 against 0.9. The FSRS simulator is the suggested tool.
- I could not confirm Anki's default graduating interval or easy interval from the fetched page.

## 4. Is a fixed weekly session compatible with optimal spacing? Cost of batching

### Takeaway
Mostly yes. Lateness hurts in proportion to (days late) / S. For mature items (S ≥ 30 days), rounding to the next weekly slot costs about 1 point of recall. The cost is concentrated in the first one or two reviews, when S is only 2–7 days and up to 6 days of lateness can cut predicted recall from 90% to about 75–80%. Anki itself already moves due dates by ±5–15% (fuzz and load balancing) without measurable harm.

### Cited Findings
- **Anki fuzz ranges** (source code): — [Anki source: fuzz.rs](https://raw.githubusercontent.com/ankitects/anki/main/rslib/src/scheduler/states/fuzz.rs)
  - Intervals under 2.5 days are not fuzzed.
  - Otherwise the spread is ±(1 day + 15% of the part between 2.5 and 7 days + 10% of the part between 7 and 20 days + 5% of the part beyond 20 days).
  - Example: a 37-day interval can land anywhere from 33 to 41 days.
- **Load balancing:** since Anki 24.11, a load balancer picks the least-loaded day *within the fuzz range*. It "won't change intervals by a greater amount than fuzz would." — [AnkiWeb forum: Curious if Anki balances future due](https://forums.ankiweb.net/t/curious-if-anki-balances-future-due/69473.md); [AnkiWeb forum: Load balancer on FSRS](https://forums.ankiweb.net/t/load-balancer-on-fsrs/49433)
- **Easy Days:** an official option to spend less time on chosen weekdays. It adjusts intervals "slightly" after they are computed. — [Anki manual](https://docs.ankiweb.net/deck-options.html)
- **FSRS Helper's "Free Weekend" and load balance** (earlier add-on) do not reschedule cards in (re)learning or with intervals under 3 days. — [fsrs4anki-helper](https://github.com/open-spaced-repetition/fsrs4anki-helper); [AnkiWeb forum](https://forums.ankiweb.net/t/load-balance-free-weekend-have-been-implemented-in-the-fsrs4anki-helper/27350)
- Cepeda 2008's asymmetry: gaps longer than optimal cost much less than gaps that are too short. — [Cepeda 2008](https://escholarship.org/uc/item/0kp5q19x)

### Inferences (computed from the FSRS-4.5 and FSRS-6 default curves at desired retention 0.90)
- Predicted recall when a review due at day S is pushed to the next weekly slot:

| S (days) | Recall if 3 days late | Recall if 6 days late | Average over 0–6 days late (uniform) |
|---|---|---|---|
| 2.3 (FSRS-6 first "Good") | 0.81–0.83 | 0.74–0.79 | 0.81–0.84 |
| 7 | 0.87 | 0.84–0.85 | 0.87 |
| 14 | 0.88–0.89 | 0.87 | 0.88–0.89 |
| 30 | 0.89 | 0.88–0.89 | 0.89 |
| 90 | 0.90 | 0.89–0.90 | 0.90 |

- Lateness of up to 6 days equals 20–40% of a 15–30-day interval. That is beyond Anki's fuzz band of about ±10% for those lengths, but still small in recall terms.
- Pulling a review *early* to the previous weekly slot costs workload rather than retention. The literature (Karpicke & Roediger; Cepeda's asymmetry) suggests early reviews also give a smaller long-term gain per review. So for S ≥ 7 days, round to the *nearest* weekly slot, and when unsure round later.
- In FSRS, a successful review after a longer delay (lower R at review time) should yield a larger stability increase. That would partly offset lateness, but I found no source quantifying it for this note.

### Gaps
- I found no published study measuring the retention cost of weekly-batched versus exact-due-date SRS reviews. The figures above are model predictions.
- I found no official documentation of how far FSRS's "reviewing late" adjustment goes.

## 5. Does a review within ~1 day of learning matter?

### Takeaway
Forgetting is steepest in the first hours to a day. In Ebbinghaus's data, about two-thirds of savings is lost within 24 hours, and the curve flattens afterwards. However, the spacing literature says the first retrieval should be *delayed enough to be effortful*, not immediate. FSRS's defaults put the first review at about 1–4 days. A first review at 1–3 days is well supported. A first review at 7 days is likely to show noticeably more forgetting on new material.

### Cited Findings
- Murre & Dros (2015), *PLOS ONE*, replicated Ebbinghaus's experiment. — [PMC4492928](https://pmc.ncbi.nlm.nih.gov/articles/PMC4492928/)

| Retention interval | Savings, Ebbinghaus | Savings, replication |
|---|---|---|
| 20 min | 58.2% | 47.2% |
| 1 h | 44.2% | 37.3% |
| 9 h | 35.8% | 27.6% |
| 1 day | 33.7% | 31.7% |
| 2 days | 27.8% | 23.0% |
| 6 days | 25.4% | 16.8% |
| 31 days | 21.1% | 4.1% |

- The original curve shows a jump at 1 day that fits sleep research, but the authors "may not conclude… that the local increase is due to sleep." The replication shows "no evidence for a boost." — [PMC4492928](https://pmc.ncbi.nlm.nih.gov/articles/PMC4492928/)
- Delaying the first retrieval, as long as it still succeeds, is the strongest single driver of long-term gains in Karpicke & Roediger (2007). — [Karpicke & Roediger 2007](https://www.gwern.net/doc/psychology/spaced-repetition/2007-karpicke.pdf)
- FSRS's default first intervals for an item rated "Good" (initial S at 0.9 retention) are 2.31 days (FSRS-6), 3.17 days (FSRS-5) and 3.92 days (FSRS-7). SM-2's first interval is 1 day. — [FSRS wiki](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm); [SM-2](https://www.gwern.net/docs/www/www.supermemo.com/89c4aa4e8e1fada3b52b9f6ceccda5a327f56037.html)
- In Cepeda 2008, for a 7-day RI the optimal gap was 1 day. — [Cepeda 2008](https://escholarship.org/uc/item/0kp5q19x)

### Inferences
- The code a developer shipped is not freshly learned trivia. Writing and reviewing the PR is itself spaced, effortful encoding, so stability at merge time is plausibly higher than for a new flashcard. This is an assumption with no source.
- Even so, the steep early curve means a weekly gate catching an item 5–7 days after merge will often see recall in the 75–85% range under FSRS defaults (Section 4). The first check is where most avoidable loss sits.

### Gaps
- I found no study of forgetting curves for a developer's own code or PRs.
- Murre & Dros is a single-subject study using nonsense syllables.

### Implications for a weekly-gated developer tool
(All of this section is inference from the findings above.)

1. **First check:** aim for 2–4 days after merge, in line with FSRS initial S for "Good" and Cepeda's 1-day optimum for a 7-day RI.
   - With a single weekly slot, the first check falls 0–7 days after merge (about 3.5 on average), which is roughly acceptable.
   - Expect predicted recall of about 0.80–0.85 at that first check, not 0.90.
   - Optional mitigation: a lightweight "same-week" nudge for PRs merged early in the week. Alternatively, treat lower first-check scores as expected rather than as failures.
2. **Review ladder** (rounded to weeks; consistent with SM-2, FSRS at 0.9, and Cepeda's ratios):
   - **Week 1:** first check.
   - **Week 2–3:** second check (gap of about 1–2 weeks).
   - **Week 5–7:** third check (gap of about 3–4 weeks). This covers a 1–3-month horizon, using Cepeda's 20–30% ratio.
   - **Week ~13 (about 3 months):** fourth check (gap of about 6–8 weeks).
   - **Week ~26–30:** fifth check. Together with the earlier checks, this gives Cepeda's 3–4-week gap and later reviews for a 1-year horizon.
   - **Week ~52:** optional sixth check.
   - That is about **5–6 checks per item per year**, matching SM-2's 1/6/15/38/94/234-day series.
3. **Batching rule:** for items with S ≥ 14 days, snap the due date to the *nearest* weekly slot, preferring later. The cost is 1–2 points of recall or less. For S < 7 days, snap to the *earlier* slot or allow a mid-week review, because lateness costs 5–15 points.
4. **Desired retention:** use **0.85–0.90** for code you own and are on call for. Use **0.80** for "aware of" knowledge.
   - At 0.80, intervals are 2.4–3.3× longer than at 0.90, so there are roughly 2.5–3× fewer checks, but about 1 in 5 items will be forgotten when checked.
   - Do not go above about 0.93. Anki warns workload "increases very quickly" above 0.90 and becomes overwhelming above 0.97.
5. **Gate weekly debt, not exact dates.** Anki tolerates ±5–15% date movement through fuzz and load balancing, and Cepeda shows that slightly long gaps are cheap. So "everything due by this week's slot" is a sound gate unit.
   - Cap the weekly load. For example, with N merged PRs per week and about 5 checks per PR in year one, steady state is about 5N checks per week.
6. **Do not mass the first review.** Avoid quizzing at merge time as a substitute for a delayed check. Immediate or expanding-early schedules help only short-term retention, according to Karpicke & Roediger (2007).
