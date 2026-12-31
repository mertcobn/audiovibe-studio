// What the touches of the SCENE LIST screens do (OM p.316-343): the list with its windows, RECALL SAFE, GLOBAL PASTE, OVERLAY.
// `ui.popup` 'scene/<page>'; the store window is 'store', as the [STORE] key opens it.

import { linkable } from '../recorder'
import type { Draft } from 'immer'
import { captureScene, eventKnobs } from './events'
import {
  FILTER_COLUMNS, FILTER_PARAMS, FILTER_ROWS, FILTER_STRIPS, filterOf, hasParam, otherOn, paramOn, rackOn, setOther, setParams, setRack, setStrips, stripOn, type FilterKind,
} from './filters'
import { clearOffsets, offsetOf, OFFSET_MAX, OFFSET_MIN, setOffset, toggleExclude } from './overlay'
import { lin, type Param } from './params'
import {
  canStore, chosenScenes, clearMix, deleteScenes, duplicateScene, findScene, globalPaste, listUndo, recallScene, renameScene, sceneNo, scenesShown, sceneTitle, SORTS, storeScene, suggestNumber, undoScene, updateScene,
} from './scenes'
import { MATRICES, MIXES, type Pm7State, type SceneSet } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>

export const LIST_VIEWS = ['comment', 'focus', 'fade', 'gpi', 'play'] as const
/** The page a window closes back to. */
export const sceneParent = (popup: string) => (/^scene\/(focus|safe|paste)\/./.test(popup) ? popup.split('/').slice(0, 2).join('/') : /^scene\/(focus|fade|gpi|paste)$/.test(popup) ? 'scene/list' : '')

/** The settings of a scene, or CURRENT SETTING (-1). */
export const setOfScene = (s: S, num: number): SceneSet => (num < 0 ? undefined : findScene(s, num)) ?? s.scene.set

// ---- the store window

export function openStore(d: D, does: string, num: number, sub = false): void {
  const x = does === 'store' ? undefined : findScene(d, num)
  if (does !== 'store' && (!x || (does === 'title' && x.protect))) return
  const back = d.ui.popup.startsWith('scene/') ? d.ui.popup : ''
  Object.assign(d.ui.sc, { does, at: num, back, overlay: false, field: 'title', title: x?.title ?? d.scene.title, comment: x?.comment ?? d.scene.set.comment })
  Object.assign(d.ui, { popup: 'store', sub: '', edit: '', over: '', popupNum: does === 'title' ? num : does === 'dup' ? suggestNumber(d, false) : suggestNumber(d, sub) })
  d.ui.kbd.caret = d.ui.sc.title.length
}
/** Its OK; false while the number cannot take the scene. */
export function closeStore(d: D): boolean {
  const { does, at, title, comment, overlay, back } = d.ui.sc
  const num = d.ui.popupNum
  if (does === 'title' ? !renameScene(d, at, num, title, comment) : does === 'dup' ? !duplicateScene(d, at, num, title, comment) : !storeScene(d, num, title, comment, overlay)) return false
  leaveStore(d, back)
  return true
}
export function leaveStore(d: D, back = d.ui.sc.back): void { d.ui.popup = back; d.ui.sc.back = '' }
export const storeText = (s: S) => ({ get: () => (s.ui.sc.field === 'comment' ? s.ui.sc.comment : s.ui.sc.title), set: (v: string) => { if (s.ui.sc.field === 'comment') s.ui.sc.comment = v; else s.ui.sc.title = v }, max: s.ui.sc.field === 'comment' ? 128 : 16 })
/** Colour of the number: used, or protected (OM p.317). */
export const numberState = (s: S) => { const x = findScene(s, s.ui.popupNum); return !x || (s.ui.sc.does === 'title' && x.num === s.ui.sc.at) ? '' : x.protect ? 'red' : 'yellow' }

