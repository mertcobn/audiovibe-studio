// I/O DEVICE › DANTE SETUP › Device Mount (RM p.174-178), DANTE I/O DEVICE (p.179-180) with the HA window (p.191), DANTE PATCH
// (p.199-200). The rules: model/danteNet.ts. The lists hold the site's I/O racks only. 540 × 244 layout.

import { useState, useSyncExternalStore } from 'react'
import { dm7Live, identifyRio } from '../../live'
import {
  autoPatch, clearPatches, controllable, danteSource, DEV_PORTS, deviceStatus, editRioPort, hasOnly, mountDevice, offlineDevice, onlineDevice, onlyEditable, outSource, patchable, patchIn, patchOut, refresh, rioHa, rioPort, selectable,
  setRioHa, slotOf, SLOTS, sourceText, SUPPORTED, unitText, unmountAll, unmountDevice, keyOf, type DanteDevice, type Online,
} from '../../model/danteNet'
import { DANTE_INPUTS, DANTE_OUTS, outputLabel } from '../../model/patch'
import { DANTE_OUT0 } from '../../model/ports'
import type { Dm7State } from '../../model/state'
import { Ask, channelOn, channelText, Columns, COL_W, Lamp, PatchBox } from './IoParts'
import { HaCell, Xlr } from './ConsoleIo'
import { Btn, Check, Num, Sheet, Tabs, type Edit } from './parts'
import { setTab } from './specs'
import { kbdField, useTyped } from './touch'

type P = { s: Dm7State; edit: Edit }
const range = (n: number, from = 0) => Array.from({ length: n }, (_, k) => from + k)
export const useOnline = (): Online[] => useSyncExternalStore(dm7Live.subscribe, () => dm7Live.getState().online)
/** "Y001", or the label of a device without a UNIT ID. */
const idText = (x: DanteDevice) => (x.unit ? unitText(x.unit) : x.label)

// ---- DEVICE SELECT
type Page = 'none' | 'list' | 'supported' | 'dvs' | 'manual'
const PAGES: [Page, string, number, string][] = [['none', 'No Assign', 52, ''], ['list', 'Device List', 84, 'Online'], ['supported', 'Supported Device', 116, 'Offline'], ['dvs', 'DVS', 135, ''], ['manual', 'Manual', 154, '']]

