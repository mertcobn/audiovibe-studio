# Ortak cihaz yapısı (device-kit) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pull the device logic the three Rios repeat into `@audiovibe/device-kit`, move the Rios onto it and make the panel read devices from a registry, with no visible or behavioural change.

**Architecture:** A pure `DeviceModel` (canvas, jack names, settings, UNIT ID, head amps) and a React `DeviceViews` (front, rear) per device, exported as `@audiovibe/<slug>/model` and `@audiovibe/<slug>`. The panel keeps two registries: `domain/deviceModels.ts` (pure) and `screens/workspace/deviceViews.ts` (React).

**Tech Stack:** pnpm workspace, TypeScript 6, React 19, Vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-10-ortak-cihaz-yapisi-design.md`

## Global Constraints
- No pixel change: each Rio's `scripts/screenshots.mjs` output identical before/after (`/tmp/before/<slug>`).
- `apps/web/src/domain/` imports no React and no CSS.
- Code and device text in English, docs in Turkish. CSS class names (`rio-*`) unchanged.
- Saved project JSON unchanged (same `deviceState` shapes, same UNIT ID places: D `unitId`, D2/D3 `setup.unitId`).

## Review Focus
- Rio3224-D (no settings) still opens with no `state` prop and its UNIT ID in `deviceState[id].unitId`: units.test covers it.
- Corrupt `deviceState` for D2/D3 still repairs to factory: contract test `parse(garbage)`.
- Unknown device type in an old project: registry lookups return undefined, no throw (deviceModels test).
- Two Rios on one page keep separate gradient ids (`Ids` context unchanged).
- Catalog tuval boyları modelle aynı (catalog test).

---

### Task 1: `@audiovibe/device-kit` package: contract, rack parts, LED thresholds, contract tests

**Files:**
- Create: `packages/device-kit/{package.json,tsconfig.json,vitest.config.ts}`, `src/index.ts`, `src/contract.ts`, `src/ui/rack.tsx`, `src/testing.ts`, `src/contract.test.ts`

**Interfaces — Produces:**
- `JackState { plugged: boolean; to?: string }`
- `DeviceViewProps<S = never> { label; jacks: Record<string, JackState>; selected?: string | null; onJack?(id); levels?: Record<string, number>; state?: S; onStateChange?(s: S) }`
- `Canvas { width: number; height: number }`
- `DeviceModel<S = unknown> { type: string; canvas: { front: Canvas; rear?: Canvas }; jackName(id: string): string; settings?: { create(): S; parse(raw: unknown): S }; unitId?: { get(raw: unknown): unknown; set(raw: unknown, unit: number): Record<string, unknown> }; headAmps?: true }`
- `DeviceViews<S = never> { View: ComponentType<DeviceViewProps<S>>; RearView?: ComponentType<{ label: string }> }`
- `HeadAmp { gain: number; phantom: boolean; hpf: boolean }`, `HeadAmpState { power: boolean; ha: HeadAmp[] }`
- `SIG_DBFS = -40`, `PEAK_DBFS = -3`
- `rack.tsx`: `Ids`, `useUrl`, `Defs`, `Screw({x,y,r})`, `Led({id,x,y,color,on,r})`, `XlrFemale`, `XlrMale`, `Plug` (moved verbatim from `rio3224d/src/ui/parts.tsx`, `r` required on Screw/Led)
- `@audiovibe/device-kit/testing`: `deviceModelContract(model: DeviceModel<any>, jackIds: string[]): void` (registers vitest `describe`)

- [ ] Step 1: `src/contract.test.ts` runs `deviceModelContract` on a tiny fake model; assertions inside the contract: `parse(undefined)` and `parse('x')`, `parse({version:999})` equal `create()`; `parse(JSON.parse(JSON.stringify(create())))` equals `create()`; every jack id gets a name ≠ id; `unitId.get(unitId.set(raw, 7)) === 7` keeping other keys; with `headAmps`, `create()` has boolean `power` and `ha.length >= 1` with numeric gain.
- [ ] Step 2: run `npx vitest run` in the package: fails (module missing).
- [ ] Step 3: write the package; add to `apps/web/package.json` and each Rio's `package.json` as `workspace:*`; `pnpm install`.
- [ ] Step 4: tests pass; `npx tsc -b` clean.
- [ ] Step 5: commit.

### Task 2: Rios on the kit (parts, LED thresholds, model entry, views)

**Files (each of `rio3224d`, `rio3224d2`, `rio3224d3`):**
- Modify: `src/ui/parts.tsx` → thin wrapper: re-exports `Ids, useUrl, Defs, XlrFemale, XlrMale, Plug` from the kit; `Screw`/`Led` default `r` to this device's `fs(9)` / `fs(5)`.
- Modify: `src/layout.ts`: `SIG_DBFS`, `PEAK_DBFS` re-exported from the kit.
- Create: `src/model.ts` exporting `rio3224dModel` / `rio3224d2Model` / `rio3224d3Model: DeviceModel<…>`; package.json `exports["./model"] = "./src/model.ts"`.
- Modify: `src/device.ts`: `RioJack = JackState`; props types = `DeviceViewProps<State>` (+ D3 `synced`); export `rio3224dViews` etc.: `DeviceViews<…>`; old names stay.
- Test: `src/model.test.ts` calls `deviceModelContract(model, [IN1-32, OUT1-24])`.

Model values: canvas from `layout.ts` `CANVAS` (D: front = rear = 2400 × 1172; D2/D3 2400 × 1100); D: no settings, `unitId` at `raw.unitId`; D2/D3: `settings = { create: createRio…State, parse: parseRio…State }`, `unitId` at `raw.setup.unitId`, `headAmps: true`.

- [ ] Step 1: write `model.test.ts` for each Rio; run: fails (no `model.ts`).
- [ ] Step 2: write `model.ts`, parts wrapper, layout re-export, device.ts types.
- [ ] Step 3: each Rio: `npx vitest run && npx tsc -b` pass.
- [ ] Step 4: screenshots identical to `/tmp/before/<slug>` (byte compare with `cmp`).
- [ ] Step 5: commit.

### Task 3: Panel reads the registry

**Files:**
- Create: `apps/web/src/domain/deviceModels.ts`: `deviceModel(type: string): DeviceModel | undefined` over the three Rio models. Test: `deviceModels.test.ts` (each stagebox catalog type has a model; catalog `view`/`rear` equal model canvas; unknown type → undefined).
- Modify: `domain/catalog.ts` Rio `view`/`rear` from the models.
- Modify: `domain/units.ts`: `keepsSetup` and the two branches → `deviceModel(d.type)?.unitId` (fallback: `raw.unitId`, as today for D).
- Modify: `screens/workspace/rioSync.ts`: `rioState(type, raw)` = model with `headAmps` and `settings` → `settings.parse(raw)`; `SharedHa`/`RioState` become aliases of kit `HeadAmp`/`HeadAmpState`.
- Create: `screens/workspace/deviceViews.ts`: `deviceViews(type): DeviceViews<any> | undefined`.
- Modify: `RioTab.tsx` (generic: `views.View`, passes `state`/`onStateChange` only when the model has `settings`), `RearTab.tsx` (`views.RearView`), `DeviceTab.tsx` (`startsWith('rio3224d')` → `deviceViews(device.type)`).

- [ ] Step 1: `deviceModels.test.ts`; run: fails.
- [ ] Step 2: implement; existing `units.test`, `rioSync` tests, `RioTab` tests unchanged and passing.
- [ ] Step 3: `cd apps/web && npx vitest run && npx tsc -b && pnpm lint && pnpm build`; panel e2e `node apps/web/e2e/panel.mjs`.
- [ ] Step 4: commit.

### Task 4: Docs and merge
- Create `docs/device-contract.md` (Turkish, short: what a device exports, how to add one, the contract tests).
- Rio `CLAUDE.md`s: point to the kit; `docs/handoff.md` "Şu an" line; `docs/roadmap.md` item if listed.
- Full checks again, merge `--no-ff` to main, push.
