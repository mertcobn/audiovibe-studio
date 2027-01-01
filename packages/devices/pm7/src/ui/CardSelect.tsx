// RY, MY and HY CARD SELECT (OM p.126-127): the card of a slot that is set offline. Chosen, then OK; BLANK takes it out.

import { BLANK, HY_SELECT, MY_SELECT, RY_SELECT } from '../model/twin'
import { range } from './menuParts'
import { Frame, type Tools } from './windowParts'

/** Sockets of an RY card lying on its side, 16 to 1. */
function Jacks({ t, y, kind }: { t: Tools; y: number; kind: number }) {
  return (
    <g pointerEvents="none">
      {t.rect(25, y, 903, y + 88, '#5d6067', 2, '#8b8f97', 0.8)}
      {[40, 875].map((x) => <g key={x}>{t.rect(x, y + 17, x + 13, y + 70, kind === 1 ? '#e6e7ea' : '#3b3e44', 0, '#e6e7ea', 0.6)}<g transform={`rotate(${x < 99 ? -90 : 90} ${t.x(x + 6.5, y + 43)} ${t.y(y + 43)})`}>{t.text(x + 6.5, y + 43, 9, ['INPUT', 'OUTPUT', 'AES/EBU'][kind], kind === 1 ? 'is-dark' : '')}</g></g>)}
      {range(16).map((i) => {
        const [x, no] = [83 + i * 51, 16 - i]
        const male = kind === 1 || (kind === 2 && i % 2 === 0)
        return (
          <g key={i}>
            {male && t.rect(x - 24, y + 1, x + 24, y + 30, '#e6e7ea')}
            <circle cx={t.x(x, y + 42)} cy={t.y(y + 42)} r={11} fill="#17181c" stroke="#2c2e33" strokeWidth={1.4} />
            {[[-7, 3], [7, 3], [0, -7]].map(([a, b]) => <circle key={a} cx={t.x(x + a, y + 42 + b)} cy={t.y(y + 42 + b)} r={1.5} fill={male ? '#d9cf5a' : '#4d5057'} />)}
            {t.text(x + 17, y + 9, 9, String(no), male ? 'is-dark' : '')}
            <circle cx={t.x(x, y + 77)} cy={t.y(y + 77)} r={1.3} fill="#53c288" />
          </g>
        )
      })}
    </g>
  )
}
/** The front of a small card as an outline with its maker's label; each card's own sockets are not drawn. */
const Plate = ({ t, x, y, w = 142, hy }: { t: Tools; x: number; y: number; w?: number; hy?: boolean }) => (
  <g pointerEvents="none">
    {t.rect(x, y, x + w, y + 50, '#1d2431', 1.4, '#4b5364', 0.8)}{[x + 7, x + w - 7].map((a) => <circle key={a} cx={t.x(a, y + 25)} cy={t.y(y + 25)} r={1.5} fill="#8b8f97" />)}
    {hy ? [45, 70].map((a) => <circle key={a} cx={t.x(x + a, y + 26)} cy={t.y(y + 26)} r={6} fill="#0e1014" stroke="#8b8f97" strokeWidth={1} />) : t.rect(x + 40, y + 17, x + w - 40, y + 31, '#0e1014', 2, '#8b8f97', 0.8)}
    {t.text(x + 14, y + 42, 8, 'YAMAHA', '', 'start')}
  </g>
)

export function CardSelect({ t }: { t: Tools }) {
  const [, slot, pick, page] = t.s.ui.sub.split('|')
  const [box, at] = slot.replace('V', 'M').split(':')
  const type = at.slice(0, 2)
  const kind = (name: string) => (pick === name ? 'light' : 'dark')
  const ink = (name: string) => (pick === name ? 'is-dark' : 'is-grey')
  const top = type === 'MY' ? 109 : 63
  return (
    <Frame t={t} title={`${type} CARD SELECT`} y1={602} tools={<>{t.rect(160, 7, 315, 38, '#08090b', 1.4)}{t.text(238, 23, 13, `${box}   ${type} SLOT${at.slice(2)}`)}</>}>
      {t.btn(859, top, 1013, top + 42, BLANK, kind(BLANK), `cs-pick|${BLANK}`, 13)}
      {type === 'RY' && RY_SELECT.map((name, i) => {
        const y = 137 + i * 130
        return <g key={name}>{t.btn(15, y, 1013, y + 104, '', kind(name), `cs-pick|${name}`)}<Jacks t={t} y={y + 8} kind={i} /><g pointerEvents="none">{t.lines(957, y + 45, 13, ['RY16-', name.slice(5)], ink(name))}</g></g>
      })}
      {type === 'MY' && <>{t.rect(3, 45, 1024, 86, '#232425')}{[0, 1].map((i) => t.btn(6 + i * 107, 48, 103 + i * 107, 80, `PAGE ${i + 1}`, page === String(i) ? 'tab' : 'dark', `cs-page|${i}`, 13))}</>}
      {/* TODO(verify) the cards of PAGE 2: no picture of it in the manual */}
      {type === 'MY' && page === '0' && MY_SELECT.flatMap((row, r) => row.map((name, c) => {
        const [x, y] = [14 + c * 168.5, 160 + r * 96]
        return <g key={name}>{t.btn(x, y, x + 156, y + 81, '', kind(name), `cs-pick|${name}`)}<Plate t={t} x={x + 7} y={y + 6} /><g pointerEvents="none">{t.text(x + 78, y + 68, 13, name, ink(name))}</g></g>
      }))}
      {type === 'HY' && HY_SELECT.map((name) => <g key={name}>{t.btn(451, 262, 606, 343, '', kind(name), `cs-pick|${name}`)}<Plate t={t} x={458} y={268} w={141} hy /><g pointerEvents="none">{t.text(528, 330, 13, name, ink(name))}</g></g>)}
      {t.btn(361, 553, 479, 594, 'CANCEL', 'dark', 'close|', 13)}{t.btn(546, 553, 662, 594, 'OK', 'dark', 'cs-ok|', 13)}
    </Frame>
  )
}
