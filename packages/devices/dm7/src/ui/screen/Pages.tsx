// What the centre screen shows over the SELECTED CHANNEL VIEW (ui/screen/specs.ts): the menu bar pulled
// down from the menu button, a screen window with its title, × and tabs, the PATCH lists (Input Ch,
// Output Port) and the patch selection window (RM p.159-168). Local coordinates of the 540×244 screen.

import { useState } from 'react'
import type { Draft } from 'immer'
import { DIRECT_POINTS, INSERT_POINTS, nextPoint, POINT_TEXT } from '../../model/sendPoint'
import { SUB_BUSES, type Dm7State } from '../../model/state'
import { insertsOf } from '../../model/rack'
import { fxOutLabel, INPUT_CATEGORIES, outputLabel, patchLabelB } from '../../model/patch'
import {
  answerSteal, clearPatch, endCont, startCont, turnCont, closeScreen, GRID_COLS, GRID_PORTS, gridPortOf, gridTouch, MENU_BAR, OUTPUT_PORTS, openGrid, openPick, openScreen,
  outputRows, PATCH_TAB, patchRows, pickCategory, pickPort, PICK_PORTS, recordingOut, ROWS, SCREENS, screenOf, scrollGrid, scrollPatch, setSeq, setTab,
  toggleInputB, type ScreenId,
} from './specs'

import { Tabs, Btn, Check, H, Num, W, type Edit } from './parts'
import { MeterPage, ScenePage } from './ScenePages'
import { ChJobPage } from './JobPages'
import { MonitorPage } from './MonitorPages'
import { RackPage } from './RackPage'
import { IoDevicePage, LiveRecPage, OutputChList, SetupPage } from './SetupPages'
import { RecorderPage } from './RecorderPage'

export type { Edit } from './parts'

/** The menu bar under the menu button (p.52). */
export function MenuBar({ edit }: { edit: Edit }) {
  return (
    <g>
      <rect x={W - 30} y={19} width={30} height={MENU_BAR.length * 26 + 2} className="dm7-s-bar" />
      {MENU_BAR.map((m, k) => (
        <Btn key={m.id} id={`menu-${m.id}`} x={W - 29} y={20 + k * 26} w={28} h={24} text={m.label} onClick={() => edit((d) => openScreen(d, m.id))} />
      ))}
    </g>
  )
}

/**
 * PATCH › Input Ch list (RM Input patch screen): Input A and Input B buttons open the patch selection window. The
 * channel's Input Select (A or B, RM SELECTED CHANNEL VIEW) is the In Sel button here; the playing input reads as a
 * dash under its name. List/Grid switches to the Grid screen.
 */
