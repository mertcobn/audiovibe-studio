// What the centre screen shows over the SELECTED CHANNEL VIEW (ui/screen/specs.ts): the menu bar pulled
// down from the menu button, a screen window with its title, × and tabs, the PATCH lists (Input Ch,
// Output Port) and the patch selection window (RM p.159-168). Local coordinates of the 540×244 screen.

import type { Dm7State } from '../../model/state'
import { fxOutLabel, INPUT_CATEGORIES, outputLabel } from '../../model/patch'
import {
  clearPatch, closeScreen, MENU_BAR, OUTPUT_PORTS, openPick, openScreen, outputRows, PATCH_TAB, patchRows, pickCategory,
  pickPort, PICK_PORTS, ROWS, SCREENS, screenOf, scrollPatch, setSeq, setTab, type ScreenId,
} from './specs'

import { Btn, H, W, type Edit } from './parts'
import { MeterPage, ScenePage } from './ScenePages'
import { ChJobPage, MonitorPage } from './JobPages'
import { RackPage } from './RackPage'
import { IoDevicePage, LiveRecPage, OutputChList, RecorderPage, SetupPage } from './SetupPages'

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

function InputList({ s, units, edit }: { s: Dm7State; units: readonly number[]; edit: Edit }) {
  const head = ['Input Ch', 'Input A', 'Input B', 'Direct Out', 'Insert']
  const cols = [6, 66, 126, 186, 246]
  return (
    <g>
      {head.map((t, k) => <text key={t} x={cols[k] + 2} y={53} className="dm7-s-t4 is-left is-bold">{t}</text>)}
      {patchRows(s, units).map((r, k) => {
        const y = 56 + k * 15
        return (
          <g key={r.ch}>
            <rect x={4} y={y} width={58} height={13} className="dm7-s-field" />
            <text x={7} y={y + 5} className="dm7-s-t3 is-left">{r.id}</text>
            <text x={59} y={y + 11} className="dm7-s-t5" style={{ textAnchor: 'end' }}>{r.name}</text>
            <Btn id={`inA-${r.ch + 1}`} x={66} y={y} w={56} h={13} text={r.inputA} cls="t5" on={s.ui.pick === r.ch} onClick={() => edit((d) => openPick(d, r.ch))} />
            {[126, 186, 246].map((x) => <Btn key={x} x={x} y={y} w={56} h={13} text="----" cls="t5" />)}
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
  const title = output ? `Patch to ${OUTPUT_PORTS[row]}` : `Patch to CH ${row + 1}: ${s.channels[row].name} (Input A)`
  const ports = PICK_PORTS(s)
  const per = 12
  const x0 = output ? 24 : 82
  const bw = (W - 24 - x0) / per
  const bh = Math.min(13, 150 / Math.ceil(ports.length / per))
  return (
    <g>
      <rect x={10} y={36} width={W - 20} height={H - 40} className="dm7-s-win" />
      <text x={W / 2} y={46} className="dm7-s-t6 is-bold">{title}</text>
      <Btn id="pick-close" x={W - 26} y={38} w={12} h={10} text="×" cls="t6" onClick={() => edit((d) => openPick(d, -1))} />
      {!output && INPUT_CATEGORIES.map((c, k) => (
        <Btn key={c.name} id={`cat-${c.name}`} x={16} y={54 + k * 16} w={60} h={14} text={c.name} cls="t5" on={s.ui.pickCat === c.name} onClick={() => edit((d) => pickCategory(d, c.name))} />
      ))}
      {ports.map((p, k) => {
        const label = output ? outputLabel(p) : p.startsWith('FX ') ? fxOutLabel(+p.slice(3)) : p
        return (
          <Btn key={p} id={`port-${p}`} x={x0 + (k % per) * bw} y={54 + Math.floor(k / per) * (bh + 1)} w={bw - 1} h={bh} text={label === '----' ? 'OFF' : label} cls="t3" onClick={() => edit((d) => pickPort(d, p))} />
        )
      })}
      <Btn id="pick-clear" x={16} y={H - 22} w={40} h={14} text="Clear Patch" cls="t4" onClick={() => edit(clearPatch)} />
      {!output && (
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

const DRAWN: ScreenId[] = ['scene', 'meter', 'chjob', 'monitor', 'rack', 'setup', 'iodevice', 'recorder', 'liverec', 'patch']

/** A screen window opened from the toolbar or the menu bar. */
export function ScreenWindow({ s, units, edit }: { s: Dm7State; units: readonly number[]; edit: Edit }) {
  const id = screenOf(s) as ScreenId
  const spec = SCREENS[id]
  const tw = Math.min(70, (W - 12) / spec.tabs.length)
  const patch = id === 'patch'
  const listed = patch && (s.ui.tab === PATCH_TAB.inputCh || s.ui.tab === PATCH_TAB.outputPort)
  return (
    <g data-screen={id}>
      <rect y={19} width={W} height={H - 19} className="dm7-s-bg" />
      <rect y={19} width={W} height={12} className="dm7-s-bar" />
      <text x={W / 2} y={28} className="dm7-s-t6 is-bold">{spec.title}</text>
      <Btn id="screen-close" x={W - 16} y={20} w={14} h={10} text="×" cls="t6" onClick={() => edit(closeScreen)} />
      {spec.tabs.map((t, k) => (
        <Btn key={t} id={`tab-${k}`} x={6 + k * tw} y={33} w={tw - 2} h={11} text={t} cls="t3" on={s.ui.tab === k} onClick={() => edit((d) => setTab(d, k))} />
      ))}
      {patch && s.ui.tab === PATCH_TAB.inputCh && <InputList s={s} units={units} edit={edit} />}
      {patch && s.ui.tab === PATCH_TAB.outputPort && <OutputList s={s} edit={edit} />}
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
      {id === 'recorder' && <RecorderPage />}
      {id === 'liverec' && <LiveRecPage s={s} />}
      {patch && s.ui.tab === PATCH_TAB.outputCh && <OutputChList s={s} />}
      {patch && (s.ui.tab === PATCH_TAB.recording || s.ui.tab === PATCH_TAB.subIn) && <text x={W / 2} y={120} className="dm7-s-t7">----</text>}
      {!listed && !DRAWN.includes(id) && <rect x={6} y={48} width={W - 12} height={H - 52} className="dm7-s-field" />}
      {patch && s.ui.pick >= 0 && listed && <PickWindow s={s} edit={edit} />}
    </g>
  )
}