function DeviceSelect({ s, edit, slot, onClose }: P & { slot: number; onClose: () => void }) {
  const online = useOnline()
  const now = s.dante.rack[slot]
  const [page, setPage] = useState<Page>(now.model === 'DVS' ? 'dvs' : now.model === 'MANUAL' ? 'manual' : now.model ? (online.some((o) => o.unit === now.unit) ? 'list' : 'supported') : 'none')
  const [unit, setUnit] = useState(now.unit || 0)
  const [model, setModel] = useState(SUPPORTED.some((m) => m.model === now.model) ? now.model : SUPPORTED[0].model)
  const [id, setId] = useState(now.unit || 1)
  const [named, setNamed] = useState({ label: now.unit ? '' : now.label, ins: now.unit ? 0 : now.ins, outs: now.unit ? 0 : now.outs })
  useTyped(s, (field, text) => {
    const n = Math.min(DEV_PORTS, parseInt(text) || 0)
    if (field === 'dev-label') setNamed({ ...named, label: text })
    else if (field === 'dev-ins') setNamed({ ...named, ins: n })
    else if (field === 'dev-outs') setNamed({ ...named, outs: n })
  })
  const picked = online.find((o) => o.unit === unit)
  const ok = page === 'none' || (page === 'list' ? !!picked && selectable(s, slot, unit) : page === 'supported' ? selectable(s, slot, id) : named.label !== '')
  const apply = () => {
    if (!ok) return
    edit((d) => {
      if (page === 'none') unmountDevice(d, slot)
      else if (page === 'list') mountDevice(d, slot, onlineDevice(picked!))
      else if (page === 'supported') mountDevice(d, slot, offlineDevice(model, id))
      else mountDevice(d, slot, { model: page === 'dvs' ? 'DVS' : 'MANUAL', unit: 0, ...named })
    })
    onClose()
  }
  const title = { none: '', list: 'Assign Device to a Device Label', supported: 'Assign Device type and UNIT ID', dvs: 'Input the Device Label and assign the number of Dante Inputs and Outputs', manual: 'Input the Device Label and assign the number of Dante Inputs and Outputs' }[page]
  const spec = SUPPORTED.find((m) => m.model === model)!
  return (
    <Sheet id="dsel" title={`DEVICE SELECT #${slot + 1}`} onClose={onClose}>
      <rect x={10} y={47} width={72} height={130} rx={1.5} className="dm7-s-group" />
      {PAGES.map(([p, t, y, over]) => (
        <g key={p}>
          {over && <text x={46} y={y - 4} className="dm7-s-t3 is-bold">{over}</text>}
          <Check id={`dsel-${p}`} x={14} y={y} w={64} h={16} text={t} cls="t4" on={page === p} onClick={() => setPage(p)} />
        </g>
      ))}
      {title && <rect x={92} y={35} width={360} height={12} rx={1} className="dm7-s-black" />}
      {title && <text x={272} y={43.3} className="dm7-s-t4 is-bold">{title}</text>}
      {page === 'list' && (
        <g>
          <rect x={92} y={51} width={360} height={154} className="dm7-s-black" />
          {[['ID', 94, 50], ['Name', 145, 185], ['Model', 331, 72], ['Rack No.', 404, 46]].map(([t, x, w]) => (
            <g key={t}>
              <rect x={x as number} y={53} width={w as number} height={13} className="dm7-s-head" />
              <text x={(x as number) + 4} y={62} className="dm7-s-t4 is-bold is-left">{t}</text>
            </g>
          ))}
          {online.slice(0, 9).map((o, k) => {
            const at = slotOf(s, o.unit)
            const y = 68 + k * 15
            return (
              <g key={o.unit} data-screen-btn={`dsel-row-${o.unit}`} role="button" className="dm7-s-hit" onClick={() => setUnit(o.unit)}>
                <rect x={94} y={y} width={356} height={14} className={unit === o.unit ? 'dm7-s-rowsel' : 'dm7-s-field'} />
                <text x={98} y={y + 9.5} className="dm7-s-t4 is-left">{unitText(o.unit)}</text>
                <text x={149} y={y + 9.5} className="dm7-s-t4 is-left">{onlineDevice(o).label}</text>
                <text x={335} y={y + 9.5} className="dm7-s-t4 is-left is-known">{o.model}</text>
                <text x={408} y={y + 9.5} className="dm7-s-t4 is-left">{at < 0 ? '' : `#${at + 1}`}</text>
              </g>
            )
          })}
          <Btn id="dsel-identify" x={462} y={118} w={64} h={18} text="Device Identify" cls="t3" onClick={() => { if (picked) identifyRio(picked.unit) }} />
        </g>
      )}
      {page === 'supported' && (
        <g>
          <rect x={92} y={51} width={360} height={154} rx={1} className="dm7-s-group" />
          <rect x={98} y={56} width={140} height={13} className="dm7-s-head" />
          <text x={104} y={65} className="dm7-s-t4 is-bold is-left">Device Type</text>
          {SUPPORTED.map((m, k) => (
            <g key={m.model} data-screen-btn={`dsel-type-${m.model}`} role="button" className="dm7-s-hit" onClick={() => setModel(m.model)}>
              <rect x={98} y={71 + k * 16} width={140} height={15} className={model === m.model ? 'dm7-s-rowsel' : 'dm7-s-field'} />
              <text x={104} y={81 + k * 16} className="dm7-s-t4 is-bold is-left">{m.model}</text>
            </g>
          ))}
          <rect x={256} y={56} width={186} height={76} className="dm7-s-black" />
          <RioFace x={262} y={60} w={174} h={48} />
          <text x={262} y={124} className="dm7-s-t5 is-bold is-left">{model}</text>
          <text x={438} y={117} className="dm7-s-t3 is-bold is-end">{`[${spec.ins}IN/${spec.outs}OUT]`}</text>
          <rect x={400} y={120} width={38} height={9} rx={1} className="dm7-s-green" />
          <text x={419} y={126.5} className="dm7-s-t3 is-bold is-dark">REMOTE</text>
          <Btn id="dsel-unit-down" x={360} y={172} w={18} h={22} text="-" cls="t6" onClick={() => setId(Math.max(1, id - 1))} />
          <rect x={380} y={172} width={42} height={22} rx={1} className="dm7-s-black" />
          <text x={401} y={179.5} className="dm7-s-t3 is-bold">UNIT ID</text>
          <text x={401} y={190} className="dm7-s-t6 is-bold">{unitText(id)}</text>
          <Btn id="dsel-unit-up" x={424} y={172} w={18} h={22} text="+" cls="t6" onClick={() => setId(Math.min(127, id + 1))} />
        </g>
      )}
      {(page === 'dvs' || page === 'manual') && (
        <g>
          <rect x={92} y={51} width={360} height={154} rx={1} className="dm7-s-group" />
          {([['Device Label:', 'dsel-label', 'dev-label', 32, 102, 230, named.label], ['Input', 'dsel-ins', 'dev-ins', 2, 346, 46, named.ins ? `${named.ins}` : ''], ['Output', 'dsel-outs', 'dev-outs', 2, 396, 46, named.outs ? `${named.outs}` : '']] as const).map(([t, bid, field, max, x, w, v]) => (
            <g key={bid} data-screen-btn={bid} role="button" className="dm7-s-hit" onClick={() => edit((d) => kbdField(d, field, max, t.replace(':', ''), v))}>
              <text x={x + 2} y={68} className="dm7-s-t4 is-bold is-left">{t}</text>
              <rect x={x} y={72} width={w} height={20} className="dm7-s-black" />
              <text x={x + w / 2} y={85} className="dm7-s-t5 is-bold">{v}</text>
            </g>
          ))}
        </g>
      )}
      <Btn id="dsel-cancel" x={204} y={214} w={62} h={17} text="Cancel" cls="t5" onClick={onClose} />
      <g data-screen-btn="dsel-ok" role="button" className="dm7-s-hit" onClick={apply}>
        <rect x={274} y={214} width={62} height={17} rx={1} className="dm7-s-btn" />
        <text x={305} y={224.5} className={`dm7-s-t5${ok ? '' : ' is-gray'}`}>OK</text>
      </g>
    </Sheet>
  )
}

