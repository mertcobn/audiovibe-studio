// SETUP (RM p.93-158), I/O DEVICE (p.169-200), RECORDER (p.201) and LIVE REC (p.207) inside the centre
// screen's window, and the PATCH Output Ch / Recording / Sub In tabs. 540 × 244 layout (parts.tsx).

import { useEffect, useState, useSyncExternalStore } from 'react'
import { useDm7Daw } from '../../daw'
import { outputLabel, rioOutJacks } from '../../model/patch'
import { DAW_AUTO_MODES, dawAll, dawKey, dawTime, shiftDaw, type DawAll, type DawKey } from '../../model/dawRemote'
import { MIXES, type Dm7State } from '../../model/state'
import { dm7Recorder, recPlay, recRecord, recStop } from '../../recorder'
import { Btn, Check, W, type Edit } from './parts'
import { Meter } from './Meter'
import { ST_L, ST_R } from '../../audio/protocol'
import { OUTPUT_PORTS } from './specs'

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

function Step({ id, x, y, label, value, arrows = false, onStep }: { id: string; x: number; y: number; label: string; value: string; arrows?: boolean; onStep: (n: number) => void }) {
  return (
    <g>
      <text x={x} y={y + 9} className="dm7-s-t5 is-left is-bold">{label}</text>
      <Btn id={`${id}-${arrows ? 'prev' : 'down'}`} x={x + 90} y={y} w={15} h={13} text={arrows ? '◀' : '-'} cls="t5" onClick={() => onStep(-1)} />
      <rect x={x + 107} y={y} width={70} height={13} className="dm7-s-field" />
      <text x={x + 142} y={y + 9.5} className="dm7-s-t5 is-bold">{value}</text>
      <Btn id={`${id}-${arrows ? 'next' : 'up'}`} x={x + 179} y={y} w={15} h={13} text={arrows ? '▶' : '+'} cls="t5" onClick={() => onStep(1)} />
    </g>
  )
}

function Switches({ prefix, labels, values, onTap, y = 70 }: { prefix: string; labels: string[]; values: boolean[]; onTap: (k: number) => void; y?: number }) {
  return (
    <g>
      {labels.map((l, k) => (
        <Check key={l} id={`${prefix}-${k + 1}`} x={8 + (k % 2) * 264} y={y + Math.floor(k / 2) * 18} w={258} h={15} text={l} on={values[k]} cls="t5" onClick={() => onTap(k)} />
      ))}
    </g>
  )
}

const GENERAL = ['Popup Appears When Pressing Knobs', 'Auto Channel Select', 'Confirmation for Store', 'Confirmation for Recall', 'Mute Safe Indicator', 'Fader Touch Sense', 'Name Display Large', 'Mix On Fader Follow']
const USER = ['Input Ch Operation', 'Output Ch Operation', 'Scene Store', 'Scene Recall', 'Patch Edit', 'Rack Edit', 'Setup Edit', 'Library Load']
const CONTROL = ['Fader Bank Link', 'Sends On Fader Follow', 'Touch And Turn Follows SEL', 'Cue Clear On Bank Change', 'Meter Peak Hold', 'Screen Saver']
const CLOCKS = ['INT 48k', 'INT 96k', 'DANTE']

function Now({ fmt, h24 }: { fmt: string; h24: boolean }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const p = (n: number) => String(n).padStart(2, '0')
  const date = fmt === 'YYYY/MM/DD' ? `${now.getFullYear()}/${p(now.getMonth() + 1)}/${p(now.getDate())}` : `${p(now.getDate())}/${p(now.getMonth() + 1)}/${now.getFullYear()}`
  const h = h24 ? now.getHours() : now.getHours() % 12 || 12
  return <text data-clock-date x={W / 2} y={100} className="dm7-s-clock">{`${date}  ${p(h)}:${p(now.getMinutes())}:${p(now.getSeconds())}${h24 ? '' : now.getHours() < 12 ? ' AM' : ' PM'}`}</text>
}

