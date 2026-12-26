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
import { kit, onOff, Seg, type Tools } from './windowParts'

const PITCH = 19
type Read = (m: Pm7Meters) => number
interface Column { id: string; read: Read; held?: Read; label: string }

/** Σ over each column. */
const Clip = ({ t, x, y, read }: { t: Tools; x: number; y: number; read: (m: Pm7Meters) => boolean }) => t.rect(x - 4, y, x + 4, y + 4, useMeter(read) ? '#e2351f' : '#2b2f36')

const MARKS = [10, 0, -10, -30, OFF_DB]
const STEPS = [0, -6, -12, -18, -30, -60]
const RULE = '#6d6f73'
/** Where a step stands in a column of meters that starts at y. */
const stepY = (y: number, db: number) => y + (meterSteps.coarse.indexOf(db) + 0.36) * (73 / meterSteps.coarse.length)
/** The lines behind the meters (`y` their top) and the faders (`fy`), and what is printed beside them (OM p.191). */
const Lines = ({ t, x0, x1, y, fy }: { t: Tools; x0: number; x1: number; y: number; fy: (db: number) => number }) => (
  <g>{STEPS.map((db) => t.line([[x0, stepY(y, db)], [x1, stepY(y, db)]], RULE, 0.7))}{MARKS.map((db) => t.line([[x0 - 3, fy(db)], [x1 + 3, fy(db)]], RULE, 0.8))}</g>
)
const Marks = ({ t, x, y, fy }: { t: Tools; x: number; y: number; fy: (db: number) => number }) => (
  <g>
    {t.text(x, y - 5.5, 8, 'Σ', 'is-grey is-plain')}{STEPS.map((db) => t.text(db ? x : x - 1, stepY(y, db), db ? 9 : 8, db ? String(db) : 'OVER', 'is-grey is-plain'))}
    {MARKS.map((db) => t.text(x, fy(db), db === OFF_DB ? 12 : 9.4, db === OFF_DB ? '∞' : String(Math.abs(db)), 'is-grey is-plain'))}
  </g>
)
const Fader = ({ t, x, fy, db, on }: { t: Tools; x: number; fy: (db: number) => number; db: number; on: boolean }) => {
  const y = fy(db)
  const [edge, groove] = on ? ['#8b8d90', '#2b2c2e'] : ['#2f3135', '#a9acb0']
  return (
    <g>
      {t.line([[x, fy(10) - 1], [x, fy(OFF_DB) + 1]], '#07080a', 2)}
      {t.rect(x - 5.2, y - 6.8, x + 5.2, y + 6.8, on ? '#d4d6d8' : '#4a4d52', 0, '#0c0d0e', 0.5)}
      {[-6, 2.6].map((d) => t.rect(x - 4.8, y + d, x + 4.8, y + d + 1.8, on ? '#f6f7f8' : '#5d6066'))}{[-2.6, 5.4].map((d) => t.line([[x - 4.8, y + d], [x + 4.8, y + d]], edge, 0.9))}
      {t.line([[x - 5, y], [x + 5, y]], groove, 1.1)}
    </g>
  )
}

/** Meters, cue lamps, [ON], faders and values of up to twelve strips; a touch brings their layer to the bay. */
function Block({ t, x, y, columns, press, last }: { t: Tools; x: number; y: number; columns: Column[]; press: string; last: boolean }) {
  const { s } = t
  const w = (columns.length - 1) * PITCH
  const fy = (db: number) => y + 182 - levelPos(db) * 54
  return (
    <g data-btn={press || undefined} role={press ? 'button' : undefined} className={press ? 'pm7-btn' : undefined}>
      {t.rect(x - 32, y - 3, x + w + 32, y + 213, 'transparent')}
      <Lines t={t} x0={x - 4} x1={x + w + 4} y={y + 13} fy={fy} />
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
            <Fader t={t} x={a} fy={fy} db={fader} on={on} />
            {t.rect(a - 17, vy - 5.5, a + 17, vy + 5.5, '#07080a', 0, isolated ? '#e2351f' : undefined, 0.8)}{t.text(a, vy, 9.4, fmtDb(fader), 'is-plain')}
          </g>
        )
      })}
      {[x - 19, ...(last ? [x + w + 19] : [])].map((a, i) => (
        <g key={i}>
          <Marks t={t} x={a} y={y + 13} fy={fy} />
          {t.text(a, y + 91, 7.6, 'CUE A', 'is-grey is-plain')}{t.text(a, y + 100, 7.6, 'CUE B', 'is-grey is-plain')}
        </g>
      ))}
    </g>
  )
}
const strip = (id: string, label: string): Column => ({ id, label, read: (m) => m.strips[id] ?? -Infinity, held: (m) => m.held?.[id] ?? -Infinity })
const most = (s: Pm7State, n: number, from: 'strips' | 'held'): Read => { const ids = dcaMembers(s, n); return (m) => Math.max(-Infinity, ...ids.map((id) => m[from]?.[id] ?? -Infinity)) }

