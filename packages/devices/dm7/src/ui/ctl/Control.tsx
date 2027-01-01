// The DM7 Control, drawn and working (RM p.42-45): every key, knob, pot, wheel and fader acts on the DM7's own state, so the console's
// screens and the unit follow each other. `linked`: Side Car, bolted to the right of the DM7 (Front.tsx); alone it is a view of its own.

import type { CSSProperties } from 'react'
import { ctlLights, ctlScene, targetId, type CtlAssign } from '../../model/ctl'
import { cuedOut, toggleCueChannel, toggleCueOut } from '../../model/cue'
import { autoSelect, selectStrip, touchSelect, turnField } from '../../model/pref'
import { sceneAt } from '../../model/scenes'
import { FADER_MAX, OFF_DB, type Dm7State } from '../../model/state'
import { CTL_CANVAS } from '../../layout'
import { useBlink } from '../blink'
import { lightVars } from '../lights'
import { BodyDefs } from '../panel/Body'
import { ControlDefs, Key, Knob, type KeyKind } from '../panel/controls'
import { T } from '../panel/T'
import type { Edit } from '../screen/parts'
import { channelColor, MIX_COLOR, turnTt } from '../screen/touch'
import { CtlDeckBody, CtlWallBody, Deck, deck, lean, Wall, wall } from './Body'
import { isOn, keyFn, knobFn, knobLines, lcdLines, muteOf, SPEAKERS, toggleMono, toggleOn } from './fns'
import { useMenu } from './menu'
import { CtlFader, JogWheel, Lcd, Pot, PushKnob, Stick, type LcdGeo } from './parts'
import { pressPreview, pressStep, recall, stepCtlScene, store, update } from './scene'

const COLS = [268, 400, 539, 671]
const wallLcd = (x0: number, x1: number, y: number): LcdGeo => ({ frame: [x0 - 4, x1 + 4, y - 9, y + 143], glass: [x0, x1, y, y + 96], split: (x0 + x1) / 2, bars: [0, (x0 + x1) / 2 - 13, (x0 + x1) / 2 + 13, 0] })
const KNOB_LCD = (y: number): LcdGeo => ({ frame: [825, 1082, y - 9, y + 143], glass: [833, 1074, y, y + 97], split: 953, bars: [0, 940, 966, 0] })
const EXT_LCD = (x0: number, x1: number, split: number): LcdGeo => ({ frame: [x0 - 9, x1 + 9, 1022, 1144], glass: [x0, x1, 1030, 1106], split, bars: [0, split - 14, split + 14, 0] })
const PINK = '#ffa89a'
/** The colour of a fader's bar: as on the photo for MATRIX, the DM7's own for the others. */
const targetColor = (t: string) => (t.startsWith('ch ') ? channelColor(Number(t.slice(3)) - 1) : t.startsWith('mix ') ? MIX_COLOR : t.startsWith('mtx ') ? PINK : '#c6c6c6')

/** The lamp's warm to cool white (menu › Color Light 0-10). */
const lampColor = (n: number) => `color-mix(in srgb, #dbe9ff ${n * 10}%, #ffe2bd)`
export const ctlVars = (s: Dm7State) => ({ ...lightVars(ctlLights(s)), '--dm7c-lamp': lampColor(s.ctl.lampColor), '--dm7c-light': s.ctl.lamp / 15 }) as CSSProperties

const strip = (s: Dm7State, t: string) => {
  const n = Number(t.split(' ')[1]) - 1
  return t.startsWith('ch ') ? s.channels[n] : t === 'mon' ? { name: 'MONITOR', fader: s.monitor.level, mute: !s.monitor.out } : (muteOf(s, t) as { name?: string; fader: number; mute: boolean } | null)
}
/** LEVEL A / B from 0 to 10: a pot, −∞ at 0. TODO(verify) its taper is not published. */
const potPos = (db: number) => (db <= OFF_DB ? 0 : Math.min(1, 0.05 + Math.max(0, (db + 60) / 70) * 0.95))