export function SetupPage({ s, edit }: { s: Dm7State; edit: Edit }) {
  const u = s.setup
  switch (s.ui.tab) {
    case 1:
      // USER SETUP: user level, then Preferences (the switches the GENERAL screen does not have, RM p.93)
      return (
        <g>
          <Switches prefix="setup-user" labels={USER} values={u.user} onTap={(k) => edit((d) => { d.setup.user[k] = !u.user[k] })} y={52} />
          <text x={8} y={134} className="dm7-s-t5 is-left is-bold">Preferences</text>
          <Switches prefix="setup-gen" labels={GENERAL} values={u.general} onTap={(k) => edit((d) => { d.setup.general[k] = !u.general[k] })} y={138} />
        </g>
      )
    case 2:
      return (
        <g>
          <text x={8} y={56} className="dm7-s-t4 is-left is-bold">MIX  VARI / FIXED</text>
          {u.fixed.map((f, k) => (
            <Check key={k} id={`bus-fixed-${k + 1}`} x={8 + (k % 24) * 21.8} y={60 + Math.floor(k / 24) * 24} w={20.8} h={21} text={`${k + 1} ${f ? 'FIX' : 'VARI'}`} on={f} cls="t2"
              onClick={() => edit((d) => { d.setup.fixed[k] = !f })} />
          ))}
          <text x={8} y={118} className="dm7-s-t4 is-left is-bold">STEREO PAIR</text>
          {u.pair.map((p, k) => (
            <Check key={k} id={`bus-pair-${k + 1}`} x={8 + k * 21.8} y={122} w={20.8} h={14} text={`${2 * k + 1}/${2 * k + 2}`} on={p} cls="t2"
              onClick={() => edit((d) => { d.setup.pair[k] = !p })} />
          ))}
          {/* STEREO B L/R PATH (Reference Manual, ST Mode and LCR Mode: STEREO B can be set to MONO) */}
          <text x={8} y={150} className="dm7-s-t4 is-left is-bold">STEREO B L/R PATH</text>
          <Check id="bus-stb-st" x={8} y={154} w={40} h={14} text="ST" on={!s.mono.monoSum} cls="t4" onClick={() => edit((d) => { d.mono.monoSum = false })} />
          <Check id="bus-stb-mono" x={52} y={154} w={40} h={14} text="MONO" on={s.mono.monoSum} cls="t4" onClick={() => edit((d) => { d.mono.monoSum = true })} />
        </g>
      )
    case 3:
      return (
        <g>
          <text x={8} y={58} className="dm7-s-t5 is-left is-bold">MASTER CLOCK SELECT</text>
          {CLOCKS.map((c, k) => (
            <Check key={c} id={`clock-${c}`} x={8 + k * 90} y={64} w={86} h={18} text={c} on={u.clock === c} cls="t5" onClick={() => edit((d) => { d.setup.clock = c })} />
          ))}
          <circle cx={14} cy={96} r={3.5} className="dm7-s-onbtn" />
          <text x={22} y={98} className="dm7-s-t4 is-left">{`LOCK  ${u.clock === 'INT 96k' ? '96kHz' : '48kHz'}`}</text>
        </g>
      )
    case 4:
      return (
        <g>
          <Step id="midi-ch" x={8} y={54} label="MIDI Ch" value={`${u.midiCh}`} onStep={(n) => edit((d) => { d.setup.midiCh = clamp(u.midiCh + n, 1, 16) })} />
          <Check id="midi-pc" x={8} y={74} w={120} h={14} text="Program Change" on={u.midiPc} cls="t5" onClick={() => edit((d) => { d.setup.midiPc = !u.midiPc })} />
          <Check id="midi-cc" x={134} y={74} w={120} h={14} text="Control Change" on={u.midiCc} cls="t5" onClick={() => edit((d) => { d.setup.midiCc = !u.midiCc })} />
        </g>
      )
    case 5:
      return (
        <g>
          <Now fmt={u.dateFmt} h24={u.h24} />
          {['YYYY/MM/DD', 'DD/MM/YYYY'].map((f, k) => (
            <Check key={f} id={`date-${k + 1}`} x={8 + k * 90} y={120} w={86} h={15} text={f} on={u.dateFmt === f} cls="t5" onClick={() => edit((d) => { d.setup.dateFmt = f })} />
          ))}
          <Check id="date-24h" x={190} y={120} w={60} h={15} text="24 Hour" on={u.h24} cls="t5" onClick={() => edit((d) => { d.setup.h24 = !u.h24 })} />
        </g>
      )
    case 6: {
      const parts = u.ip.split('.').map(Number)
      return (
        <g>
          <Check id="net-dhcp" x={8} y={52} w={60} h={14} text="DHCP" on={u.dhcp} cls="t5" onClick={() => edit((d) => { d.setup.dhcp = !u.dhcp })} />
          <Step id="net-ip" x={8} y={74} label="IP ADDRESS" value={u.ip} onStep={(n) => edit((d) => { d.setup.ip = [...parts.slice(0, 3), clamp((parts[3] || 0) + n, 1, 254)].join('.') })} />
          <text x={8} y={104} className="dm7-s-t5 is-left">SUBNET MASK  255.255.255.0</text>
          <text x={8} y={116} className="dm7-s-t5 is-left">GATEWAY  {`${parts.slice(0, 3).join('.')}.1`}</text>
        </g>
      )
    }
    case 7:
      return <text x={W / 2} y={110} className="dm7-s-t7">PY SLOT: Empty</text>
    case 8:
      return <Switches prefix="setup-ctl" labels={CONTROL} values={u.control} onTap={(k) => edit((d) => { d.setup.control[k] = !u.control[k] })} y={52} />
    default: {
      // GENERAL (RM p.93): versions and License, Delay Compensation, +48V Active, Name Language, Console Lock, Fan,
      // Contrast / Brightness / Color. Screen brightness here is the one the site models (1-4).
      const box = (x: number, y: number, w: number, h: number) => <rect x={x} y={y} width={w} height={h} rx={1.5} className="dm7-s-group" />
      const val = (x: number, t: string, v: string, id?: string) => (
        <g key={t}>
          <rect x={x} y={211} width={30} height={17} rx={0.8} className="dm7-s-black" />
          <text x={x + 15} y={216.5} className="dm7-s-t4 is-bold">{t}</text>
          <text x={x + 15} y={224} className="dm7-s-t6 is-bold">{v}</text>
          <rect x={x + 2} y={226} width={26 * (id ? u.brightness / 4 : 1)} height={1} className="dm7-s-white" />
        </g>
      )
      return (
        <g>
          {box(41, 47, 50, 42)}
          <Btn id="setup-actor" x={44} y={50} w={44} h={36} text="Actor" cls="t5" />
          <rect x={150} y={51} width={178} height={32} rx={1} className="dm7-s-black" />
          {['Main:', 'Dante:', 'PY:'].map((t, k) => <text key={t} x={198} y={60 + k * 9} className="dm7-s-t5 is-bold is-end">{t}</text>)}
          <Btn id="setup-license" x={418} y={54} w={36} h={14} text="License" cls="t4" />
          {box(41, 92, 50, 42)}
          <Btn id="setup-delaycomp" x={44} y={95} w={44} h={36} text="Delay Compensation" cls="t3" />
          {box(150, 92, 178, 34)}
          <text x={239} y={101} className="dm7-s-t5 is-bold">+48V Active</text>
          <Btn id="setup-48-off" x={162} y={106} w={60} h={15} text="OFF" cls="t5" />
          <Check id="setup-48-on" x={224} y={106} w={60} h={15} text="ON" cls="t5" on onClick={() => {}} />
          {box(413, 92, 50, 40)}
          <text x={438} y={101} className="dm7-s-t5 is-bold">Name</text>
          <text x={438} y={107} className="dm7-s-t5 is-bold">Language</text>
          <Btn id="setup-lang" x={418} y={112} w={40} h={14} text="English" cls="t4" />
          {box(41, 137, 50, 42)}
          <Btn id="setup-lock" x={44} y={140} w={44} h={36} text="Console Lock" cls="t4" />
          {box(413, 137, 50, 34)}
          <text x={438} y={146} className="dm7-s-t5 is-bold">Fan</text>
          <Btn id="setup-fan" x={418} y={151} w={40} h={14} text="LOW" cls="t4" />
          {box(41, 186, 452, 46)}
          <text x={66} y={195} className="dm7-s-t5 is-bold">Contrast</text>
          <text x={258} y={195} className="dm7-s-t5 is-bold">Brightness</text>
          <text x={443} y={195} className="dm7-s-t5 is-bold">Color</text>
          {val(51, 'Mini LCD', '10')}
          {[['Mini LCD', '15'], ['Color Bar', '15'], ['Panel', '15']].map(([t, v], k) => val(103 + k * 40, t, v))}
          {val(223, 'Screen', `${u.brightness}`, 'screen')}
          {val(263, 'Light', '15')}
          {val(331, 'Light', '10')}
          <Btn id="setup-bright-down" x={223} y={199} w={14} h={10} text="-" cls="t5" onClick={() => edit((d) => { d.setup.brightness = clamp(u.brightness - 1, 1, 4) })} />
          <Btn id="setup-bright-up" x={239} y={199} w={14} h={10} text="+" cls="t5" onClick={() => edit((d) => { d.setup.brightness = clamp(u.brightness + 1, 1, 4) })} />
          <Check id="setup-bank-a" x={423} y={200} w={30} h={13} text="Bank A" cls="t4" on onClick={() => {}} />
          <Btn id="setup-bank-b" x={423} y={215} w={30} h={13} text="Bank B" cls="t4" />
        </g>
      )
    }
  }
}

