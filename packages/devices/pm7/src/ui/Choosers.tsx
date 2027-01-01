// The windows over a menu that choose strips (MONITOR SOURCE SELECT OM p.165, SOLO SAFE p.175, TALKBACK ASSIGN p.184) and ports
// (INPUT PATCH p.167, OUTPUT PATCH p.174). What they choose for: model/chooser.ts, model/ports.ts.

import { openChooser } from '../model/chooser'
import { playsText, recText, openPorts, outPortText, portText } from '../model/ports'
import { blockFrom, sourceOf, sourceText } from '../model/rack'
import type { Pm7State } from '../model/state'
import { kindOf, numOf } from '../model/strips'
import { range } from './menuParts'
import { DirectIn, StripGrid } from './Monitor'
import { longName } from './Screens'
import { Frame, onOff, type Tools } from './windowParts'

const PAGE_TABS: Record<string, string | string[]> = { in: 'INPUT', out: 'OUTPUT', direct: ['DIRECT', 'INPUT'], dca: ['DCA/', 'MON/CUE'] }

export function ChooserWindow({ t }: { t: Tools }) {
  const { s } = t
  const o = s.ui.sub ? openChooser(s) : null
  if (!o) return null
  const press = (p: string) => `choose-in|${o.what}|${o.n}|${p}`
  return (
    <g data-sub={o.title}>
      <Frame t={t} title={o.title} y1={602}>
        {o.pages.length > 1 && o.pages.map((p, i) => t.btn((p === 'direct' ? 314 : 6 + i * 102), 53, (p === 'direct' ? 410 : 102 + i * 102), 85, PAGE_TABS[p], p === o.page ? 'tab' : 'dark', press(p), 13))}
        {o.clear && o.page !== 'direct' && <>{t.btn(786, 52, 884, 86, 'SET BY SEL', onOff(s.ui.assign.bySel), 'by-sel|')}{t.btn(905, 52, 1004, 86, 'CLEAR ALL', 'dark', 'chosen-clear|')}</>}
        {o.page === 'direct' ? <DirectIn t={t} n={o.n} /> : <StripGrid t={t} page={o.page} sides={o.sides} talkback={o.extra === 'tb'} has={(id) => o.has(s, id, o.n)} press={(id) => `chosen|${id}`} />}
      </Frame>
    </g>
  )
}

/** What a port window patches: its title and the name between − and +. */
function patchName(s: Pm7State, what: string): [string, string] {
  const n = numOf(what)
  switch (kindOf(what)) {
    case 'cha': case 'chb': return [`CH ${n + 1}`, `CH ${n + 1}${kindOf(what) === 'chb' ? ' B' : ' A'}`]
    case 'din': return ['DIRECT INPUT', `DIRECT IN ${n + 1}`]
    case 'dout': return ['DIRECT OUT', `CH ${n + 1}`]
    case 'iout': return ['INSERT OUT', sourceText(what).replace('\n', '')]
    case 'board': { const b = blockFrom(what); return ['INSERT IN', b ? sourceText(sourceOf(s.rack, b)).replace('\n', '') : ''] }
    case 'tb': return ['TALKBACK', 'TALKBACK']
    case 'rta': return ['RTA', `RTA ${'AB'[n]}`]
    case 'key': return ['KEY IN', longName(what.slice(4).replace(/ \d$/, ''))]
    case 'mon': return [`MONITOR ${what[4].toUpperCase()}`, '']
    case 'cue': return [`CUE ${what[4].toUpperCase()}`, '']
  }
  return [longName(what), `${longName(what)}${s.patch.useB[n] && kindOf(what) === 'ch' ? ' B' : ''}`]
}

export function PortsWindow({ t }: { t: Tools }) {
  const { s } = t
  const o = openPorts(s)
  if (!o) return null
  const ends = o.side === 'rec' || o.side === 'usb' ? [0, 1] : []
  const [title, label] = ends.length ? ['', ''] : patchName(s, o.what)
  const group = o.groups[o.at]
  const sides = o.side === 'out' && /^(mon|cue) /.test(o.what) ? (o.what.startsWith('mon') ? ['l', 'r', 'c'] : ['l', 'r']).map((c) => o.what.slice(0, 6) + c) : []
  const step = Math.min(106, 212 / Math.max(2, sides.length))
  return (
    <g data-sub={title}>
      <Frame t={t} title={ends.length ? `PATCH  [ ${o.side === 'rec' ? 'RECORDER INPUT' : 'PLAYBACK OUT'} ]` : `${o.side === 'in' ? 'INPUT' : 'OUTPUT'} PATCH  [ ${title} ]`} y1={602}>
        {t.rect(78, 92, 292, 552, '#343437', 2)}{t.rect(307, 92, 1012, 552, '#343437', 2)}
        {sides.map((id, i) => t.btn(83 + i * step, 109, 80 + (i + 1) * step - 6, 152, [`${id.startsWith('mon') ? 'MON' : 'CUE'} ${id.slice(4).replace(' ', '').toUpperCase()}`, outPortText(s, id)], id === o.what ? 'white' : 'dark', `port-out|${id}`, sides.length > 2 ? 11 : 13))}
        {ends.map((k) => t.btn(83 + k * 106, 109, 183 + k * 106, 152, [`CS1:${o.side === 'rec' ? 'REC' : 'PB'} ${'LR'[k]}`, o.side === 'rec' ? recText(s.patch.rec[k]) : playsText(s, `USB ${k + 1}`)], String(k) === o.what ? 'white' : 'dark', `port-${o.side}|${k}`, 13))}
        {range(10).map((i) => {
          const at = o.at + i - 5
          const g = o.groups[at]
          const y = 158 + i * 32
          return <g key={i} data-btn={g && i !== 5 ? `port-group|${at}` : undefined} role={g && i !== 5 ? 'button' : undefined} className={g && i !== 5 ? 'pm7-btn' : undefined}>{t.rect(91, y, 281, y + 31, i === 5 ? '#bdbdc0' : '#38393c', 0, '#232326', 1)}{g && t.text(100, y + 16, 13, g.label, i === 5 ? 'is-dark is-btn' : 'is-grey', 'start')}</g>
        })}
        {t.line([[129, 486], [129, 495]], '#a9a9ac', 1)}{t.knob(129, 520, '', 'port-group', { r: 19, value: 0 })}
        {o.side === 'in' && <>
          {t.btn(317, 120, 387, 156, o.now ? portText(o.now) : '----', o.now ? 'light' : 'off', 'port-none|', 12)}{t.line([[396, 131], [403, 136], [396, 141]], 'none', 0, '#9b9ea6')}
          {t.rect(412, 105, 714, 165, '#494b52', 2)}{t.btn(425, 116, 473, 154, '−', 'dark', 'port-step|-1', 24)}{t.rect(484, 117, 637, 153, '#1b1b1d', 1.6, '#101113', 1)}{t.text(560, 135, 13.5, label)}{t.btn(653, 116, 701, 154, '+', 'dark', 'port-step|1', 24)}
        </>}
        {group.ports.map((p, i) => { const [x, y] = [316 + (i % 8) * 79, 243 + Math.floor(i / 8) * 92]; return t.btn(x, y, x + 71, y + 52, group.names?.[i] ?? String(i + 1), onOff(o.lit(p)), `port-pick|${i}`, 13) })}
      </Frame>
    </g>
  )
}