function InputList({ s, units, edit }: { s: Dm7State; units: readonly number[]; edit: Edit }) {
  // Direct Out and Insert point, each with its Set All (RM p.161)
  const [all, setAll] = useState<'' | 'dpt' | 'ipt'>('')
  const head = ['Input Ch', 'Input A', 'Input B', '', '', 'Direct Out', '', '', 'Insert', 'In Sel']
  const cols = [6, 66, 116, 166, 208, 228, 278, 320, 340, 484]
  const put = (d: Draft<Dm7State>, ch: number, k: 'dpt' | 'ipt', p: string) => { if (k === 'dpt') d.channels[ch].direct.point = p; else d.channels[ch].insPt = p }
  const points = all === 'dpt' ? DIRECT_POINTS : INSERT_POINTS
  return (
    <g>
      {head.map((t, k) => <text key={k} x={cols[k] + 2} y={53} className="dm7-s-t4 is-left is-bold">{t}</text>)}
      <Btn id="patch-grid" x={W - 114} y={46} w={44} h={9} text="Grid View" cls="t3" onClick={() => edit((d) => openGrid(d, true))} />
      {([['dpt', 166], ['ipt', 278]] as const).map(([id, x]) => <Btn key={id} id={`${id}-all`} x={x} y={46} w={40} h={9} text="Set All" cls="t3" on={all === id} onClick={() => setAll(all === id ? '' : id)} />)}
      {patchRows(s, units).map((r, k) => {
        const y = 56 + k * 15
        const pick = s.ui.pick === r.ch
        const c = s.channels[r.ch]
        return (
          <g key={r.ch}>
            <rect x={4} y={y} width={58} height={13} className="dm7-s-field" />
            <text x={7} y={y + 5} className="dm7-s-t3 is-left">{r.id}</text>
            <text x={59} y={y + 11} className="dm7-s-t5" style={{ textAnchor: 'end' }}>{r.name}</text>
            <Btn id={`inA-${r.ch + 1}`} x={66} y={y} w={48} h={13} text={r.inputA} cls="t5" on={pick && !s.ui.pickB} onClick={() => edit((d) => openPick(d, r.ch))} />
            <Btn id={`inB-${r.ch + 1}`} x={116} y={y} w={48} h={13} text={r.inputB} cls="t5" on={pick && s.ui.pickB} onClick={() => edit((d) => openPick(d, r.ch, true))} />
            <rect x={r.useB ? 118 : 68} y={y + 11.4} width={44} height={1} className="dm7-s-on" />
            <Btn id={`dpt-${r.ch + 1}`} x={166} y={y} w={40} h={13} text={POINT_TEXT[c.direct.point] ?? c.direct.point} cls="t4" onClick={() => edit((d) => put(d, r.ch, 'dpt', nextPoint(DIRECT_POINTS, c.direct.point)))} />
            <Check id={`don-${r.ch + 1}`} x={208} y={y} w={18} h={13} text="ON" cls="t4" on={c.direct.on} onClick={() => edit((d) => { d.channels[r.ch].direct.on = !c.direct.on })} />
            <Btn id={`direct-${r.ch + 1}`} x={228} y={y} w={48} h={13} text={directPort(s, r.ch)} cls="t4" onClick={() => edit((d) => { closeScreen(d); d.ui.selected = r.ch; d.ui.chWin = 'dout' })} />
            <Btn id={`ipt-${r.ch + 1}`} x={278} y={y} w={40} h={13} text={POINT_TEXT[c.insPt] ?? c.insPt} cls="t4" onClick={() => edit((d) => put(d, r.ch, 'ipt', nextPoint(INSERT_POINTS, c.insPt)))} />
            <Check id={`ion-${r.ch + 1}`} x={320} y={y} w={18} h={13} text="ON" cls="t4" on={c.insOn} onClick={() => edit((d) => { d.channels[r.ch].insOn = !c.insOn })} />
            <Btn id={`insert-${r.ch + 1}`} x={340} y={y} w={142} h={13} text={insertsOf(s, r.ch).map((k) => s.rack.premium[k].type).join(', ').slice(0, 46) || '----'} cls="t3" onClick={() => edit((d) => { closeScreen(d); d.ui.selected = r.ch; d.ui.chWin = 'insert' })} />
            <Btn id={`insel-${r.ch + 1}`} x={484} y={y} w={30} h={13} text={r.useB ? 'B' : 'A'} cls="t5" on={r.useB} onClick={() => edit((d) => toggleInputB(d, r.ch))} />
          </g>
        )
      })}
      {all && (
        <g data-sheet="set-all">
          <rect x={all === 'dpt' ? 164 : 276} y={56} width={60} height={points.length * 16 + 4} rx={1.5} className="dm7-s-win" />
          {points.map((p, k) => <Btn key={p} id={`setall-${p}`} x={all === 'dpt' ? 166 : 278} y={58 + k * 16} w={56} h={14} text={POINT_TEXT[p]} cls="t5" onClick={() => { edit((d) => d.channels.forEach((_, i) => put(d, i, all, p))); setAll('') }} />)}
        </g>
      )}
    </g>
  )
}

/**
 * PATCH › Input Ch › Grid screen (RM Grid screen; training video #12, 4:43): channels down, ports across, Input A or B.
 * A square patches; a channel that takes another port asks "Steal this patch?" first.
 */
