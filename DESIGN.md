---
name: continuous-intelligence
description: The exam behind a pull request's check, in shadcn's native grammar.
colors:
  background: "oklch(1 0 0)"
  foreground: "oklch(0.145 0 0)"
  card: "oklch(1 0 0)"
  primary: "oklch(0.205 0 0)"
  primary-foreground: "oklch(0.985 0 0)"
  secondary: "oklch(0.97 0 0)"
  muted: "oklch(0.97 0 0)"
  muted-foreground: "oklch(0.556 0 0)"
  border: "oklch(0.922 0 0)"
  input: "oklch(0.922 0 0)"
  ring: "oklch(0.708 0 0)"
  destructive: "oklch(0.577 0.245 27.325)"
  success: "oklch(0.52 0.13 155)"
  success-foreground: "oklch(0.985 0 0)"
  warning: "oklch(0.6 0.15 65)"
  warning-foreground: "oklch(0.2 0.03 65)"
typography:
  page-title:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  hero-title:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.025em"
  section-title:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.55
    letterSpacing: "-0.025em"
  score:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.05em"
    fontFeature: "tnum"
  stat:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    letterSpacing: "-0.025em"
    fontFeature: "tnum"
  body:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  meta:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
  timer:
    fontFamily: "Geist Mono Variable, ui-monospace, monospace"
    fontSize: "1.125rem"
    fontWeight: 500
    fontFeature: "tnum"
  code:
    fontFamily: "Geist Mono Variable, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
rounded:
  md: "8px"
  lg: "10px"
  xl: "14px"
  pill: "26px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "color-mix(in oklch, oklch(0.205 0 0) 80%, transparent)"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "36px"
  button-outline-hover:
    backgroundColor: "{colors.muted}"
  button-ghost:
    textColor: "{colors.muted-foreground}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "28px"
  badge-outline:
    textColor: "{colors.foreground}"
    rounded: "{rounded.pill}"
    typography: "{typography.label}"
    height: "20px"
    padding: "2px 8px"
  badge-success:
    backgroundColor: "{colors.success}"
    textColor: "{colors.success-foreground}"
    rounded: "{rounded.pill}"
    typography: "{typography.label}"
    height: "20px"
    padding: "2px 8px"
  badge-blocked:
    textColor: "{colors.destructive}"
    rounded: "{rounded.pill}"
    typography: "{typography.label}"
    height: "20px"
    padding: "2px 8px"
  status-panel:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.xl}"
    padding: "24px"
  list-panel:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.xl}"
    padding: "12px 16px"
  textarea:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "8px 10px"
  mcq-choice:
    rounded: "{rounded.xl}"
    padding: "16px"
  question-chip:
    textColor: "{colors.muted-foreground}"
    rounded: "{rounded.md}"
    size: "32px"
    typography: "{typography.label}"
  question-chip-answered:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.foreground}"
  question-chip-current:
    backgroundColor: "{colors.foreground}"
    textColor: "{colors.background}"
  timer:
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "6px 12px"
    typography: "{typography.timer}"
  timer-warning:
    backgroundColor: "color-mix(in oklch, oklch(0.6 0.15 65) 10%, transparent)"
    textColor: "{colors.warning}"
  timer-urgent:
    backgroundColor: "color-mix(in oklch, oklch(0.577 0.245 27.325) 10%, transparent)"
    textColor: "{colors.destructive}"
---

# Design System: continuous-intelligence

## Overview

**Creative North Star: "The Quiet Proctor"**

This is an Operate surface: a developer arrives from a blocked GitHub check, does one job, and leaves with the check green. The visual world is shadcn's own grammar (radix-nova preset, neutral base) used as-is: white and near-black surfaces, one ink accent, stock components, hairline borders, generous radius. Nothing on the page competes with the task. The system does not try to look like a brand; it tries to look like a fair exam room.

The brand lives in the details rather than the surfaces. Copy is plain language ("exam", "topics", "ready to merge"), every number that changes or is compared is set in tabular figures, and the monospace face appears only where the content is literally machine text: the countdown, the commit SHA, code, paths and identifiers. Colour carries meaning only: green means ready to merge or correct, amber means time is getting short or something is flagged, red means blocked, wrong or out of time.

Density is calm and single-column. Each screen has one clear primary action, the status of the pull request is always stated in a sentence and a badge beside its heading, and technical detail is always one "Details" click away rather than in the body.

**Key Characteristics:**
- Stock shadcn components on neutral surfaces; no custom visual layer.
- One ink accent (near-black in light, near-white in dark); chroma reserved for status.
- Tabular figures for every score, count, time and attempt number.
- Geist for everything human; Geist Mono only for the timer, the SHA and code.
- One primary action per screen; everything else outline or ghost.
- Raw errors and identifiers live behind a "Details" disclosure.

## Colors

A monochrome neutral palette with a single ink accent and three semantic status hues; every colour has a light and a dark value defined in `web/src/index.css`.

### Primary
- **Exam Ink** (primary): the only accent. Fills the primary button, the checked radio, the progress bar and the product mark in the app bar. In dark mode it inverts to near-white. It is used for exactly one action per screen.

