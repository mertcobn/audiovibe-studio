// The X32 display's pages other than HOME's first tab (UM p43-62), drawn in the 800 × 480 screen:
// lists with a cursor row (ROUTING, LIBRARY, SCENES, SETUP config), the effects rack, mute groups,
// utility, meters, and HOME's detail tabs. What they show is the state; the encoders (specs.ts) edit it.

import { useSyncExternalStore } from 'react'
import { x32Meters } from '../../audio/engine'
import { FX_DEFS, FX_SEND_SLOTS, formatParam } from '../../model/fx'
import { defaultName, OFF_DB, RATIOS, stripId, stripIndex, type X32State } from '../../model/state'
import { OUTPUT_JACKS, jackName } from '../../layout'
import { selection } from '../selection'
import { panText, sourceName } from './specs'

/** The blue area between the page tabs and the encoder boxes. */
export const BODY = { x: 4, y: 88, w: 792, h: 290 }

function Panel({ children }: { children?: React.ReactNode }) {
  return (
    <g>
      <rect x={BODY.x} y={BODY.y} width={BODY.w} height={BODY.h} rx={8} className="x32d-panel" />
      {children}
    </g>
  )
}

/** A list of rows with the cursor row lit; shows the 13 rows around the cursor. */
function List({ title, count, cursor, cols, row }: { title: string; count: number; cursor: number; cols: string[]; row: (k: number) => (string | number)[] }) {
  const SHOW = 13
  const first = Math.max(0, Math.min(count - SHOW, cursor - 6))
  const widths = cols.length === 2 ? [200, 560] : cols.length === 3 ? [120, 320, 320] : [100, 220, 220, 220]
  const xs = widths.map((_, i) => 24 + widths.slice(0, i).reduce((a, b) => a + b, 0))
  return (
    <Panel>
      <text x={20} y={110} className="x32d-boxtitle">{title}</text>
      {cols.map((c, i) => <text key={c} x={xs[i]} y={128} className="x32d-listhead">{c}</text>)}
      {Array.from({ length: Math.min(SHOW, count) }, (_, i) => {
        const k = first + i
        const on = k === cursor
        return (
          <g key={k} transform={`translate(0 ${134 + i * 18})`}>
            <rect x={14} y={0} width={772} height={17} rx={2} className={on ? 'x32d-row is-on' : 'x32d-row'} />
            {row(k).map((v, j) => <text key={j} x={xs[j]} y={13} className={on ? 'x32d-rowtext is-on' : 'x32d-rowtext'}>{String(v)}</text>)}
          </g>
        )
      })}
    </Panel>
  )
}

function useLevel(pick: (m: ReturnType<typeof x32Meters.getState>) => number | undefined): number {
  const v = useSyncExternalStore(x32Meters.subscribe, () => Math.round(pick(x32Meters.getState()) ?? -999))
  return v <= -999 ? -Infinity : v
}

function Bar({ x, y, h, w = 14, pick, label }: { x: number; y: number; h: number; w?: number; pick: (m: ReturnType<typeof x32Meters.getState>) => number | undefined; label: string }) {
  const lvl = useLevel(pick)
  const t = lvl === -Infinity ? 0 : Math.max(0, Math.min(1, (lvl + 60) / 60))
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} className="x32d-graph" />
      <rect x={x} y={y + h * (1 - t)} width={w} height={h * t} className={lvl > -6 ? 'x32d-meter-hot' : 'x32d-meter'} />
      <text x={x + w / 2} y={y + h + 14} className="x32d-tiny">{label}</text>
    </g>
  )
}

