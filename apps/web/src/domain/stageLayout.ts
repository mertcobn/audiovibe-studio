/**
 * Sahnenin üstten planı (sade tasarım, eski CL5 sitesinin sahnesi gibi), tuval pikseliyle. Sahnenin arkasında
 * stage box'ların çıkış plakaları; sahnede arka sırada IEM'ler, uçlarda side fill, ön sırada wedge'ler; sahnenin
 * iki yanında PA ve altında Sub; seyircinin arkasında FOH: mikserlerin çıkış plakaları ve Tonmeister IEM.
 * Konumlar saklanmaz, her çizimde buradan hesaplanır; cihaz eklendikçe sahne genişler.
 */
import { findDeviceType } from './catalog'
import { isStageType, type StageKind } from './stage'
import { jacksOf, type Device, type Workspace } from './workspace'

export interface Rect { x: number; y: number; w: number; h: number }
export interface Pt { x: number; y: number }
export interface CardInput extends Pt { end: string; label: string }
export interface Card extends Rect { deviceId: string; kind: StageKind; label: string; inputs: CardInput[] }
export interface PlateJack extends Pt { end: string; label: string; short: string }
export interface Plate extends Rect { deviceId: string; title: string; foh: boolean; jacks: PlateJack[] }
export interface Layout {
  width: number
  height: number
  cards: Card[]
  plates: Plate[]
  areas: { stage: Rect; audience: Rect; foh: Rect }
}

export const CARD_W = 150
export const STEREO_W = 180
export const CARD_H = 176
const GAP = 26
const JACK = 44
const PLATE_PAD = 28
export const PLATE_H = 100
const MARGIN = 30
const SIDE_COL = CARD_W + 80
const MIN_STAGE = 1100
const MAX_ROW = 1900
const INSET = 40

const widthOf = (d: Device) => (isStereo(d) ? STEREO_W : CARD_W)
const isStereo = (d: Device) => d.type === 'iem' || d.type === 'tonmeister'
const plateW = (n: number) => PLATE_PAD * 2 + Math.max(0, n - 1) * JACK + 20

/** Jak etiketinin plakadaki kısa hâli: 'OUT 3' → '3', 'AUX OUT 2' → 'A2', 'MONITOR L' → 'ML'. */
export function shortJack(label: string): string {
  if (/^MONITOR [LR]$/.test(label)) return `M${label.slice(-1)}`
  const aux = /^AUX OUT (\d+)$/.exec(label)
  if (aux) return `A${aux[1]}`
  return /(\d+)$/.exec(label)?.[1] ?? label
}

function outJacks(ws: Workspace, d: Device): { end: string; label: string }[] {
  return jacksOf(ws, d).filter((j) => j.direction === 'out' && j.enabled).map((j) => ({ end: `${d.id}:${j.id}`, label: j.label }))
}

/** Satırlara böler: bir satır MAX_ROW'u geçmez. */
function wrap<T>(items: T[], width: (t: T) => number): T[][] {
  const rows: T[][] = []
  let row: T[] = []
  let used = 0
  for (const it of items) {
    const w = width(it)
    if (row.length && used + GAP + w > MAX_ROW) { rows.push(row); row = []; used = 0 }
    used += (row.length ? GAP : 0) + w
    row.push(it)
  }
  if (row.length) rows.push(row)
  return rows
}

const rowWidth = (ws: number[]) => ws.reduce((s, w) => s + w, 0) + Math.max(0, ws.length - 1) * GAP

function card(d: Device, x: number, y: number): Card {
  const w = widthOf(d)
  const ins = findDeviceType(d.type)!.jacks.filter((j) => j.direction === 'in')
  const iy = y + CARD_H - 26
  const inputs = ins.map((j, k) => ({ end: `${d.id}:${j.id}`, label: j.label, x: x + w / 2 + (ins.length > 1 ? (k === 0 ? -42 : 42) : 0), y: iy }))
  return { deviceId: d.id, kind: d.type as StageKind, label: d.label, x, y, w, h: CARD_H, inputs }
}

function plate(ws: Workspace, d: Device, x: number, y: number, foh: boolean): Plate {
  const jacks = outJacks(ws, d)
  const w = plateW(jacks.length)
  const jy = foh ? y + 34 : y + PLATE_H - 30
  return {
    deviceId: d.id, title: d.label, foh, x, y, w, h: PLATE_H,
    jacks: jacks.map((j, i) => ({ ...j, short: shortJack(j.label), x: x + PLATE_PAD + 10 + i * JACK, y: jy })),
  }
}

