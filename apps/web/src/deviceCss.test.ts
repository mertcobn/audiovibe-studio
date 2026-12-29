// Every device's CSS is loaded into the same page. A bare class rule (".k-cap { … }") in one device then
// paints the same class in another: on 29 Dec 2026 the X32's grey key cap turned every CL5 knob cap grey.
// A class may stand alone in one device only; elsewhere it has to sit under that device's own parent.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const DEVICES = join(__dirname, '../../../packages/devices')

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (name === 'node_modules') return []
    if (statSync(path).isDirectory()) return cssFiles(path)
    // demo.css only styles a device's own test page
    return name.endsWith('.css') && name !== 'demo.css' ? [path] : []
  })
}

/** Classes that a rule styles on their own, without a parent: ".k-cap", ".k-cap:hover". */
function bareClasses(css: string): string[] {
  const out: string[] = []
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '')
  for (const m of text.matchAll(/([^{}]+)\{/g)) {
    for (const raw of m[1].split(',')) {
      const sel = raw.trim()
      if (/^\.[\w-]+(:[\w-]+(\([^)]*\))?)*$/.test(sel)) out.push(sel.match(/^\.[\w-]+/)![0])
    }
  }
  return out
}

describe('device CSS', () => {
  it('no two devices style the same bare class', () => {
    const owners = new Map<string, Set<string>>()
    for (const device of readdirSync(DEVICES)) {
      const src = join(DEVICES, device, 'src')
      if (!statSync(join(DEVICES, device)).isDirectory()) continue
      let files: string[] = []
      try { files = cssFiles(src) } catch { continue }
      for (const f of files) for (const c of bareClasses(readFileSync(f, 'utf8'))) {
        if (!owners.has(c)) owners.set(c, new Set())
        owners.get(c)!.add(device)
      }
    }
    const shared = [...owners].filter(([, set]) => set.size > 1).map(([c, set]) => `${c}: ${[...set].join(', ')}`)
    expect(shared).toEqual([])
  })
})