export function MetersPage({ tab }: { tab: number }) {
  const nodes = (from: number, n: number, label: (k: number) => string, w = 18) =>
    Array.from({ length: n }, (_, k) => <Bar key={k} x={20 + k * (760 / n)} y={130} h={210} w={Math.min(w, 760 / n - 4)} pick={(m) => m.nodes[from + k]} label={label(k)} />)
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">{['Channel 1-32', 'Mix Bus 1-16 · Matrix 1-6 · Main', 'Aux In 1-8 · FX Return 1-8', 'Outputs'][tab]}</text>
      {tab === 0 && nodes(0, 32, (k) => String(k + 1))}
      {tab === 1 && [
        ...Array.from({ length: 16 }, (_, k) => <Bar key={`b${k}`} x={20 + k * 30} y={130} h={210} pick={(m) => m.nodes[48 + k]} label={String(k + 1)} />),
        ...Array.from({ length: 6 }, (_, k) => <Bar key={`m${k}`} x={520 + k * 30} y={130} h={210} pick={(m) => m.nodes[67 + k]} label={`M${k + 1}`} />),
        <Bar key="l" x={720} y={130} h={210} pick={(m) => m.main[0]} label="L" />,
        <Bar key="r" x={746} y={130} h={210} pick={(m) => m.main[1]} label="R" />,
      ]}
      {tab === 2 && nodes(32, 16, (k) => (k < 8 ? `A${k + 1}` : `F${Math.ceil((k - 7) / 2)}${k % 2 ? 'R' : 'L'}`), 24)}
      {tab === 3 && OUTPUT_JACKS.map((j, k) => <Bar key={j} x={20 + k * 31.5} y={130} h={210} pick={(m) => m.jacks[k]} label={jackName(j).replace('AUX OUT ', 'A').replace('OUT ', '').replace('MONITOR ', 'M')} />)}
    </Panel>
  )
}

export function RoutingPage({ s }: { s: X32State }) {
  const { tab, row } = s.ui
  if (tab === 0) {
    return <List title="Channel inputs" count={40} cursor={row} cols={['Channel', 'Name', 'Source']} row={(k) => [stripId(k).toUpperCase(), s.strips[k].name || defaultName(stripId(k)), sourceName(s.strips[k].source)]} />
  }
  const list = tab === 1 ? s.routing.out : s.routing.aux
  return <List title={tab === 1 ? 'Out 1-16' : 'Aux Out 1-6'} count={list.length} cursor={row} cols={['Output', 'Source']} row={(k) => [tab === 1 ? `Out ${k + 1}` : `Aux Out ${k + 1}`, sourceName(list[k])]} />
}

export function SetupPage({ s }: { s: X32State }) {
  if (s.ui.tab === 1) return <List title="Mix Bus taps" count={16} cursor={s.ui.row} cols={['Mix Bus', 'Name', 'Tap']} row={(k) => [`${k + 1}`, s.buses[k].name || defaultName(`bus${k + 1}`), s.buses[k].tap.toUpperCase()]} />
  const items: [string, string][] = [
    ['Dim', `${s.setup.dim} dB`],
    ['Exclusive Solo', s.setup.soloExclusive ? 'ON' : 'OFF'],
    ['Monitor Mono', s.monitor.mono ? 'ON' : 'OFF'],
    ['Monitor Level', s.monitor.level <= OFF_DB ? '-∞' : `${s.monitor.level.toFixed(1)} dB`],
    ['Phones Level', s.monitor.phones <= OFF_DB ? '-∞' : `${s.monitor.phones.toFixed(1)} dB`],
    ['Talkback Level', s.talk.level <= OFF_DB ? '-∞' : `${s.talk.level.toFixed(1)} dB`],
  ]
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">Global</text>
      {items.map(([k, v], i) => (
        <g key={k} transform={`translate(${20 + (i % 3) * 258} ${130 + Math.floor(i / 3) * 110})`}>
          <rect width={246} height={96} rx={6} className="x32d-col" />
          <text x={123} y={30} className="x32d-coltitle">{k}</text>
          <rect x={40} y={48} width={166} height={28} className="x32d-field" />
          <text x={123} y={68} className="x32d-bigfield">{v}</text>
        </g>
      ))}
    </Panel>
  )
}

export function LibraryPage({ s }: { s: X32State }) {
  return <List title={`Channel presets · ${s.ui.selected.toUpperCase()}`} count={s.library.length} cursor={s.ui.row} cols={['#', 'Preset']} row={(k) => [`${k + 1}`, s.library[k]?.name ?? '—']} />
}