// ---- the grid of FOCUS, RECALL SAFE and GLOBAL PASTE

export const gridKind = (s: S): FilterKind => ({ focus: 'focus', paste: 'paste' })[s.ui.popup.split('/')[1]] as FilterKind ?? 'safe'
const opened = (s: S) => new Set(s.ui.sc.open.split('|'))
/** The rows the grid has now: a category, or its strips once it is open. */
export const gridLines = (s: S): { key: string; label: string; ids: string[]; first?: string }[] =>
  FILTER_ROWS.flatMap(([key, label, ids]) => (opened(s).has(key) ? ids.map((id, i) => ({ key: id, label, ids: [id], first: i ? undefined : key })) : [{ key, label, ids }]))
export const gridColumns = (s: S): { key: string; label: string[]; params: string[]; sign: string; of?: string }[] =>
  FILTER_COLUMNS.flatMap(([key, label, params]) => (params.length > 1 && opened(s).has(key) ? params.map((p, i) => ({ key: p, label: [p], params: [p], sign: i ? '' : '-', of: key })) : [{ key, label, params, sign: params.length > 1 ? '+' : '' }]))
export const GRID_ROWS = 12
export const GRID_COLS = 20
const rowIds = (key: string) => (key === 'all' ? FILTER_STRIPS : FILTER_ROWS.find(([k]) => k === key)?.[2] ?? (FILTER_STRIPS.includes(key) ? [key] : []))
const colParams = (key: string) => (key === 'all' ? FILTER_PARAMS : FILTER_COLUMNS.find(([k]) => k === key)?.[2] ?? (FILTER_PARAMS.includes(key) ? [key] : []))
/** 2 all, 1 some, 0 none; -1 a cell without a parameter. */
export function cellState(s: S, ids: string[], params: string[]): number {
  const f = filterOf(s, gridKind(s))
  let [on, off] = [false, false]
  if (!f.rows) return ids.some((id) => params.some((p) => hasParam(id, p))) ? 2 : -1
  for (const id of ids) for (const p of params) if (hasParam(id, p)) { if (paramOn(f, id, p)) on = true; else off = true; if (on && off) return 1 }
  return on ? 2 : off ? 0 : -1
}
export function stripsState(s: S, ids: string[]): number {
  const [kind, f] = [gridKind(s), filterOf(s, gridKind(s))]
  const n = ids.filter((id) => stripOn(s, kind, f, id)).length
  return n === ids.length ? 2 : n ? 1 : 0
}

// ---- OVERLAY: the same rows; columns FADER, MIX SEND, MATRIX SEND

export const OVER_ROWS = 12
export const OVER_COLS = 10
export const overKey = (id: string, col: string) => (col === 'fader' ? `fader|${id}` : `send|${id}|${sendPlace(id, col)}`)
/** Place of a bus in the sends of a strip; -1 when it feeds none. */
function sendPlace(id: string, col: string): number {
  const [kind, n] = col.split(' ')
  const from = id.split(' ')[0]
  if (from === 'ch') return Number(n) - 1 + (kind === 'mtx' ? MIXES : 0)
  return kind === 'mtx' && (from === 'mix' || from === 'st') ? Number(n) - 1 : -1
}
export const overHas = (id: string, col: string) => col === 'fader' || sendPlace(id, col) >= 0
const SENDS: [string, string, string[]][] = [['omix', 'MIX SEND LEVEL', Array.from({ length: MIXES }, (_, i) => `mix ${i + 1}`)], ['omtx', 'MATRIX SEND LEVEL', Array.from({ length: MATRICES }, (_, i) => `mtx ${i + 1}`)]]
/** `cols`: more than one while the category is shut. In OVERLAY the categories start open, so `ui.sc.open` names the shut ones, '!…'. */
export const overColumns = (s: S): { key: string; cols: string[]; label: string; of: string; sign: string }[] => [
  { key: 'fader', cols: ['fader'], label: 'FADER', of: '', sign: '' },
  ...SENDS.flatMap(([key, label, cols]) => (opened(s).has(`!${key}`) ? [{ key, cols, label, of: key, sign: '+' }] : cols.map((c, i) => ({ key: c, cols: [c], label: c, of: key, sign: i ? '' : '-' })))),
]
export const overLines = (s: S) => FILTER_ROWS.flatMap(([key, label, ids]): { key: string; label: string; ids: string[]; of: string; sign: string }[] => (opened(s).has(`!${key}`) ? [{ key, label, ids, of: key, sign: '+' }] : ids.map((id, i) => ({ key: id, label, ids: [id], of: key, sign: i ? '' : '-' }))))
export const overValue = (s: S, ids: string[], cols: string[]) => ids.some((id) => cols.some((c) => overHas(id, c) && offsetOf(s, overKey(id, c)) !== 0))
/** The chosen cell: strip and column. */
export const overCell = (s: S): [string, string] => { const [col, id] = s.ui.sc.cell.split('|'); return [id, col] }