export function layoutStage(ws: Workspace): Layout {
  const cat = (d: Device) => findDeviceType(d.type)?.category
  const of = (type: string) => ws.devices.filter((d) => d.type === type)
  const boxes = ws.devices.filter((d) => cat(d) === 'stagebox')
  const mixers = ws.devices.filter((d) => cat(d) === 'mixer')
  const wedges = of('wedge')
  const iems = of('iem')
  const tms = of('tonmeister')
  const fills = of('sidefill')

  const plateRows = wrap(boxes, (d) => plateW(outJacks(ws, d).length))
  const platesW = Math.max(0, ...plateRows.map((r) => rowWidth(r.map((d) => plateW(outJacks(ws, d).length)))))
  const iemW = rowWidth(iems.map(widthOf))
  const fillW = fills.length ? 2 * (CARD_W + GAP) : 0
  const stageW = Math.max(MIN_STAGE, platesW + 2 * INSET, iemW + fillW + 2 * INSET, rowWidth(wedges.map(widthOf)) + 2 * INSET)

  const stage: Rect = { x: MARGIN + SIDE_COL, y: MARGIN, w: stageW, h: 0 }
  const plates: Plate[] = []
  let y = stage.y + 40
  for (const row of plateRows) {
    let x = stage.x + (stageW - rowWidth(row.map((d) => plateW(outJacks(ws, d).length)))) / 2
    for (const d of row) {
      const p = plate(ws, d, x, y, false)
      plates.push(p)
      x += p.w + GAP
    }
    y += PLATE_H + 24
  }
  const backY = (plateRows.length ? y : y + 10) + 16
  const frontY = backY + CARD_H + 50
  stage.h = frontY + CARD_H + 40 - stage.y

  const cards: Card[] = []
  const centred = (list: Device[], at: number) => {
    let x = stage.x + (stageW - rowWidth(list.map(widthOf))) / 2
    for (const d of list) { cards.push(card(d, x, at)); x += widthOf(d) + GAP }
  }
  if (fills[0]) cards.push(card(fills[0], stage.x + INSET / 2, backY))
  if (fills[1]) cards.push(card(fills[1], stage.x + stageW - INSET / 2 - CARD_W, backY))
  centred(iems, backY)
  centred(wedges, frontY)

  const width = stage.x + stageW + SIDE_COL + MARGIN
  const leftX = MARGIN + (SIDE_COL - CARD_W) / 2
  const rightX = stage.x + stageW + (SIDE_COL - CARD_W) / 2
  for (const [type, at] of [['pa', backY], ['sub', frontY]] as const) {
    const [l, r] = of(type)
    if (l) cards.push(card(l, leftX, at))
    if (r) cards.push(card(r, rightX, at))
  }

  // FOH: mikser plakaları ve Tonmeister IEM'ler yan yana, seyircinin arkasında
  const audience: Rect = { x: MARGIN, y: stage.y + stage.h + 20, w: width - 2 * MARGIN, h: 0 }
  const fohItems = [...mixers.map((d) => ({ d, w: plateW(outJacks(ws, d).length) })), ...tms.map((d) => ({ d, w: widthOf(d) }))]
  const fohRows = wrap(fohItems, (i) => i.w)
  const fohInner = Math.max(400, ...fohRows.map((r) => rowWidth(r.map((i) => i.w))))
  const foh: Rect = { x: (width - fohInner) / 2 - INSET, y: audience.y + 90, w: fohInner + 2 * INSET, h: 0 }
  let fy = foh.y + 34
  for (const row of fohRows) {
    let x = foh.x + INSET + (fohInner - rowWidth(row.map((i) => i.w))) / 2
    for (const { d, w } of row) {
      if (cat(d) === 'mixer') plates.push(plate(ws, d, x, fy + (CARD_H - PLATE_H) / 2, true))
      else cards.push(card(d, x, fy))
      x += w + GAP
    }
    fy += CARD_H + 24
  }
  foh.h = Math.max(CARD_H + 24, fy - foh.y) + 10
  audience.h = foh.y + foh.h + 30 - audience.y

  return { width, height: audience.y + audience.h + MARGIN, cards, plates, areas: { stage, audience, foh } }
}

/**
 * Yerdeki kablo: girişten aşağı çıkar, jaka açık tarafından girer (stage box jakları aşağı, FOH jakları yukarı bakar;
 * elde tutulan kablonun ucu için 'none').
 */
export function cablePath(from: Pt, to: Pt, faces: 'down' | 'up' | 'none'): string {
  const into = faces === 'down' ? 140 : faces === 'up' ? -140 : 0
  return `M${from.x} ${from.y} C${from.x} ${from.y + 110}, ${to.x} ${to.y + into}, ${to.x} ${to.y}`
}

/** Sahnede kartı olan cihazlar. */
export function stageDevices(ws: Workspace): Device[] {
  return ws.devices.filter((d) => isStageType(d.type))
}