export function IoDevicePage({ s, units, edit }: { s: Dm7State; units: readonly number[]; edit: Edit }) {
  // DANTE SETUP: Control ID and Secondary Port wait for Apply; Cancel puts back what the console has
  const [pend, setPend] = useState<{ consoleId: number; secondary: string } | null>(null)
  const dn = { ...s.dante, ...pend }
  const ha = (prefix: string, chs: number[], y: number) => chs.map((ch, k) => {
    const c = s.channels[ch]
    return (
      <g key={k} data-screen-btn={`${prefix}-${k + 1}`} role="button" className="dm7-s-hit" onClick={() => edit((d) => { d.ui.selected = ch; d.ui.selOut = ''; d.ui.tt = 'gain' })}>
        <rect x={8 + (k % 16) * 32.5} y={y + Math.floor(k / 16) * 26} width={31} height={24} rx={1} className={s.ui.selected === ch && s.ui.tt === 'gain' ? 'dm7-s-field is-tt' : 'dm7-s-field'} />
        <text x={23.5 + (k % 16) * 32.5} y={y + 7 + Math.floor(k / 16) * 26} className="dm7-s-t3">{`${k + 1}`}</text>
        <text x={23.5 + (k % 16) * 32.5} y={y + 15 + Math.floor(k / 16) * 26} className="dm7-s-t5 is-bold">{c.gain}</text>
        <rect x={10 + (k % 16) * 32.5} y={y + 18 + Math.floor(k / 16) * 26} width={27} height={4} className={c.phantom ? 'dm7-s-lit48' : 'dm7-s-empty'} />
      </g>
    )
  })
  switch (s.ui.tab) {
    case 1:
      return (
        <g>
          {units.length === 0 && <text x={W / 2} y={110} className="dm7-s-t6">No Device</text>}
          {units.slice(0, 2).map((u, j) => (
            <g key={u}>
              <text x={8} y={56 + j * 90} className="dm7-s-t5 is-left is-bold">{`Rio3224-D2  UNIT ID ${u}`}</text>
              {ha(`io-rio${u}`, Array.from({ length: 32 }, (_, k) => (u - 1) * 32 + k).filter((c) => c < 120), 60 + j * 90)}
            </g>
          ))}
        </g>
      )
    case 2:
      return (
        <g>
          <text x={8} y={56} className="dm7-s-t5 is-left is-bold">DM7  OMNI IN</text>
          {ha('io-ha', Array.from({ length: 32 }, (_, k) => k), 60)}
        </g>
      )
    case 3: {
      const rows = units.slice(0, 4).flatMap((u) => Array.from({ length: 8 }, (_, k) => [`DANTE ${(u - 1) * 32 + k * 4 + 1}-${(u - 1) * 32 + k * 4 + 4}`, `Y${u}  IN ${k * 4 + 1}-${k * 4 + 4}`]))
      const outs = rioOutJacks(units).slice(0, 8)
      return (
        <g>
          <text x={8} y={56} className="dm7-s-t5 is-left is-bold">INPUT</text>
          {rows.length === 0 && <text x={8} y={70} className="dm7-s-t5 is-left">----</text>}
          {rows.slice(0, 16).map(([a, b], k) => (
            <text key={a} x={8 + Math.floor(k / 8) * 130} y={68 + (k % 8) * 11} className="dm7-s-t4 is-left">{`${a}  ←  ${b}`}</text>
          ))}
          <text x={280} y={56} className="dm7-s-t5 is-left is-bold">OUTPUT</text>
          {outs.map((o, k) => <text key={o.jack} x={280} y={68 + k * 11} className="dm7-s-t4 is-left">{`${o.jack}  ←  ${outputLabel(s.patch.outputs[o.port])}`}</text>)}
        </g>
      )
    }
    default: {
      // DANTE SETUP › Setup (RM p.169)
      const grp = (x: number, y: number, w: number, h: number) => <rect x={x} y={y} width={w} height={h} rx={1.5} className="dm7-s-group" />
      const blk = (x: number, y: number, w: number, t: string) => (
        <g key={t + x}>
          <rect x={x} y={y} width={w} height={8} className="dm7-s-black" />
          <text x={x + w / 2} y={y + 6} className="dm7-s-t3 is-bold">{t}</text>
        </g>
      )
      const led = (x: number, y: number, t: string) => (
        <g key={t}>
          <rect x={x} y={y - 3.4} width={6} height={3.4} className="dm7-s-empty" />
          <text x={x + 9} y={y} className="dm7-s-t4 is-bold is-left">{t}</text>
        </g>
      )
      const lat = [0.25, 0.5, 1, 2, 5]
      const table = [['0.25', 'one', 'Three devices'], ['0.5', 'three', 'Five devices'], ['1.0', 'eight', 'Ten devices'], ['2.0', 'eighteen', 'Twenty devices'], ['5.0', '', 'Safe value']]
      return (
        <g>
          {grp(146, 47, 222, 26)}
          <text x={257} y={53} className="dm7-s-t4 is-bold">DANTE Domain Manager</text>
          {[['State', 'Disconnected'], ['Local', 'Read Write'], ['Remote', 'Operator'], ['User', 'User Name']].map(([h, v], k) => (
            <g key={h}>
              <text x={175 + k * 55} y={59} className="dm7-s-t3 is-bold">{h}</text>
              {blk(151 + k * 55, 61, 49, v)}
            </g>
          ))}
          {grp(374, 54, 88, 18)}
          {led(378, 61, 'DANTE Device Locked')}
          {led(378, 68.5, 'AES67 Mode')}
          {grp(466, 54, 59, 18)}
          {['SYSTEM', 'SYNC'].map((t, k) => (
            <g key={t}>
              <text x={480 + k * 26} y={59.5} className="dm7-s-t3 is-bold">{t}</text>
              {[0, 1].map((j) => <circle key={j} cx={476 + k * 26 + j * 8} cy={66} r={1.8} className="dm7-s-empty" />)}
            </g>
          ))}
          {grp(80, 76, 381, 78)}
          {grp(90, 79, 228, 32)}
          <text x={204} y={87} className="dm7-s-t5 is-bold">DANTE Control ID</text>
          {['OFF', '#1', '#2', '#3', '#4'].map((t, k) => (
            <Check key={t} id={`dante-id-${k}`} x={93 + k * 44.5} y={91} w={43} h={16} text={t} cls="t5" on={dn.consoleId === k} onClick={() => setPend({ consoleId: k, secondary: dn.secondary })} />
          ))}
          {grp(322, 79, 128, 32)}
          <text x={386} y={87} className="dm7-s-t5 is-bold">Secondary Port</text>
          {['DAISY CHAIN', 'REDUNDANT'].map((m, k) => (
            <Check key={m} id={`dante-sec-${k + 1}`} x={325 + k * 61} y={91} w={60} h={16} text={k ? 'Redundant' : 'Daisy Chain'} on={dn.secondary === m} cls="t5" onClick={() => setPend({ consoleId: dn.consoleId, secondary: m })} />
          ))}
          <Btn id="dante-cancel" x={210} y={130} w={44} h={15} text="Cancel" cls="t5" on={!!pend} onClick={() => setPend(null)} />
          <Btn id="dante-apply" x={270} y={130} w={44} h={15} text="Apply" cls="t5" on={!!pend} onClick={() => { if (pend) edit((d) => { Object.assign(d.dante, pend) }); setPend(null) }} />
          {grp(80, 157, 381, 84)}
          {grp(90, 160, 128, 34)}
          <text x={154} y={168} className="dm7-s-t5 is-bold">DANTE Patch By</text>
          <Check id="dante-by-console" x={93} y={172} w={61} h={18} text="This Console" cls="t4" on onClick={() => {}} />
          <Btn x={155} y={172} w={61} h={18} text="DANTE Controller" cls="t3" />
          {grp(222, 160, 70, 34)}
          <text x={257} y={168} className="dm7-s-t5 is-bold">Bit</text>
          {[24, 32].map((b, k) => (
            <Check key={b} id={`dante-bits-${b}`} x={226 + k * 32} y={172} w={30} h={18} text={`${b}`} on={dn.bits === b} cls="t5" onClick={() => edit((d) => { d.dante.bits = b })} />
          ))}
          {grp(296, 160, 154, 34)}
          <text x={350} y={168} className="dm7-s-t5 is-bold">Latency (ms)</text>
          <rect x={390} y={163} width={40} height={7} rx={1} className="dm7-s-black" />
          <text x={410} y={168.5} className="dm7-s-t4 is-bold">{`${dn.latency.toFixed(2)} ms`}</text>
          {lat.map((v, k) => (
            <Check key={v} id={`dante-lat-${k + 1}`} x={299 + k * 30} y={172} w={29} h={18} text={v === 1 || v === 2 || v === 5 ? v.toFixed(1) : `${v}`} on={dn.latency === v} cls="t5"
              onClick={() => edit((d) => { d.dante.latency = v })} />
          ))}
          {grp(90, 197, 102, 20)}
          <text x={94} y={205} className="dm7-s-t4 is-bold is-left">Preferred</text>
          <text x={94} y={211} className="dm7-s-t4 is-bold is-left">Leader</text>
          <Check id="dante-leader" x={150} y={199} w={38} h={16} text="ON" cls="t5" on onClick={() => {}} />
          {grp(90, 219, 102, 20)}
          <text x={94} y={227} className="dm7-s-t4 is-bold is-left">Sync to</text>
          <text x={94} y={233} className="dm7-s-t4 is-bold is-left">External</text>
          <Btn x={150} y={221} w={38} h={16} text="ON" cls="t5" />
          {[['Latency', 199, 32], ['Maximum Network Size', 232, 120], ['Daisy Chain w/o Switches', 353, 75]].map(([t, x, w]) => blk(x as number, 198, w as number, t as string))}
          {table.map(([l, n, dc], k) => (
            <g key={l}>
              <rect x={199} y={207 + k * 6.6} width={229} height={6} className="dm7-s-head" />
              <text x={202} y={211.6 + k * 6.6} className="dm7-s-t3 is-bold is-left">{`${l} ms`}</text>
              <text x={234} y={211.6 + k * 6.6} className="dm7-s-t3 is-bold is-left">{n ? `Gigabit network with ${n} switches` : 'Safe value'}</text>
              <text x={355} y={211.6 + k * 6.6} className="dm7-s-t3 is-bold is-left">{dc}</text>
            </g>
          ))}
        </g>
      )
    }
  }
}