// ----

export const fadeDraft = (s: S): { fade: number; to: string } => { try { return JSON.parse(s.ui.sc.draft || '') } catch { return { fade: 0, to: '' } } }
const setFade = (d: D, v: Partial<ReturnType<typeof fadeDraft>>) => { d.ui.sc.draft = JSON.stringify({ ...fadeDraft(d), ...v }) }
export const fadeHas = (s: S, id: string) => fadeDraft(s).to[FILTER_STRIPS.indexOf(id)] === '1'
function fadePick(d: D, id: string): void {
  const at = FILTER_STRIPS.indexOf(id)
  if (at >= 0) setFade(d, { to: FILTER_STRIPS.map((_, i) => ((fadeDraft(d).to[i] === '1') !== (i === at) ? '1' : '0')).join('') })
}
/** [SEL] while the FADE TIME window has SET BY SEL on. */
export function sceneSel(d: D, id: string): boolean {
  if (d.ui.popup !== 'scene/fade' || !d.ui.sc.bySel) return false
  fadePick(d, id)
  return true
}

/** What the PLAYBACK LINK window holds until its OK. */
export const linkDraft = (s: S): { song: string; offset: number } => { try { return JSON.parse(s.ui.sc.draft || '') } catch { return { song: '', offset: 0 } } }
const setLink = (d: D, v: Partial<ReturnType<typeof linkDraft>>) => { d.ui.sc.draft = JSON.stringify({ ...linkDraft(d), ...v }) }

/** The scenes chosen in the dialog of GLOBAL PASTE. */
export function pasteList(s: S): number[] {
  const list = s.scenes.map((x) => x.num)
  const { many, draft, pick, from } = s.ui.sc
  if (many === 'MULTI') return draft ? draft.split('|').map(Number) : []
  const [a, b] = many === 'RANGE' ? [Math.min(from, pick), Math.max(from, pick)] : [pick, pick]
  return list.slice(a, b + 1)
}

/** Under the question of STORE WITH OVERLAY APPLIED (online manual p.788). */
export const OVERLAY_NOTICE = ['IMPORTANT NOTICE:', 'When this option is enabled, scene data will be stored with', 'all OVERLAY offset levels that are currently applied.', 'When you recall this scene next time, please make sure', 'you TURN OFF the current OVERLAY, or you will have these', 'offsets doubled!']
const ask = (d: D, title: string, text: string, cmd: string) => { d.ui.over = [title, text, `${cmd}~sure`].join('|') }
const SETS = { focusOn: 1, fadeOn: 1, gpiOn: 1, playOn: 1 }

