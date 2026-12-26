// SCENE LIST (RM p88-92; layout of the RM p88 screenshot), the SCENE STORE window (RM p87),
// SCENE TITLE / COMMENT EDIT and the scene CONFIRMATION dialogs. The selection is moved with any
// multifunction knob (multifunction.ts); MULTI SELECT selects a range.

import { useStore } from '../store'
import { activeUser } from '../../model/userSetup'
import { createGlobalPaste } from '../../model/globalPaste'
import { MATRIX_IDS, MIX_IDS, MONO_INPUT_IDS } from '../../model/ids'
import { FADE_DCAS } from '../../model/scene'
import { canStoreUndo, extrasOf, focusIndicators, nextGpi, type SceneExtras, type SceneSlot, listUndo, sceneListRows, SCENE_COMMENT_MAX, SCENE_TITLE_MAX, shownTimeStamp, storeUndo, toggleProtect, type Scene, type SceneSort } from '../../model/scene'
import { sceneTargets, type Popup, type SceneTab } from '../../model/surface'
import { applyKey, type TextEdit } from '../textEdit'
import { Keyboard } from './popups/Keyboard'
import { ConfirmDialog } from './popups/Window'
import { askScene, confirmStore, confirmText, openSceneStore, pad3, runScene, sceneAvailability } from './sceneUi'

const ROWS = 12
/** The selected scene sits on the 6th row unless the list starts or ends (RM p88 screenshot). */
const HIGHLIGHT_ROW = 5
const TABS: SceneTab[] = ['COMMENT', 'FOCUS', 'FADE TIME', 'GPI OUT', 'PLAYBACK LINK']

function Status({ s }: { s: Scene }) {
  return (
    <div className="scl-status">
      {s.focusOn && <span className="scl-tag focus">FOCUS</span>}
      {s.gpi.some((g) => g !== '----') && <span className="scl-tag gpi">GPI</span>}
      {s.fade.on && <span className="scl-tag fade">FADE</span>}
      {s.playback.on && <span className="scl-tag play">PLAY</span>}
    </div>
  )
}

const FOCUS_MARKS = ['RACK', 'HA', 'IN PATCH', 'OUT PATCH', 'IN', 'OUT', 'WITH SEND', 'DCA', 'OTHER PARAMs']