/** RECORDER (RM p.201): Recorder Input L/R with meter and Gain on the left, the USB song list and transport in the
 * middle, Playback Out on the right. Takes live in the browser's memory (site rule), listed as songs. */
export function RecorderPage() {
  const r = useSyncExternalStore(dm7Recorder.subscribe, dm7Recorder.getState)
  const fmt = (t: number) => `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`
  const cur = r.playing >= 0 ? r.takes[r.playing] : undefined
  const side = (x: number, title: string, l: string, rr: string, pick: boolean) => (
    <g>
      <text x={x + 30} y={40} className="dm7-s-t5 is-bold">{title.split('|')[0]}</text>
      <text x={x + 30} y={46.5} className="dm7-s-t5 is-bold">{title.split('|')[1]}</text>
      {[l, rr].map((t, k) => (
        <g key={k}>
          <text x={x + 4} y={58 + k * 14} className="dm7-s-t4 is-bold">{k ? 'R' : 'L'}</text>
          <Btn x={x + 8} y={50 + k * 14} w={46} h={12} text={t} cls="t4" />
        </g>
      ))}
      <rect x={x + 14} y={80} width={34} height={80} rx={1} className="dm7-s-black" />
      <Meter x={x + 21} y={84} w={6} h={72} pick={(m) => (pick ? m.nodes[ST_L] : undefined)} />
      <Meter x={x + 35} y={84} w={6} h={72} pick={(m) => (pick ? m.nodes[ST_R] : undefined)} />
      <rect x={x + 12} y={164} width={38} height={17} rx={0.8} className="dm7-s-black" />
      <text x={x + 31} y={169.5} className="dm7-s-t4 is-bold">Gain</text>
      <text x={x + 31} y={177} className="dm7-s-t6 is-bold">0.0</text>
      <Btn x={x + 16} y={190} w={30} h={13} text="CUE A" cls="t4" />
    </g>
  )
  const cols: [string, number, number][] = [['⧗', 86, 16], ['No.', 103, 22], ['Song Title', 126, 170], ['Artist', 297, 90], ['Time', 388, 66]]
  return (
    <g>
      {side(14, 'Recorder|Input', 'ST A', 'ST A', true)}
      {side(462, 'Playback|Out', 'ch 1', 'ch 2', false)}
      <Check id="rec-usb1" x={86} y={34} w={22} h={12} text="USB 1" cls="t4" on onClick={() => {}} />
      <Btn x={110} y={34} w={22} h={12} text="USB 2" cls="t4" />
      <Btn x={135} y={34} w={20} h={12} text="↑" cls="t5" />
      <rect x={159} y={33} width={120} height={14} rx={0.8} className="dm7-s-black" />
      <text x={162} y={38.5} className="dm7-s-t3 is-bold is-left">Path</text>
      <text x={162} y={45} className="dm7-s-t4 is-bold is-left">/YPE/SONGS</text>
      <text x={330} y={39} className="dm7-s-t3 is-bold is-end">Volume Name</text>
      <text x={330} y={45.5} className="dm7-s-t3 is-bold is-end">Free Size</text>
      <text x={334} y={39} className="dm7-s-t3 is-bold is-left">Browser</text>
      {cols.map(([t, x, w]) => (
        <g key={t}>
          <rect x={x} y={50} width={w} height={11} className="dm7-s-head" />
          <text x={x + w / 2} y={57} className="dm7-s-t4 is-bold">{t}</text>
        </g>
      ))}
      {Array.from({ length: 7 }, (_, k) => {
        const t = r.takes[k]
        const on = r.playing === k
        return (
          <g key={k} data-screen-btn={t ? `rec-take-${k + 1}` : undefined} role={t ? 'button' : undefined} className="dm7-s-hit" onClick={t ? () => recPlay(k) : undefined}>
            {cols.map(([c, x, w]) => <rect key={c} x={x} y={62 + k * 12.5} width={w} height={12.5} className={on ? 'dm7-s-rowon' : 'dm7-s-lcell'} />)}
            {t && <text x={114} y={70.5 + k * 12.5} className="dm7-s-t5 is-bold">{k + 1}</text>}
            {t && <text x={130} y={70.5 + k * 12.5} className="dm7-s-t5 is-bold is-left">{t.name}</text>}
            {t && <text x={450} y={70.5 + k * 12.5} className="dm7-s-t5 is-bold is-end">{fmt(t.seconds)}</text>}
          </g>
        )
      })}
      <rect x={456} y={62} width={2.5} height={87.5} rx={1} className="dm7-s-scroll" />
      <Check id="rec-songtitle" x={86} y={153} w={28} h={12} text="Song Title" cls="t3" on onClick={() => {}} />
      <Btn x={116} y={153} w={28} h={12} text="File Name" cls="t3" />
      {['Make Dir', 'Move ▲', 'Move ▼', 'Delete'].map((t, k) => <Btn key={t} x={170 + k * 26} y={153} w={24} h={12} text={t} cls="t3" />)}
      <Btn x={380} y={153} w={34} h={12} text="Save List" cls="t3" />
      <Btn x={418} y={153} w={34} h={12} text="Reload" cls="t3" />
      <rect x={86} y={169} width={300} height={24} rx={0.8} className="dm7-s-black" />
      <text x={90} y={190} className="dm7-s-t4 is-bold is-left">00:00:00</text>
      <text x={382} y={190} className="dm7-s-t4 is-bold is-end">{cur ? fmt(cur.seconds) : '00:00:00'}</text>
      <text x={236} y={180} className="dm7-s-t5 is-bold">{r.mode === 'rec' ? 'RECORDING' : r.mode === 'play' ? (cur?.name ?? '') : ''}</text>
      <rect x={88} y={184} width={296} height={1} className="dm7-s-empty" />
      <Btn x={88} y={198} w={34} h={20} text="⏮" cls="t7" onClick={() => { if (r.playing > 0) recPlay(r.playing - 1) }} />
      <Btn id="rec-stop" x={124} y={198} w={34} h={20} text="■" cls="t7" onClick={() => void recStop()} />
      <Btn id="rec-play" x={160} y={198} w={34} h={20} text="▶❙❙" cls="t6" on={r.mode === 'play'} onClick={() => recPlay(r.playing >= 0 ? r.playing : r.takes.length - 1)} />
      <Btn x={196} y={198} w={34} h={20} text="⏭" cls="t7" onClick={() => { if (r.playing + 1 < r.takes.length) recPlay(r.playing + 1) }} />
      <Btn id="rec-rec" x={246} y={198} w={34} h={20} text="●" cls="t7" on={r.mode === 'rec'} onClick={recRecord} />
      <text x={325} y={202} className="dm7-s-t4 is-bold">Rec Format</text>
      <Btn x={300} y={205} w={50} h={14} text="WAV 48kHz" cls="t4" />
      <Check id="rec-single" x={392} y={176} w={26} h={14} text="Single" cls="t4" on onClick={() => {}} />
      <Btn x={392} y={198} w={26} h={14} text="⟲" cls="t6" />
    </g>
  )
}