function InputGrid({ s, units, edit }: { s: Dm7State; units: readonly number[]; edit: Edit }) {
  const ports = GRID_PORTS.slice(s.ui.gridCol, s.ui.gridCol + GRID_COLS)
  const cw = 26
  const x0 = 66
  return (
    <g data-patch-grid>
      <Btn id="patch-list" x={W - 70} y={46} w={44} h={9} text="List View" cls="t3" onClick={() => edit((d) => openGrid(d, false))} />
      <Btn id="grid-a" x={6} y={46} w={24} h={9} text="A" cls="t4" on={!s.ui.gridB} onClick={() => edit((d) => { d.ui.gridB = false })} />
      <Btn id="grid-cont" x={W - 160} y={46} w={56} h={9} text="Continuous Patch" cls="t2" on={s.ui.cont.on} onClick={() => edit((d) => (d.ui.cont.on ? endCont(d, true) : startCont(d)))} />
      {s.ui.cont.on && (
        <g>
          <Btn id="cont-down" x={W - 100} y={46} w={9} h={9} text="-" cls="t3" onClick={() => edit((d) => turnCont(d, -1))} />
          <Btn id="cont-up" x={W - 90} y={46} w={9} h={9} text="+" cls="t3" onClick={() => edit((d) => turnCont(d, 1))} />
          <Btn id="cont-ok" x={W - 196} y={46} w={16} h={9} text="OK" cls="t3" onClick={() => edit((d) => endCont(d, true))} />
          <Btn id="cont-ng" x={W - 178} y={46} w={16} h={9} text="NG" cls="t3" onClick={() => edit((d) => endCont(d, false))} />
        </g>
      )}
      <Btn id="grid-b" x={32} y={46} w={24} h={9} text="B" cls="t4" on={s.ui.gridB} onClick={() => edit((d) => { d.ui.gridB = true })} />
      <Btn id="grid-left" x={x0 - 12} y={56} w={10} h={12} text="◀" cls="t3" onClick={() => edit((d) => scrollGrid(d, -GRID_COLS))} />
      <Btn id="grid-right" x={x0 + GRID_COLS * cw + 2} y={56} w={10} h={12} text="▶" cls="t3" onClick={() => edit((d) => scrollGrid(d, GRID_COLS))} />
      {ports.map((p, k) => <text key={p} x={x0 + k * cw + cw / 2} y={64} className="dm7-s-t2 is-bold">{p.startsWith('FX ') ? fxOutLabel(+p.slice(3)) : p.replace('DANTE', 'DAN')}</text>)}
      {patchRows(s, units).map((r, k) => {
        const y = 70 + k * 14
        const cur = gridPortOf(s, r.ch, s.ui.gridB, units)
        return (
          <g key={r.ch}>
            <rect x={4} y={y} width={58} height={12} className="dm7-s-field" />
            <text x={7} y={y + 9} className="dm7-s-t4 is-left">{`${r.id} ${r.name}`}</text>
            {ports.map((p, j) => (
              <rect key={p} data-grid-cell={`${r.ch + 1}|${p}`} x={x0 + j * cw} y={y} width={cw - 1} height={12}
                className={cur === p ? 'dm7-s-btnon' : 'dm7-s-btn'} onClick={() => edit((d) => gridTouch(d, r.ch, p, units))} />
            ))}
          </g>
        )
      })}
      {s.ui.steal && (
        <g data-steal>
          <rect x={W / 2 - 90} y={100} width={180} height={60} className="dm7-s-win" />
          <text x={W / 2} y={118} className="dm7-s-t6 is-bold">Steal this patch?</text>
          <text x={W / 2} y={131} className="dm7-s-t4">{`CH ${Number(s.ui.steal.split('|')[0]) + 1}: ${s.ui.steal.split('|')[1]}`}</text>
          <Btn id="steal-ok" x={W / 2 - 70} y={138} w={60} h={16} text="OK" cls="t6" onClick={() => edit((d) => answerSteal(d, true))} />
          <Btn id="steal-cancel" x={W / 2 + 10} y={138} w={60} h={16} text="Cancel" cls="t6" onClick={() => edit((d) => answerSteal(d, false))} />
        </g>
      )}
    </g>
  )
}

/** The output port a channel's Direct Out plays at. */
const directPort = (s: Dm7State, ch: number) => OUTPUT_PORTS[s.patch.outputs.indexOf(`ch${ch + 1}`)]?.replace('OMNI OUT ', 'OMNI ') ?? '----'