/** A Rio3224 in small: 32 inputs, 16 outputs and 4 AES/EBU. */
function RioFace({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const [cx, cy] = [w / 15, h / 4]
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} className="dm7-s-head" />
      {range(4).flatMap((r) => range(8).map((k) => <circle key={`i${r}-${k}`} cx={x + (k + 0.9) * cx} cy={y + (r + 0.5) * cy} r={Math.min(cx, cy) * 0.36} className="dm7-s-black" />))}
      {range(2).flatMap((r) => range(8).map((k) => <circle key={`o${r}-${k}`} cx={x + (k * 0.72 + 9.3) * cx} cy={y + (r + 2.5) * cy} r={Math.min(cx, cy) * 0.28} className="dm7-s-black" />))}
      {range(4).map((k) => <circle key={k} cx={x + (k * 0.72 + 9.3) * cx} cy={y + 1.5 * cy} r={Math.min(cx, cy) * 0.28} className="dm7-s-black" />)}
    </g>
  )
}
/** The status of a device that is out of reach. */
function Status({ text, x, y, w }: { text: string; x: number; y: number; w: number }) {
  if (!text) return null
  return (
    <g>
      <rect x={x} y={y} width={w} height={6.5} rx={0.8} className="dm7-s-yellow" />
      <text x={x + w / 2} y={y + 5} className="dm7-s-t2 is-bold is-dark">{text}</text>
    </g>
  )
}

