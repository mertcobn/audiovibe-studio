/**
 * Sahnede kablonun üstünde ne var (sahne tasarımı §7): sinyali olan kablolar ışıklı, X32 çıkışlarının adı
 * routing'den. CL5'in Rio çıkışlarının adı (OUTPUT PORT → Dante → Rio) henüz okunmuyor: yalnız jak adı.
 */
import { deviceOn } from './listen'
import { networkBoxes } from './units'
import type { Workspace } from './workspace'

/** Işık için en düşük seviye, dBFS. */
export const HOT_DB = -60

const part = (end: string) => [end.slice(0, end.indexOf(':')), end.slice(end.indexOf(':') + 1)] as const

/** Sinyali olan kabloların giriş uçları: kablonun takılı olduğu mikser jakının seviyesi (`rioOutMeters`) HOT_DB'nin üstünde. */
export function hotCables(ws: Workspace, jacks: Record<string, number>): Set<string> {
  const boxes = networkBoxes(ws, (id) => deviceOn(ws, id))
  const out = new Set<string>()
  for (const c of ws.cables) {
    const [dev, jack] = part(c.from)
    const box = boxes.get(dev)
    const key = box !== undefined && /^(AES)?OUT\d+$/.test(jack) ? `${box}.${jack}` : jack
    // ekranda olmayan CL5'in arka jakları cihazın adıyla gelir ('cl5-2:OMNIOUT1')
    const level = jacks[c.from] ?? jacks[key]
    if (level !== undefined && level > HOT_DB) out.add(c.to)
  }
  return out
}

function x32Name(src: unknown): string | undefined {
  if (typeof src !== 'string') return undefined
  const m = /^(bus|mtx)(\d+)$/.exec(src)
  if (m) return `${m[1] === 'bus' ? 'MixBus' : 'Matrix'} ${m[2]}`
  return ({ mainL: 'Main L', mainR: 'Main R', mainC: 'Main C', monL: 'Monitor L', monR: 'Monitor R' } as Record<string, string>)[src]
}

/** Çıkış jakında mikserin verdiği sinyalin adı ('MixBus 3'); bilinmiyorsa undefined. */
export function outputLabel(ws: Workspace, end: string): string | undefined {
  const [dev, jack] = part(end)
  const d = ws.devices.find((x) => x.id === dev)
  if (d?.type !== 'x32') return undefined
  const routing = (ws.deviceState?.[dev] as { routing?: { out?: unknown[]; aux?: unknown[] } } | undefined)?.routing
  const out = /^OUT(\d+)$/.exec(jack)
  if (out) return x32Name(routing?.out?.[Number(out[1]) - 1])
  const aux = /^AUXOUT(\d+)$/.exec(jack)
  if (aux) return x32Name(routing?.aux?.[Number(aux[1]) - 1])
  return undefined
}
