// The RPio622's front panel at work: LCD, status bar and keys (model/menu.ts), +48V MASTER, the two power switches and the
// lamps of the cards. Lamps: RY16-ML-SILK / RY16-DA / RY16-AE Owner's Manual (SIG over -40 dBFS, PEAK over -3 dBFS, SRC
// yellow); +48V blinks while the master is off (RPio622 OM p.9).

import { PEAK_DBFS, SIG_DBFS, type DeviceViewProps } from '@audiovibe/device-kit'
import { Defs as KitDefs, Ids, Plug } from '@audiovibe/device-kit/ui'
import { memo, useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { CARDS, cardX, jackName, jackPlace, JACKS_PER_CARD, RPIO622_CANVAS as C, RPIO622_JACKS, rowY } from '../layout'
import { alerts, initialUi, press, release, screen, tick, type MenuKey, type RpioUi } from '../model/menu'
import { createRpio622State, type Rpio622State } from '../model/state'
import { FrontPanel } from './FrontPanel'
import { Defs, Lamp, P } from './parts'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const BLINK_MS = 400
const KEYS: [MenuKey, number, number][] = [['menu', 557, 390], ['enter', 557, 525.4], ['up', 707.6, 390], ['down', 707.6, 525.4]]

/** The LCD, 168 x 121, as the System Setup Guide p.36 pictures it. */
function Lcd({ state, ui }: { state: Rpio622State; ui: RpioUi }) {
  const s = screen(state, ui)
  const ink = Math.min(1, 0.45 + state.contrast * 0.11)
  return (
    <g data-lcd="" transform="translate(301.4 372)">
      <rect width={168.4} height={121} rx={1.6} className={s.kind === 'off' ? 'rp-glass is-off' : 'rp-glass'} opacity={s.kind === 'off' ? 1 : 0.62 + state.brightness * 0.038} />
      <g opacity={ink} className="rp-lcd">
        {s.kind === 'top' && <P x={84} y={68} h={46} c="">{s.text}</P>}
        {s.kind === 'error' && <g><P x={84} y={44} h={14.6} c="">{s.lines[0]}</P><P x={84} y={78} h={14.6} c="">{s.lines[1]}</P></g>}
        {s.kind === 'list' && <g><P x={8} y={60} h={20} a="start" c="">{`>${s.now}`}</P><P x={30} y={91} h={16} a="start" c="">{s.next}</P></g>}
        {s.kind === 'edit' && <g><P x={9} y={26} h={18} a="start" c="">{s.title}</P><path d="M141 14L150 27H132ZM141 45L150 32H132Z" /><P x={84} y={84} h={s.text.length > 3 ? 30 : 42} c="">{s.text}</P></g>}
        {s.kind === 'init' && ['Press&Hold', '[ENTER] to', 'initialize'].map((l, i) => <P key={l} x={84} y={33 + i * 27.6} h={17} c="">{l}</P>)}
        {ui.lock && s.kind !== 'off' && <g transform="translate(150 98)"><path d="M-8 0H8V13H-8Z" /><path d="M-5 0V-4A5 5 0 0 1 5 -4V0" fill="none" className="rp-lcd-line" /></g>}
      </g>
    </g>
  )
}

const Keycap = ({ id, x, y, down }: { id: MenuKey; x: number; y: number; down: boolean }) => (
  <g data-key={id} role="button" aria-label={{ menu: 'MENU', enter: 'ENTER', up: '▲', down: '▼' }[id]} className="rp-key" transform={`translate(${x} ${y})`}>
    <rect x={-53} y={-40} width={106} height={80} rx={8} fill="#5a6476" opacity={0.55} /><rect x={-52} y={-39} width={104} height={77} rx={7} fill="#141821" />
    <g transform={down ? 'translate(0 2) scale(.975)' : undefined}>
      <rect x={-45} y={-34} width={90} height={66} rx={5} fill="url(#rp-cap)" /><path d="M-38.4 13H38.4L41 32H-41Z" fill={down ? '#c3c7d2' : '#eceef4'} />
      <rect x={-37} y={-26} width={74} height={39} rx={1.4} fill="url(#rp-keyface)" /><path d="M-43 -30V29M43 -30V29" stroke="#8b92a4" strokeWidth={2.4} />
      <rect x={-8.6} y={-14} width={18} height={19} rx={2.6} fill="#eceef3" />
    </g>
  </g>
)

/** Off is the same rocker the other way round. */
const Rocker = ({ id, y, on }: { id: 'A' | 'B'; y: number; on: boolean }) => (
  <g data-key={`power-${id}`} role="switch" aria-checked={on} aria-label={`POWER ${id}`} className="rp-key" transform={`translate(3291 ${y})`}>
    <rect x={-84} y={-120} width={176} height={268} rx={12} fill="url(#rp-rocker-shade)" />
    <rect x={-80} y={-130.6} width={160.6} height={262} rx={7} fill="#1d222d" stroke="#0f1219" strokeWidth={2} />
    <path d="M-76 -126H76" stroke="#465066" strokeWidth={3} strokeLinecap="round" />
    <path d="M-73 -112L-62 -112L-58 -50Q-56 -30 -50 -8Q-46 20 -48 62H-73Z" fill="url(#rp-cheek)" /><path d="M75 -112L64 -112L60 -50Q58 -30 52 -8Q48 20 50 62H75Z" fill="url(#rp-cheek)" />
    <path d="M-60 -114H62L56 -50Q50 -20 51 20V84Q51 91 45 91H-45V-20Q-52 -30 -55 -50Z" fill="#0a0d12" />
    <rect x={-46} y={-109} width={93} height={26} fill="#1b202a" />
    <g transform={on ? undefined : 'translate(0 5) scale(1 -1)'}>
      <rect x={-41.6} y={-85} width={84} height={146} rx={3} fill="url(#rp-rocker)" /><path d="M-40 -83.4H41" stroke="#515c74" strokeWidth={2} /><path d="M-41 60.4H42" stroke="#414a5c" strokeWidth={1.6} />
    </g>
    <path d="M-78 61H-50M52 61H78M-44 91H48" stroke="#3a4356" strokeWidth={1.8} /><path d="M-78 101H78" stroke="#39425380" strokeWidth={10} />
  </g>
)

const Lamps = memo(function Lamps({ phantom, on, master, blink, sig, peak, src }: { phantom: string; src: string; on: boolean; master: boolean; blink: boolean; sig: string; peak: string }) {
  const lit = (mask: string, id: string) => on && mask.includes(`,${id},`)
  return (
    <g>
      {CARDS.map((kind, n) => range(JACKS_PER_CARD).map((i) => {
        const [x, y] = [cardX(n), rowY(i)]
        if (kind === 'output') return <Lamp key={`${n} ${i}`} id={`OUT${i + 1}-SIG`} x={x + 260.6} y={y + 83} c="green" on={lit(sig, `OUT${i + 1}`)} />
        if (kind === 'aes') {
          const a = i - (i % 2) + 1
          const id = `AES${i % 2 ? 'OUT' : 'IN'}${a}${a + 1}`
          return <g key={`${n} ${i}`}><Lamp id={`${id}-SRC`} x={x + 260.6} y={y + 44} c="yellow" on={on && src[(a - 1) / 2 + (i % 2) * 8] === '1'} /><Lamp id={`${id}-SIG2`} x={x + 260.6} y={y + 83.2} c="green" on={lit(sig, id)} /><Lamp id={`${id}-SIG1`} x={x + 260.6} y={y + 121.8} c="green" on={lit(sig, id)} /></g>
        }
        const k = n * JACKS_PER_CARD + i
        return <g key={`${n} ${i}`}><Lamp id={`IN${k + 1}-PEAK`} x={x + 262} y={y + 43.6} c="red" on={lit(peak, `IN${k + 1}`)} /><Lamp id={`IN${k + 1}-SIG`} x={x + 262} y={y + 82.6} c="green" on={lit(sig, `IN${k + 1}`)} /><Lamp id={`IN${k + 1}-48V`} x={x + 262} y={y + 121} c="red" on={on && phantom[k] === '1' && (master || blink)} /></g>
      }))}
    </g>
  )
})

export interface Rpio622Props extends DeviceViewProps<Rpio622State> {
  /** Everything lit as on Yamaha's photo, for the comparison (main.tsx ?photo). */
  photo?: boolean
}

export function Front({ label, jacks, selected = null, onJack, levels = {}, state, onStateChange, photo }: Rpio622Props) {
  const prefix = 'rp622' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const [own, setOwn] = useState(createRpio622State)
  const s = state ?? own
  const [ui, setUi] = useState(initialUi)
  const [hover, setHover] = useState<string | null>(null)
  // the latest of both: key-up and the hold timer run outside a render
  const now = useRef({ state: s, ui })
  now.current = { state: s, ui }
  const change = useRef(onStateChange)
  change.current = onStateChange
  const apply = useCallback((next: { state: Rpio622State; ui: RpioUi }) => {
    const old = now.current
    now.current = next
    if (next.ui !== old.ui) setUi(next.ui)
    if (next.state !== old.state) { setOwn(next.state); change.current?.(next.state) }
  }, [])

  const down = useCallback((k: MenuKey) => apply(press(now.current.state, now.current.ui, k, Date.now())), [apply])
  const up = useCallback(() => {
    for (const k of Object.keys(now.current.ui.down) as MenuKey[]) apply(release(now.current.state, now.current.ui, k, Date.now()))
  }, [apply])
  const holding = Object.keys(ui.down).length > 0
  useEffect(() => {
    if (!holding) return
    const id = setInterval(() => apply(tick(now.current.state, now.current.ui, Date.now())), 100)
    // let go anywhere, or lost: no key stays down
    for (const e of ['pointerup', 'pointercancel', 'blur'] as const) window.addEventListener(e, up)
    return () => {
      clearInterval(id)
      for (const e of ['pointerup', 'pointercancel', 'blur'] as const) window.removeEventListener(e, up)
    }
  }, [holding, apply, up])

  const setState = (part: Partial<Rpio622State>) => {
    const next = { ...now.current.state, ...part }
    apply({ state: { ...next, power: next.powerA || next.powerB }, ui: part.powerA !== undefined || part.powerB !== undefined ? { ...initialUi, lock: now.current.ui.lock } : now.current.ui })
  }
  const act = (key: string) => {
    if (key === 'power-A') setState({ powerA: !s.powerA })
    else if (key === 'power-B') setState({ powerB: !s.powerB })
    else if (key === 'master48v') setState({ master48v: !s.master48v })
    else if (key === 'lock') { down('up'); down('down') }
    else down(key as MenuKey)
  }
  const onPointerDown = (e: PointerEvent) => {
    const key = (e.target as Element).closest('[data-key]')?.getAttribute('data-key')
    if (key && e.button === 0) act(key)
  }
  const KEYBOARD: Record<string, MenuKey> = { ArrowUp: 'up', ArrowDown: 'down', Enter: 'enter', Escape: 'menu' }
  const onKeyDown = (e: KeyboardEvent) => {
    const k = KEYBOARD[e.key]
    if (!k || e.target !== e.currentTarget) return
    e.preventDefault()
    if (!e.repeat) down(k)
  }

  const flashing = s.power && !s.master48v && s.ha.some((h) => h.phantom)
  const [blink, setBlink] = useState(false)
  useEffect(() => {
    if (!flashing) return
    const id = setInterval(() => setBlink((b) => !b), BLINK_MS)
    return () => clearInterval(id)
  }, [flashing])

  const over = (db: number) => ',' + Object.keys(levels).filter((id) => levels[id] >= db).join() + ','
  const status = !s.power ? 'off' : photo ? 'blue' : alerts(s).length ? 'yellow' : 'green'
  const at = hover ? jackPlace(hover) : null
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root rp622" width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · RPio622`} tabIndex={0}
        onPointerDown={onPointerDown} onKeyDown={onKeyDown} onKeyUp={up}>
        <KitDefs prefix={prefix} /><Defs /><LiveDefs />
        <FrontPanel />
        {photo ? <rect x={301.4} y={372} width={168.4} height={121} rx={1.6} fill="#fff" /> : <Lcd state={s} ui={ui} />}
        <g className={`rp-status is-${status}`} data-status={status}><rect x={315} y={514} width={139.6} height={32} rx={2} /><rect x={321} y={519} width={127.6} height={22} rx={7} className="rp-glow" /></g>
        {KEYS.map(([id, x, y]) => <Keycap key={id} id={id} x={x} y={y} down={ui.down[id] !== undefined} />)}
        <rect data-key="lock" role="button" aria-label="LOCK" x={622} y={378} width={30} height={152} className="rp-hit" />
        <g data-key="master48v" role="switch" aria-checked={s.master48v} aria-label="+48V MASTER" className="rp-key">
          <rect x={530.4} y={637.6} width={51} height={32} fill="#0c0f15" />
          <rect x={s.master48v ? 532 : 556} y={639} width={24} height={29} fill="url(#rp-red-slot)" />
          <g transform={`translate(${s.master48v ? 556 : 532} 639)`}><rect width={24.4} height={29} fill="#1c212c" />{[5, 10, 15, 20].map((x) => <path key={x} d={`M${x} 2V27`} stroke="#4a5468" strokeWidth={1.4} />)}</g>
          <rect x={524} y={630} width={64} height={48} className="rp-hit" />
        </g>
        {(['A', 'B'] as const).map((id, i) => (
          <g key={id}><Lamp id={`POWER-${id}`} x={3132.6} y={800 + i * 1621} r={12} c="green" on={id === 'A' ? s.powerA : s.powerB} /><Rocker id={id} y={874.6 + i * 1621} on={id === 'A' ? s.powerA : s.powerB} /></g>
        ))}
        <Lamps src={s.src.map((x) => (x ? '1' : '0')).join('')} phantom={s.ha.map((h) => (h.phantom ? '1' : '0')).join('')} on={s.power} master={s.master48v} blink={blink} sig={over(SIG_DBFS)} peak={over(PEAK_DBFS)} />
        {/* lower plugs first: a cable hangs over what is under it */}
        {RPIO622_JACKS.filter((j) => jacks[j.id]?.plugged).map((j) => ({ id: j.id, ...jackPlace(j.id) })).sort((a, b) => b.y - a.y).map((j) => <Plug key={j.id} x={j.x} y={j.y} r={76} />)}
        {RPIO622_JACKS.map((j) => {
          const { x, y } = jackPlace(j.id)
          return (
            <g key={j.id}>
              {selected === j.id && <circle cx={x} cy={y} r={94} className="rp-selected" />}
              <circle cx={x} cy={y} r={84} className="rp-hit" data-jack={j.id} data-selected={selected === j.id ? 'true' : 'false'} aria-label={jackName(j.id)}
                onMouseEnter={() => setHover(j.id)} onMouseLeave={() => setHover((h) => (h === j.id ? null : h))} onClick={() => onJack?.(j.id)} />
            </g>
          )
        })}
        {hover && at && (
          <g className="rp-tip" transform={`translate(${at.x} ${at.y < 400 ? at.y + 150 : at.y - 130})`}><rect x={-jackName(hover).length * 16 - 24} y={-36} width={jackName(hover).length * 32 + 48} height={72} rx={12} /><P x={0} y={0} h={34} c="">{jackName(hover)}</P></g>
        )}
      </svg>
    </Ids.Provider>
  )
}

const LiveDefs = () => (
  <defs>
    <linearGradient id="rp-keyface" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5b667a" /><stop offset="1" stopColor="#7e899d" /></linearGradient>
    <linearGradient id="rp-cap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f1f3f7" /><stop offset=".18" stopColor="#c3c8d4" /><stop offset="1" stopColor="#a5abba" /></linearGradient>
    <linearGradient id="rp-red-slot" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff1f18" /><stop offset="1" stopColor="#b90a0d" /></linearGradient>
    <linearGradient id="rp-rocker" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#262d3b" /><stop offset=".45" stopColor="#3c465a" /><stop offset=".62" stopColor="#465166" /><stop offset="1" stopColor="#2b3343" /></linearGradient>
    <linearGradient id="rp-cheek" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1d222d" /><stop offset=".5" stopColor="#333c4d" /><stop offset=".68" stopColor="#566279" /><stop offset="1" stopColor="#262d3a" /></linearGradient>
    <linearGradient id="rp-rocker-shade" x1="0" y1="0" x2="0" y2="1"><stop offset=".6" stopColor="#0c1018" stopOpacity=".5" /><stop offset="1" stopColor="#0c1018" stopOpacity="0" /></linearGradient>
  </defs>
)