export function DeviceMount({ s, edit }: P) {
  const online = useOnline()
  const [at, setAt] = useState(-1)
  const [ask, setAsk] = useState(false)
  if (at >= 0) return <DeviceSelect key={at} s={s} edit={edit} slot={at} onClose={() => setAt(-1)} />
  return (
    <g>
      <Btn id="mount-refresh" x={430} y={48} w={46} h={14} text="Refresh" cls="t4" onClick={() => edit((d) => refresh(d, online))} />
      <Btn id="mount-clear" x={480} y={48} w={46} h={14} text="Clear All" cls="t4" onClick={() => setAsk(true)} />
      <rect x={6} y={65} width={528} height={177} rx={1.5} className="dm7-s-group" />
      {s.dante.rack.map((x, k) => {
        const [px, y] = [24 + Math.floor(k / 8) * 176, 67.5 + (k % 8) * 21.7]
        return (
          <g key={k}>
            <text x={px - 3} y={y + 10} className="dm7-s-t3 is-bold is-end">{`#${k + 1}`}</text>
            <g data-screen-btn={`mount-${k + 1}`} role="button" className="dm7-s-hit" onClick={() => setAt(k)}>
              <rect x={px} y={y} width={116} height={20} className="dm7-s-black" />
              {x.unit > 0 && <RioFace x={px + 2} y={y + 2} w={28} h={8} />}
              {x.model && <text x={px + 33} y={y + 8} className="dm7-s-t3 is-bold is-left">{idText(x).slice(0, 26)}</text>}
              {x.model && <text x={px + 33} y={y + 16.5} className="dm7-s-t3 is-bold is-left">{x.model}</text>}
              {x.model && <text x={px + 114} y={y + 16.5} className="dm7-s-t2 is-end">{`[${x.ins}IN/${x.outs}OUT]`}</text>}
            </g>
            {x.unit > 0 && <Status text={deviceStatus(s, x, online)} x={px + 2} y={y + 11.5} w={28} />}
            {x.unit > 0 && (
              <g data-screen-btn={`mount-recall-${k + 1}`} role="button" className="dm7-s-hit" onClick={() => edit((d) => { d.dante.rack[k].recall = !x.recall })}>
                <rect x={px + 119} y={y} width={30} height={20} rx={1} className={x.recall ? 'dm7-s-btnon' : 'dm7-s-btn'} />
                {['With', 'Recall'].map((t, j) => <text key={t} x={px + 134} y={y + 8.5 + j * 6} className={`dm7-s-t3 is-bold${x.recall ? ' is-dark' : ''}`}>{t}</text>)}
              </g>
            )}
          </g>
        )
      })}
      <Ask id="mount-ask" text={ask ? 'Unmount all devices?' : ''} onOk={() => edit(unmountAll)} onClose={() => setAsk(false)} />
    </g>
  )
}