/** PATCH › Recording (RM p.167): the channels of the Virtual Sound Check, their Playback In and Recording Out. */
function RecordingList({ s, units, edit }: { s: Dm7State; units: readonly number[]; edit: Edit }) {
  const { rec } = s.patch
  const all = rec.check.every(Boolean)
  return (
    <g>
      {['Input Ch', '', 'Playback In', 'Recording Out'].map((t, k) => <text key={k} x={[8, 0, 98, 298][k]} y={53} className="dm7-s-t4 is-left is-bold">{t}</text>)}
      <Check id="rec-all" x={66} y={46.5} w={26} h={8.5} text="ALL" cls="t3" on={all} onClick={() => edit((d) => { d.patch.rec.check.fill(!all) })} />
      <Check id="rec-vsc" x={W - 100} y={33} w={78} h={12} text="Virtual Sound Check" cls="t4" on={rec.vsc} onClick={() => edit((d) => { d.patch.rec.vsc = !rec.vsc })} />
      {patchRows(s, units).map((r, k) => {
        const y = 56 + k * 15
        const at = s.ui.pick === r.ch
        return (
          <g key={r.ch}>
            <rect x={4} y={y} width={58} height={13} className="dm7-s-field" />
            <text x={7} y={y + 5} className="dm7-s-t3 is-left">{r.id}</text>
            <text x={59} y={y + 11} className="dm7-s-t5" style={{ textAnchor: 'end' }}>{r.name}</text>
            <Check id={`rec-on-${r.ch + 1}`} x={66} y={y} w={26} h={13} text="ON" cls="t5" on={rec.check[r.ch]} onClick={() => edit((d) => { d.patch.rec.check[r.ch] = !rec.check[r.ch] })} />
            <Btn id={`rec-in-${r.ch + 1}`} x={96} y={y} w={196} h={13} text={patchLabelB(rec.playIn[r.ch])} cls="t5" on={at && !s.ui.pickB} onClick={() => edit((d) => openPick(d, r.ch))} />
            <Btn id={`rec-out-${r.ch + 1}`} x={296} y={y} w={196} h={13} text={directPort(s, r.ch)} cls="t5" on={at && s.ui.pickB} onClick={() => edit((d) => openPick(d, r.ch, true))} />
          </g>
        )
      })}
    </g>
  )
}

/** PATCH › Sub In (RM p.168): an input port that joins an output bus. */
function SubInList({ s, edit }: { s: Dm7State; edit: Edit }) {
  return (
    <g>
      {['Output Ch', 'Sub In', 'ATT'].map((t, k) => <text key={t} x={[8, 72, 298][k]} y={53} className="dm7-s-t4 is-left is-bold">{t}</text>)}
      {SUB_BUSES.slice(s.ui.top, s.ui.top + ROWS).map((bus, k) => {
        const y = 56 + k * 15
        const row = s.ui.top + k
        const { src, att } = s.patch.sub[bus]
        return (
          <g key={bus}>
            <rect x={4} y={y} width={62} height={13} className="dm7-s-field" />
            <text x={8} y={y + 9} className="dm7-s-t5 is-left is-bold">{outputLabel(bus)}</text>
            <Btn id={`sub-in-${row + 1}`} x={70} y={y} w={222} h={13} text={patchLabelB(src)} cls="t5" on={s.ui.pick === row} onClick={() => edit((d) => openPick(d, row))} />
            <Num s={s} edit={edit} id={`sub-att-${row + 1}`} tt={`f:patch.sub.${bus}.att`} x={296} y={y} w={196} h={13} value={att.toFixed(1)} />
          </g>
        )
      })}
    </g>
  )
}

function OutputList({ s, edit }: { s: Dm7State; edit: Edit }) {
  return (
    <g>
      <text x={8} y={53} className="dm7-s-t4 is-left is-bold">Output Port</text>
      <text x={110} y={53} className="dm7-s-t4 is-left is-bold">Source</text>
      {outputRows(s).map((r, k) => {
        const y = 56 + k * 15
        return (
          <g key={r.port}>
            <rect x={4} y={y} width={100} height={13} className="dm7-s-field" />
            <text x={8} y={y + 9} className="dm7-s-t5 is-left">{r.id}</text>
            <Btn id={`out-${r.port + 1}`} x={108} y={y} w={70} h={13} text={r.source} cls="t5" on={s.ui.pick === r.port} onClick={() => edit((d) => openPick(d, r.port))} />
          </g>
        )
      })}
    </g>
  )
}