### Neutral
- **Paper** (background, card): page and card surface. Cards are distinguished by border, not by tint.
- **Graphite** (foreground): body text, headings, and the fill of the current question chip.
- **Mist** (secondary, muted): hover fills, answered question chips, quiet panels (applied at 40% for the "Preparing / Begin" bar and the "Your answer" box, at 50% for row hover).
- **Pewter** (muted-foreground): all supporting text: meta lines, descriptions, notes, dt labels, the Details disclosure.
- **Hairline** (border, input): every border, list divider and input stroke.
- **Focus Grey** (ring): focus rings, at 50% opacity.

### Status
- **Merge Green** (success / success-foreground): "Ready to merge" and "Passed" badges, correct-answer icons and scores, the met character count, and the passed hero (border at 30%, fill at 5%).
- **Clock Amber** (warning / warning-foreground): the timer under two minutes, flagged questions (flag icon fill and the chip dot), "refresher due" topics, "Saved on this device only".
- **Block Red** (destructive): "Merge blocked" badge (text plus 30% border on an outline badge), wrong-answer icons and scores, unanswered badges, the timer under thirty seconds, destructive alerts.

### Named Rules
**The Ink Only Rule.** The primary colour is neutral ink. There is no brand hue; anything chromatic on the page is a status.

**The Status Means Something Rule.** Green, amber and red are used only for merge state, correctness, time pressure and flags. Never use them for decoration, section identity or emphasis.

**The Tint Not Fill Rule.** Status panels are tinted (border at 30%, background at 5 to 10%); solid status fills are reserved for the small badge.

## Typography

**Display Font:** Geist Variable (with sans-serif)
**Body Font:** Geist Variable (with sans-serif)
**Label/Mono Font:** Geist Mono Variable (with ui-monospace, monospace)

**Character:** One neutral grotesque does all the human-facing work, with tight tracking on headings; the mono face is a functional signal that "this is machine text", never a style.

