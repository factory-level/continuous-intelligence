import { esc, shell } from "../tutor/ui.js";

export function renderHome(notice?: string) {
  return shell("continuous-intelligence", `<header><div class="eyebrow">Continuous Intelligence Continuous Development</div><h1>GitHub App</h1></header>
    ${notice ? `<div class="banner bad">${esc(notice)}</div>` : ""}
    <p class="muted">Open a pull request's <strong>continuous-intelligence</strong> check and follow its Details link to take its exam.</p>`);
}

/** Shown when dist/web hasn't been built (e.g. running from source without `npm run build`). */
export function renderMissingWeb() {
  return shell("continuous-intelligence", `<header><h1>Exam app not built</h1></header>
    <p>Run <code>npm run build</code> in the continuous-intelligence checkout, then reload this page.</p>`);
}