/** STEREO, CUE and MONITOR down the right side: only STEREO is cued, only MONITOR has a centre (OM p.191). */
const Masters = memo(function Masters({ t }: { t: Tools }) {
  const { s } = t
  const pair = (rule: number, title: string, kind: string, read: (side: number, ch: number) => Read) => {
    const cued = kind === 'st'
    const three = kind === 'mon'
    const y = rule + (cued ? 42 : 40)
    const on0 = y + (cued ? 99 : 81)
    const fy = (db: number) => on0 + 69 - levelPos(db) * 54
    return (
      <g key={title}>
        {!cued && t.line([[816, rule], [1020, rule]], '#7b808a', 0.7)}{t.text(816, rule + (cued ? 9 : 7), 11, title, 'is-grey', 'start')}
        {['a', 'b'].map((k, i) => {
          const xs = three ? [[893, 911.5, 929.5], [971, 989, 1007]][i] : [[911.5, 930], [971, 989]][i]
          const a = (xs[0] + xs[xs.length - 1]) / 2
          const { fader, on } = levelOf(s, `${kind} ${k}`)
          const id = `${kind} ${k}`
          const dest = s.cue.dest[cueIndex(id)] ?? 0
          return (
            <g key={k} data-btn={three ? undefined : `bridge|${'lc'[t.bay]}|${kind}|${i}`} role="button" className="pm7-btn">
              {t.rect(a - 28, y - 32, a + 28, fy(OFF_DB) + 22, 'transparent')}
              {t.text(a, y - 25, 11, k.toUpperCase(), 'is-grey')}{[-1, 1].map((d) => <g key={d}>{t.line([[a + d * 7, y - 25], [a + d * (three ? 24 : 16.5), y - 25]], '#7b808a', 0.8)}</g>)}
              <Lines t={t} x0={xs[0]} x1={xs[xs.length - 1]} y={y} fy={fy} />{MARKS.map((db) => t.line([[a - (three ? 26 : 17), fy(db)], [a + (three ? 26 : 17), fy(db)]], RULE, 0.8))}
              {xs.map((x, c) => (
                <g key={c}>
                  {t.text(x, y - 14, 10.5, 'LRC'[c], 'is-grey')}<Clip t={t} x={x} y={y - 6} read={(m) => (cued ? clips(m, id) : read(i, c)(m) >= 0)} />
                  <Seg t={t} x={x} y={y} h={73} steps={meterSteps.coarse} read={read(i, c)} />
                  {cued && [1, 2].map((bus) => <circle key={bus} cx={t.x(x, y + 69 + bus * 9)} cy={t.y(y + 69 + bus * 9)} r={1.5} fill={cueLamp(s, id) && dest & bus ? '#dfe64a' : '#26282c'} />)}
                </g>
              ))}
              {t.rect(a - 7, on0 - 5.5, a + 7, on0 + 5.5, on ? '#efe9d8' : '#26282c', 0.6)}{t.text(a, on0 + 0.5, 9, 'ON', on ? 'is-dark is-plain' : 'is-dim')}
              <Fader t={t} x={a} fy={fy} db={fader} on={on} />
              {t.rect(a - 17, fy(OFF_DB) + 7.5, a + 17, fy(OFF_DB) + 18.5, '#07080a')}{t.text(a, fy(OFF_DB) + 13, 9.4, fmtDb(fader), 'is-plain')}
            </g>
          )
        })}
        <Marks t={t} x={950.5} y={y} fy={fy} />{cued && ['CUE A', 'CUE B'].map((w, i) => t.text(950.5, y + 78 + i * 9, 7.6, w, 'is-grey is-plain'))}
      </g>
    )
  }
  return (
    <g>
      {t.line([[811, 48], [811, 714]], '#7b808a', 0.8)}
      {pair(41, 'STEREO / MONO', 'st', (i, c) => (m) => m.strips[`st ${'ab'[i]} ${'lr'[c]}`] ?? m.strips[`st ${'ab'[i]}`] ?? -Infinity)}
      {pair(280, 'CUE', 'cue', (i, c) => (m) => (i ? m.cueB : m.cue)?.[c] ?? -Infinity)}
      {pair(499, 'MONITOR', 'mon', (i, c) => (m) => (c === 2 ? m.monC?.[i] : m.mon?.[i * 2 + c]) ?? -Infinity)}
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
      {tab === 'out' && <>{blocks('mix', 0, 36, 52, 68)}{blocks('mix', 3, 24, 277, 68)}{rule(502, '')}{blocks('mtx', 0, 24, 502, 68)}{t.text(4, 51, 11, 'MIX', 'is-grey', 'start')}{t.text(4, 501, 11, 'MATRIX', 'is-grey', 'start')}<Masters t={t} /></>}
      {tab === 'dca' && <>{t.text(130, 278, 11, 'DCA', 'is-grey')}{[0, 1].map((b) => <Block key={b} last={b === 1} t={t} x={185 + b * 248} y={278} press={`bridge|${side}|dca|${b}`} columns={Array.from({ length: 12 }, (_, i) => { const n = b * 12 + i; return { id: `dca ${n + 1}`, label: String(n + 1), read: most(s, n, 'strips'), held: most(s, n, 'held') } })} />)}<Masters t={t} /></>}
    </g>
  )
}