/** One row of the FOCUS / FADE TIME / GPI OUT / PLAYBACK LINK fields (RM p95-99 screenshots). */
function ExtrasRow({ tab, slot, x }: { tab: SceneTab; slot: SceneSlot; x: SceneExtras }) {
  const { editScenes, openPopup } = useStore.getState()
  const edit = (fn: (e: SceneExtras) => void) => editScenes((c) => {
    const e = extrasOf(c.scenes, slot)
    if (e) fn(e)
  })
  if (tab === 'FOCUS') {
    const marks = focusIndicators(x.focus)
    return (
      <div className="scl-row">
        <button type="button" className={`scl-xbtn ${x.focusOn ? 'on' : ''}`} onClick={() => edit((e) => void (e.focusOn = !e.focusOn))}>
          FOCUS
        </button>
        <button type="button" className="scl-xbtn scl-set" onClick={() => openPopup({ kind: 'RECALL_SAFE', unit: 'CH1', setBySel: false, global: false, focus: slot })}>
          SET<span className="sb-popup" />
        </button>
        <div className="scl-marks">
          {FOCUS_MARKS.map((k) => (
            <span key={k} className={`scl-mark ${marks[k] ? 'on' : ''}`}>
              {k}
            </span>
          ))}
        </div>
      </div>
    )
  }
  if (tab === 'FADE TIME') {
    return (
      <div className="scl-row">
        <button type="button" className={`scl-xbtn ${x.fade.on ? 'on' : ''}`} onClick={() => edit((e) => void (e.fade.on = !e.fade.on))}>
          FADE
        </button>
        <button type="button" className="scl-xbtn scl-set" onClick={() => openPopup({ kind: 'SCENE_FADE', slot, targets: [...x.fade.targets], time: x.fade.time })}>
          SET<span className="sb-popup" />
        </button>
        <span className="scl-fadetime">{x.fade.time.toFixed(1)}s</span>
      </div>
    )
  }
  if (tab === 'GPI OUT') {
    return (
      <div className="scl-row scl-gpi">
        {x.gpi.map((g, i) => (
          <button key={i} type="button" className={`scl-xbtn ${g !== '----' ? 'on' : ''}`} onClick={() => edit((e) => void (e.gpi[i] = nextGpi(e.gpi[i])))}>
            {g}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className="scl-row">
      <button type="button" className={`scl-xbtn ${x.playback.on ? 'on' : ''}`} onClick={() => edit((e) => void (e.playback.on = !e.playback.on))}>
        PLAY
      </button>
      <button type="button" className="scl-song" onClick={() => openPopup({ kind: 'SONG_SELECT', slot, offset: x.playback.offset })}>
        {x.playback.song ?? ''}
        <span className="sb-popup" />
      </button>
      <span className="scl-fadetime">{x.playback.offset.toFixed(1)}s</span>
    </div>
  )
}

function ExtrasField({ tab, rows }: { tab: SceneTab; rows: (number | null)[] }) {
  const m = useStore((s) => s.console.scenes)
  const head =
    tab === 'GPI OUT' ? (
      <div className="scl-head scl-gpi-head">
        <span className="scl-h scl-com">
          GPI OUT
          <small>{Array.from({ length: m.currentSetting.gpi.length }, (_, i) => `PORT${i + 1}`).join('   ')}</small>
        </span>
      </div>
    ) : tab === 'PLAYBACK LINK' ? (
      <div className="scl-head">
        <span className="scl-h scl-link">LINK</span>
        <span className="scl-h scl-com">SONG TITLE</span>
        <span className="scl-h scl-time">OFFSET</span>
      </div>
    ) : (
      <div className="scl-head">
        <span className="scl-h scl-com">{tab}</span>
      </div>
    )
  return (
    <>
      {head}
      {rows.map((n, i) => {
        const x = n === null ? undefined : m.scenes[n]
        // scene 000 has no settings of its own (RM p95-99 screenshots show its row empty)
        if (!x || x.readOnly) return <div key={`xe${i}`} className="scl-row empty" />
        return <ExtrasRow key={`x${n}`} tab={tab} slot={n!} x={x} />
      })}
      <div className="scl-current">
        <span className="scl-current-title">CURRENT SETTING</span>
        <ExtrasRow tab={tab} slot="current" x={m.currentSetting} />
      </div>
    </>
  )
}

export function SceneListScreen() {
  const dateFormat = useStore((s) => s.console.system.clock.dateFormat)
  const c = useStore((s) => s.console)
  const sc = useStore((s) => s.surface.scene)
  const surface = useStore((s) => s.surface)
  const preview = useStore((s) => s.preview !== null)
  const { editSurface, editScenes, openPopup } = useStore.getState()
  const m = c.scenes
  // LIST ORDER REVERSE: the list in descending numbers (RM p196)
  const reverse = activeUser(c.users).preference.listOrder === 'REVERSE'
  const rows = sceneListRows(m, sc.sort, reverse)
  const at = Math.max(0, rows.indexOf(sc.selectNumber))
  const top = Math.max(-HIGHLIGHT_ROW, Math.min(at - HIGHLIGHT_ROW, rows.length - ROWS + HIGHLIGHT_ROW))
  const shown = Array.from({ length: ROWS }, (_, i) => rows[top + i] ?? null)
  const targets = sceneTargets(surface)
  const av = sceneAvailability()
  const select = (n: number) => editSurface((s) => void ((s.scene.selectNumber = n), (s.scene.anchor = s.scene.multi ? (s.scene.anchor ?? n) : null)))
  const sortBy = (key: SceneSort['key']) => editSurface((s) => void (s.scene.sort = { key, desc: s.scene.sort.key === key ? !s.scene.sort.desc : false }))
  const sortMark = (key: SceneSort['key']) => (sc.sort.key === key ? (sc.sort.desc ? ' ▲' : ' ▼') : '')
  const cur = m.currentSetting

  return (
    <div className="scl">
      <div className="scl-top">
        <span className="scl-title">SCENE LIST</span>
        <button type="button" className={`sb scl-tool ${preview ? 'sb-lit sb-on' : ''}`} onClick={() => useStore.getState().togglePreview()}>
          PREVIEW
        </button>
        <button
          type="button"
          className="sb scl-tool"
          onClick={() => openPopup({ kind: 'GLOBAL_PASTE', tab: 'INPUT', sel: createGlobalPaste(), setBySel: false, from: sc.selectNumber, to: sc.selectNumber, sendWin: false, pasted: null })}
        >
          GLOBAL
          <br />
          PASTE
          <span className="sb-popup" />
        </button>
        <button type="button" className="sb scl-tool" disabled={!av.copy} onClick={() => askScene('copy')}>
          COPY
        </button>
        <button type="button" className="sb scl-tool" disabled={!av.paste} onClick={() => askScene('paste')}>
          PASTE
        </button>
        <button type="button" className="sb scl-tool" disabled={!av.clear} onClick={() => askScene('clear')}>
          CLEAR
        </button>
        <span className="scl-gap" />
        <button type="button" className="sb scl-tool" disabled={!av.cut || sc.sort.key !== 'NO'} onClick={() => askScene('cut')}>
          CUT
        </button>
        <button type="button" className="sb scl-tool" disabled={!av.insert || sc.sort.key !== 'NO'} onClick={() => askScene('insert')}>
          INSERT
        </button>
        <span className="scl-gap" />
        <button type="button" className="sb scl-tool" disabled={!m.listUndo} onClick={() => editScenes((x) => listUndo(x.scenes))}>
          UNDO
        </button>
      </div>
      <div className="scl-main">
        <div className="scl-left">
          <div className="scl-head">
            <button type="button" className={`scl-h scl-no ${sc.sort.key === 'NO' ? 'on' : ''}`} onClick={() => sortBy('NO')}>
              NO.{sortMark('NO')}
            </button>
            <button type="button" className={`scl-h scl-titlecol ${sc.sort.key === 'TITLE' ? 'on' : ''}`} onClick={() => sortBy('TITLE')}>
              TITLE{sortMark('TITLE')}
            </button>
            <span className="scl-h scl-lock">🔒</span>
          </div>
          {shown.map((n, i) => {
            if (n === null) return <div key={`e${i}`} className="scl-row empty" />
            const s = m.scenes[n]
            const sel = targets.includes(n)
            return (
              <div key={n} className={`scl-row ${sel ? 'sel' : ''}`}>
                <span className={`scl-num ${n === m.current ? 'cur' : n === sc.selectNumber ? 'big' : ''}`} onClick={() => select(n)}>
                  {pad3(n)}
                </span>
                <span
                  className="scl-name"
                  onClick={() => {
                    if (n !== sc.selectNumber) return select(n)
                    if (s && !s.readOnly) openPopup({ kind: 'SCENE_TEXT', n, field: 'title', text: s.title })
                  }}
                >
                  {s?.title ?? ''}
                  {s && !s.readOnly && <span className="sb-popup" />}
                </span>
                <button
                  type="button"
                  className={`scl-prot ${s?.protect ? 'on' : ''}`}
                  disabled={!s}
                  onClick={() => (n === sc.selectNumber ? editScenes((x) => toggleProtect(x.scenes, n)) : select(n))}
                >
                  {s?.readOnly ? 'R' : s?.protect ? '🔒' : ''}
                </button>
              </div>
            )
          })}
        </div>
        <div className="scl-right">
          {sc.tab === 'COMMENT' ? (
            <>
              <div className="scl-head">
                <button type="button" className={`scl-h scl-com ${sc.sort.key === 'COMMENT' ? 'on' : ''}`} onClick={() => sortBy('COMMENT')}>
                  COMMENT{sortMark('COMMENT')}
                </button>
                <span className="scl-h scl-st">STATUS</span>
                <button type="button" className={`scl-h scl-time ${sc.sort.key === 'TIME' ? 'on' : ''}`} onClick={() => sortBy('TIME')}>
                  TIME
                  <br />
                  STAMP{sortMark('TIME')}
                </button>
              </div>
              {shown.map((n, i) => {
                const s = n === null ? undefined : m.scenes[n]
                if (!s) return <div key={`ce${i}`} className="scl-row empty" />
                const [date, time] = shownTimeStamp(s.time, dateFormat)
                return (
                  <div key={`c${n}`} className="scl-row">
                    <span
                      className="scl-comment"
                      onClick={() => (n !== sc.selectNumber ? select(n!) : !s.readOnly && openPopup({ kind: 'SCENE_TEXT', n: n!, field: 'comment', text: s.comment }))}
                    >
                      {s.comment}
                      {!s.readOnly && <span className="sb-popup" />}
                    </span>
                    <Status s={s} />
                    <span className="scl-stamp">
                      <b>{date}</b>
                      <small>{time}</small>
                    </span>
                  </div>
                )
              })}
              <div className="scl-current">
                <span className="scl-current-title">CURRENT SETTING</span>
                <div className="scl-row">
                  <span className="scl-comment">{cur.comment}</span>
                  <Status s={{ ...cur, title: '', time: '', protect: false, readOnly: false } as unknown as Scene} />
                  <span className="scl-stamp" />
                </div>
              </div>
            </>
          ) : (
            <ExtrasField tab={sc.tab} rows={shown} />
          )}
        </div>
      </div>
      <div className="scl-bottom">
        <div className="scl-knobbox">
          <div className="scl-knob-row">
            <div className="scl-knob" />
            <button type="button" className="sb scl-last" title="LAST SCENE" onClick={() => select(m.last)}>
              ⧗
            </button>
          </div>
          <span className="scl-knob-num">{pad3(sc.selectNumber)}</span>
          <button type="button" className={`sb scl-multi ${sc.multi ? 'sb-lit sb-on' : ''}`} onClick={() => editSurface((s) => void ((s.scene.multi = !s.scene.multi), (s.scene.anchor = null)))}>
            MULTI
            <br />
            SELECT
          </button>
        </div>
        <div className="scl-pair">
          <button type="button" className="sb scl-big" disabled={!av.store} onClick={openSceneStore}>
            STORE
            <span className="sb-popup" />
          </button>
          <button type="button" className="sb scl-undo" disabled={!canStoreUndo(m)} onClick={() => editScenes((x) => storeUndo(x.scenes))}>
            UNDO
          </button>
        </div>
        <div className="scl-pair">
          <button type="button" className="sb scl-big scl-recall" disabled={!av.recall} onClick={() => askScene('recall')}>
            RECALL
          </button>
          <button type="button" className="sb scl-undo" disabled={!m.recallUndo} onClick={() => useStore.getState().recallUndo()}>
            UNDO
          </button>
        </div>
        <div className="scl-tabs" data-pages="screen">
          {TABS.map((t) => (
            <button key={t} type="button" className={`sb sb-tab ${sc.tab === t ? 'sb-lit' : ''}`} onClick={() => editSurface((s) => void (s.scene.tab = t))}>
              {t}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/** SCENE STORE window (RM p87, green as on the screenshot): title, comment, keyboard, CANCEL / STORE. */
export function SceneStoreWindow() {
  const p = useStore((s) => s.surface.popup)
  if (p?.kind !== 'SCENE_STORE') return null
  const { editPopup, closePopup, storeScene } = useStore.getState()
  const set = (fn: (x: Extract<Popup, { kind: 'SCENE_STORE' }>) => void) => editPopup((x) => x.kind === 'SCENE_STORE' && void fn(x))
  const text = p.field === 'title' ? p.title : p.comment
  const max = p.field === 'title' ? SCENE_TITLE_MAX : SCENE_COMMENT_MAX
  const e: TextEdit = { text, cursor: text.length, sel: null }
  const key = (k: string) => {
    const next = applyKey(e, k, max).text
    set((x) => void (x.field === 'title' ? (x.title = next) : (x.comment = next)))
  }
  const nums = p.numbers.length > 1 ? `${pad3(p.numbers[0])}-${pad3(p.numbers[p.numbers.length - 1])}` : pad3(p.numbers[0])
  return (
    <div className="window scs-win">
      <div className="win-title scs-title">
        <span>SCENE STORE</span>
      </div>
      <div className="scs-fields">
        <span className="scs-num">{nums}</span>
        <div className={`scs-field scs-t ${p.field === 'title' ? 'on' : ''}`} onClick={() => set((x) => void (x.field = 'title'))}>
          {p.title}
          {p.field === 'title' && <span className="lib-kb-cursor" />}
          <small>SCENE TITLE</small>
        </div>
        <div className={`scs-field scs-c ${p.field === 'comment' ? 'on' : ''}`} onClick={() => set((x) => void (x.field = 'comment'))}>
          {p.comment}
          {p.field === 'comment' && <span className="lib-kb-cursor" />}
          <small>COMMENT</small>
        </div>
      </div>
      <Keyboard onKey={key} onEnter={confirmStore} onTab={() => set((x) => void (x.field = x.field === 'title' ? 'comment' : 'title'))} />
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={closePopup}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={confirmStore}>
          STORE
        </button>
      </div>
      {p.confirm && (
        // STORE CONFIRMATION (RM p86 step 6). TODO(verify): dialog text
        <ConfirmDialog
          title="STORE CONFIRMATION"
          message={`Store Scene #${nums}?`}
          onOk={() => {
            storeScene(p.numbers, p.title, p.comment)
            closePopup()
          }}
          onCancel={() => set((x) => void (x.confirm = false))}
        />
      )}
    </div>
  )
}

/** SCENE TITLE EDIT / SCENE COMMENT EDIT (RM p88 4, p91 3-4). */
export function SceneTextWindow() {
  const p = useStore((s) => s.surface.popup)
  if (p?.kind !== 'SCENE_TEXT') return null
  const { editPopup, closePopup, editScenes } = useStore.getState()
  const max = p.field === 'title' ? SCENE_TITLE_MAX : SCENE_COMMENT_MAX
  const e: TextEdit = { text: p.text, cursor: p.text.length, sel: null }
  const ok = () => {
    editScenes((c) => {
      const s = c.scenes.scenes[p.n]
      if (s && !s.readOnly) s[p.field] = p.text
    })
    closePopup()
  }
  return (
    <div className="window window-yellow scs-win">
      <div className="win-title">
        <span>{p.field === 'title' ? 'SCENE TITLE EDIT' : 'SCENE COMMENT EDIT'}</span>
      </div>
      <div className="scs-fields">
        <span className="scs-num">{pad3(p.n)}</span>
        <div className="scs-field on scs-wide">
          {p.text}
          <span className="lib-kb-cursor" />
        </div>
      </div>
      <Keyboard onKey={(k) => editPopup((x) => x.kind === 'SCENE_TEXT' && void (x.text = applyKey(e, k, max).text))} onEnter={ok} />
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={closePopup}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={ok}>
          OK
        </button>
      </div>
    </div>
  )
}

export function SceneConfirm() {
  const p = useStore((s) => s.surface.popup)
  if (p?.kind !== 'SCENE_CONFIRM') return null
  const { closePopup } = useStore.getState()
  return (
    <ConfirmDialog
      message={confirmText(p.action, p.numbers)}
      onOk={() => {
        closePopup()
        runScene(p.action, p.numbers, p.held)
      }}
      onCancel={closePopup}
    />
  )
}

const FADE_BLOCKS: { label: string; units: string[] }[] = [
  { label: 'CH 1-16', units: MONO_INPUT_IDS.slice(0, 16) },
  { label: 'CH17-32', units: MONO_INPUT_IDS.slice(16, 32) },
  { label: 'CH33-48', units: MONO_INPUT_IDS.slice(32, 48) },
  { label: 'CH49-64', units: MONO_INPUT_IDS.slice(48, 64) },
  { label: 'CH65-72', units: MONO_INPUT_IDS.slice(64) },
  { label: 'ST IN', units: Array.from({ length: 8 }, (_, i) => `STIN${i + 1}`) },
  { label: 'DCA', units: FADE_DCAS },
  { label: 'MIX 1-8', units: MIX_IDS.slice(0, 8) },
  { label: 'MIX 9-16', units: MIX_IDS.slice(8, 16) },
  { label: 'MIX17-24', units: MIX_IDS.slice(16) },
  { label: 'MATRIX', units: MATRIX_IDS },
  { label: 'STEREO\n/MONO', units: ['ST', 'MONO'] },
]

const slotName = (slot: SceneSlot) => (slot === 'current' ? 'CURRENT SETTING' : `SCENE #${pad3(slot)}`)

/** FADE TIME window (RM p97): [SEL] picks channels and DCA groups, a multifunction knob sets the time. */
export function SceneFadeWindow() {
  const p = useStore((s) => s.surface.popup)
  if (p?.kind !== 'SCENE_FADE') return null
  const { editPopup, closePopup, editScenes } = useStore.getState()
  const all = FADE_BLOCKS.flatMap((b) => b.units)
  const ok = () => {
    editScenes((c) => {
      const e = extrasOf(c.scenes, p.slot)
      if (e) e.fade = { ...e.fade, targets: [...p.targets], time: p.time }
    })
    closePopup()
  }
  return (
    <div className="window scs-win scf-win">
      <div className="win-title scs-title">
        <span>FADE TIME [{slotName(p.slot)}]</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-tool gray" onClick={() => editPopup((x) => x.kind === 'SCENE_FADE' && void (x.targets = [...all]))}>
          SET ALL
        </button>
        <button type="button" className="win-tool gray" onClick={() => editPopup((x) => x.kind === 'SCENE_FADE' && void (x.targets = []))}>
          CLEAR ALL
        </button>
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="ga-help">
        <span className="chs-q">?</span> Press &apos;SEL&apos; of member CHs to enable FADE TIME function.
      </div>
      <div className="scf-body">
        <div className="scf-map">
          {FADE_BLOCKS.map((b) => (
            <div key={b.label} className="cs-block">
              <div className="cs-block-label">{b.label}</div>
              <div className="cs-faders">
                {b.units.flatMap((u) => (u === 'ST' ? ['STL', 'STR'] : [u]).map((f) => <span key={f} className={`cs-fader ${p.targets.includes(u) ? 'rs-all' : ''}`} />))}
              </div>
            </div>
          ))}
        </div>
        <div className="scf-knob">
          <span>FADE TIME</span>
          <div className="scl-knob" />
          <span>{p.time.toFixed(1)}s</span>
        </div>
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={closePopup}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={ok}>
          OK
        </button>
      </div>
    </div>
  )
}

/**
 * SONG SELECT (RM p100): the songs of \YPE\SONGS\ on the USB flash drive. There is no USB drive
 * behind the site (decision 22), so the list holds only NO ASSIGN; OFFSET is set with
 * multifunction knob 8.
 */
export function SongSelectWindow() {
  const p = useStore((s) => s.surface.popup)
  if (p?.kind !== 'SONG_SELECT') return null
  const { closePopup, editScenes } = useStore.getState()
  const ok = () => {
    editScenes((c) => {
      const e = extrasOf(c.scenes, p.slot)
      if (e) e.playback = { ...e.playback, song: null, offset: p.offset }
    })
    closePopup()
  }
  return (
    <div className="window scs-win">
      <div className="win-title scs-title">
        <span>SONG SELECT [{slotName(p.slot)}]</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="sng-path">
        <button type="button" className="sb">↰</button>
        <span>PATH</span>
        <div className="sng-pathbox">/YPE/SONGS/</div>
      </div>
      <div className="sng-body">
        <div className="sng-list">
          <div className="scl-head">
            <span className="scl-h scl-no">NO.</span>
            <span className="scl-h scl-com on">SONG TITLE</span>
            <span className="scl-h scl-st">ARTIST</span>
            <span className="scl-h scl-time">TIME</span>
          </div>
          <div className="scl-row sel">
            <span className="scl-comment">---- NO ASSIGN ----</span>
          </div>
        </div>
        <div className="scf-knob">
          <span>OFFSET</span>
          <div className="scl-knob" />
          <span>{p.offset.toFixed(1)}s</span>
        </div>
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={closePopup}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={ok}>
          OK
        </button>
      </div>
    </div>
  )
}
