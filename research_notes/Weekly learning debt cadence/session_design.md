# Session design for a weekly retrieval-practice review of a developer's own code

Scope: session-level design (formats, item counts, length, interleaving, feedback, failed-item handling, difficulty targets) for a weekly quiz on code a developer wrote or merged across several repos in one "learning project". Research done 2026-12-11 with web search and fetch, about 17 tool calls. Several primary papers could not be opened in full (PMC returned a bot-check page). Where a number comes from a secondary summary, the note says so.

## Q1. How strong is the testing effect, which formats work best, and do elaborative interrogation and self-explanation help?

### Takeaway
Retrieval practice reliably beats restudy. Effect sizes run from about d = 0.50 to g = 0.70 across lab studies and about g = 0.50 in real classrooms. The meta-analyses disagree on format. Rowland (2014) finds effortful recall formats beat recognition. Adesope et al. (2017) find multiple-choice and mixed formats as strong as or stronger than recall, but that result is confounded. Self-explanation and elaborative interrogation earn only "moderate" utility ratings. They are best used as a prompt inside a recall item, not as a technique on their own.

### Cited Findings
- **Roediger & Karpicke (2006).** Students studied prose passages, then either restudied or took repeated tests. After one week the study-test-test-test group recalled 61% of the passage and the study-only (SSSS) group recalled 40%. At a 5-minute delay the pattern reversed: restudy scored 81% and testing 75%. Repeated studying also raised students' confidence that they would remember the material. — [WashU press release](https://source.washu.edu/2006/03/repeated-testtaking-better-for-retention-than-repeated-studying-research-shows/); [PubMed abstract](https://pubmed.ncbi.nlm.nih.gov/16507066/). The percentages come from the press release; I did not confirm them in the paper's text.
- **Rowland (2014), *Psychological Bulletin* 140:1432–1463.** Testing beat restudy overall (d ≈ 0.50, 61 studies per a secondary summary). Initial *recall* tests gave larger testing benefits than *recognition* tests, which the author reads as support for effortful processing. He found only limited support for accounts based on semantic elaboration. — [PubMed](https://pubmed.ncbi.nlm.nih.gov/25150680/); [EPFL-hosted PDF](https://courseware.epfl.ch/assets/courseware/v1/fdde2f0aa590bf3b1324077a6bf1540c/asset-v1%3AEPFL%2BDEMO%2B2020%2Btype%40asset%2Bblock/Rowland2014-meta-analysis.pdf)
- **Adesope, Trevisan & Sundararajan (2017), *Review of Educational Research*.** Practice tests beat restudy and every other comparison condition. The pooled effect was Hedges' g = 0.70 over 272 effect sizes (secondary sources disagree on whether it covered 118 or 188 articles). Mixed and multiple-choice practice formats gave *larger* effects than free recall, cued recall, or short answer. The summary notes this conflicts with the "effortful retrieval is better" literature. Feedback gave a slightly larger effect that was not statistically significant. — [WSU summary PDF](https://education.wsu.edu/documents/2018/01/rethinking-use-tests.pdf/); [WSU record](https://rex.libraries.wsu.edu/esploro/outputs/journalArticle/Rethinking-the-Use-of-Tests-A/99900601154801842)
- **The format conflict is acknowledged in the literature.** Multiple-choice outperformed short answer in Adesope et al. (2017), while Rowland (2014) reported the opposite. — [Frontiers meta-analysis of ten techniques](https://www.doi.org/10.3389/feduc.2021.581216), as summarized in search results.
- **Yang, Luo, Vadillo, Yu & Shanks (2021), *Psychological Bulletin*.** The meta-analysis covers 222 classroom studies and more than 48,000 students. Class quizzes improved attainment by g = 0.50. The paper has a "Does Quiz Format Matter?" moderator analysis, but I could not retrieve its results. A secondary source says the practice format does not need to match the final exam's format. — [HKBU record](https://scholars.hkbu.edu.hk/en/publications/testing-quizzing-boosts-classroom-learning-a-systematic-and-meta-/); [Eedi summary](https://eedi.com/articles/10-things-we-know-about-testing)
- **Dunlosky et al. (2013), *Psychological Science in the Public Interest*.** Practice testing and distributed practice were rated **high** utility. Elaborative interrogation (generating why a stated fact is true) and self-explanation (relating new information to known information, or explaining problem-solving steps) were rated **moderate**. Both have "been shown to help some students on some criterion tasks", but the conditions under which they work are unclear, and they have not been adequately evaluated in educational settings. Rereading, highlighting, and summarization were rated low. — [APS](https://www.psychologicalscience.org/journals/pspi/1529100612453266/); [AFT summary](https://www.aft.org/ae/fall2013/dunlosky); [UNB summary](https://www.unb.ca/fredericton/cetl/services/teaching-tips/instructional-methods/effective-learning-techniques.html)
- **Successive-relearning studies allowed answers in the learner's own words.** Students were told they did not need a verbatim answer and were encouraged to recall the meaning of concepts in their own words. The gains carried over to near-transfer exam questions that required *applying* the definitions. — [Dunlosky, Greve, Badali, Wissman & Rawson, "Successive Relearning: An Introduction and Guide for Educators" (APA Div. 2 e-book)](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf)

### Inferences
- For code knowledge, the main format should be short constructed responses: explain what a function or module does and why, or predict behavior. This is effortful recall, and Rowland's meta-analysis favors it. "Explain why" prompts add the elaborative-interrogation component at no extra cost.
- Multiple-choice items are still useful as fast, cheap, auto-gradable warm-ups or for discriminating between plausible alternatives. Adesope's MC advantage makes them more than filler. Each MC item still needs good distractors and feedback (see Q4).
- The 2006 restudy group's higher confidence and lower retention imply that re-reading diffs or PR descriptions should not count as review.

### Gaps
- I could not retrieve the format-moderator results from Yang et al. (2021), or the exact recall-versus-recognition effect sizes from Rowland (2014).
- I found no study that compares formats directly for *knowledge of one's own codebase*.

## Q2. Successive relearning: what criterion (N correct recalls) and how many sessions?

### Takeaway
Within a session, retrieve each item until it has been recalled correctly once (criterion 1). Repeat across 3 or more spaced sessions, at least a day apart. Spreading correct recalls across sessions is far more valuable than stacking them within one: recalling correctly once in each of 3 sessions gave 68% retention at one week, against 26% for three correct recalls in a single session. A higher initial criterion helps briefly, but the advantage is gone after about 3 relearning sessions. Relearning time drops sharply each session.

### Cited Findings
- **Procedure.** Retrieve, then score. A correct item is dropped for the session. An incorrect item is restudied and re-tested later in the same session, after other items, which spaces it within the session. This continues until every item has been recalled correctly once. The learner then returns in 2 or more later sessions to relearn the same items to criterion. — [Dunlosky et al. guide](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf)
- **Spaced recalls beat massed recalls.** One-week retention was 68% when items were recalled once in each of 3 spaced sessions, against 26% when recalled 3 times in one session. The initial criterion (1 vs 3) mattered at first, but "this effect of initial criterion level was no longer significant after three SR sessions." — [Rawson et al. 2018 via Springer](https://link.springer.com/10.3758/s13421-016-0606-y) (search-snippet level)
- **Diminishing returns.** In Rawson & Dunlosky (2011), with 533 students learning conceptual material, retrieval became easier and final-test gains showed diminishing returns as the criterion level rose. — [search summary of JEP:General 2011](https://doi.org/10.3758%2FBF03192925)
- **Course evidence.**
  - In Rawson, Dunlosky & Sciartelli (2013), students used successive relearning on stacks of **6–8 concepts** over **3 or more sessions at least one day apart**. Exam performance rose by more than 10 points over business-as-usual.
  - On a test 24 days after the exam, students recalled more than 60% of successively relearned concepts and fewer than 20% of self-studied ones.
  - Janes et al. (2020) replicated the roughly 10% gain in biopsychology. — [Dunlosky et al. guide](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf)
- **Matched time on task.** Higham et al. (2022) compared successive relearning on 3 separate days with restudy for the same time. Successive relearning gave better recall of *practiced* items at 42 and 68 days. The benefit for transfer and new questions was minimal. Students first rated restudy as more effective, then reversed after trying both, and reported less anxiety with relearning. — [same guide](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf); [Higham et al. preprint](https://eprints.soton.ac.uk/449677/1/Higham_et_al._in_press_JEdPsych.pdf)
- **Problem solving benefits less.** In Rawson et al. (2020), probability problem types were trained to 1 correct per type in each of 3 sessions, against 3 correct in one session. The advantage was small (d = .28), and the relearning group still scored about 50% or less. — [same guide](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf)
- **Time cost falls quickly.**
  - Initially learning to recall 8–10 lengthy definitions may take 30–40 minutes. The first relearning session may take about 15 minutes, and the next fewer than 5 (Rawson & Dunlosky 2011).
  - In a children's study, students spent about 3 minutes per concept to reach criterion at first, and about 1 minute per concept by the third relearning session.
  - The authors suggest 8–10 conceptual definitions per stack, and gave one schedule of "three extra sessions separated by 2 days".
  - They state that research "has not yet systematically explored 'how much is enough'" for very long-term retention. — [same guide](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf)

### Inferences
- N = 1 correct recall per item per session, over at least 3 sessions, is the evidence-backed default. A higher in-session criterion mostly costs time.
- With weekly sessions, each item would naturally be revisited in weeks 1, 2, and 3 or 4. That spacing is wider than the 1–2 day gaps in the studies, but plausibly fine for long retention intervals (see Q4, Cepeda).
- Each new item costs the most in its first session. Session budgets should be set by the number of *new* items, with relearned items treated as cheap (about 1 minute or less each by session 3).

### Gaps
- No study I found uses weekly-only spacing for successive relearning. The course studies used gaps of 1 day or more, often several sessions per week.
- The weak transfer results (Higham 2022; Rawson 2020) suggest that recalling facts about code may not by itself improve the ability to *modify* or *debug* that code.

## Q3. Interleaving: does mixing topics from different repos or concepts in one session help?

### Takeaway
Interleaving gives a moderate average benefit. It is moderated by similarity: it helps most when categories are *similar to each other* and easily confused, and when material is complex. It is weak or harmful for words and expository text. Mixing repos helps when items need discrimination ("which service handles retries?", "which of our two auth paths does X?"). It matters little for unrelated facts.

### Cited Findings
- **Brunmair & Richter (2019).** A meta-analysis of 59 studies. Metaregression showed "stronger interleaving effects for learning material more similar between categories, for learning material less similar within categories, and for more complex learning material." Interleaving "should be used with caution… especially for expository texts and words." — [PubMed](https://pubmed.ncbi.nlm.nih.gov/31556629/); [Würzburg preprint](https://www.psychologie.uni-wuerzburg.de/fileadmin/06020400/2019/Brunmair_Richter_in_press__2019_META-ANALYSIS_OF_INTERLEAVED_LEARNING.pdf)
- **Firth et al. (2021).** A systematic review that cites category similarity as a critical moderator of the size of the interleaving effect. — [Strathprints PDF](https://strathprints.strath.ac.uk/75711/7/Firth_etal_RE_2021_A_systematic_review_of_interleaving.pdf)
- **Interleaving already happens inside successive relearning.** Failed items go to the back of the stack, so their retries are spaced and interleaved with other items. — [Dunlosky et al. guide](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf)
- **CS1 study.** Low-stakes retrieval quizzes in an introductory programming course compared students who spaced and interleaved their practice with those who did not, using final exams and grades. — [Moraes, Colorado State, Mountain Scholar](https://mountainscholar.org/items/55f9d5e8-8575-45e5-962b-bb563f71d9b4) (I saw only the abstract, not the effect sizes)

### Inferences
- Shuffle items across repos by default, but deliberately pair *confusable* items: similar modules, parallel implementations, or a function and its replacement. This is where interleaving's discrimination benefit applies.
- Keep any multi-step "trace this flow across repos" item whole, rather than splitting it into interleaved fragments.

### Gaps
- I found no programming-specific interleaving effect sizes. Kornell & Bjork (2008) and Rohrer's math studies were not retrieved directly in this pass.

## Q4. Session length, item count, distributed vs. massed within a week, feedback timing, confidence ratings, and failed items

### Takeaway
I found no direct evidence for an optimal session length or a fatigue cutoff in retrieval practice. The practical bounds come from successive-relearning guidance: 8–10 complex items per stack, and initial sessions of 30–40 minutes that drop to 15 minutes and then under 5. Spacing gaps should grow with the desired retention interval. For retention of about a year, gaps of 5–10% of that interval (roughly 3–5 weeks) are near optimal, so a weekly cadence is reasonable. Feedback should always be given. Slightly delayed feedback (end of item or end of session) is fine and may be better. High-confidence errors are the most correctable, so it pays to collect confidence ratings.

### Cited Findings
- **Item count.** "Initially learning to recall the meaning of conceptual definitions can be time consuming, so students may want to include relatively few (8–10) in a given stack." Course studies used 6–8 concepts per stack. — [Dunlosky et al. guide](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf)
- **Spacing gap vs. retention interval.** Cepeda et al. (2008) studied more than 1,350 people. The optimal gap is about 20–40% of a 1-week test delay but about 5–10% of a 1-year delay. Too-long gaps reduce performance gradually, while too-short gaps hurt more sharply. — [PubMed](https://pubmed.ncbi.nlm.nih.gov/19076480/); [eScholarship](https://escholarship.org/uc/item/1n15d7xr.pdf). An in-press manuscript gave about 20% for a 1-year delay, which conflicts with the published figure.
- **Spacing in a programming course.** A quasi-experiment in introductory programming found that the treatment group earned about 2.36 percentage points higher course grades. Mediation analysis attributed the gain mainly to *spacing* rather than retrieval alone. — [ACM paper via Unpaywall](https://unpaywall.org/10.1145%2F3478431.3499408) (venue not confirmed from the snippet)
- **Feedback timing.** Butler, Karpicke & Roediger (2007) found that delayed feedback on multiple-choice tests produced better delayed cued recall than immediate feedback. Smith & Kimball (2010) point out a confound: delayed-feedback items were often seen for longer. Butler & Roediger (2008) found that both immediate and delayed feedback beat no feedback, and that feedback reduces the risk of learning MC lures. — [Butler et al. 2007 PDF](https://pcllab.github.io/downloads/2007/2007_Butler_Karpicke_Roediger_JEPA.pdf); [Smith & Kimball 2010](https://www.ou.edu/memorylab/pdfs/SmithKimball_2010_LearningFromFeedback_ms.pdf); [Butler & Roediger 2008](https://mrbartonmaths.com/resourcesnew/8.%20Research/Formative%20Assessment/Feedback%20enhances%20the%20positive%20effects%20and%20reduces.pdf)
- **Feedback in meta-analysis.** In Adesope et al. (2017), feedback gave a slightly larger effect that was not significant. — [WSU summary](https://education.wsu.edu/documents/2018/01/rethinking-use-tests.pdf/)
- **Confidence and hypercorrection.** Errors made with *high* confidence are more likely to be corrected on retest after feedback than low-confidence errors (Butterfield & Metcalfe 2001, 2006). The effect is attributed to surprise capturing attention during feedback. It is replicated in children and young adults, and is weaker in older adults. — [PMC review](https://pmc.ncbi.nlm.nih.gov/articles/PMC3079415); [Butterfield & Metcalfe 2006](https://link.springer.com/article/10.1007/s11409-006-6894-z)
- **Failed items.** Re-queue them at the end of the current stack after the learner studies the correct answer, and repeat until each has been recalled correctly once. — [Dunlosky et al. guide](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf)
- **Learners misjudge the method.** Learners first judge restudy as more effective than retrieval-based relearning, and reverse that judgment after experience. — [Higham et al. via guide](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf)

### Inferences
- A single weekly session is consistent with spacing evidence when the goal is retention over months. Two shorter sessions in a week would be closer to the 1–2 day gaps of the successive-relearning studies, especially in an item's first week.
- Show feedback after each answer, including a model answer and a link to the code. Make the learner self-score or compare before moving on, so they read the feedback with full attention. Re-queue misses at the end of the session.
- Ask for a 1–3 confidence rating before revealing the answer. Flag high-confidence errors in the session summary, because hypercorrection makes these the highest-value corrections.

### Gaps
- I found no empirical fatigue threshold or optimal minutes per retrieval session in this pass. Recommendations below about length are extrapolated from relearning time costs.
- I found no direct comparison of one weekly session against several short sessions per week for workplace learners.

## Q5. Desirable difficulties and pass thresholds: the "85% rule"

### Takeaway
Wilson et al. (2019) derive an optimal training error rate of about 15.87% (about 85% accuracy), but only for gradient-descent learners on binary classification with noise. The authors themselves decline to extend it to schooling. It is a reasonable heuristic for *calibrating item difficulty*, not an evidence-based pass mark. The retrieval-effort literature supports making recall effortful but successful, since final-test gains come mainly from correctly retrieved items.

### Cited Findings
- **The theorem and its scope.** Wilson, Shenhav, Straccia & Cohen (2019), *Nature Communications* 10:4646. For gradient-descent learning in binary classification, the optimal training error is about 15.87%. Training at that difficulty can speed learning exponentially. The rule was demonstrated in 1- and 2-layer networks and in a model of perceptual learning. — [Arizona repository](https://repository.arizona.edu/handle/10150/636293?show=full); [Princeton record](https://collaborate.princeton.edu/en/publications/the-eighty-five-percent-rule-for-optimal-learning/)
- **The authors' caveat.** The tasks had clear right and wrong answers, and Wilson "won't go so far as to say that students should aim for a B average in school." — [UArizona news](https://news.arizona.edu/news/learning-optimized-when-we-fail-15-time); [Psychology Today](https://www.psychologytoday.com/us/blog/brain-waves/201911/the-right-level-of-struggle-for-learning)
- **Retrieval effort.** Rawson & Dunlosky (2011) found that results "supported the retrieval effort hypothesis": more effortful successful retrievals yield more learning, with diminishing returns as criterion rises. — [search summary](https://doi.org/10.3758%2FBF03192925)
- **Successful retrieval matters.** The testing benefit is greater "especially when the answers are correctly retrieved" (citing Kornell et al. 2009 and Little et al. 2012). — [Dunlosky et al. guide](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-successive-relearning-dunlosky-greve-badali-wissman-rawson.pdf)

### Inferences
- Target a first-attempt success rate of about 70–90% per session. Below that, too many items need restudy and the session becomes re-learning. Well above it, items are too easy to produce effortful retrieval. Use about 85% as the tuning target for item selection, not as a gate.
- The pass criterion for gating should be completion-based (every item reaches 1 correct recall this session), not a first-attempt percentage. This matches the successive-relearning procedure.

### Gaps
- I found no human-learning study that validates 85% as optimal for conceptual or code knowledge.

## Q6. Evidence specific to programming and code comprehension

### Takeaway
CS-education evidence is thinner but consistent with the cognitive literature. Low-stakes retrieval quizzes and spacing help in introductory programming courses. LLM-generated retrieval questions improved retention in data science courses. "Explain in Plain English" (EiPE) items, graded on the SOLO taxonomy, separate shallow line-by-line understanding from relational understanding of purpose. Parsons problems mainly improve *efficiency* (less time for the same posttest) rather than adding learning.

### Cited Findings
- **LLM-generated retrieval questions.** In data science courses, the practice raised follow-up quiz accuracy to 89%, against 73% in weeks without it. — [arXiv 2507.05629](https://arxiv.org/html/2507.05629v2)
- **Spacing in an intro programming course.** Treatment grades rose by about 2.36 points, with spacing as the main mediator. — [Unpaywall/ACM](https://unpaywall.org/10.1145%2F3478431.3499408)
- **EiPE and SOLO.**
  - Multistructural answers give a correct line-by-line description. Relational answers give "a correct summary of the overall computation."
  - Educators tend to answer relationally, while novices answer multistructurally.
  - Better performers on other tasks were more likely to answer relationally.
  - Code tracing is proposed as a precursor skill to relational answers. — [Lister et al., "Not seeing the forest for the trees" (ITiCSE 2006)](https://opus.lib.uts.edu.au/handle/10453/4043); [Lister PDF](https://www.cs.auckland.ac.nz/courses/compsci747s2c/lectures/p118-lister.pdf); [Fisler, multi-faceted SOLO](https://cs.brown.edu/~kfisler/Pubs/koli17-solo.pdf)
- **Parsons problems.** Used as scaffolding, they cut time on write-code problems with no difference in learning gain (ICER 2022). Used as on-demand help, they gave higher practice performance and efficiency with the same posttest (Koli Calling 2023). — [Hou, Ericson, Wang ICER'22](https://web.eecs.umich.edu/~xwanghci/papers/ICER22.pdf); [arXiv 2311.18115](https://arxiv.org/html/2311.18115v1)
- **Generative practice.** In a preregistered experiment (N = 250), writing code with AI feedback beat watching videos or code-tracing visualizations on learning-related measures. — [Springer IJ STEM Ed 2024](https://link.springer.com/article/10.1186/s40594-024-00468-5)

### Inferences
- EiPE ("In 1–3 sentences, what does `X` in repo Y do and why does it exist?") is the natural recall format for one's own code. Grade it on SOLO: a relational answer passes, a line-by-line restatement does not.
- Parsons-style items (reorder these lines or steps of our deploy or migration flow) are cheap, quick, and auto-gradable. They suit sequences and pipelines, but should not be the main format.
- Code-tracing and prediction items ("given input Z, what does this handler return or log?") are a separate skill that feeds relational understanding. Include some.

### Gaps
- I found no study on retrieval practice over a developer's *own* production code, or on retention of codebase knowledge in professional settings. All CS evidence comes from students learning general programming.

## Implications for a weekly developer review session

These recommendations are synthesized from the findings above. The numbers are evidence-anchored defaults, not validated optima.

- **Cadence.** Run one main session per week. As an option, add a 5-minute "re-check" 1–3 days later for that week's *new* items, which brings their first gap closer to the 1–2 day gaps in the successive-relearning studies. Weekly spacing fits Cepeda's result that gaps of about 5–10% of a one-year retention goal (roughly 3–5 weeks) are near optimal for long-term retention.
- **Items per session.** 8–12 items in total:
  - About 5–6 new items, drawn from that week's merged PRs across the project's repos. Keep new items at 8 or fewer, since new conceptual items are the expensive ones.
  - About 4–6 relearning items, drawn from the previous 1–4 weeks.
  - Each item stays in rotation until it has been recalled correctly in **3 separate weekly sessions** (successive relearning, criterion 1 per session). After that it moves to monthly, then quarterly booster checks.
- **Length.** Target 15–25 minutes, and cap it at about 30. Expect about 2–3 minutes per new constructed-response item and about 1 minute or less per relearned item.
- **Format mix** (approximate shares):
  - About 60% constructed response: EiPE "what does this do and why", "why was it done this way" (elaborative interrogation), and "what breaks if…".
  - About 20% prediction or code tracing on a small snippet from the actual diff.
  - About 20% fast auto-graded items: multiple choice with plausible distractors drawn from sibling code, or Parsons-style ordering of steps in a flow.
  - Avoid recognition-only sessions.
- **Interleaving.** Shuffle items across repos. Deliberately place *confusable* items near each other, such as similar modules or old and new implementations. Do not interleave the steps of a single multi-step trace.
- **Per-item flow.** Answer, rate confidence (1–3), reveal the model answer with a link to the exact code and PR, then self-score or receive an LLM score against a rubric.
  - Pass an answer at the SOLO relational level or better.
  - A missed item has its answer studied, is re-queued at the end of the session, and is retried until it is correct once.
  - Flag high-confidence misses as priority items for the next session.
- **Pass criteria.**
  - **Session completion (gate):** every item reaches 1 correct recall in that session.
  - **Health metric (not a gate):** first-attempt accuracy. Tune item difficulty so it sits around 70–90%, with about 85% as the target. Below about 70%, generate fewer new items or easier ones. Above about 95% sustained, make the items harder (more "why" and "predict") or retire them faster.
  - **Graduation:** an item retires after 3 spaced correct recalls.
- **What not to count as review.** Re-reading diffs or PR descriptions. Restudy raises confidence without raising retention, as the 2006 restudy group showed.
- **Caveats to state in any report.**
  - Transfer from recall to debugging or modifying code is weakly supported (Higham 2022; Rawson 2020, d = .28).
  - Item counts and minutes are extrapolated from student studies of course concepts, not from professional developers.
  - The 85% figure comes from a machine-learning theorem, and its authors do not endorse it as a human pass mark.
