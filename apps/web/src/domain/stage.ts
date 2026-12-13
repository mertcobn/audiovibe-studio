/**
 * Sahne (sade tasarım `docs/superpowers/specs/2026-12-13-sahne-sade-design.md`): PA, sub, side fill, wedge ve IEM.
 * PA L/R ve Sub L/R hazır gelir ve çıkarılmaz; side fill bir çift; wedge ve IEM tek tek (en çok 8'er).
 * Hiçbir şey kabloyla gelmez: kabloyu kullanıcı jaktan girişe takar (Mert, 13 Aralık 2026).
 * Konumlar saklanmaz: `stageLayout.ts` hesaplar.
 */
import { deviceType } from './catalog'
import { listenOf, type Side } from './listen'
import { addDevice, connect, removeDevice, type Device, type Workspace } from './workspace'

export type StageKind = 'pa' | 'sub' | 'sidefill' | 'wedge' | 'iem' | 'tonmeister'
export const STAGE_TYPES: readonly StageKind[] = ['pa', 'sub', 'sidefill', 'wedge', 'iem', 'tonmeister']
/** Sahne sekmesinin ekleme düğmeleri (PA ve sub hazır gelir). */
export const ADDABLE: readonly StageKind[] = ['sidefill', 'wedge', 'iem', 'tonmeister']

const FIXED = ['pa', 'sub']

export function isStageType(type: string): boolean {
  return (STAGE_TYPES as readonly string[]).includes(type)
}

/** PA ve sub: hazır gelir, çıkarılmaz. */
export function isFixed(d: Device): boolean {
  return FIXED.includes(d.type)
}

const ofType = (ws: Workspace, type: string) => ws.devices.filter((d) => d.type === type)

function relabel(ws: Workspace, id: string, label: string): Workspace {
  return { ...ws, devices: ws.devices.map((d) => (d.id === id ? { ...d, label } : d)) }
}

function setSides(ws: Workspace, sides: Record<string, Side>): Workspace {
  const l = listenOf(ws)
  return { ...ws, listen: { ...l, side: { ...l.side, ...sides } } }
}

/** Bir tane ekler ve adını verir; sınırda null. */
function addOne(ws: Workspace, type: string, label?: string): { ws: Workspace; id: string } | null {
  const r = addDevice(ws, type)
  if (!r.ok) return null
  return { ws: label ? relabel(r.ws, r.device.id, label) : r.ws, id: r.device.id }
}

/** L ve R'den eksik olanları ekler (`L` ve `R` adıyla, kendi tarafında). */
function fillPair(ws: Workspace, type: string): Workspace {
  const name = deviceType(type).name
  let out = ws
  for (const side of ['L', 'R'] as const) {
    if (ofType(out, type).length >= 2) break
    if (side === 'L' && ofType(out, type).length === 1) continue
    const one = addOne(out, type, `${name} ${side}`)
    if (!one) break
    out = setSides(one.ws, { [one.id]: side })
  }
  return out
}

/** PA L/R ya da Sub L/R eksik mi (sahne sekmesi açılınca eklenir). */
export function needsBasics(ws: Workspace): boolean {
  return FIXED.some((t) => ofType(ws, t).length < 2)
}

/** Sahne ilk kurulurken hazır gelenler (Mert, 13 Aralık 2026: 2 sub, 3 wedge, 1 Tonmeister, 2 IEM). */
const STARTER: readonly [StageKind, number][] = [['wedge', 3], ['iem', 2], ['tonmeister', 1]]

/** Sayısı hedefin altındaysa tamamlar. */
function topUp(ws: Workspace, [type, n]: readonly [StageKind, number]): Workspace {
  let out = ws
  while (ofType(out, type).length < n) {
    const one = addOne(out, type)
    if (!one) break
    out = one.ws
  }
  return out
}

/**
 * Sahne ilk kurulurken: eksik PA L/R ve Sub L/R ile 3 wedge, 2 IEM ve 1 Tonmeister IEM'e tamamlar, hepsi kablosuz.
 * PA ve sub zaten varsa (sahne önceden kurulmuş) aynı çalışma alanı döner: kullanıcının çıkardığı geri gelmez.
 */
export function withBasics(ws: Workspace): Workspace {
  if (!needsBasics(ws)) return ws
  return STARTER.reduce(topUp, FIXED.reduce(fillPair, ws))
}

/** Eklenebilir mi: side fill bir kez (çift), wedge ve IEM sınıra kadar; PA ve sub eklenmez. */
export function canAddStage(ws: Workspace, kind: StageKind): boolean {
  if (FIXED.includes(kind)) return false
  if (kind === 'sidefill') return ofType(ws, kind).length === 0
  return addDevice(ws, kind).ok
}

/** Sahneye ekler: side fill L/R çifti, öteki birer tane. Eklenemiyorsa aynı çalışma alanı döner. */
export function addStageItem(ws: Workspace, kind: StageKind): Workspace {
  if (!canAddStage(ws, kind)) return ws
  if (kind === 'sidefill') return fillPair(ws, kind)
  return addOne(ws, kind)?.ws ?? ws
}

/** Sahneden çıkarır, kablolarıyla: side fill çifti birlikte; PA ve sub çıkmaz. */
export function removeStageItem(ws: Workspace, deviceId: string): Workspace {
  const d = ws.devices.find((x) => x.id === deviceId)
  if (!d || isFixed(d)) return ws
  const group = d.type === 'sidefill' ? ofType(ws, d.type) : [d]
  return group.reduce((w, g) => removeDevice(w, g.id), ws)
}

/** Jaktaki kabloyu çıkarır (bir jak bir kablo alır). */
export function unplugJack(ws: Workspace, jack: string): Workspace {
  return ws.cables.some((c) => c.from === jack) ? { ...ws, cables: ws.cables.filter((c) => c.from !== jack) } : ws
}

/**
 * Girişin kablosunu jaka takar: giriş başka jaktaysa oradan, jakta başka kablo varsa o çıkar. Takılamıyorsa
 * (kapalı jak, yanlış yön) aynı çalışma alanı döner.
 */
export function plugCable(ws: Workspace, input: string, jack: string): Workspace {
  const cleared = unplugJack({ ...ws, cables: ws.cables.filter((c) => c.to !== input) }, jack)
  const r = connect(cleared, jack, input)
  return r.ok ? r.ws : ws
}