export function Control({ state: s, edit, linked = false }: { state: Dm7State; edit: Edit; linked?: boolean }) {
  const c = s.ctl
  const menu = useMenu(s, edit)
  const k = (id: string, at: [number, number], on: boolean, onClick?: () => void, o: { kind?: KeyKind; m?: number; lit?: string; onDown?: () => void; onUp?: () => void } = {}) => (
    <g key={id} className={`dm7c-${o.lit ?? 'orange'}`}>
      <Key id={`ctl-${id}`} x={at[0]} y={at[1]} m={o.m ?? 0} kind={o.kind ?? (o.m === undefined ? 'sq' : 'dk')} on={on} onClick={onClick} onDown={o.onDown} onUp={o.onUp} />
    </g>
  )
  /** A key that takes a function. */
  const assigned = (id: string, at: [number, number], a: CtlAssign, m?: number) => {
    const f = keyFn(a.fn)
    return f?.release
      ? k(id, at, !!f.lit?.(s), undefined, { m, onDown: () => edit(f.press), onUp: () => edit((d) => { if (f.lit?.(d as Dm7State) ?? true) f.release!(d) }) })
      : k(id, at, !!f?.lit?.(s), f && (() => edit(f.press)), { m })
  }
  const d1 = (id: string, x: number, y: number, on: boolean, onClick: () => void, kind?: KeyKind) => k(id, deck(x, y), on, onClick, { m: lean(x), kind })
  const pair = (l: CtlAssign[], of: (a: CtlAssign) => string[]): [string[], string[]] => [of(l[0]), of(l[1])]
  const bank = c.keys[c.bank]
  const scene = ctlScene(s)
  const jog = (n: number) => {
    if (!c.jog) return
    if (c.jogTarget === 'Scene List') edit((d) => stepCtlScene(d, n))
    else if (c.jogTarget === 'Touch and Turn') { if (c.mode !== 'Remote') edit((d) => turnTt(d, n)) } else {
      // TODO(verify) how far a detent goes: the manual does not say
      const step = s.daw.scrub ? 0.1 : c.shuttle ? 10 : 1
      edit((d) => { d.daw.pos = Math.max(0, Math.round((d.daw.pos + n * step) * 10) / 10) })
    }
  }
  const level = (key: 'level' | 'levelB') => (n: number) => edit((d) => void turnField(d, `f:monitor.${key}`, n))
  const preview = useBlink(s.ui.preview)
  return (
    <g style={ctlVars(s)} className="dm7c-root" data-ctl>
      <g transform={linked ? 'translate(1580 0) scale(1 .965)' : undefined}>
        <CtlWallBody linked={linked} />
        {[0, 1, 2, 3].map((n) => k(`bank-${'abcd'[n]}`, wall([267, 399, 539, 671][n], 408), c.bank === n, () => edit((d) => { d.ctl.bank = n }), { lit: 'cyan' }))}
        <Wall>
          {[0, 1, 2].map((r) => [0, 1].map((h) => {
            const i = r * 4 + h * 2
            return <Lcd key={i} id={`keys-${i + 1}`} g={wallLcd(h ? 492 : 210, h ? 732 : 448, 584 + [0, 345, 689][r])} text={pair(bank.slice(i, i + 2), lcdLines)} bars={[bank[i].color, bank[i + 1].color]} />
          }))}
          {[0, 1].map((r) => <Lcd key={r} id={`knobs-${r * 2 + 1}`} g={KNOB_LCD(r ? 684 : 338)} text={pair(c.knobs.slice(r * 2, r * 2 + 2), knobLines)} bars={[c.knobs[r * 2].color, c.knobs[r * 2 + 1].color]} menu={r ? undefined : menu.lines} />)}
          {[[887, 564], [1020, 564], [887, 911], [1019, 911]].map(([x, y], i) => (
            <PushKnob key={i} id={`ctl-knob-${i + 1}`} x={x} y={y} onPress={() => menu.press(i)} onTurn={(n) => { if (!menu.turn(i, n)) { const f = knobFn(c.knobs[i].fn); if (f) edit((d) => f(d, n)) } }} />
          ))}
          <Pot id="ctl-level-a" x={875} y={1122} pos={potPos(s.monitor.level)} onTurn={level('level')} />
          <Pot id="ctl-level-b" x={1031} y={1122} pos={potPos(s.monitor.levelB)} onTurn={level('levelB')} />
        </Wall>
        {bank.map((a, i) => assigned(`key-${i + 1}`, wall(COLS[i % 4], 776 + [0, 345, 688][Math.floor(i / 4)]), a))}
        {k('dim-a', wall(873, 1246), s.monitor.dim, () => edit((d) => { d.monitor.dim = !d.monitor.dim }))}
        {k('dim-b', wall(1029, 1246), s.monitor.dimB, () => edit((d) => { d.monitor.dimB = !d.monitor.dimB }))}
        {k('mono', wall(873, 1355), s.monitor.mon[0].mode === 'MONO', () => edit((d) => toggleMono(d, 0)))}
        {SPEAKERS.map((sp, i) => k(sp.toLowerCase(), wall([873, 1029, 1029][i], [1464, 1464, 1355][i]), s.monitor.speaker === sp, () => edit((d) => { d.monitor.speaker = sp })))}
      </g>

      <g transform={linked ? 'matrix(1 0 .2 .965 1477.4 0)' : undefined}>
        <CtlDeckBody linked={linked} />
        <Deck>
          <StripLcd s={s} faders={c.faders} />
          <SceneLcd no={scene} title={sceneAt(s, scene)?.title ?? ''} />
          <Lcd id="ext-1" g={EXT_LCD(561, 818, 690)} text={pair(c.ext.slice(0, 2), lcdLines)} bars={[c.ext[0].color, c.ext[1].color]} />
          <Lcd id="ext-3" g={EXT_LCD(852, 1110, 982)} text={pair(c.ext.slice(2), lcdLines)} bars={[c.ext[2].color, c.ext[3].color]} />
        </Deck>
        {([0, 1] as const).map((n) => {
          const t = c.faders[n]
          const x = strip(s, t)
          const ch = t.startsWith('ch ') ? Number(t.slice(3)) - 1 : -1
          const at = (y: number): number => [264, 397][n] - [0, 2, 4][y]
          const no = () => {}
          return (
            <g key={n}>
              {d1(`sel-${'ef'[n]}`, at(0), 252, !!x && (ch >= 0 ? !s.ui.selOut && s.ui.selected === ch : s.ui.selOut === t), x ? () => edit((d) => { selectStrip(d, t); d.ui.selTap++ }) : no, 'sel')}
              {d1(`cue-${'ef'[n]}`, at(1), 338, !!x && cuedOut(s, t), x ? () => edit((d) => (ch >= 0 ? toggleCueChannel(d, ch) : toggleCueOut(d, t))) : no, 'cue')}
              {d1(`on-${'ef'[n]}`, at(2), 420, !!x && isOn(s, t), x ? () => edit((d) => { toggleOn(d, t); autoSelect(d, t) }) : no, 'on')}
              <CtlFader k={n} db={x?.fader ?? OFF_DB} onTouch={() => { if (x) edit((d) => touchSelect(d, t)) }} onChange={(db) => { if (x) edit((d) => { if (t === 'mon') d.monitor.level = Math.min(FADER_MAX, db); else strip(d as Dm7State, t)!.fader = db; autoSelect(d, t) }) }} />
            </g>
          )
        })}
        {/* PANNER. Its targets (AFC Image, 5.1 Surround) are not on this site: it keeps a position and moves nothing */}
        {d1('rel', 620, 134, c.pan.mode === 'REL', () => edit((d) => { d.ctl.pan.mode = c.pan.mode === 'REL' ? '' : 'REL' }))}
        {d1('abs', 822, 134, c.pan.mode === 'ABS', () => edit((d) => { d.ctl.pan.mode = c.pan.mode === 'ABS' ? '' : 'ABS' }))}
        {d1('grab', 824, 259, c.pan.grab, () => edit((d) => { d.ctl.pan.grab = !c.pan.grab }))}
        {d1('assign', 1028, 259, s.ui.menu && s.ui.screen === 'setup' && s.ui.tab === 8, () => edit((d) => { Object.assign(d.ui, { screen: 'setup', tab: 8, menu: true }) }))}
        <g transform={`translate(${deck(620, 284).join(' ')}) scale(1.05 1.25) translate(-834 0)`}><Knob id="ctl-pan" x={834} y={0} onTurn={(n) => edit((d) => { d.ctl.pan.z = Math.max(0, Math.min(1, Math.round((c.pan.z + n * 0.02) * 100) / 100)) })} /></g>
        <Deck><Stick x={c.pan.x} y={c.pan.y} onMove={(x, y) => edit((d) => { Object.assign(d.ctl.pan, { x, y }) })} /></Deck>
        {/* SCENE MEMORY */}
        {d1('update', 619, 383, false, () => edit(update))}
        {d1('preview', 1031, 383, s.ui.preview && preview, () => edit(pressPreview))}
        {d1('store', 619, 513, false, () => edit(store))}
        {d1('recall', 1035, 513, false, () => edit(recall))}
        {d1('dec', 760, 513, false, () => edit((d) => pressStep(d, -1)))}
        {d1('inc', 896, 513, false, () => edit((d) => pressStep(d, 1)))}
        {/* jog wheel */}
        {d1('jog', 619, 678, c.jog, () => edit((d) => { d.ctl.jog = !c.jog }))}
        {assigned('f1', deck(619, 786), c.f[0], lean(619))}
        {assigned('f2', deck(619, 872), c.f[1], lean(619))}
        {c.ext.map((a, i) => assigned(`e${i + 1}`, deck([619, 761, 912, 1055][i], 1183), a, lean([619, 761, 912, 1055][i])))}
        <Deck><JogWheel onTurn={jog} /></Deck>
      </g>
      {s.setup.locked && linked && <rect x={1580} width={520} height={1050} className="dm7-s-hitbox" data-wheel="" />}
    </g>
  )
}

