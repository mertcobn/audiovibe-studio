// Pointer and wheel handling of the whole panel in one place: every part only carries its name (`data-key`,
// `data-knob`, `data-fader`, `data-btn`, `data-turn` for a knob on a screen); model/panel.ts says what it does.
//
// A key acts when it is let go where it was pressed, so moving a zoomed view by touch presses nothing. A knob or a
// fader cap is held by its pointer and let go with it, wherever that happens (window listeners); a move with no
// button down ends the hold. Two keys count as pressed together when the other is held or was let go just now, so a
// mouse can do it too. [SHIFT] works held, tapped before the other key, or as the computer's Shift key.

import { produce, type Draft } from 'immer'
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type RefObject } from 'react'
import { PM7_CANVAS } from '../layout'
import { BAY_TAGS, canHold, holdKey, isMomentary, laneStrip, moveFader, pressButton, pressKey, pressTurn, pushKnob, shownFader, touchFader, turnKnob, turnTouch } from '../model/panel'
import { eventsRun, stepEvents } from '../model/events'
import { settle } from '../model/links'
import { stepLevel } from '../model/params'
import { askedOf, askRecorder } from '../model/recorderMenu'
import { ask, recorderSettings } from '../recorder'
import { stepFades } from '../model/scenes'
import type { Pm7State } from '../model/state'
import { FADER_BOTTOM, FADER_TOP, faderDb, faderY } from './geo'

const HOLD_MS = 2000
const TOGETHER_MS = 400
/** Travel, in canvas px, of one detent; a quick drag counts double. */
const DETENT = 4
/** A press that moved further than this is not a press. */
const SLACK = 12
/** Wheel delta of a detent: a mouse notch is one, touchpad deltas add up. */
const WHEEL_STEP = 40

type Kind = 'key' | 'knob' | 'fader' | 'btn' | 'turn'
interface Hold { kind: Kind; id: string; /** The screen it is on, -1 the panel. */ bay: number; x: number; y: number; last: number; rest: number; from: number; moved: boolean; done: boolean; again?: boolean; timer?: ReturnType<typeof setTimeout> }

function partOf(target: EventTarget | null): { kind: Kind; id: string; bay: number } | null {
  const el = (target as Element | null)?.closest?.('[data-btn],[data-turn],[data-key],[data-knob],[data-fader]')
  if (!el) return null
  for (const kind of ['btn', 'turn', 'key', 'knob', 'fader'] as const) {
    const id = el.getAttribute(`data-${kind}`)
    if (id) return { kind, id, bay: (BAY_TAGS as readonly (string | null)[]).indexOf(el.closest('[data-bay-screen]')?.getAttribute('data-bay-screen') ?? null) }
  }
  return null
}

