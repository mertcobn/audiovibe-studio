// The RTA (UM 5.19, 7.3): 100 bands from 20 Hz to 20 kHz as bars, or the last 10 seconds as a
// spectrograph. METERS › rta shows it big; HOME's EQ graph and the graphic EQ lie on top of it.

import { useEffect, useRef, useState } from 'react'
import { RTA_BANDS, rtaBands } from '../../audio/engine'
import type { X32State } from '../../model/state'

const TICK = 100
/** 10 s of rows. */
const ROWS = 100
/** The picture's range, dB. */
const RANGE = 60

/** 0-1 height of a band (dBFS) with the RTA's gain; auto gain lifts the loudest band to −10 dB. */
export function rtaHeights(bands: number[], rta: X32State['rta']): number[] {
  const top = Math.max(-100, ...bands.filter(Number.isFinite))
  const gain = rta.auto ? Math.min(60, Math.max(0, -10 - top)) : rta.gain
  return bands.map((v) => (Number.isFinite(v) ? Math.max(0, Math.min(1, (v + gain + RANGE) / RANGE)) : 0))
}

export function Rta({ x, y, w, h, s, spectro, opacity = 1 }: { x: number; y: number; w: number; h: number; s: X32State; spectro: boolean; opacity?: number }) {
  const rta = useRef(s.rta)
  rta.current = s.rta
  const [bars, setBars] = useState<number[]>([])
  const [picture, setPicture] = useState('')
  const box = useRef<SVGGElement>(null)
  useEffect(() => {
    const canvas = spectro ? document.createElement('canvas') : null
    let g: CanvasRenderingContext2D | null = null
    if (canvas) {
      canvas.width = RTA_BANDS
      canvas.height = ROWS
      g = canvas.getContext('2d')
      if (g && box.current) g.fillStyle = getComputedStyle(box.current).color
    }
    const id = setInterval(() => {
      const b = rtaBands()
      if (!b) return
      const heights = rtaHeights(b, rta.current)
      if (!canvas) return setBars(heights)
      if (!g) return
      // the newest row at the bottom, the rest a row up
      g.globalAlpha = 1
      g.globalCompositeOperation = 'copy'
      g.drawImage(canvas, 0, -1)
      g.globalCompositeOperation = 'source-over'
      heights.forEach((t, i) => {
        g.globalAlpha = t * t
        g.fillRect(i, ROWS - 1, 1, 1)
      })
      setPicture(canvas.toDataURL())
    }, TICK)
    return () => clearInterval(id)
  }, [spectro])
  const bw = w / RTA_BANDS
  return (
    <g ref={box} className="x32d-rta" opacity={opacity} data-rta={spectro ? 'spectro' : 'bars'}>
      {spectro
        ? picture && <image href={picture} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />
        : <path className="x32d-meter" d={bars.map((t, i) => (t > 0 ? `M${(x + i * bw).toFixed(1)} ${y + h}v${(-h * t).toFixed(1)}h${(bw * 0.8).toFixed(1)}V${y + h}z` : '')).join('')} />}
    </g>
  )
}