/** The LCD of strips E / F: pan, name, id, level and a fader of its own, as on the photo. */
function StripLcd({ s, faders }: { s: Dm7State; faders: string[] }) {
  return (
    <g data-lcd="faders">
      <path d="M207 111H460L463 218H203Z" className="dm7-lcdframe" />
      <rect x={215} y={119} width={240} height={67} rx={3} className="dm7c-lcd" />
      <rect x={333} y={122} width={4} height={60} className="dm7-lcdhead" />
      {faders.map((t, k) => {
        const x = strip(s, t)
        const o = k * 120
        if (!x) return null
        const id = targetId(t)
        const pan = 'pan' in x ? (x as { pan: number }).pan : 0
        const f = potPos(x.fader)
        return (
          <g key={k}>
            <path d={`M${237 + o} 125.500H${311 + o}`} className="dm7c-lcdline" /><rect x={r1(Math.min(274, 274 + (pan / 63) * 36) + o - 1)} y={123.5} width={r1(Math.abs((pan / 63) * 36) + 2)} height={4} className="dm7-lcdhead" />
            <T x={274 + o} y={159} s={26} k={Math.min(1.1, 78 / (Math.max(4, (x.name || id).length) * 15.6))} c="dm7c-lcdname">{(x.name || id).slice(0, 8)}</T>
            <T x={232 + o} y={177} s={11} k={1.05} a="start" c="dm7c-lcdsmall">{id.replace(' ', '')}</T>
            <T x={314 + o} y={177} s={11} k={1.05} a="end" c="dm7c-lcdsmall">{x.fader <= OFF_DB ? '-∞' : x.fader.toFixed(2)}</T>
            <rect x={321 + o} y={123} width={8} height={57} className="dm7c-lcdline" /><rect x={321 + o} y={r1(180 - f * 57)} width={8} height={r1(f * 57)} className="dm7-lcdhead" />
          </g>
        )
      })}
      {faders.map((t, k) => <rect key={k} data-bar={`fader-${'ef'[k]}`} x={k ? 346 : 214} y={200} width={105} height={14} rx={3} fill={t ? targetColor(t) : '#c6c6c6'} className="dm7-lcdbar" />)}
      <rect x={215} y={119} width={240} height={67} rx={3} className="dm7-lcddim" />
    </g>
  )
}
const r1 = (n: number) => Math.round(n * 10) / 10