// ---- DANTE I/O DEVICE
/** I/O DEVICE: HA (RM p.191). */
function HaWindow({ s, edit, slot, page, setPage, onClose }: P & { slot: number; page: number; setPage: (k: number) => void; onClose: () => void }) {
  const x0 = s.dante.rack[slot]
  const on = (fn: () => void) => () => { if (s.dante.consoleId) fn() }
  return (
    <Sheet id="rha" title={`I/O DEVICE #${slot + 1}`} onClose={onClose}>
      <rect x={6} y={20.5} width={120} height={9} rx={1} className="dm7-s-black" />
      <text x={12} y={27.4} className="dm7-s-t4 is-bold is-left">{`${unitText(x0.unit)}  ${x0.model}`}</text>
      <Tabs tabs={range(4).map((k) => `Input ${k * 8 + 1}-${k * 8 + 8}`)} at={range(4).map((k) => [64 + k * 62, 58])} tab={page} onTab={setPage} />
      <Columns ports={range(8, page * 8 + 1)} draw={(n, x) => {
        const key = `Y${x0.unit}.${n}`
        const h = rioHa(s, key)
        const p = rioPort(s, key)
        const [small, name] = channelText(s, h.channel)
        return (
          <g>
            <PatchBox x={x} small={small} name={name} />
            <Lamp id={`rha-48-${n}`} x={x} y={100} w={COL_W} h={15} text="+48V" on={h.phantom} lit="lit48" onClick={on(() => edit((d) => setRioHa(d, key, { phantom: !h.phantom })))} />
            <Num s={s} edit={edit} id={`rha-gain-${n}`} tt={`io:rgain:${key}`} x={x} y={119} w={COL_W} h={20} title="A.Gain" value={`${h.gain}`} bar={(h.gain + 6) / 72} />
            {h.channel >= 0 && <Lamp id={`rha-gc-${n}`} x={x} y={143} w={COL_W} h={15} text="GC" on={h.gc} lit="cyan" onClick={on(() => edit((d) => { setRioHa(d, key, { gc: !h.gc }); d.channels[h.channel].gcRef = h.gain }))} />}
            <Lamp id={`rha-hpf-${n}`} x={x} y={188} w={COL_W} h={15} text="HPF" on={p.on} onClick={on(() => edit((d) => editRioPort(d, key, { on: !p.on })))} />
            <Num s={s} edit={edit} id={`rha-freq-${n}`} tt={`io:rfreq:${key}`} x={x} y={207} w={COL_W} h={20} title="Freq" value={p.freq.toFixed(1)} bar={Math.log(p.freq / 20) / Math.log(30)} />
          </g>
        )
      }} />
    </Sheet>
  )
}