export function ScenesPage({ s }: { s: X32State }) {
  return <List title={s.ui.sceneLoaded >= 0 ? `Scenes · loaded ${String(s.ui.sceneLoaded).padStart(2, '0')}` : 'Scenes'} count={s.scenes.length} cursor={s.ui.scene} cols={['#', 'Name', 'State']}
    row={(k) => [String(k).padStart(2, '0'), s.scenes[k]?.name ?? '—', k === s.ui.sceneLoaded ? 'loaded' : '']} />
}

export function EffectsPage({ s }: { s: X32State }) {
  const k = s.ui.fxSlot
  const f = s.fx[k]
  if (s.ui.tab === 1) {
    const def = FX_DEFS[f.type]
    return (
      <Panel>
        <text x={20} y={114} className="x32d-boxtitle">{`FX ${k + 1} · ${def.name}`}</text>
        {def.params.map((p, i) => {
          const v = f.params[i]
          const t = p.log ? Math.log(v / p.min) / Math.log(p.max / p.min) : (v - p.min) / (p.max - p.min)
          return (
            <g key={p.name} transform={`translate(${20 + i * 128} 130)`}>
              <rect width={118} height={230} rx={6} className="x32d-col" />
              <text x={59} y={22} className="x32d-coltitle">{p.name}</text>
              <rect x={44} y={36} width={30} height={150} className="x32d-graph" />
              <rect x={44} y={36 + 150 * (1 - t)} width={30} height={150 * t} className="x32d-send" />
              <rect x={12} y={196} width={94} height={22} className="x32d-field" />
              <text x={59} y={212} className="x32d-fieldtext">{formatParam(p, v)}</text>
            </g>
          )
        })}
      </Panel>
    )
  }
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">Effects rack</text>
      {s.fx.map((x, i) => (
        <g key={i} transform={`translate(${20 + (i % 4) * 192} ${126 + Math.floor(i / 4) * 124})`}>
          <rect width={182} height={114} rx={6} className={i === k ? 'x32d-col is-on' : 'x32d-col'} />
          <text x={12} y={24} className="x32d-fxnum">{`FX ${i + 1}`}</text>
          <text x={91} y={56} className="x32d-coltitle">{FX_DEFS[x.type].name}</text>
          <text x={91} y={84} className="x32d-small" textAnchor="middle">{i < FX_SEND_SLOTS ? `MixBus ${String(x.source + 1).padStart(2, '0')} → FX Rtn ${i + 1}` : insertedIn(s, i + 1)}</text>
        </g>
      ))}
    </Panel>
  )
}

function insertedIn(s: X32State, slot: number): string {
  const k = s.strips.findIndex((c) => c.insert === slot)
  if (k >= 0) return `Insert · ${stripId(k).toUpperCase()}`
  const b = s.buses.findIndex((c) => c.insert === slot)
  return b >= 0 ? `Insert · MixBus ${b + 1}` : 'Insert · —'
}

export function MuteGroupPage({ s }: { s: X32State }) {
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">Mute Groups</text>
      {s.muteGroups.map((on, i) => {
        const members = [
          ...s.strips.map((c, k) => (c.muteGroups[i] ? c.name || defaultName(stripId(k)) : null)),
          ...s.buses.map((c, k) => (c.muteGroups[i] ? c.name || defaultName(`bus${k + 1}`) : null)),
        ].filter(Boolean) as string[]
        return (
          <g key={i} transform={`translate(${20 + (i % 3) * 258} ${126 + Math.floor(i / 3) * 124})`}>
            <rect width={246} height={114} rx={6} className={on ? 'x32d-col is-mute' : 'x32d-col'} />
            <text x={12} y={24} className="x32d-fxnum">{`Group ${i + 1}${on ? ' · MUTED' : ''}`}</text>
            <text x={12} y={50} className="x32d-small">{members.slice(0, 4).join(', ') || '—'}</text>
            <text x={12} y={70} className="x32d-small">{members.slice(4, 8).join(', ')}</text>
            {members.length > 8 && <text x={12} y={90} className="x32d-small">{`+${members.length - 8}`}</text>}
          </g>
        )
      })}
    </Panel>
  )
}

export function UtilityPage({ s }: { s: X32State }) {
  const k = stripIndex(s.ui.selected)
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">Utility · Copy / Paste / Reset</text>
      <text x={400} y={240} className="x32d-bigtext">{k >= 0 ? s.strips[k].name || defaultName(s.ui.selected) : '—'}</text>
    </Panel>
  )
}

