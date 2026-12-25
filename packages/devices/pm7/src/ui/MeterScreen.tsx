// METER, the full screen of level meters (OM p.191-192), under the menu bar at the top.

import { memo } from 'react'
import { clips, type Pm7Meters } from '../meters'
import { cueLamp, cueIndex } from '../model/cue'
import { popupPage } from '../model/screen'
import { CHANNELS, METER_IN, METER_OUT, OFF_DB, type Pm7State } from '../model/state'
import { dcaMembers, kindOf, levelOf, stripOf } from '../model/strips'
import { meterSteps } from '../meters'
import { fmtDb } from './format'
import { levelPos } from './geo'
import { useMeter } from './parts'
import { kit, onOff, scale, Seg, type Tools } from './windowParts'

const PITCH = 19
type Read = (m: Pm7Meters) => number
interface Column { id: string; read: Read; held?: Read; label: string }

/** Σ over each column. */
const Clip = ({ t, x, y, read }: { t: Tools; x: number; y: number; read: (m: Pm7Meters) => boolean }) => t.rect(x - 4, y, x + 4, y + 4, useMeter(read) ? '#e2351f' : '#2b2f36')

/** Meters, cue lamps, [ON], faders and values of up to twelve strips; a touch brings their layer to the bay. */
function Block({ t, x, y, columns, press, last }: { t: Tools; x: number; y: number; columns: Column[]; press: string; last: boolean }) {
  const { s } = t
  const w = (columns.length - 1) * PITCH
  const fy = (db: number) => y + 184 - levelPos(db) * 54
  return (
    <g data-btn={press || undefined} role={press ? 'button' : undefined} className={press ? 'pm7-btn' : undefined}>
      {t.rect(x - 32, y - 3, x + w + 32, y + 213, 'transparent')}
      {columns.map(({ id, read, held, label }, i) => {
        const a = x + i * PITCH
        const { fader, on } = levelOf(s, id)
        const lamp = cueLamp(s, id)
        const dest = s.cue.dest[cueIndex(id)] ?? 0
        const isolated = kindOf(id) === 'dca' ? s.dcas[Number(id.split(' ')[1]) - 1].isolate : stripOf(s, id)?.isolate
        const vy = y + 196 + (i % 2) * 14
        return (
          <g key={id}>
            {t.text(a, y, 10, label, 'is-grey')}
            <Clip t={t} x={a} y={y + 7} read={(m) => (kindOf(id) === 'dca' ? dcaMembers(s, Number(id.split(' ')[1]) - 1).some((k) => clips(m, k)) : clips(m, id))} />
            <Seg t={t} x={a} y={y + 13} h={73} steps={meterSteps.coarse} read={read} held={held} />
            {[1, 2].map((bus) => <circle key={bus} cx={t.x(a, y + 82 + bus * 9)} cy={t.y(y + 82 + bus * 9)} r={1.5} fill={lamp && dest & bus ? '#dfe64a' : '#26282c'} />)}
            {t.rect(a - 7, y + 108, a + 7, y + 119, on ? '#efe9d8' : '#26282c', 0.6)}{t.text(a, y + 114, 9, 'ON', on ? 'is-dark is-plain' : 'is-dim')}
            {t.line([[a, y + 128], [a, y + 185]], '#07080a', 1.8)}
            {t.rect(a - 5, fy(fader) - 6, a + 5, fy(fader) + 6, on ? '#d9dce2' : '#4a4e56')}{t.line([[a - 5, fy(fader)], [a + 5, fy(fader)]], '#24262a', 0.9)}
            {t.rect(a - 17, vy - 5.5, a + 17, vy + 5.5, '#07080a', 0, isolated ? '#e2351f' : undefined, 0.8)}{t.text(a, vy, 9.4, fmtDb(fader), 'is-plain')}
          </g>
        )
      })}
      {[x - 19, ...(last ? [x + w + 19] : [])].map((a, i) => (
        <g key={i}>
          {t.text(a, y + 7, 8, 'Σ', 'is-grey is-plain')}{scale(t, a, y + 13, 73, meterSteps.coarse, 8.4, 7)}
          {t.text(a, y + 91, 7.6, 'CUE A', 'is-grey is-plain')}{t.text(a, y + 100, 7.6, 'CUE B', 'is-grey is-plain')}
          {[10, 0, -10, -30, OFF_DB].map((db) => t.text(a, fy(db), 9, db === OFF_DB ? '∞' : String(Math.abs(db)), 'is-grey is-plain'))}
        </g>
      ))}
    </g>
  )
}
const strip = (id: string, label: string): Column => ({ id, label, read: (m) => m.strips[id] ?? -Infinity, held: (m) => m.held?.[id] ?? -Infinity })
const most = (s: Pm7State, n: number, from: 'strips' | 'held'): Read => { const ids = dcaMembers(s, n); return (m) => Math.max(-Infinity, ...ids.map((id) => m[from]?.[id] ?? -Infinity)) }