export function LiveRecPage({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [arm, setArm] = useState<boolean[]>(() => Array.from({ length: 64 }, () => false))
  const daw = useDm7Daw()
  const on = daw.status === 'connected'
  const head = `${s.ui.tab === 1 ? 'DAW REMOTE' : 'LIVE REC'}  audiovibe Send: ${on ? `Connected  ${daw.tracks.length} tr` : 'Not Connected'}`
  return (
    <g>
      <text x={8} y={56} className="dm7-s-t5 is-left is-bold" data-daw>{head}</text>
      {s.ui.tab === 0 && arm.map((a, k) => (
        <Check key={k} id={`lr-arm-${k + 1}`} x={8 + (k % 16) * 32.5} y={64 + Math.floor(k / 16) * 18} w={31} h={15} text={`${k + 1} ${s.channels[k].name}`} on={a} cls="t3"
          onClick={() => setArm(arm.map((x, j) => (j === k ? !x : x)))} />
      ))}
      {s.ui.tab === 1 && <DawRemote s={s} edit={edit} names={daw.tracks} />}
      {s.ui.tab === 0 && <text x={8} y={146} className="dm7-s-t4 is-left is-bold">PLAYBACK</text>}
      {s.ui.tab === 0 && daw.tracks.slice(0, 40).map((t, k) => (
        <g key={k} data-daw-track={k + 1}>
          <rect x={8 + (k % 8) * 65} y={(s.ui.tab === 0 ? 150 : 76) + Math.floor(k / 8) * 17} width={63} height={15} className="dm7-s-field" />
          <text x={11 + (k % 8) * 65} y={(s.ui.tab === 0 ? 160 : 86) + Math.floor(k / 8) * 17} className="dm7-s-t3 is-left">{`${k + 1} ${t}`}</text>
        </g>
      ))}
    </g>
  )
}

/** REC&PLAY › DAW REMOTE (RM p.209-211): All buttons, automation mode, Trim, transport, position, bank/channel shift, 12 tracks. */
function DawRemote({ s, edit, names }: { s: Dm7State; edit: Edit; names: string[] }) {
  const r = s.daw
  const first = Math.max(0, s.ui.dawL)
  const all: [DawAll, string, boolean][] = [
    ['unmute', 'Unmute All', r.tracks.some((t) => t.mute)], ['unsolo', 'Deactivate All Solo', r.tracks.some((t) => t.solo)],
    ['rec', 'Rec Arm All', false], ['read', 'Auto Read All', r.tracks.some((t) => t.read)], ['write', 'Auto Write All', r.tracks.some((t) => t.write)],
  ]
  const keys: [DawKey, string, boolean][] = [
    ['start', '|◀◀', false], ['prev', '◀|', false], ['next', '|▶', false], ['end', '▶▶|', false], ['rew', '◀◀', false], ['ff', '▶▶', false],
    ['cycle', '⟲', r.cycle], ['stop', '■', false], ['play', '▶', r.play], ['rec', '●', r.rec],
  ]
  return (
    <g>
      {all.map(([k, t, lit], j) => <Btn key={k} id={`daw-all-${k}`} x={8 + j * 72} y={64} w={70} h={13} text={t} cls="t3" on={lit} onClick={() => edit((d) => dawAll(d, k))} />)}
      {DAW_AUTO_MODES.map((m, j) => <Check key={m} id={`daw-mode-${j}`} x={8 + j * 52} y={82} w={50} h={13} text={m} cls="t3" on={r.mode === m} onClick={() => edit((d) => { d.daw.mode = m })} />)}
      <Check id="daw-trim" x={166} y={82} w={34} h={13} text="Trim" cls="t3" on={r.trim} onClick={() => edit((d) => { d.daw.trim = !r.trim })} />
      <Check id="daw-scrub" x={204} y={82} w={40} h={13} text="Scrub" cls="t3" on={r.scrub} onClick={() => edit((d) => { d.daw.scrub = !r.scrub })} />
      <rect x={250} y={82} width={70} height={13} className="dm7-s-field" />
      <text x={285} y={92} className="dm7-s-t5 is-bold" data-daw-pos>{dawTime(r.pos)}</text>
      {keys.map(([k, t, lit], j) => <Btn key={k} id={`daw-key-${k}`} x={8 + j * 30} y={100} w={28} h={14} text={t} cls="t5" on={lit} onClick={() => edit((d) => dawKey(d, k))} />)}
      {([[-12, '◀◀'], [-1, '◀'], [1, '▶'], [12, '▶▶']] as const).map(([n, t], j) => (
        <Btn key={n} id={`daw-shift-${n}`} x={320 + j * 26} y={100} w={24} h={14} text={t} cls="t5" onClick={() => edit((d) => { if (d.ui.dawL < 0) d.ui.dawL = 0; shiftDaw(d, n) })} />
      ))}
      {r.tracks.slice(first, first + 12).map((t, k) => {
        const n = first + k
        const x = 8 + k * 43
        return (
          <g key={n} data-daw-track={n + 1}>
            <rect x={x} y={120} width={41} height={12} className="dm7-s-field" />
            <text x={x + 2} y={129} className="dm7-s-t3 is-left">{`${n + 1} ${names[n] ?? ''}`.slice(0, 9)}</text>
            <Check id={`daw-read-${n + 1}`} x={x} y={134} w={20} h={11} text="R" cls="t3" on={t.read} onClick={() => edit((d) => { d.daw.tracks[n].read = !t.read })} />
            <Check id={`daw-write-${n + 1}`} x={x + 21} y={134} w={20} h={11} text="W" cls="t3" on={t.write} onClick={() => edit((d) => { d.daw.tracks[n].write = !t.write })} />
            <Check id={`daw-rec-${n + 1}`} x={x} y={147} w={41} h={11} text="REC" cls="t3" on={t.rec} onClick={() => edit((d) => { d.daw.tracks[n].rec = !t.rec })} />
            <text x={x + 20} y={170} className="dm7-s-t4">{t.fader <= -138 ? '-∞' : t.fader.toFixed(1)}</text>
          </g>
        )
      })}
    </g>
  )
}

/** The ports an output channel plays on, as many as fit in its row (2), then how many more. */
export const portList = (ports: string[]): string => (ports.length ? ports.slice(0, 2).join(', ') + (ports.length > 2 ? ` +${ports.length - 2}` : '') : '----')

/** PATCH Output Ch: which ports each output channel plays on (from the Output Port patch). */
export function OutputChList({ s }: { s: Dm7State }) {
  const srcs = [...Array.from({ length: MIXES }, (_, k) => `mix${k + 1}`), 'stL', 'stR', 'stbL', 'stbR', ...Array.from({ length: 12 }, (_, k) => `mtx${k + 1}`)]
  return (
    <g>
      {srcs.slice(0, 48).map((src, k) => {
        const ports = s.patch.outputs.flatMap((o, j) => (o === src ? [OUTPUT_PORTS[j].replace('OMNI OUT ', 'OMNI ')] : []))
        return (
          <g key={src}>
            <rect x={6 + Math.floor(k / 16) * 176} y={48 + (k % 16) * 11.8} width={172} height={10.8} className="dm7-s-field" />
            <text x={9 + Math.floor(k / 16) * 176} y={56 + (k % 16) * 11.8} className="dm7-s-t4 is-left is-bold">{outputLabel(src)}</text>
            <text x={60 + Math.floor(k / 16) * 176} y={56 + (k % 16) * 11.8} className="dm7-s-t4 is-left">{portList(ports)}</text>
          </g>
        )
      })}
    </g>
  )
}