/** HOME's tabs after the first: the selected channel's section, big. */
export function HomeDetail({ s, tab, graph }: { s: X32State; tab: number; graph: React.ReactNode }) {
  const sel = selection(s)
  const c = sel.c
  const title = ['', 'Config', 'Gate', 'Dynamics', 'Equalizer', 'Sends', 'Main'][tab]
  const sends = sel.kind === 'strip' ? sel.c.sends : 'matrix' in c ? c.matrix : []
  return (
    <Panel>
      <text x={20} y={114} className="x32d-boxtitle">{`${title} · ${c.name || defaultName(s.ui.selected)}`}</text>
      {graph}
      {tab === 1 && sel.kind === 'strip' && (
        <g>
          {[['Source', sourceName(sel.c.source)], ['Gain', `${sel.c.gain.toFixed(1)} dB`], ['48V', sel.c.phantom ? 'ON' : 'OFF'], ['Phase', sel.c.invert ? 'INV' : 'NORM'], ['Lo Cut', sel.c.lowCut.on ? `${Math.round(sel.c.lowCut.freq)} Hz` : 'OFF'], ['Color', sel.c.color]].map(([k, v], i) => (
            <g key={k} transform={`translate(${20 + (i % 3) * 258} ${130 + Math.floor(i / 3) * 110})`}>
              <rect width={246} height={96} rx={6} className="x32d-col" />
              <text x={123} y={30} className="x32d-coltitle">{k}</text>
              <rect x={40} y={48} width={166} height={28} className="x32d-field" />
              <text x={123} y={68} className="x32d-bigfield">{v}</text>
            </g>
          ))}
        </g>
      )}
      {tab === 3 && <text x={560} y={150} className="x32d-boxtitle">{`${c.dyn.mode} · ratio ${RATIOS[c.dyn.ratio]}:1`}</text>}
      {tab === 5 && sends.map((x, i) => (
        <g key={i} transform={`translate(${20 + (i % 8) * 96} ${130 + Math.floor(i / 8) * 120})`}>
          <rect width={88} height={110} rx={6} className={x.on ? 'x32d-col' : 'x32d-col is-off'} />
          <text x={44} y={20} className="x32d-coltitle">{sel.kind === 'strip' ? `Bus ${i + 1}` : `Mtx ${i + 1}`}</text>
          <rect x={30} y={28} width={28} height={60} className="x32d-graph" />
          <rect x={30} y={28 + 60 * (1 - lvl(x.level))} width={28} height={60 * lvl(x.level)} className="x32d-send" />
          <text x={44} y={104} className="x32d-small" textAnchor="middle">{x.level <= OFF_DB ? '-∞' : x.level.toFixed(1)}</text>
        </g>
      ))}
      {tab === 6 && (
        <g>
          {[['Pan', 'pan' in c ? panText(c.pan) : '—'], ['Fader', c.fader <= OFF_DB ? '-∞' : `${c.fader.toFixed(1)} dB`], ['Mute', c.mute ? 'MUTED' : 'ON'], ['LR', 'lr' in c ? (c.lr ? 'ON' : 'OFF') : '—'], ['Mono', 'mono' in c ? (c.mono ? 'ON' : 'OFF') : '—'], ['Mono Level', 'monoLevel' in c ? (c.monoLevel <= OFF_DB ? '-∞' : c.monoLevel.toFixed(1)) : '—']].map(([k, v], i) => (
            <g key={k} transform={`translate(${20 + (i % 3) * 258} ${130 + Math.floor(i / 3) * 110})`}>
              <rect width={246} height={96} rx={6} className="x32d-col" />
              <text x={123} y={30} className="x32d-coltitle">{k}</text>
              <rect x={40} y={48} width={166} height={28} className="x32d-field" />
              <text x={123} y={68} className="x32d-bigfield">{v}</text>
            </g>
          ))}
        </g>
      )}
    </Panel>
  )
}

const lvl = (db: number) => (db <= OFF_DB ? 0 : Math.max(0, Math.min(1, (db + 60) / 70)))
