// The Automixer (OM p.259-260), drawn in the pixels of its picture: Dan Dugan's panel on dark wood.

import type { ReactNode } from 'react'
import { modeNow, usedGroups } from '../model/automix'
import { sourceText } from '../model/rack'
import { param } from '../model/params'
import { AutoLogo } from './PlugIcons'
import { F, Flat } from './flat'
import { useMeter } from './parts'
import { range } from './menuParts'
import { BG } from './rackParts'
import type { Tools } from './windowParts'

const WOOD = ['#17191b', '#1a4a05', '#0b1c56', '#3a2602', '#0f4a4c']
const LAMP = { man: ['#4a4a10', '#f0e42a'], auto: ['#3f4c10', '#6cf014'], mute: ['#4a0c10', '#f0202a'] }
const FONT = "'Trebuchet MS', 'DejaVu Sans', Verdana, sans-serif"
const W = ({ x, y, s = 9.6, fill = '#d6dcde', a, children }: { x: number; y: number; s?: number; fill?: string; a?: 'start' | 'end'; children: string }) => <F x={x} y={y} s={s} fill={fill} a={a} font={FONT}>{children}</F>
/** A steel button with its lamp under the name. */
const Steel = ({ x, y, w, h, label, lamp, on, id }: { x: number; y: number; w: number; h: number; label: string[]; lamp: string[]; on: boolean; id: string }) => (
  <g data-btn={id} role="button" className="pm7-btn">
    <rect x={x} y={y} width={w} height={h} rx={3} fill="url(#pm7-a-steel)" stroke="#0c0d0e" />
    {label.map((l, i) => <F key={l} x={x + w / 2} y={y + (label.length > 1 ? 7 + i * 9 : h * 0.3)} s={label.length > 1 ? 10 : 11}>{l}</F>)}
    <rect x={x + 6} y={y + h - 14} width={w - 12} height={9} rx={4.5} fill={on ? lamp[1] : lamp[0]} stroke="#14160c" />
  </g>
)
/** Height of a meter, 0-1: gain on 0…−15, levels on 0…−60. */
const tall = (what: string, m: { io: number[]; gr: number[] } | undefined) => (!m ? 0 : what === 'gain' ? Math.max(0, Math.min(1, 1 + (20 * Math.log10(Math.max(1e-6, m.gr[0] ?? 0))) / 15)) : Math.max(0, Math.min(1, 1 + m.io[what === 'input' ? 0 : 2] / 60)))
const METER = { gain: '#5cf40a', input: '#f0e42a', output: '#4a8cf4' } as Record<string, string>
function Bar({ i, what, x, y, w, h }: { i: number; what: string; x: number; y: number; w: number; h: number }) {
  const v = Math.round(useMeter((m) => tall(what, m.rack[`a${i}`])) * h)
  return <rect x={x} y={y + h - v} width={w} height={v} fill={METER[what]} />
}
/** The level is right for mixing: green; too much: red. TODO(verify) the levels it changes at. */
function Level({ i, x, y }: { i: number; x: number; y: number }) {
  const v = useMeter((m) => { const l = m.rack[`a${i}`]?.io[0] ?? -120; return l > -3 ? 2 : l > -45 ? 1 : 0 })
  return <rect x={x} y={y} width={18} height={7} rx={1} fill={['#5a6268', '#5cf40a', '#f0202a'][v]} stroke="#14181a" />
}

