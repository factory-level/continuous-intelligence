# Deadline and blocking mechanisms for a weekly learning obligation

Scope: how to design a "learning debt" gate. A developer merges PRs freely across several repos tied to one learning project, accrues debt, and must pay it off weekly or be blocked on that project. Research as of Dec 2026. Roughly 20 searches and fetches; primary sources were preferred, and community or vendor sources are labelled as such.

## 1. Commitment devices and self-imposed deadlines: what design elements improve adherence?

### Takeaway
Binding deadlines and stakes do raise completion. Evenly spaced external deadlines beat both self-chosen deadlines and one final deadline (Ariely & Wertenbroch 2002), though a 2026 replication of that paper's key study failed. Beeminder's working answer to "rigid but not brittle" has three parts: a hard daily line, an earned safety buffer, and a 7-day delay on making the commitment easier (the "akrasia horizon"). Several studies find that people voluntarily choose binding commitments and that those commitments raise output.

### Cited Findings
- Ariely & Wertenbroch (2002, *Psychological Science* 13(3)): "self-imposed deadlines help control procrastination but are less effective than some externally imposed deadlines at improving task performance." People will self-impose costly deadlines (yes), the deadlines improve performance (yes), and people set them optimally (no) — [PubMed abstract](https://pubmed.ncbi.nlm.nih.gov/12009041/); [full text PDF (MIT)](https://erationality.media.mit.edu/papers/dan/eRational/Dynamic%20preferences/deadlines.pdf)
- In the paper's proofreading study, evenly spaced, externally imposed deadlines produced the best performance. Self-chosen deadlines came second and a single end deadline came last. This is the evidence for "regular weekly checkpoints beat one big deadline." — [full text PDF (MIT)](https://erationality.media.mit.edu/papers/dan/eRational/Dynamic%20preferences/deadlines.pdf)
- **Replication caveat:** a 2026 *Psychological Science* replication of Study 2 (the proofreading study) reports that its results "do not replicate those of the original article" — [SAGE 2026 replication](https://journals.sagepub.com/doi/full/10.1177/09567976261460772) (seen as a search snippet only; full text not read). Economics experiments also find deadlines less effective than the original suggested, and Bisin et al. report that "the presence of deadlines does not appear to increase task completion rates" — [NBER w19874](https://www.nber.org/papers/w19874.pdf) (snippet).
- Kaur, Kremer & Mullainathan (2015, *JPE*): in a year-long field experiment, Indian data-entry workers chose a dominated commitment contract about 36% of the time. That contract penalises low output and pays nothing extra for high output. Using it raised output about as much as an 18% higher piece rate would have. Workers with the most self-control problems (the largest payday effects) chose it more often and gained more from it — [Columbia CDEP summary](https://cdep.sipa.columbia.edu/news/self-control-work). J-PAL's summary adds that workers missed firm-imposed targets more often than targets they chose themselves. The study covered one firm of 102 workers — [J-PAL](https://www.povertyactionlab.org/print/pdf/node/2123)
- **Beeminder, akrasia horizon:** a change that makes a goal easier cannot take effect sooner than 7 days from today. The deadline time is exempt, but many other settings are not. A goal with more than a week of safety buffer is effectively immune to the horizon — [Beeminder help: What is the akrasia horizon?](https://help.beeminder.com/article/45-what-is-the-akrasia-horizon); [Beeminder blog: darkgreen](https://blog.beeminder.com/darkgreen)
- **Beeminder, bright line:** "If you go off (above) the road even for a single day you lose," by design. The rationale: "To make the long-term consequences of failing at your goal immediate, you need a bright and painful line." Getting ahead of the road builds a "hard-earned safety buffer." — [Beeminder blog: akrasia](https://blog.beeminder.com/akrasia/)
- **Beeminder, after failure:** derailing has historically given a week of respite, meaning a week of safety buffer after derailing (the default as of a 2018 post). An "Uncle button" lets users accept a derailment early — [Beeminder blog: tags/akrasia horizon](https://blog.beeminder.com/tags/akrasia%20horizon); [Beeminder blog: flexbind](https://blog.beeminder.com/flexbind)
- **stickK:** in self-reported weight-loss data, success was about 61.3% with both a referee and financial stakes, versus 14.5% with neither — [HarvardX course page](https://courses.edx.org/c4x/HarvardX/BUS5.1x/asset/8-page.html). An ICWSM study of stickK found that only 29% of commitments carry monetary stakes and 19% external accountability, but both "significantly increase the success rate" — [ICWSM paper](https://ojs.aaai.org/index.php/ICWSM/article/download/31440/33600). **Contrary evidence:** a PMC study of stickK weight-loss contracts found that unverified contracts claimed more weight loss than verified ones, which weakens self-reported success figures — [PMC5316505](https://pmc.ncbi.nlm.nih.gov/articles/PMC5316505)

### Inferences
- A weekly cadence is close to the "evenly spaced deadlines" condition, which is the most favourable design in the original work. Given the 2026 replication failure, treat the size of that benefit as uncertain, not established.
- The akrasia horizon fits a gate's configuration directly. If the developer lowers the debt cap or the cadence, apply the change 7 days later. If they raise it (make it stricter), apply it immediately.
- Self-selected commitment works better than imposed commitment (Kaur; Ariely's "yes" on people accepting deadlines). The developer should opt in and choose the parameters, ideally within bounds.
- Verification matters. The stickK verification finding argues for checking that learning was actually done (for example, passing the exam the project uses to gate the check) rather than accepting self-reports.

### Gaps
- No peer-reviewed study directly compares a weekly cadence with daily or biweekly cadences for learning obligations.
- I did not read Beeminder's current pledge-escalation schedule (the $0/$5/$10/$30… steps) from a primary source, so it is omitted.

## 2. Soft vs hard blocking: graduated consequences, warnings, streaks, streak freezes, loss aversion

### Takeaway
The strongest evidence favours a challenging goal plus a small, costly "emergency reserve" over either a rigid goal or an easy one. Duolingo's results point the same way: freezes, weekend amulets, and lowering the minimum bar to keep a streak all improved retention. Loss aversion over an accumulated streak is a strong motivator. Real-world access gates almost always escalate in stages (notify, then intercept or nag, then restrict, then block) with a 7–30 day grace period.

### Cited Findings
- Sharif & Shu (2017, *JMR* 54(3)) found that goals with an "emergency reserve" (predefined slack that can be used at a small cost) are preferred over both easy and hard goals, and produce more persistence — [EconBiz record](https://www.econbiz.de/Record/the-benefits-of-emergency-reserves-greater-preference-and-persistence-for-goals-that-have-slack-with-a-cost-sharif-marissa/10011697492); [UCLA Anderson Review](https://anderson-review.ucla.edu/emergency-reserves/)
- In a related field experiment, participants whose step goals had emergency reserves took up to 20% more steps and hit their goal on up to 40% more days. People tended to save reserves rather than spend them — [Wharton field experiment PDF](https://marketing.wharton.upenn.edu/wp-content/uploads/2016/10/Designing-More-Effective-Goals-by-Using-Emergency-Reserves-A-Field-Experiment.pdf)
- A follow-up (OBHDP 2021, "Nudging persistence after failure through emergency reserves") extends the effect to persistence after a subgoal failure — [Sharif & Shu OBHDP PDF](https://anderson-review.ucla.edu/wp-content/uploads/2021/03/Sharif-Shu_EmergencyReserveFailure_OBHDP2019.pdf); [RePEc](https://econpapers.repec.org/RePEc:eee:jobhdp:v:163:y:2021:i:c:p:17-29)
- **Duolingo, streak freeze:** citing UPenn and UCLA research (Sharif & Shu), Duolingo says "a little slack... can actually be more motivating than having a rigid set of rules." It now lets learners equip up to two freezes — [Duolingo blog: how the streak builds habit](https://blog.duolingo.com/how-duolingo-streak-builds-habit). A Duolingo-attributed figure of +0.38% daily active learners for the two-freeze change has no primary data behind it (search snippet only).
- **Duolingo, lowering the bar:** after the streak was decoupled from the daily goal, so one lesson keeps the streak, Day-14 retention rose 3.3% and DAU 1%. Daily learners on a streak rose 10.5% within 20 days (19% for new learners), though fewer learners met their daily goal. Learners with a 7-day streak were 2.4 times more likely to return the next day. Duolingo concluded that "lowering the barriers to building a consistent daily habit is more important... than how much someone learns each day" — [Duolingo blog: improving the streak](https://blog.duolingo.com/improving-the-streak)
- **Duolingo, wager and weekend amulet:** the Streak Wager (stake gems on keeping a streak for 7 more days) improved Day-1, Day-7 and Day-14 retention, with Day-7 up 14%. Weekend Amulet users were 4% more likely to return a week later and 5% less likely to lose their streak. Duolingo also says learners are "highly averse to losing" their streak and that bingers are "much more likely to abandon" the app than learners who pace themselves — [Duolingo blog: how streaks keep learners committed](https://blog.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals)
- **Graduated access gates (security training):**
  - UCLA: 14-day grace period after the due date, then access is restricted — [UCLA training courses](https://security.ucla.edu/resources/training-courses)
  - UCSD: a single-sign-on intercept nags from 30 days before the due date to 7 days after, then blocks — [UCSD SSO intercept](https://blink.ucsd.edu/technology/security/secure-connect/cybersec-training/sso-intercept.html)
  - UMass: no access removed at first notice; access narrows at 21 days and again at 28 days — [UMass FAQ](https://www.umass.edu/hr/training/required-trainings/cybersecurity-awareness-training-employee-faq)
  - William & Mary: a grace period capped at Jan 31, then accounts are locked unless an exemption is approved — [W&M policy](https://wm.edu/offices/it/about/policiesstandards/security/informationsecuritytrainingpolicy)
  - Arizona: lapsed users lose NetID access until they finish, and must take a longer remedial course (34 minutes rather than a 5-minute refresher) — [Arizona announcement](https://news.arizona.edu/uannounce/important-update-regarding-mandatory-information-security-awareness-training)
  - UC Davis: access is "automatically restored shortly after" completion — [UC Davis compliance program](https://academicaffairs.ucdavis.edu/training-compliance-program)

### Inferences
- The pattern across sources has four parts:
  1. A hard line exists.
  2. Pre-earned or pre-allotted slack absorbs ordinary misses.
  3. Escalation is visible before the block.
  4. Unblocking is immediate on compliance.
- Reserves work partly because people do not spend them. A small allowance of "freeze" tokens is cheap insurance against rage-quitting.
- Keeping the minimum payment small matters more than the size of the payment (Duolingo). Whatever the debt, the unblock bar should be "clear the oldest or most important item," not "do everything at once."
- The Arizona model, where lapsing makes the obligation larger, adds a cost to lapsing. Apply it lightly; the Anki backlog evidence (section 5) shows how large payoffs cause burnout.

### Gaps
- Duolingo's figures are self-published A/B results, not peer-reviewed. Duolingo has not published the effect of the freeze itself, apart from the unverified +0.38%.
- No study directly compares hard blocking with soft warnings for developer tools.

## 3. Habit formation: fixed weekly slots and implementation intentions

### Takeaway
"If-then" plans tied to a specific time or cue have a medium-to-large effect on goal attainment (d = 0.65). Habit automaticity takes about 66 days on average (range 18–254) for daily behaviours. A single miss does not derail habit formation, but chronic inconsistency does.

### Cited Findings
- Gollwitzer & Sheeran (2006), a meta-analysis of 94 independent tests with more than 8,000 participants, found d = .65 for implementation intentions on goal attainment, on top of goal intentions alone — [Uni Konstanz record](https://www.socmot.uni-konstanz.de/publications/implementation-intentions-and-goal-achievement-meta-analysis-effects-and-processes); [NCI summary](https://cancercontrol.cancer.gov/brp/research/constructs/implementation-intentions)
- Lally et al. (2010, *EJSP*), with 96 participants over 84 days doing daily cued behaviours:
  - Automaticity plateaued after a mean of 66 days, ranging from 18 to a predicted 254.
  - "Missing one opportunity did not materially affect the habit formation process," but very inconsistent performers did not form habits.
  - Source: [UCL news](https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit); [BPS Research Digest](https://bps.org.uk/research-digest/how-form-habit)
- The authors say the level of consistency needed for habit formation is unknown — [UCL Behavioural Science & Health blog](https://blogs.ucl.ac.uk/bsh/2012/06/29/busting-the-21-days-habit-formation-myth/)

### Inferences
- The gate should ask the developer to choose a recurring weekly "learning slot" (for example, Friday 15:00) and anchor the payoff deadline and reminders to it. That turns the deadline into an implementation intention.
- Lally's finding that one miss is fine supports a grace or freeze mechanism. Her finding that inconsistent performers fail supports limiting freezes (for example, at most 1 per 4 weeks).
- Lally studied daily behaviours. A weekly behaviour gets about 4 repetitions a month, so automaticity will take many months, and external scaffolding (the gate) will be needed for longer.

### Gaps
- No found evidence on habit formation timelines for weekly, as opposed to daily, behaviours.

## 4. Precedents for debt-style gating in software: error budgets, tech-debt budgets, WIP limits, required training

### Takeaway
The Google SRE error-budget policy is the closest precedent. It measures a rolling 4-week window and freezes all non-P0, non-security releases when the budget is exhausted. The freeze lifts automatically when the service is back within its objective. Named exceptions cover causes outside the team's control, disagreements escalate to an explicit decision-maker, and the policy is explicitly framed as non-punitive. Tech-debt budgets have no evidence-based standard and typically reserve 10–20% of capacity. Training gates use 7–30 day grace periods and restore access automatically on completion.

### Cited Findings
- **Google SRE error budget policy:**
  - Window: "the preceding four-week window."
  - Block: "we will halt all changes and releases other than P0 issues or security fixes until the service is back within its SLO."
  - Exceptions: feature work may continue if the cause was a company-wide network problem, another team's service, or out-of-scope traffic such as load tests.
  - Large single events: any incident consuming more than 20% of the 4-week budget requires a postmortem with a P0 action item.
  - Disagreements escalate to the CTO.
  - Intent: "Halting change is undesirable." The policy is not meant as punishment.
  - Source: [Google SRE Workbook: Example Error Budget Policy](https://sre.google/workbook/error-budget-policy/)
- **Tech-debt allocation:** "no authoritative Scrum percentage." Common organisational policies reserve 10, 15 or 20%. Alternatives include a fixed number of items, a rotating engineer, slack enforced through WIP limits, or risk-triggered capacity — [OneUptime blog (2026)](https://oneuptime.com/blog/post/2026-08-12-reserve-sprint-capacity-improvement-technical-debt/view). Vendor guides suggest scaling the share with debt level: 10–15% for low debt, 15–25% for medium, 25–40% for high (not evidence-based) — same source and [techdebt sprint planning](https://techdebt.pages.dev/for-tech-leads/sprint-planning/)
- **Training gates:** 7–30 day grace periods, staged restriction, automatic restoration on completion, and exemption processes (UCLA, UCSD, UMass, W&M, Arizona, UC Davis; citations in section 2).

### Inferences
- An error budget maps closely onto learning debt.
  - **Window:** rolling 1–4 weeks.
  - **Budget:** the amount of unlearned merged change allowed.
  - **Block:** freeze merges on that project when the budget is exceeded.
  - **Exempt classes:** let P0 and security-equivalent fixes through, such as hotfixes, reverts, dependency or security patches, and docs or typo fixes.
  - **Unblock:** automatic once the debt is back under the cap, with no manual override needed.
  - **Out-of-control exemptions:** cover vacation, illness, and on-call incidents.
- The SRE "20% of budget in one event" rule suggests a parallel. A single huge PR that consumes most of the budget should trigger an immediate learning obligation for that PR specifically, so that no single merge carries unbounded debt.
- WIP limits are the "stop starting, start finishing" analogue. Capping unreviewed items lets new work flow only as old debt is paid. I found no strong source for the Kanban framing.

### Gaps
- No primary Kanban source (for example, Anderson's *Kanban*) was retrieved, and no source gave quantitative evidence that WIP limits work.
- No published data on how often error-budget freezes actually trigger, or on their productivity cost.

## 5. Measuring the cap: count, age of oldest item, or both? Anki and FSRS on review backlogs

### Takeaway
The spaced-repetition community treats backlog as both a count problem (daily review limits) and a staleness problem (overdueness, retrievability). Its consistent recovery advice is:
- stop adding new material while behind;
- clear the backlog gradually, in capped daily chunks, through a separate catch-up queue;
- prioritise by retrievability or overdueness, not oldest-first.

That argues for measuring the cap by both count and age, and for gating new intake (new merges) rather than demanding a full payoff at once.

### Cited Findings
- **Anki manual, stop new cards:** "If you have a backlog of overdue review cards, it is recommended that you stop introducing new cards until you catch up," because new cards worsen the backlog — [Anki manual: deck options](https://docs.ankiweb.net/deck-options.html)
- **Anki v3 scheduler, automatic throttle:** by default the review limit also caps new cards, so introduction is "reduced/paused when you have a backlog of reviews." Users can opt out with "New cards ignore review limit." This is a built-in throttle on new intake, not a hard block — [Anki v3 scheduler FAQ](https://faqs.ankiweb.net/the-2021-scheduler.html)
- **Catch-up procedure:** set new cards to 0, put overdue cards into a filtered "catch-up" deck (`is:due prop:due<=-1`), work through it gradually, rebuild it daily, then restore the new-card limit — [Anki forum: Addressing backlog](https://forums.ankiweb.net/t/adressing-backlog/43842/2); [Anki manual: filtered decks](https://docs.ankiweb.net/filtered-decks.html)
- **Workload rule of thumb:** daily reviews settle at about 8–10× the daily new-card limit, so introduce new material no faster than you can sustain reviews (community guidance) — [Anki forum: Excessive amount of due cards](https://forums.ankiweb.net/t/excessive-amount-of-due-cards/26975)
- **Order under backlog:** simulations attributed to FSRS developer Jarrett reportedly found that Due-Date-Ascending (oldest first), Difficulty-Descending and Add-Order were the worst orders for clearing a backlog. Retrievability-descending ("reverse relative overdueness") was proposed instead. With no backlog, order does not matter — [Anki forum: Reverse Relative Overdueness](https://forums.ankiweb.net/t/ordering-request-reverse-relative-overdueness/50051?page=2); [Anki forum: recommended display order for FSRS](https://forums.ankiweb.net/t/which-is-the-most-recommended-display-order-for-fsrs/65483) (community; the simulation itself was not inspected)
- **Burnout:** a 2026 forum proposal for a "Backlog Recovery Planner" to prevent churn suggests separating backlog cards into their own session while normal study continues — [Anki forum proposal](https://forums.ankiweb.net/t/proposal-backlog-recovery-planner-to-prevent-user-churn-burnout/70487). FSRS "Easy Days" and load balancing spread workload, but they apply only to review-stage cards with intervals of 3 days or more, and changing them on a live deck can itself create a backlog — [Anki manual](https://docs.ankiweb.net/deck-options.html); [Anki forum: Easy Days without a backlog](https://forums.ankiweb.net/t/changing-easy-days-without-getting-a-backlog/65363)

### Inferences
- **Count alone** misses one ancient item that is decaying unnoticed. **Age alone** misses a flood of fresh items. Use both: block if count exceeds N or if the oldest item is older than T.
- Weight items by size or importance, so that one large architectural PR counts more than five typo fixes. This is analogous to an error budget measured in bad minutes rather than incidents.
- The Anki equivalent of "stop new cards" is "stop new merges on that project." That is exactly the gate, and the Anki community treats it as the standard, non-punitive response to backlog.
- The unblock bar should be "get back under the cap," not "reach zero." That follows the incremental catch-up advice and avoids the burnout spiral.
- Within the debt queue, rank items by most-at-risk-of-being-forgotten or most-depended-on, not strictly oldest-first.

### Gaps
- No peer-reviewed literature on "review debt" thresholds was found; all of this is community or practitioner guidance.
- I could not retrieve the raw FSRS simulation results on sort orders.

## 6. Overjustification, autonomy, and Self-Determination Theory: risks of coercive gating

### Takeaway
SDT meta-analytic evidence shows that controlling contingencies undermine intrinsic motivation: tangible, completion-contingent rewards have d ≈ −0.36. Externally imposed deadlines have been shown experimentally to reduce later intrinsic motivation. The SDT-endorsed mitigations are:
- choice;
- a meaningful rationale;
- acknowledging that the task may feel like a burden;
- informational rather than controlling feedback.

Self-selected commitments sidestep much of the problem, and Kaur et al. find that workers choose them voluntarily.

### Cited Findings
- Deci, Koestner & Ryan (1999, *Psychological Bulletin*), a meta-analysis of 128 studies, found that engagement-, completion- and performance-contingent rewards significantly undermined free-choice intrinsic motivation (d = −0.40, −0.36 and −0.28) — [PubMed](https://pubmed.ncbi.nlm.nih.gov/10589297/)
- Amabile, DeJong & Lepper (1976, *JPSP* 34, 92–98), "Effects of externally imposed deadlines on subsequent intrinsic motivation": deadlines are classed among events "experienced as controlling" that undermine intrinsic motivation — [Springer (citing review)](https://link.springer.com/doi/10.1007/BF00991650); [Deci, Koestner & Ryan 2001](https://www.selfdeterminationtheory.org/SDT/documents/2001_DeciKoestnerRyan.pdf)
- Tangible rewards enhance intrinsic motivation only under certain conditions, and even verbal rewards can be controlling — [Deci, Koestner & Ryan 2001, *Review of Educational Research*](https://www.selfdeterminationtheory.org/SDT/documents/2001_DeciKoestnerRyan.pdf)
- Contexts that support internalisation offer "choice, optimal challenge, informational feedback, interpersonal involvement, and acknowledgment of feelings" — [Deci, Ryan & Williams 1996](https://www.selfdeterminationtheory.org/SDT/documents/1996_DeciRyanWilliams_LID.pdf). Deci, Eghrari, Patrick & Leone, "Facilitating internalization" (*Journal of Personality*, usually dated 1994), is the classic experiment on rationale, acknowledgment and choice. I saw only its citation, not the text.
- Kaur et al.: self-chosen targets were missed less often than firm-imposed ones — [J-PAL](https://www.povertyactionlab.org/print/pdf/node/2123)
- **Countervailing view:** Beeminder argues that "the problem is failing to commit hard enough," and that the bright line should be painful by design — [Beeminder blog: akrasia](https://blog.beeminder.com/akrasia/). This is a philosophical position, not experimental evidence.

### Inferences
- The main risk is that learning becomes "the chore that unblocks merges" (introjected or external regulation) rather than something valued. That risk is largest if the gate is imposed by an org rather than self-chosen.
- Mitigations implied by SDT:
  1. The developer opts in per project and chooses the cap, cadence and slot within bounds.
  2. Every block message states the rationale ("you merged X; here is what it changed") rather than just "BLOCKED."
  3. Feedback is informational: show debt, trend and buffer, not shame.
  4. Learning content is tied to the developer's own merged work (relevance), at an optimal challenge.
  5. Frame it as a budget, as in the SRE policy's "not punishment," rather than as a penalty.
  6. No escalating "fines" for lapses beyond the block itself.
- Making the gate stricter takes effect immediately and loosening it is delayed (the akrasia horizon). This preserves autonomy, since the user controls the rules, while still protecting against in-the-moment rationalisation.

### Gaps
- No study found on SDT effects of gating developer tooling specifically.
- Deci et al. 1994 full text was not accessed; specific effect sizes for rationale and acknowledgment are not reported here.

## Implications for a weekly per-project learning gate

A concrete proposed policy, synthesised from the findings above. Parameters are starting defaults and should be tuned with data, as the tech-debt and SRE sources advise.

**Unit of debt (accrual)**
- Each PR merged into any repo linked to the learning project creates one learning item, weighted by size or impact:
  - trivial changes (docs, typos, dependency bumps): 0 or 0.25;
  - normal changes: 1;
  - large or architectural changes (for example, more than about 400 changed lines or new modules): 2–3.
- An item is paid when the developer passes the item's mimic exam or check. Verification is required, not self-report (stickK verification evidence).
- Debt is pooled per project across all of its repos, and the block applies only to that project, matching per-service error budgets.

**Cadence and slot**
- Weekly cycle. The developer picks a fixed weekly learning slot at opt-in (for example, Fri 15:00 local), which serves as an implementation intention (d = .65). The weekly due point is the end of that slot.

**Cap (block condition), measured by both count and age**
- Block new merges on the project when either condition holds:
  - (a) the weighted outstanding debt exceeds the cap (default 5 points, user-selectable from 3 to 10); or
  - (b) the oldest unpaid item is older than 14 days, meaning one full weekly cycle plus a one-week grace.
- **Large-PR rule:** any single item weighted 3 or more must be paid within 7 days regardless of the total (analogue of the SRE "more than 20% of budget in one incident" rule).

**Warning ladder (graduated, visible before blocking)**
- **Green:** debt at or below 50% of the cap and oldest item 7 days old or less. Show a passive status only.
- **Yellow:** debt above 50% of the cap, or oldest item older than 7 days. The check passes but posts an informational notice naming the specific items and the time remaining.
- **Orange:** debt at or above 80% of the cap, or oldest item older than 10 days. A neutral check passes with a prominent warning, plus a reminder at the start of the next learning slot.
- **Red (block):** cap exceeded or oldest item older than 14 days. The project's required check fails for new PRs.

**Grace and slack (emergency reserves)**
- One "freeze" token per 4 weeks, banked up to a maximum of 2 (Duolingo two-freeze cap; Sharif and Shu's costly reserve). Spending one extends all age clocks by 7 days. The small cost is that it shows in the history and is not regained until it re-accrues.
- **Earned buffer:** paying ahead (for example, debt at 0 at the weekly due point) grants a 3-day age-clock buffer for the next cycle. This mirrors Beeminder's safety buffer.
- **Respite after a block:** once unblocked, the next cycle starts fresh, with no compounding fines (Beeminder respite; SDT, avoid escalating punishment).

**Unblock condition**
- Unblocking is automatic and immediate once debt is back under the cap and no item exceeds the age limit, as with error-budget freeze lifts and UC Davis training access.
- The bar is "under the cap," not "zero debt," in line with Anki incremental catch-up.
- Paying the oldest or most at-risk item first is suggested, but the developer chooses.
- No remedial penalty course. Arizona's longer lapse course is not adopted, because of the burnout risk.

**Always-allowed during a block (exempt classes, as in SRE's P0 and security carve-out)**
- Reverts, hotfixes labelled `hotfix` or `security`, dependency security patches, and docs-only PRs.
- These still accrue debt at their normal weight, so the exemption cannot be used to bypass learning.

**Emergency bypass**
- **Self-serve override:** a "break glass" label or command lets the developer merge one PR during a block, after typing a one-line reason. It is limited to one per cycle and is logged.
- **Force majeure:** pause the whole project gate (vacation, illness, on-call) with a start and end date. Pausing stops the age clocks. Pauses requested with more than 7 days' notice take effect immediately. Same-day pauses are allowed but count as using a freeze token. This adapts the akrasia horizon to emergencies.

**Configuration changes (akrasia horizon)**
- Making the gate stricter (lower cap, shorter age limit) applies immediately.
- Loosening it applies after 7 days.
- Disabling the gate for a project applies after 7 days unless the project has no debt.

**Autonomy safeguards**
- Opt-in per project, with user-chosen parameters within bounds.
- Every warning or block message lists the specific merged PRs and why learning them matters. The tone is informational, never punitive.
- A dashboard shows debt, trend and buffer.
- The developer can see and choose the order in which they pay items.

**Review the policy itself**
- After 4–8 weeks, check the block frequency, the bypass rate and whether the developer keeps the gate enabled.
- If blocks happen more than about once a month, raise the cap or lower the weights. Duolingo's lesson is that lowering the minimum bar to stay consistent beats demanding volume.