/** SCENE MEMORY display: the selected scene's number and title. */
function SceneLcd({ no, title }: { no: number; title: string }) {
  return (
    <g data-lcd="scene">
      <path d="M697 367H957L959 477H695Z" className="dm7-lcdframe" />
      <rect x={703} y={374} width={246} height={72} rx={3} className="dm7c-lcd" />
      <path d="M704 401.500H948" className="dm7c-lcdline" />
      <T x={776} y={388} s={15} k={1.1} c="dm7c-lcdsmall">{no ? `${no}.00` : '-.--'}</T>
      <T x={724} y={424} s={25} k={Math.min(1.1, 218 / (Math.max(1, title.length) * 15))} a="start" c="dm7c-lcdname">{title}</T>
      <rect x={706} y={460} width={107} height={13} rx={3} className="dm7c-baroff" /><rect x={841} y={460} width={107} height={13} rx={3} className="dm7c-baroff" />
      <rect x={703} y={374} width={246} height={72} rx={3} className="dm7-lcddim" />
    </g>
  )
}

/** The unit by itself. */
export function CtlFront({ label, state, edit, off = false }: { label: string; state: Dm7State; edit: Edit; off?: boolean }) {
  return (
    <svg className={`dm7-root${off ? ' dm7c-off' : ''}`} width={CTL_CANVAS.width} height={CTL_CANVAS.height} viewBox={`0 0 ${CTL_CANVAS.width} ${CTL_CANVAS.height}`} role="img" aria-label={`${label} · DM7 Control`}>
      <BodyDefs /><ControlDefs />
      <Control state={state} edit={edit} />
      {off && <rect width={CTL_CANVAS.width} height={CTL_CANVAS.height} className="dm7-s-hitbox" data-wheel="" />}
    </svg>
  )
}