export function pressScene(d: D, verb: string, a: string, b: string): boolean {
  const c = d.ui.sc
  switch (verb) {
    case 'scn-tab': c.tab = a; return true
    case 'scn-sort': if (c.sort === a) c.down = !c.down; else if (a in SORTS) Object.assign(c, { sort: a, down: false }); return true
    case 'scn-sel': if (findScene(d, Number(a)) || a === '0') d.scene.sel = Number(a); return true
    case 'scn-multi': c.multi = !c.multi; c.from = d.scene.sel; return true
    case 'scn-cur': d.scene.sel = d.scene.cur; return true
    case 'scn-lock': { const x = findScene(d, Number(a)); if (x) x.protect = !x.protect; return true }
    case 'scn-open': openStore(d, a, a === 'title' ? Number(b) : d.scene.sel); return true
    case 'scn-field': c.field = a; d.ui.kbd.caret = storeText(d).get().length; return true
    case 'scn-offsets':
      if (c.overlay) c.overlay = false
      else if (a) c.overlay = true
      else ask(d, 'OVERLAY OPTION', ['You are about to enable "WITH OVERLAY APPLIED" option.', '', ...OVERLAY_NOTICE.slice(0, 3), OVERLAY_NOTICE[3].replace('this scene', 'such scenes'), ...OVERLAY_NOTICE.slice(4)].join('\\n'), 'scn-offsets')
      return true
    case 'scn-do': return act(d, a, b === 'sure')
    case 'scn-del': {
      const list = chosenScenes(d).filter((n) => findScene(d, n)?.protect === false)
      if (!list.length) return true
      if (a !== 'sure') ask(d, 'SCENE DELETE CONFIRMATION', list.length > 1 ? `Delete ${list.length} scenes?` : `Delete Scene #${sceneNo(list[0])}?\\n(Title: ${sceneTitle(d, list[0])})`, 'scn-del')
      else {
        const all = scenesShown(d).map((x) => x.num)
        const after = all.slice(all.indexOf(list.at(-1)!) + 1)[0] ?? all.filter((n) => !list.includes(n)).at(-1) ?? 0
        deleteScenes(d, list)
        d.scene.sel = after
        c.multi = false
      }
      return true
    }
    case 'scn-back': listUndo(d); return true
    case 'scn-comment': d.ui.edit = 'scset'; d.ui.kbd.caret = d.scene.set.comment.length; return true
    case 'scn-on': { const x = setOfScene(d, Number(b)); if (a in SETS && !(Number(b) >= 0 && findScene(d, Number(b))?.protect)) x[a as 'fadeOn'] = !x[a as 'fadeOn']; return true }
    case 'scn-set': {
      const num = Number(b)
      if (num >= 0 && findScene(d, num)?.protect !== false) return true
      const x = setOfScene(d, num)
      Object.assign(c, { at: num, row: 0, col: 0, open: '', draft: a === 'fade' ? JSON.stringify({ fade: x.fade, to: x.fadeTo }) : a === 'gpi' ? x.gpi : a === 'play' ? JSON.stringify({ song: x.song, offset: x.offset }) : '' })
      d.ui.popup = `scene/${a}`
      return true
    }
    // FOCUS, RECALL SAFE, GLOBAL PASTE
    case 'f-open': { const o = opened(d); if (o.has(a)) o.delete(a); else o.add(a); o.delete(''); c.open = [...o].join('|'); clampGrid(d); return true }
    case 'f-row': c.row = Number(a); clampGrid(d); return true
    case 'f-on': { const ids = rowIds(a); setStrips(d, gridKind(d), ids, stripsState(d, ids) !== 2); return true }
    case 'f-par': { const [ids, ps] = [rowIds(a), colParams(b)]; setParams(filterOf(d, gridKind(d)), ids, ps, cellState(d, ids, ps) !== 2); return true }
    case 'f-bus': { const [k, i] = [gridKind(d), Number(a)]; const f = filterOf(d, k); setOther(k, f, i, !otherOn(k, f, i)); return true }
    case 'f-rack': { const [k, i] = [gridKind(d), Number(a)]; setRack(d, k, i, !rackOn(d, k, filterOf(d, k), i)); return true }
    case 'f-tab': c.rackTab = Number(a); return true
    case 'fade-pick': fadePick(d, a); return true
    case 'fade-page': c.fadePage = Number(a); return true
    case 'fade-sel': c.bySel = !c.bySel; return true
    case 'fade-clear': setFade(d, { fade: 0, to: '' }); return true
    case 'fade-ok': { const { fade, to } = fadeDraft(d); Object.assign(setOfScene(d, c.at), { fade, fadeTo: to.includes('1') ? to : '' }); d.ui.popup = 'scene/list'; return true }
    case 'gpi-port': { const i = Number(a); c.draft = [...c.draft].map((v, k) => (k === i ? { '-': 'T', T: 'Y' }[v] ?? '-' : v)).join(''); return true }
    case 'gpi-ok': setOfScene(d, c.at).gpi = c.draft; d.ui.popup = 'scene/list'; return true
    case 'play-song': setLink(d, { song: a }); return true
    case 'play-ok': Object.assign(setOfScene(d, c.at), linkDraft(d)); d.ui.popup = 'scene/list'; return true
    case 'scn-paste': Object.assign(c, { row: 0, col: 0, open: '', overlay: false }); d.ui.popup = 'scene/paste'; return true
    case 'scn-scenes': d.ui.sub = 'scenes'; Object.assign(c, { draft: c.many === 'MULTI' ? c.to : '', from: c.pick }); return true
    case 'scn-many': Object.assign(c, { many: a, from: c.pick, draft: '' }); return true
    case 'scn-to': {
      const list = pasteList(d)
      const at = d.scenes.findIndex((x) => x.num === Number(a))
      if (at < 0) return true
      if (c.many === 'MULTI') c.draft = (list.includes(Number(a)) ? list.filter((n) => n !== Number(a)) : [...list, Number(a)].sort((x, y) => x - y)).join('|')
      c.pick = at
      return true
    }
    case 'scn-to-ok': c.to = pasteList(d).join('|'); d.ui.sub = ''; return true
    case 'scn-paste-go': {
      const to = c.to ? c.to.split('|').map(Number) : []
      const failed = globalPaste(d, to, c.overlay)
      if (failed.length) d.ui.over = ['GLOBAL PASTE', `An error occured and the data was not pasted\\nto following scenes:\\n${failed.map((n) => `#${sceneNo(n)}`).join(', ')}`, ''].join('|')
      return true
    }
    case 'ov-open': { const o = opened(d); const key = `!${a}`; if (o.has(key)) o.delete(key); else o.add(key); o.delete(''); c.open = [...o].join('|'); clampGrid(d); return true }
    case 'ov-cell': if (overHas(b, a)) c.cell = `${a}|${b}`; return true
    case 'ov-out': toggleExclude(d, a); return true
    case 'ov-zero': { const [id, col] = overCell(d); setOffset(d, overKey(id, col), 0); return true }
    case 'ov-clear': if (a === 'sure') clearOffsets(d); else ask(d, 'CONFIRMATION', 'Clear all overlay settings?', 'ov-clear'); return true
  }
  return false
}

function act(d: D, what: string, sure: boolean): boolean {
  const { sel, cur, undo } = d.scene
  const say = (title: string, line: string) => ask(d, `SCENE ${title} CONFIRMATION`, line, `scn-do~${what}`)
  const line = (word: string, num: number) => `${word} Scene #${sceneNo(num)}?\\n(Title: ${sceneTitle(d, num)})`
  switch (what) {
    case 'recall': if (d.prefs.recall && !sure) say('RECALL', line('Recall', sel)); else { recallScene(d, sel); captureScene(d) } return true
    case 'update': if (canStore(d, cur) && findScene(d, cur)) { if (d.prefs.update && !sure) say('STORE', line('Update', cur)); else updateScene(d) } return true
    case 'undo-store': case 'undo-recall': if (`undo-${undo.kind}` === what) { if (sure) undoScene(d); else say('UNDO', undo.kind === 'store' ? 'Undo update?' : 'Undo recall?') } return true
    case 'clear': if (sure) clearMix(d); else say('CLEAR', 'Clear mix data?'); return true
  }
  return true
}
function clampGrid(d: D): void {
  const c = d.ui.sc
  const over = d.ui.popup === 'scene/overlay'
  c.row = Math.max(0, Math.min(c.row, (over ? overLines(d) : gridLines(d)).length - GRID_ROWS))
  c.col = Math.max(0, Math.min(c.col, (over ? overColumns(d).length - OVER_COLS : gridColumns(d).length - GRID_COLS)))
}

// ---- knobs

export function sceneParam(s: S, name: string): Param | undefined {
  const d = s as D
  const c = s.ui.sc
  const run = (get: number, set: (v: number) => void, max: number) => lin(() => get, (v) => set(Math.round(v)), 0, Math.max(1, max), 1, 0, 'fill', 1)
  const over = s.ui.popup === 'scene/overlay'
  switch (name) {
    case 'sel': { const list = scenesShown(s); const at = list.findIndex((x) => x.num === s.scene.sel); return run(Math.max(0, at), (v) => { const x = list[v]; if (x) d.scene.sel = x.num }, list.length - 1) }
    case 'row': return run(c.row, (v) => { d.ui.sc.row = v; clampGrid(d) }, (over ? overLines(s) : gridLines(s)).length - GRID_ROWS)
    case 'col': return run(c.col, (v) => { d.ui.sc.col = v; clampGrid(d) }, over ? overColumns(s).length - OVER_COLS : gridColumns(s).length - GRID_COLS)
    case 'fade': return lin(() => fadeDraft(s).fade, (v) => setFade(d, { fade: v }), 0, 60, 0.5, 0, 'fill', 0.1)
    case 'song': { const list = ['', ...linkable().map((x) => x.file)]; return run(Math.max(0, list.indexOf(linkDraft(s).song)), (v) => setLink(d, { song: list[v] }), list.length - 1) }
    case 'offset': return lin(() => linkDraft(s).offset, (v) => setLink(d, { offset: v }), 0, 99, 0.1, 0, 'fill', 0.1)
    case 'pick': return run(c.pick, (v) => { d.ui.sc.pick = v }, s.scenes.length - 1)
    case 'int': return lin(() => Math.floor(s.ui.popupNum / 100), (v) => { d.ui.popupNum = Math.max(1, Math.round(v) * 100 + (s.ui.popupNum % 100)) }, 0, 999, 1, 0, 'fill', 1)
    case 'dec': return lin(() => s.ui.popupNum % 100, (v) => { d.ui.popupNum = Math.max(1, s.ui.popupNum - (s.ui.popupNum % 100) + Math.round(v)) }, 0, 99, 1, 0, 'fill', 1)
    case 'over': { const [id, col] = overCell(s); const key = overKey(id, col); return lin(() => offsetOf(s, key), (v) => setOffset(d, key, v), OFFSET_MIN, OFFSET_MAX, 0.5, 0, 'bar', 0.1) }
  }
}
export const sceneKnobs = (s: S, page: string): Record<number, string[]> =>
  s.ui.sub === 'scenes' ? { 3: ['scn-pick'] } : page === 'list' ? { 0: ['scn-sel'] } : page === 'overlay' ? { 0: ['scn-row'], 2: ['scn-over'], 9: ['scn-col'] } : page === 'fade' ? { 11: ['scn-fade'] } : page === 'events' ? eventKnobs(s) : page === 'gpi' ? {} : page === 'play' ? { 2: ['scn-song'], 9: ['scn-offset'] } : { 0: ['scn-row'], 11: ['scn-col'] }