/** STEREO, CUE and MONITOR down the right side. */
const Masters = memo(function Masters({ t }: { t: Tools }) {
  const { s } = t
  const pair = (y: number, title: string, kind: string, read: (side: number, ch: number) => Read) => (
    <g key={title}>
      {t.line([[815, y - 9], [1020, y - 9]], '#7b808a', 0.7)}{t.text(816, y - 2, 11, title, 'is-grey', 'start')}
      {['a', 'b'].map((k, i) => {
        const a = 920 + i * 59
        const { fader, on } = levelOf(s, `${kind} ${k}`)
        const fy = (db: number) => y + 197 - levelPos(db) * 54
        return (
          <g key={k} data-btn={kind === 'mon' ? undefined : `bridge|${'lc'[t.bay]}|${kind}|${i}`} role="button" className="pm7-btn">
            {t.rect(a - 28, y + 3, a + 28, y + 216, 'transparent')}
            {t.text(a, y + 8, 11, `– ${k.toUpperCase()} –`, 'is-grey')}
            {[0, 1].map((c) => <g key={c}>{t.text(a - 9 + c * 18, y + 19, 10.5, 'LR'[c], 'is-grey')}<Seg t={t} x={a - 9 + c * 18} y={y + 30} h={73} steps={meterSteps.coarse} read={read(i, c)} /></g>)}
            {t.rect(a - 7, y + 128, a + 7, y + 139, on ? '#efe9d8' : '#26282c', 0.6)}{t.text(a, y + 134, 9, 'ON', on ? 'is-dark is-plain' : 'is-dim')}
            {t.line([[a, y + 141], [a, y + 198]], '#07080a', 1.8)}{t.rect(a - 5, fy(fader) - 6, a + 5, fy(fader) + 6, on ? '#d9dce2' : '#4a4e56')}{t.line([[a - 5, fy(fader)], [a + 5, fy(fader)]], '#24262a', 0.9)}
            {t.rect(a - 17, y + 204, a + 17, y + 215, '#07080a')}{t.text(a, y + 210, 9.4, fmtDb(fader), 'is-plain')}
          </g>
        )
      })}
      {scale(t, 949.5, y + 30, 73, meterSteps.coarse, 8.4, 7)}
    </g>
  )
  return (
    <g>
      {t.line([[811, 48], [811, 714]], '#7b808a', 0.8)}
      {pair(52, 'STEREO / MONO', 'st', (i, c) => (m) => m.strips[`st ${'ab'[i]} ${'lr'[c]}`] ?? m.strips[`st ${'ab'[i]}`] ?? -Infinity)}
      {pair(278, 'CUE', 'cue', (i, c) => (m) => (i ? m.cueB : m.cue)?.[c] ?? -Infinity)}
      {pair(504, 'MONITOR', 'mon', (i, c) => (m) => m.mon?.[i * 2 + c] ?? -Infinity)}
    </g>
  )
}, (a, b) => a.t.s === b.t.s && a.t.bay === b.t.bay)

export function MeterScreen({ s, bay }: { s: Pm7State; bay: 0 | 1 }) {
  const t = kit(48, s, bay)
  const [, tab] = popupPage(s)
  const { meterIn, meterOut, peakHold } = s.ui
  const side = 'lc'[bay]
  const blocks = (kind: string, from: number, count: number, y: number, x0: number) => Array.from({ length: count / 12 }, (_, b) => (
    <Block key={`${kind}${from + b}`} last={b === count / 12 - 1} t={t} x={x0 + b * 248} y={y} press={`bridge|${side}|${kind}|${from + b}`} columns={Array.from({ length: 12 }, (_, i) => { const n = (from + b) * 12 + i + 1; return strip(`${kind} ${n}`, String(n)) })} />
  ))
  const rule = (y: number, label: string) => <g key={y}>{t.line([[3, y - 9], [807, y - 9]], '#7b808a', 0.7)}{t.text(4, y - 1, 11, label, 'is-grey', 'start')}</g>
  const points = tab === 'in' ? METER_IN : METER_OUT
  const list = tab === 'in' ? 'meterIn' : 'meterOut'
  return (
    <g>
      {t.rect(0, 0, 1027, 720, '#1c1d1f')}
      {t.rect(0, 2, 438, 45, 'url(#pm7-w-title)')}
      {([['in', 'INPUT'], ['out', 'OUTPUT'], ['dca', 'DCA']]).map(([k, label], i) => t.btn(7 + i * 113, 6, 113 + i * 113, 45, label, tab === k ? 'tab' : 'dark', `tab|meter/${k}`, 14))}
      {tab !== 'dca' && <>
        {t.text(492, 10, 11, 'METERING POINT:', 'is-grey')}
        {points.map((p, i) => t.btn(546 + i * 96, 6, 639 + i * 96, 37, p, onOff((tab === 'in' ? meterIn : meterOut) === p), `pick|${list}||${p}`, 13))}
        {t.line([[839, 6], [839, 38]], '#7b808a', 0.8)}
      </>}
      {t.btn(852, 6, 950, 37, 'PEAK HOLD', onOff(peakHold), 'peak-hold|', 13)}
      {t.btn(972, 6, 1020, 37, '×', 'dark', 'close', 22)}
      {tab === 'in' && Array.from({ length: Math.ceil(CHANNELS / 48) }, (_, r) => <g key={r}>{r > 0 && t.line([[3, 43 + r * 225], [r === 2 ? 760 : 1010, 43 + r * 225]], '#7b808a', 0.7)}{blocks('ch', r * 4, Math.min(48, CHANNELS - r * 48), 52 + r * 225, 36)}</g>)}
      {tab === 'out' && <>{blocks('mix', 0, 36, 52, 68)}{blocks('mix', 3, 24, 277, 68)}{rule(502, '')}{blocks('mtx', 0, 24, 502, 68)}{t.text(4, 51, 11, 'MIX', 'is-grey', 'start')}{t.text(4, 501, 11, 'MTRX', 'is-grey', 'start')}<Masters t={t} /></>}
      {tab === 'dca' && <>{t.text(130, 278, 11, 'DCA', 'is-grey')}{[0, 1].map((b) => <Block key={b} last={b === 1} t={t} x={185 + b * 248} y={278} press={`bridge|${side}|dca|${b}`} columns={Array.from({ length: 12 }, (_, i) => { const n = b * 12 + i; return { id: `dca ${n + 1}`, label: String(n + 1), read: most(s, n, 'strips'), held: most(s, n, 'held') } })} />)}<Masters t={t} /></>}
    </g>
  )
}