export function usePanel(svg: RefObject<SVGSVGElement | null>, state: Pm7State, onStateChange?: (s: Pm7State) => void) {
  const latest = useRef(state)
  latest.current = state
  const change = useRef(onStateChange)
  change.current = onStateChange
  const [shift, setShift] = useState(false)

  const panel = useMemo(() => {
    const holds = new Map<number, Hold>()
    const recent = new Map<string, number>()
    let latched = false
    let wheelRest = 0
    const latch = (on: boolean) => { latched = on; setShift(on) }

    const put = (next: Pm7State) => {
      if (next === latest.current) return
      const was = latest.current.recorder
      latest.current = next
      change.current?.(next)
      if (next.recorder !== was) recorderSettings(next.recorder)
      if (next.recorder.cmd !== was.cmd) ask(askedOf(next.recorder.cmd), next.recorder)
    }
    /** What the console does by itself: nothing linked follows it. */
    const run = (fn: (d: Draft<Pm7State>) => void) => put(produce(latest.current, (d) => { fn(d) }))
    const edit = (fn: (d: Draft<Pm7State>) => void) => {
      // a strip whose [SEL] is held goes without those it is linked with (OM p.239)
      const alone = heldKey((h) => h.kind === 'key' && h.id.startsWith('sel-')) !== undefined
      put(settle(latest.current, produce(latest.current, (d) => { fn(d) }), alone))
    }
    const heldKey = (test: (h: Hold) => boolean) => [...holds.values()].find(test)
    /** Whether `id` is down or was let go a moment ago; it is used up by the pair. */
    const together = (kind: Kind) => (id: string) => {
      const h = heldKey((x) => x.kind === kind && x.id === id)
      const at = recent.get(id)
      if (!h && (at === undefined || performance.now() - at > TOGETHER_MS)) return false
      if (h) h.done = true
      recent.clear()
      return true
    }
    const press = (id: string, e: { shiftKey?: boolean }) => {
      if (id.startsWith('shift-')) return latch(!latched)
      const s = heldKey((h) => h.kind === 'key' && h.id.startsWith('shift-'))
      if (s) s.done = true
      const on = !!s || latched || !!e.shiftKey
      let paired = false
      edit((d) => pressKey(d, id, { shift: on, with: (k) => (paired = together('key')(k)) }))
      if (latched) latch(false)
      if (!paired) recent.set(id, performance.now())
    }
    /** SCENE [DEC] / [INC] held: the number runs (OM p.315). */
    const repeat = (h: Hold) => {
      h.done = true
      edit((d) => pressKey(d, h.id))
      h.timer = setTimeout(() => repeat(h), 120)
    }

    const unit = () => {
      const h = svg.current?.getBoundingClientRect().height ?? 0
      return h > 0 ? PM7_CANVAS.height / h : 1
    }
    const drop = (pointer: number) => {
      const h = holds.get(pointer)
      if (h?.timer) clearTimeout(h.timer)
      holds.delete(pointer)
      if (h?.again) edit((d) => (h.kind === 'btn' ? askRecorder(d, 'wind 0') : pressKey(d, h.id)))
      if (!holds.size) unbind()
      return h
    }
    const move = (e: PointerEvent) => {
      const h = holds.get(e.pointerId)
      if (!h) return
      if (e.buttons === 0) return void drop(e.pointerId)
      if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > (h.kind === 'knob' || h.kind === 'turn' ? 2 : SLACK)) h.moved = true
      if (h.kind === 'knob' || h.kind === 'turn') {
        const turn = h.kind === 'knob' ? turnKnob : turnTouch
        const dy = h.last - e.clientY
        h.last = e.clientY
        const px = dy * unit() * (Math.abs(dy) > 8 ? 2 : 1) + h.rest
        const n = Math.trunc(px / DETENT)
        h.rest = px - n * DETENT
        if (n) edit((d) => turn(d, h.id, n, e.shiftKey))
      } else if (h.kind === 'fader') {
        h.from = Math.min(FADER_BOTTOM, Math.max(FADER_TOP, h.from + (e.clientY - h.last) * unit() * (e.shiftKey ? 0.2 : 1)))
        h.last = e.clientY
        edit((d) => moveFader(d, h.id, faderDb(h.from)))
      } else if (h.moved && h.timer) clearTimeout(h.timer)
    }
    const up = (e: PointerEvent) => {
      const h = drop(e.pointerId)
      if (!h || h.done || h.moved) return
      if (h.kind === 'key') press(h.id, e)
      else if (h.kind === 'btn' || h.kind === 'turn') {
        const s = heldKey((k) => k.kind === 'key' && k.id.startsWith('shift-'))
        if (s) s.done = true
        const on = !!s || latched || e.shiftKey
        edit((d) => (h.kind === 'btn' ? pressButton(d, h.id, on, h.bay) : pressTurn(d, h.id, on)))
        if (latched) latch(false)
      }
      else if (h.kind === 'knob') {
        let paired = false
        edit((d) => pushKnob(d, h.id, (k) => (paired ||= together('knob')(k)), together('key')))
        if (!paired) recent.set(h.id, performance.now())
      }
    }
    const cancel = (e: PointerEvent) => void drop(e.pointerId)
    const unbind = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }

    const onPointerDown = (e: RPointerEvent) => {
      if (e.button !== 0) return
      const part = partOf(e.target)
      if (!part) return
      const h: Hold = { ...part, x: e.clientX, y: e.clientY, last: e.clientY, rest: 0, from: 0, moved: false, done: false }
      if (part.kind === 'fader') {
        if (!laneStrip(latest.current, part.id)) return
        h.from = faderY(shownFader(latest.current, part.id))
        edit((d) => touchFader(d, part.id))
      }
      if (part.kind === 'fader' || part.kind === 'knob' || part.kind === 'turn') {
        e.stopPropagation()
        e.preventDefault()
      }
      if (part.kind === 'key') {
        if (canHold(latest.current, part.id)) h.timer = setTimeout(() => { h.done = true; edit((d) => holdKey(d, part.id)) }, HOLD_MS)
        else if (isMomentary(latest.current, part.id)) { h.done = h.again = true; edit((d) => pressKey(d, part.id)) }
        else if (/^scene-(dec|inc)$/.test(part.id)) h.timer = setTimeout(() => repeat(h), 600)
      }
      // REW and FF of the recorder run after two seconds, until they are let go (OM p.301)
      const run = /^rec-do\|(rew|ff)$/.exec(part.id)
      if (run) h.timer = setTimeout(() => { h.done = h.again = true; edit((d) => askRecorder(d, `wind ${run[1] === 'ff' ? 1 : -1}`)) }, HOLD_MS)
      drop(e.pointerId)
      if (!holds.size) {
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
        window.addEventListener('pointercancel', cancel)
      }
      holds.set(e.pointerId, h)
    }

    const wheel = (e: WheelEvent) => {
      const part = partOf(e.target)
      if (!part || !['knob', 'fader', 'turn'].includes(part.kind) || e.ctrlKey || e.metaKey) return
      e.preventDefault()
      const raw = e.deltaY || e.deltaX
      const px = -(e.deltaMode === 1 ? raw * 33 : e.deltaMode === 2 ? raw * 800 : raw)
      wheelRest = Math.abs(px) >= WHEEL_STEP ? px : wheelRest + px
      if (Math.abs(wheelRest) < WHEEL_STEP) return
      const n = Math.sign(wheelRest)
      wheelRest = 0
      if (part.kind === 'knob') edit((d) => turnKnob(d, part.id, n, e.shiftKey))
      else if (part.kind === 'turn') edit((d) => turnTouch(d, part.id, n, e.shiftKey))
      else edit((d) => moveFader(d, part.id, stepLevel(shownFader(d, part.id), n * 4, e.shiftKey)))
    }
    const end = () => {
      holds.forEach((_, id) => drop(id))
      unbind()
    }
    return { onPointerDown, wheel, end, run }
  }, [svg])

  useEffect(() => {
    const el = svg.current
    // not passive: the page must not scroll under a knob
    el?.addEventListener('wheel', panel.wheel, { passive: false })
    return () => {
      el?.removeEventListener('wheel', panel.wheel)
      panel.end()
    }
  }, [panel, svg])
  // faders on their way to a recalled scene (OM p.326)
  const fading = state.ui.fading.list.length > 0
  useEffect(() => {
    if (!fading) return
    const t = setInterval(() => panel.run((d) => stepFades(d, Date.now())), 80)
    return () => clearInterval(t)
  }, [fading, panel])
  // the EVENT LIST: intervals and time code
  const waiting = eventsRun(state)
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => panel.run((d) => stepEvents(d, Date.now())), 100)
    return () => clearInterval(t)
  }, [waiting, panel])
  return { onPointerDown: panel.onPointerDown, shift }
}