/** Patch selection window (p.162, 164): category list, port buttons, Clear Patch, Sequential Patch. */
function PickWindow({ s, edit }: { s: Dm7State; edit: Edit }) {
  const output = s.ui.tab === PATCH_TAB.outputPort
  const row = s.ui.pick
  const [rec, sub, recOut] = [s.ui.tab === PATCH_TAB.recording, s.ui.tab === PATCH_TAB.subIn, recordingOut(s)]
  const title = output ? `Patch to ${OUTPUT_PORTS[row]}` : sub ? `Patch to ${outputLabel(SUB_BUSES[row])}: Sub In` : rec ? `Patch to CH ${row + 1}: ${s.channels[row].name} (${recOut ? 'Recording Out' : 'Playback In'})` : `Patch to CH ${row + 1}: ${s.channels[row].name} (Input ${s.ui.pickB ? 'B' : 'A'})`
  const ports = PICK_PORTS(s)
  const per = 12
  const x0 = recOut ? 24 : 82
  const bw = (W - 24 - x0) / per
  const bh = Math.min(13, 150 / Math.ceil(ports.length / per))
  return (
    <g>
      <rect x={10} y={36} width={W - 20} height={H - 40} className="dm7-s-win" />
      <text x={W / 2} y={46} className="dm7-s-t6 is-bold">{title}</text>
      <Btn id="pick-close" x={W - 26} y={38} w={12} h={10} text="×" cls="t6" onClick={() => edit((d) => openPick(d, -1))} />
      {output && ['BUS', 'CH'].map((c, k) => <Btn key={c} id={`cat-${c}`} x={16} y={54 + k * 16} w={60} h={14} text={c === 'CH' ? 'Direct Out' : 'Output Ch'} cls="t5" on={(s.ui.pickCat === 'CH') === (c === 'CH')} onClick={() => edit((d) => pickCategory(d, c))} />)}
      {!output && !recOut && INPUT_CATEGORIES.filter((c) => !(rec || sub) || c.name !== 'FX').map((c, k) => (
        <Btn key={c.name} id={`cat-${c.name}`} x={16} y={54 + k * 16} w={60} h={14} text={c.name} cls="t5" on={s.ui.pickCat === c.name} onClick={() => edit((d) => pickCategory(d, c.name))} />
      ))}
      {ports.map((p, k) => {
        const label = output ? outputLabel(p) : recOut ? OUTPUT_PORTS[+p].replace('OUT ', '') : p.startsWith('FX ') ? fxOutLabel(+p.slice(3)) : p
        return (
          <Btn key={p} id={`port-${p}`} x={x0 + (k % per) * bw} y={54 + Math.floor(k / per) * (bh + 1)} w={bw - 1} h={bh} text={label === '----' ? 'OFF' : label} cls="t3" onClick={() => edit((d) => pickPort(d, p))} />
        )
      })}
      <Btn id="pick-clear" x={16} y={H - 22} w={40} h={14} text="Clear Patch" cls="t4" onClick={() => edit(clearPatch)} />
      {!output && !sub && !recOut && (
        <g>
          <text x={90} y={H - 13} className="dm7-s-t4">Sequential Patch</text>
          <Btn id="seq-down" x={114} y={H - 22} w={12} h={14} text="-" cls="t6" onClick={() => edit((d) => setSeq(d, d.ui.seq - 1))} />
          <rect x={128} y={H - 22} width={22} height={14} className="dm7-s-field" />
          <text x={139} y={H - 12} className="dm7-s-t6" data-seq>{s.ui.seq}</text>
          <Btn id="seq-up" x={152} y={H - 22} w={12} h={14} text="+" cls="t6" onClick={() => edit((d) => setSeq(d, d.ui.seq + 1))} />
        </g>
      )}
    </g>
  )
}

/** REC&PLAY side tabs (RM p.201): RECORDER, LIVE REC, BLUETOOTH AUDIO written upwards on the left edge. */
function RecSide({ id, edit }: { id: ScreenId; edit: Edit }) {
  const tabs: [string, ScreenId | null][] = [['RECORDER', 'recorder'], ['LIVE REC', 'liverec'], ['BLUETOOTH AUDIO', null]]
  return (
    <g>
      <rect x={0} y={31} width={15} height={H - 31} className="dm7-s-black" />
      {tabs.map(([t, to], k) => {
        const y = 33 + k * 70
        const on = to === id
        return (
          <g key={t} data-screen-btn={`rec-side-${k + 1}`} role={to ? 'button' : undefined} className="dm7-s-hit" onClick={to ? () => edit((d) => openScreen(d, to)) : undefined}>
            <rect x={1} y={y} width={13} height={68} rx={0.8} className={on ? 'dm7-s-tabon' : 'dm7-s-taboff'} />
            {on && <rect x={1} y={y + 1} width={1.2} height={66} className="dm7-s-tabline" />}
            <text transform={`translate(${9.6} ${y + 34}) rotate(-90)`} className={`dm7-s-t4 is-bold${on ? '' : ' is-dim'}`}>{t}</text>
          </g>
        )
      })}
    </g>
  )
}