### Hierarchy
- **Score** (600, 3.75rem rising to 4.5rem, line-height 1, tighter tracking, tabular): the percentage on the results screen. The only display-scale type in the product.
- **Page title** (600, 1.5rem rising to 1.875rem, tight tracking, balanced wrap): the pull request title, and the h1 of the Lesson and Rules screens (the full-stop states, Time's up and Grading, hold at 1.5rem).
- **Hero title** (600, 1.25rem rising to 1.5rem): the status sentence inside the hero panel ("Take a short exam to merge", "You passed with 85%"), and lesson article titles (1.25rem).
- **Section title** (600, 1.125rem, tight tracking): page sections such as "What this exam covers", "Attempts", "What you missed", "Question by question". Rules uses 1rem semibold for its sub-sections.
- **Stat** (600, 1.5rem, tabular): the three facts on the Rules screen.
- **Body** (400, 1rem, 1.5): sentences under headings, capped at 65ch (`max-w-prose`). Question prompts rise to 1.125rem on wider screens with relaxed leading.
- **Meta** (400, 0.875rem): author, row text, notes, alerts, Details content.
- **Label** (500, 0.75rem): badges, question chips, topic status words, "Your answer" / "Feedback" labels.
- **Timer** (Geist Mono 500, 1.125rem, tabular): the countdown only.
- **Code** (Geist Mono 400, 0.75rem): the short SHA, paths, concept identifiers, keyboard hints, and debug answers (0.875rem).

### Named Rules
**The Tabular Rule.** Every score, count, duration, timer, attempt number and question number carries tabular figures (`.tabular`). Numbers must not shimmy when they change.

**The Mono Is Machine Text Rule.** Geist Mono appears only for the timer, the commit SHA, and code (paths, identifiers, keys, debug answers). Never for labels, headings or decoration.

**The Lesson Sits Below Rule.** Server-rendered lesson prose has its headings stepped down (h1 1.25rem, h2 1.125rem, h3 1rem) so they never outrank the page's own section headings.

## Layout

A single centred column, 768px wide (`max-w-3xl`), with 16px gutters rising to 24px at the `sm` breakpoint (640px). Pages sit 32px below the app bar, 48px on wider screens. Full-stop states (time's up, grading) use a narrower 448px centred column with 96px of vertical space.

Vertical rhythm is on a 4px base: 8px between a heading and its sentence, 16px between a section heading and its list, 24px before an action row, 32px between blocks on Rules and Lesson, 40px between sections on Overview and Results. Panels pad 24px, 32px on wider screens; list rows pad 16px or 12px by 16px.

Action rows stack full-width on mobile and sit in a row from `sm` up, primary first. Pairs of sentence and action (the Rules "Begin" bar, the Lesson footer) stack on mobile and spread to opposite ends from `sm` up.

The app bar is sticky, 56px tall, with a translucent blurred background. The Runner adds a second sticky bar beneath it and a fixed footer, and reserves 112px of bottom padding so content clears the footer.

### Named Rules
**The One Next Step Rule.** Every screen has exactly one primary (filled) button, the step that moves the check toward green. Alternatives are outline; navigation back is ghost.

**The Runner Frame Rule.** The exam keeps its frame: a sticky bar with the question count, answered count, progress bar, countdown and a row of numbered question chips; a fixed footer with Back, Flag, the save state, and Next (or Review answers, or Submit exam) pushed to the right.

## Elevation & Depth

Flat by default. Depth comes from hairline borders and 1px rings, not shadows. A single small shadow (`shadow-sm`) marks the hero panel when it asks for action (merge blocked, or a failed result) so it reads as the thing to act on; passed panels drop the shadow and take the green tint instead. Sticky and fixed bars use translucent background (75 to 95%) with backdrop blur to separate from scrolled content. Dialogs are the only overlay.

### Named Rules
**The Border First Rule.** Separate with a hairline border or divider before reaching for a shadow; a shadow is reserved for the one panel awaiting action.

## Shapes

Gently rounded, from one base radius (0.625rem). Buttons, inputs, alerts and the timer use the base (10px). Panels, lists, multiple-choice options, the fact grid and dialogs use the larger step (14px). Question chips and the product mark use 8px. Badges are full pills. Lists are a single bordered rounded panel with internal dividers, never separate floating cards.

## Components

### Buttons
Stock shadcn buttons, quiet and compact.
- **Shape:** gently rounded (10px).
- **Primary:** ink fill, near-white text, 36px tall (`lg`) for the step that turns the check green; trailing arrow icon for forward motion.
- **Hover / Focus:** fill drops to 80%; 3px focus ring at 50% Focus Grey; 1px press nudge.
- **Outline:** the alternative path beside the primary ("Read the lesson first", "Full lesson", "Practice exam").
- **Ghost:** back-navigation ("Overview") at 28px (`sm`), and the Details trigger; the Flag control is ghost, turning secondary when on.

### Badges
- **Style:** 20px pills, 0.75rem medium, leading icon.
- **State:** outline for neutral facts ("Medium exam", "Time ran out"); solid Merge Green for "Ready to merge" and "Passed"; outline with red text and 30% red border for "Merge blocked".
- **Placement:** the status badge sits beside its heading on the same row (wrapping beneath on narrow screens), never above it.

### Cards / Containers
- **Hero panel:** 14px radius, hairline border, 24 to 32px padding. Contains heading plus badge, one sentence, and an action row.
- **List panel:** one bordered 14px panel with dividers; rows are full-width buttons with a muted hover when they navigate.
- **Fact grid:** three cells separated by 1px gaps over the border colour; label with icon, tabular stat, small note.
- **Quiet panel:** Mist at 40% for "about to start" bars and quoted answers.

### Inputs / Fields
- **Textarea:** hairline stroke, transparent fill, 10px radius, at least 192px tall, 1rem relaxed text; debug answers switch to mono. A tabular character count sits beneath and turns green with a check when the minimum is met.
- **Multiple choice:** each choice is a 14px-radius bordered row with a radio, the answer text and a mono number key hint; the chosen row gets a foreground border and ring and a Mist fill.
- **Focus:** border to Focus Grey plus a 3px ring at 50%.

### Navigation
- **App bar:** product mark (lucide ShieldCheck in an 8px ink square), product name (hidden on mobile), then a muted link to the repository and tabular PR number. Translucent and sticky.
- **Question chips:** 32px squares, 8px radius, tabular numbers. Unanswered is outlined and muted; answered is Mist; current is solid foreground. A flagged question carries a small amber dot at its corner.

### Countdown Timer (signature)
Bordered 10px pill in the Runner bar with a clock icon and the mono tabular time. Under two minutes it turns amber (tinted fill, 50% border); under thirty seconds it turns red and pulses, and announces politely to screen readers.

### Error Details (signature)
Any failure shows a plain sentence that says what happened and what to do, then a small muted "Details" disclosure that reveals the raw error in mono 0.75rem. The same pattern ("Details", collapsed, muted) holds the level, pass mark, identifiers and paths on the Overview.

## Do's and Don'ts

### Do:
- **Do** use stock shadcn components and tokens from `web/src/index.css` as they are; add a token (as success and warning were) rather than a one-off colour.
- **Do** put the status badge beside its heading, on the same row.
- **Do** give each screen one filled primary button; make the rest outline or ghost.
- **Do** set every score, count, time and number in tabular figures.
- **Do** write a plain sentence for every error and put the raw error in an ErrorDetails disclosure beneath it.
- **Do** say "exam", "topics" and "ready to merge"; put levels, identifiers, paths and pass-mark mechanics behind "Details".
- **Do** render lesson Markdown with the stepped-down lesson prose size.
- **Do** keep the Runner frame: sticky bar with countdown and question chips; footer with Back, Flag, Saved, Next.

### Don't:
- **Don't** put raw backend error text in body copy or alert descriptions.
- **Don't** place a status badge above a heading as a label.
- **Don't** use Geist Mono for anything but the timer, the SHA and code.
- **Don't** use green, amber or red for decoration; they are status only.
- **Don't** introduce a brand hue, gradients or a second accent.
- **Don't** let lesson prose headings match or outrank the page's section headings.
- **Don't** show two filled buttons side by side.