export function DanteIoDevice({ s, edit, slot, setSlot }: P & { slot: number; setSlot: (k: number) => void }) {
  const online = useOnline()
  const [win, setWin] = useState<'' | 'select' | 'ha'>('')
  const [page, setPage] = useState(0)
  const x = s.dante.rack[slot]
  if (win === 'select') return <DeviceSelect s={s} edit={edit} slot={slot} onClose={() => setWin('')} />
  if (win === 'ha' && x.unit) return <HaWindow s={s} edit={edit} slot={slot} page={page} setPage={setPage} onClose={() => setWin('')} />
  const live = x.model !== '' && controllable(s, x, online)
  const toPatch = () => edit((d) => setTab(d, 3))
  const outTile = (id: string, y: number, h: number, body: React.ReactNode) => (
    <g data-screen-btn={id} role="button" className="dm7-s-hit" onClick={toPatch}>
      <rect x={278} y={y} width={176} height={h} className="dm7-s-field" />
      {body}
    </g>
  )
  const out = (no: number) => { const n = outSource(s, slot, no); return n ? outputLabel(s.patch.outputs[DANTE_OUT0 + n - 1]).replace('MATRIX ', 'MT').replace('MIX ', 'MX').replace('STEREO ', 'ST').replace('----', '---') : '---' }
  return (
    <g>
      <g data-screen-btn="dio-select" role="button" className="dm7-s-hit" onClick={() => setWin('select')}>
        <rect x={8} y={49} width={262} height={25} className="dm7-s-black" />
        <text x={12} y={57} className="dm7-s-t4 is-bold is-left">{x.model ? idText(x) : ''}</text>
        {x.unit > 0 && <RioFace x={12} y={60} w={32} h={11} />}
        <text x={50} y={69} className="dm7-s-t6 is-bold is-left">{`#${slot + 1}`}</text>
        <text x={76} y={62} className="dm7-s-t5 is-bold is-left">{x.model}</text>
        {x.unit > 0 && x.recall && <text x={76} y={70} className="dm7-s-t4 is-bold is-left">w/ Recall</text>}
      </g>
      <rect x={8} y={76} width={262} height={165} rx={1.5} className="dm7-s-group" />
      {range(SLOTS).map((k) => {
        const d = s.dante.rack[k]
        const [px, y] = [12 + Math.floor(k / 6) * 64.5, 79 + (k % 6) * 27]
        return (
          <g key={k} data-screen-btn={`dio-${k + 1}`} role="button" className="dm7-s-hit" onClick={() => setSlot(k)}>
            <rect x={px} y={y} width={61} height={17} rx={1} className={slot === k ? 'dm7-s-btnon' : 'dm7-s-btn'} />
            <text x={px + 3} y={y + 6.5} className={`dm7-s-t3 is-bold is-left${slot === k ? ' is-dark' : ''}`}>{`#${k + 1}`}</text>
            <text x={px + 3} y={y + 14} className={`dm7-s-t3 is-bold is-left${slot === k ? ' is-dark' : ''}`}>{d.model}</text>
            {d.unit > 0 && <Status text={deviceStatus(s, d, online)} x={px} y={y + 18} w={61} />}
          </g>
        )
      })}
      <rect x={274} y={49} width={260} height={192} rx={1.5} className="dm7-s-group" />
      {x.unit > 0 && range(4).map((r) => (
        <g key={r} data-screen-btn={`dio-ha-${r + 1}`} role="button" className="dm7-s-hit" onClick={() => { setPage(r); setWin('ha') }}>
          <rect x={278} y={51 + r * 26} width={176} height={25} className="dm7-s-field" />
          {range(8).map((k) => { const key = `Y${x.unit}.${r * 8 + k + 1}`; const h = rioHa(s, key); return <HaCell key={k} x={280 + k * 21.8} y={52.3 + r * 26} w={20} phantom={h.phantom} gain={h.gain} hpf={rioPort(s, key).on} /> })}
        </g>
      ))}
      {x.unit > 0 && (
        <g>
          {outTile('dio-out-aes', 156, 27, range(4).map((k) => <Xlr key={k} x={300 + k * 44} y={170} no={`AES${k * 2 + 1}/${k * 2 + 2}`} text={`${out(17 + k * 2)} ${out(18 + k * 2)}`} />))}
          {[0, 1].map((r) => <g key={r}>{outTile(`dio-out-${r + 1}`, 184 + r * 28, 27, range(8).map((k) => <Xlr key={k} x={289 + k * 22} y={198 + r * 28} no={`${r * 8 + k + 1}`} text={out(r * 8 + k + 1)} />))}</g>)}
        </g>
      )}
      {x.unit > 0 && (
        <g>
          {live && <circle cx={494} cy={57} r={3.5} className="dm7-s-onbtn" data-dio-live />}
          {['SYSTEM', 'SYNC'].map((t, k) => (
            <g key={t}>
              <text x={478 + k * 32} y={72} className="dm7-s-t3 is-bold">{t}</text>
              {[0, 1].map((j) => <circle key={j} cx={474 + k * 32 + j * 8} cy={79} r={2} className={live && j === 0 ? 'dm7-s-onbtn' : 'dm7-s-empty'} />)}
            </g>
          ))}
          {hasOnly(x) && (
            <g data-screen-btn="dio-only" role="button" className="dm7-s-hit" onClick={() => { if (onlyEditable(s, x, online)) edit((d) => { d.dante.rack[slot].only = !x.only }) }}>
              <rect x={466} y={100} width={56} height={22} rx={1} className={x.only ? 'dm7-s-btnon' : 'dm7-s-btn'} />
              {['REMOTE', 'ONLY'].map((t, j) => <text key={t} x={494} y={109.5 + j * 7} className={`dm7-s-t4 is-bold${x.only ? ' is-dark' : ''}`}>{t}</text>)}
            </g>
          )}
        </g>
      )}
    </g>
  )
}

// ---- DANTE PATCH
const ROWS = 12
function Scroll({ id, top, count, set }: { id: string; top: number; count: number; set: (n: number) => void }) {
  const max = Math.max(0, count - ROWS)
  const go = (n: number) => () => set(Math.max(0, Math.min(max, top + n)))
  return (
    <g>
      <Btn id={`${id}-up`} x={516} y={64} w={16} h={18} text="▲" cls="t5" onClick={go(-ROWS)} />
      <rect x={520} y={85} width={8} height={131} rx={2} className="dm7-s-black" />
      <rect x={520} y={85 + (131 * top) / count} width={8} height={(131 * Math.min(ROWS, count)) / count} rx={2} className="dm7-s-purple" />
      <Btn id={`${id}-down`} x={516} y={219} w={16} h={18} text="▼" cls="t5" onClick={go(ROWS)} />
    </g>
  )
}
const Header = ({ x, w, text }: { x: number; w: number; text: string }) => (
  <g>
    <rect x={x} y={64} width={w} height={11} className="dm7-s-head" />
    <text x={x + w / 2} y={72} className="dm7-s-t4 is-bold">{text}</text>
  </g>
)