const DRAWN: ScreenId[] = ['scene', 'meter', 'chjob', 'monitor', 'rack', 'setup', 'iodevice', 'recorder', 'liverec', 'patch']

/** A screen window opened from the toolbar or the menu bar. */
export function ScreenWindow({ s, units, edit }: { s: Dm7State; units: readonly number[]; edit: Edit }) {
  const id = screenOf(s) as ScreenId
  const spec = SCREENS[id]
  const patch = id === 'patch'
  const rec = id === 'recorder' || id === 'liverec'
  const listed = patch && s.ui.tab !== PATCH_TAB.outputCh
  return (
    <g data-screen={id}>
      <rect y={19} width={W} height={H - 19} className="dm7-s-bg" />
      <rect y={19} width={W} height={12} className="dm7-s-bar" />
      {/* a CH JOB window is titled by its job (RM p.214: DCA GROUP ASSIGN …) */}
      <text x={W / 2} y={28} className="dm7-s-t6 is-bold">{id === 'chjob' ? spec.tabs[s.ui.tab] ?? spec.title : spec.title}</text>
      <Btn id="screen-close" x={W - 16} y={20} w={14} h={10} text="×" cls="t6" onClick={() => edit(closeScreen)} />
      {!rec && id !== 'monitor' && <Tabs tabs={spec.tabs} at={spec.tabAt} tab={s.ui.tab} onTab={(k) => edit((d) => setTab(d, k))} />}
      {patch && s.ui.tab === PATCH_TAB.inputCh && (s.ui.grid ? <InputGrid s={s} units={units} edit={edit} /> : <InputList s={s} units={units} edit={edit} />)}
      {patch && s.ui.tab === PATCH_TAB.outputPort && <OutputList s={s} edit={edit} />}
      {patch && s.ui.tab === PATCH_TAB.recording && <RecordingList s={s} units={units} edit={edit} />}
      {patch && s.ui.tab === PATCH_TAB.subIn && <SubInList s={s} edit={edit} />}
      {listed && (
        <g>
          <Btn id="rows-up" x={W - 20} y={56} w={14} h={20} text="▲" cls="t5" onClick={() => edit((d) => scrollPatch(d, -ROWS))} />
          <Btn id="rows-down" x={W - 20} y={H - 26} w={14} h={20} text="▼" cls="t5" onClick={() => edit((d) => scrollPatch(d, ROWS))} />
        </g>
      )}
      {id === 'scene' && <ScenePage s={s} edit={edit} />}
      {id === 'meter' && <MeterPage s={s} edit={edit} />}
      {id === 'chjob' && <ChJobPage s={s} edit={edit} />}
      {id === 'monitor' && <MonitorPage s={s} edit={edit} />}
      {id === 'rack' && <RackPage s={s} edit={edit} />}
      {id === 'setup' && <SetupPage s={s} edit={edit} />}
      {id === 'iodevice' && <IoDevicePage s={s} units={units} edit={edit} />}
      {rec && <RecSide id={id} edit={edit} />}
      {rec && (
        <g transform="translate(16 0) scale(0.97 1)">
          {id === 'liverec' && spec.tabs.map((t, k) => (
            <Btn key={t} id={`tab-${k}`} x={6 + k * 60} y={33} w={58} h={11} text={t} cls="t4" on={s.ui.tab === k} onClick={() => edit((d) => setTab(d, k))} />
          ))}
          {id === 'recorder' ? <RecorderPage s={s} edit={edit} /> : <LiveRecPage s={s} edit={edit} />}
        </g>
      )}
      {patch && s.ui.tab === PATCH_TAB.outputCh && <OutputChList s={s} />}
      {!listed && !DRAWN.includes(id) && <rect x={6} y={48} width={W - 12} height={H - 52} className="dm7-s-field" />}
      {patch && s.ui.pick >= 0 && listed && <PickWindow s={s} edit={edit} />}
    </g>
  )
}