export function AutoWindow({ t, head }: { t: Tools; head: ReactNode }) {
  const { s } = t
  const { auto } = s.rack
  const { auTop, auSel } = s.ui.rk
  const first = Math.min(auTop, Math.ceil(auto.size / 12) - 1) * 12
  const used = usedGroups(auto)
  return (
    <g data-plug="Automixer">
      {t.rect(0, 0, 1027, 602, BG)}{head}
      <Flat t={t} x={2} y={47} w={1023} h={553}>
        <rect width={1023} height={553} fill="#17191b" /><path d={range(17).map((i) => `M${i * 62 + 14} 2Q${i * 62 + 22} ${70 + (i % 3) * 20} ${i * 62 + 12} 138`).join('')} fill="none" stroke="#202427" strokeWidth={9} />
        <path d="M113 1V139M0 1H1023M0 140H1023" stroke="#3a4347" strokeWidth={1.4} />
        <g data-btn="rk-mount|geq 0" role="button" className="pm7-btn"><rect width={112} height={139} fill="#000" fillOpacity={0} /><AutoLogo x={56} y={52} k={4.7} /><F x={56} y={108} s={13} font={FONT}>Dan Dugan</F><F x={56} y={122} s={13} font={FONT}>Sound Design</F><path d="M102 8h6v-4h-6zM99 9h5" fill="none" stroke="#fff" /></g>
        <rect x={147} y={10} width={4 + Math.ceil(auto.size / 12) * 72 + 2} height={117} fill="#2c3438" stroke="#59646a" />
        {range(Math.ceil(auto.size / 12)).map((b) => (
          <g key={b} data-btn={`rk-auto|page|${b}`} role="button" className="pm7-btn">
            <rect x={154 + b * 72} y={17} width={66} height={101} fill="#0b0c0d" stroke={b * 12 === first ? '#f4ee3a' : '#1c2124'} strokeWidth={b * 12 === first ? 2 : 1} />
            {range(Math.min(12, auto.size - b * 12)).map((k) => { const i = b * 12 + k; const x = 158.6 + b * 72 + k * 5; return <g key={k}><path d={`M${x + 0.7} 22V106`} stroke="#454d50" /><Bar i={i} what={auto.meter} x={x} y={22} w={1.6} h={84} /><rect x={x - 0.7} y={110} width={3} height={3} fill={LAMP[modeNow(auto, auto.ch[i])][1]} /></g> })}
          </g>
        ))}
        {used.map((g) => { const x = 619 + g * 60; return <g key={g}><W x={x + 25} y={10} s={11}>{'abcde'[g]}</W><Steel x={x} y={18} w={51} h={36} label={['OVER-', 'RIDE']} lamp={['#5a5410', '#f0e42a']} on={auto.override[g]} id={`rk-auto|OVERRIDE|${g}`} /><Steel x={x} y={58} w={51} h={36} label={['PRESET']} lamp={['#5a5410', '#f0e42a']} on={auto.ch.every((c) => c.group !== g || modeNow(auto, c) === c.preset) && !auto.override[g] && !auto.mute[g]} id={`rk-auto|PRESET|${g}`} /><Steel x={x} y={98} w={51} h={36} label={['MUTE']} lamp={LAMP.mute} on={auto.mute[g]} id={`rk-auto|MUTE|${g}`} /></g> })}
        <W x={965} y={23} s={12}>reset</W><rect data-btn="rk-auto|reset|0" role="button" className="pm7-btn" x={945} y={33} width={42} height={40} rx={3} fill="url(#pm7-a-dark)" stroke="#0c0d0e" />
        <W x={965} y={85} s={12}>meters</W><g data-btn="rk-auto|meters|0" role="button" className="pm7-btn"><rect x={945} y={95} width={42} height={40} rx={3} fill="url(#pm7-a-dark)" stroke="#0c0d0e" /><F x={966} y={115} s={11} fill={METER[auto.meter]}>{auto.meter}</F></g>
        {range(12).filter((k) => first + k < auto.size).map((k) => {
          const i = first + k
          const c = auto.ch[i]
          const x = 2 + k * 85
          const mode = modeNow(auto, c)
          const pos = param(s, '', `&auto.weight.${i}`)?.pos ?? 0
          const w = 238 - (238 - 195) * Math.min(1, pos)
          const src = c.src ? sourceText(c.src).split('\n')[0].trim() : '---'
          const gain = auto.meter === 'gain'
          return (
            <g key={i}>
              <rect x={x} y={142} width={84} height={407} fill={WOOD[c.group]} stroke="#050606" />
              <path d={`M${x + 14} 144q8 90 0 200M${x + 44} 144q-9 120 2 260M${x + 68} 300q8 90 0 245`} fill="none" stroke="#fff" strokeOpacity={0.03} strokeWidth={7} /><path d={`M${x} 143H${x + 84}M${x} 314H${x + 84}M${x} 404H${x + 84}`} stroke="#fff" strokeOpacity={0.22} />
              <W x={x + 23} y={152}>level</W><Level i={i} x={x + 14} y={158} />
              {gain ? <><W x={x + 22} y={176}>auto mix</W><W x={x + 22} y={185}>gain</W></> : <W x={x + 22} y={181}>{auto.meter}</W>}<W x={x + 64} y={180}>weight</W>
              {(gain ? [0, -3, -6, -9, -12, -15] : [0, -12, -24, -36, -48, -60]).map((d, n) => <W key={d} x={x + 20} y={198 + n * 21} s={9.4} a="end">{String(d)}</W>)}
              <rect x={x + 23} y={194} width={12} height={112} fill="#060707" /><Bar i={i} what={auto.meter} x={x + 23} y={194} w={12} h={112} />
              <g data-turn={`${'lc'[t.bay]}||&auto.weight.${i}`} role="slider" aria-label={`weight ${i + 1}`} aria-valuenow={c.weight} className="pm7-btn">
                <rect x={x + 52} y={183} width={28} height={102} fill="#000" fillOpacity={0} stroke={i === auSel ? '#a33cf0' : 'none'} strokeWidth={2} /><rect x={x + 63} y={194} width={6} height={82} fill="#0c1216" stroke="#5f8494" /><rect x={x + 63.6} y={w} width={4.8} height={275 - w} fill="#cfe2f4" /><path d={`M${x + 59} ${w - 6}h8l7 6-7 6h-8z`} fill="#a9b3b7" stroke="#33393c" />
              </g>
              <rect x={x + 40} y={291} width={38} height={15} rx={1} fill="#060707" stroke="#4a5458" /><F x={x + 76} y={299} s={10} bold={false} a="end">{c.weight <= -100 ? '-∞' : c.weight.toFixed(1)}</F>
              <W x={x + 21} y={321}>group</W><W x={x + 61} y={321}>override</W>
              <g data-btn={`rk-auto|group|${i}`} role="button" className="pm7-btn"><rect x={x + 7} y={327} width={30} height={19} rx={1} fill="url(#pm7-a-dark)" stroke="#6a757a" /><W x={x + 22} y={336.6} s={11} fill="#f0e42a">{'abcde'[c.group]}</W></g>
              <g data-btn={`rk-auto|override|${i}`} role="button" className="pm7-btn"><rect x={x + 47} y={327} width={30} height={19} rx={1} fill={c.override ? '#c9c22a' : 'url(#pm7-a-dark)'} stroke="#6a757a" /><rect x={x + 59} y={335} width={6} height={2} fill="#0c0d0e" /></g>
              <F x={x + 42} y={356} s={9.6} bold={false}>{String(i + 1)}</F><F x={x + 42} y={366} s={10} fill="#f0e42a">{src}</F>
              <g data-btn={`rk-auto|preset|${i}`} role="button" className="pm7-btn"><rect x={x + 39} y={378} width={37} height={20} rx={1} fill="url(#pm7-a-dark)" stroke="#6a757a" /><F x={x + 57.5} y={388} s={10}>preset</F></g>
              <path d={`M${x + 71} 399V526`} stroke="#7f8a8f" /><g>{(['man', 'auto', 'mute'] as const).map((m, n) => <rect key={m} x={x + 68} y={427 + n * 48} width={6} height={6} fill={c.preset === m ? LAMP[m][1] : '#0c0d0e'} stroke="#33393c" />)}</g>
              {(['man', 'auto', 'mute'] as const).map((m, n) => <Steel key={m} x={x + 7} y={411 + n * 48} w={54} h={37} label={[m]} lamp={LAMP[m]} on={mode === m} id={`rk-auto|mode|${i}|${m}`} />)}
            </g>
          )
        })}
      </Flat>
    </g>
  )
}