/** The source of a DANTE input: a mounted device and one of its ports. */
function SourceWindow({ s, n, onPick, onClose }: { s: Dm7State; n: number; onPick: (key: string) => void; onClose: () => void }) {
  const list = s.dante.rack.flatMap((x, k) => (x.model && x.ins ? [k] : []))
  const now = danteSource(s.dante, n)
  const [at, setAt] = useState(() => list.find((k) => now.startsWith(`${keyOf(s.dante.rack[k], k)}.`)) ?? list[0] ?? -1)
  const x = s.dante.rack[at]
  return (
    <Sheet id="dp-src" title={`DANTE ${n}`} onClose={onClose}>
      <Devices s={s} id="dp-dev" list={list} at={at} onPick={setAt} />
      <Check id="dp-none" x={150} y={38} w={44} h={18} text="NONE" cls="t4" on={!now} onClick={() => onPick('NONE')} />
      {x && range(x.ins, 1).map((p) => {
        const key = `${keyOf(x, at)}.${p}`
        return <Check key={p} id={`dp-port-${p}`} x={150 + ((p - 1) % 8) * 47} y={62 + Math.floor((p - 1) / 8) * 21} w={44} h={18} text={`${p}`} cls="t4" on={now === key} onClick={() => onPick(key)} />
      })}
    </Sheet>
  )
}
/** Devices of the rack, eight at a time. */
function Devices({ s, id, list, at, onPick }: { s: Dm7State; id: string; list: number[]; at: number; onPick: (k: number) => void }) {
  const [top, setTop] = useState(0)
  return (
    <g>
      <rect x={8} y={64} width={134} height={177} className="dm7-s-black" />
      <Header x={10} w={130} text="Device" />
      {list.slice(top, top + 7).map((k, j) => (
        <g key={k} data-screen-btn={`${id}-${k + 1}`} role="button" className="dm7-s-hit" onClick={() => onPick(k)}>
          <rect x={10} y={77 + j * 21} width={130} height={20} className={at === k ? 'dm7-s-rowsel' : 'dm7-s-field'} />
          <text x={14} y={85 + j * 21} className="dm7-s-t3 is-bold is-left">{`#${k + 1} ${idText(s.dante.rack[k])}`.slice(0, 34)}</text>
          <text x={22} y={93 + j * 21} className="dm7-s-t3 is-bold is-left">{s.dante.rack[k].model}</text>
        </g>
      ))}
      {list.length > 7 && <Btn id={`${id}-more`} x={10} y={226} w={130} h={13} text="▼" cls="t4" onClick={() => setTop(top + 7 < list.length ? top + 7 : 0)} />}
    </g>
  )
}

