# audiovibe.dev → studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Studio's signed-out landing becomes audiovibe.dev's home: lean hero, a Plugins link and page, old /cl5 redirected.

**Architecture:** Only `apps/web`. Landing loses its extra sections; `PublicFrame` header gains a Plugins link; new public route `/plugins` renders a static list; `vercel.json` gets a redirect.

**Tech Stack:** Vite + React 19 + react-router + Tailwind + i18next, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-13-audiovibe-dev-gecis-design.md`

## Global Constraints
- Panel text via i18n keys in `tr.json` and `en.json` (same keys; `i18n.test.ts` checks). Plugin names English.
- No explanation sentences: labels only. No hard-coded colors (tokens only).
- Plugins: Gainer, Formant, Saturate, Compress; formats VST3 · AU; macOS · Windows; status "Yakında" / "Coming soon". No download.

## Review Focus
- Signed-in user opening `/plugins` still sees the plugins page (it is outside `RequireSession`), not the panel. Test in Task 2.
- `/plugins` in English. Test in Task 2.
- Images load from `/plugins/<file>.png` under the CSP `img-src 'self'`. Covered by putting them in `apps/web/public/plugins/`.
- Studio itself serves sounds under `/cl5/audio/` (engine `audioBase`): the redirect must hit only `/cl5` and `/cl5/`, never `/cl5/:path*`. Task 3 checks it.
- Phone width: cards stack in one column (`sm:grid-cols-2`).

---

### Task 1: Lean landing
**Files:** Modify `apps/web/src/screens/public/Landing.tsx`, `i18n/tr.json`, `i18n/en.json`; Test `apps/web/src/screens/landing.test.tsx`
- [ ] Test `landing: only the hero, no feature or step lists`: signed out at `/`, `queryByRole('heading',{name:'Neler var'})` and `{name:'Nasıl'}` are null; exactly one `Başla` link.
- [ ] Run, expect FAIL.
- [ ] Remove the features, steps and bottom CTA sections and their now-unused keys (`features`, `f1..f4`, `steps`, `s1..s4`, `ctaTitle`) from both json files.
- [ ] Run landing + i18n tests, expect PASS. Commit.

### Task 2: Plugins link and page
**Files:** Create `apps/web/src/screens/public/Plugins.tsx`, `apps/web/public/plugins/{gainer,formant,saturate,compress}.png` (copied from audiovibe.dev `public/images/img_*.png`); Modify `PublicFrame.tsx`, `routes.tsx`, json files; Test `apps/web/src/screens/plugins.test.tsx`
**Produces:** route `/plugins` → `<Plugins />` (export `Plugins`), keys `plugins.title`, `plugins.soon`, `landing.plugins`, per-plugin taglines `plugins.<id>`.
- [ ] Tests: header link `Plugins` on landing goes to `/plugins`; page has h1 `Plugins` and headings Gainer, Formant, Saturate, Compress, each with `Yakında`; English shows `Coming soon`; signed-in at `/plugins` shows the page, not `navigation 'Projeler'`.
- [ ] Run, expect FAIL.
- [ ] Implement: route next to `/privacy`; page in `PublicFrame`, grid of cards (image, name, tagline, `VST3 · AU · macOS · Windows`, soon chip).
- [ ] Run, expect PASS. Commit.

### Task 3: Old /cl5 redirect
**Files:** Modify `apps/web/vercel.json`
- [ ] Add `redirects`: only `/cl5` and `/cl5/` → `/`, `permanent: true` (no wildcard: `/cl5/audio/` is studio's own). Check the JSON parses (`node -e`). Commit.

### Task 4: Verify, merge, notes
- [ ] `pnpm --filter web test`, `lint`, `build` all pass.
- [ ] Update `docs/handoff.md` "Şu an" and `docs/roadmap.md` H6 (domain: audiovibe.dev) and H9 (old CL5 removed, redirect).
- [ ] Merge to main `--no-ff`, push.