export function DantePatch({ s, edit, page, setPage, slot, setSlot }: P & { page: number; setPage: (k: number) => void; slot: number; setSlot: (k: number) => void }) {
  const [top, setTop] = useState(0)
  const [pick, setPick] = useState(0)
  const [ask, setAsk] = useState(false)
  const may = patchable(s)
  const list = s.dante.rack.flatMap((x, k) => (x.model && x.outs ? [k] : []))
  const at = list.includes(slot) ? slot : (list[0] ?? -1)
  const dev = s.dante.rack[at]
  const go = (k: number) => { setPage(k); setTop(0); setPick(0) }
  const head = ['Input', 'Output'].map((t, k) => <Lamp key={t} id={`dp-page-${k}`} x={8 + k * 64} y={48} w={60} h={13} text={t} on={page === k} onClick={() => go(k)} />)
  if (page === 0) {
    if (pick) return <SourceWindow s={s} n={pick} onPick={(key) => { edit((d) => patchIn(d, pick, key)); setPick(0) }} onClose={() => setPick(0)} />
    return (
      <g>
        {head}
        <Btn id="dp-auto" x={412} y={47} w={50} h={14} text="Auto Setup" cls="t4" onClick={() => edit(autoPatch)} />
        <Btn id="dp-clear" x={466} y={47} w={46} h={14} text="Clear All" cls="t4" onClick={() => { if (may) setAsk(true) }} />
        <Header x={74} w={92} text="Dante Input" />
        <Header x={168} w={340} text="Source" />
        {range(ROWS, top + 1).filter((n) => n <= DANTE_INPUTS).map((n, k) => {
          const [small, name] = channelText(s, channelOn(s, `DANTE ${n}`))
          const y = 77 + k * 13.6
          return (
            <g key={n} data-screen-btn={`dp-in-${n}`} role="button" className="dm7-s-hit" onClick={() => { if (may) setPick(n) }}>
              <rect x={74} y={y} width={92} height={12.6} className="dm7-s-field" />
              <text x={77} y={y + 8.3} className="dm7-s-t3 is-left">{`DANTE${n}`}</text>
              <text x={126} y={y + 8.3} className="dm7-s-t2 is-end">{small}</text>
              <text x={163} y={y + 8.5} className="dm7-s-t4 is-bold is-end">{name}</text>
              <rect x={168} y={y} width={340} height={12.6} className="dm7-s-field" />
              <text x={172} y={y + 8.5} className={`dm7-s-t4 is-left${may ? '' : ' is-gray'}`}>{sourceText(s, n)}</text>
            </g>
          )
        })}
        <Scroll id="dp-in" top={top} count={DANTE_INPUTS} set={setTop} />
        <Ask id="dp-ask" text={ask ? 'Clear all patches?' : ''} onOk={() => edit(clearPatches)} onClose={() => setAsk(false)} />
      </g>
    )
  }
  const name = (n: number) => (n ? `DANTE${n} (${outputLabel(s.patch.outputs[DANTE_OUT0 + n - 1])})` : '----')
  if (pick && dev) {
    const now = outSource(s, at, pick)
    return (
      <Sheet id="dp-dst" title={`#${at + 1} ${dev.model}  OUT ${pick}`} onClose={() => setPick(0)}>
        {range(DANTE_OUTS + 1).map((n) => (
          <Check key={n} id={`dp-dante-${n}`} x={14 + (n ? (n - 1) % 8 : 0) * 64.5} y={n ? 58 + Math.floor((n - 1) / 8) * 22 : 35} w={60} h={19} text={n ? `DANTE ${n}` : 'NONE'} cls="t4" on={now === n}
            onClick={() => { edit((d) => patchOut(d, at, pick, n)); setPick(0) }} />
        ))}
      </Sheet>
    )
  }
  return (
    <g>
      {head}
      <Devices s={s} id="dp-device" list={list} at={at} onPick={(k) => { setSlot(k); setTop(0) }} />
      <Header x={146} w={84} text="Dante Output" />
      <Header x={232} w={276} text="Source" />
      {dev && range(ROWS, top + 1).filter((n) => n <= dev.outs).map((n, k) => {
        const y = 77 + k * 13.6
        return (
          <g key={n} data-screen-btn={`dp-out-${n}`} role="button" className="dm7-s-hit" onClick={() => { if (may) setPick(n) }}>
            <rect x={146} y={y} width={84} height={12.6} className="dm7-s-field" />
            <text x={150} y={y + 8.3} className="dm7-s-t3 is-left">{`OUT${n}`}</text>
            <rect x={232} y={y} width={276} height={12.6} className="dm7-s-field" />
            <text x={236} y={y + 8.5} className={`dm7-s-t4 is-left${may ? '' : ' is-gray'}`}>{name(outSource(s, at, n))}</text>
          </g>
        )
      })}
      {dev && <Scroll id="dp-out" top={top} count={dev.outs} set={setTop} />}
    </g>
  )
}
