import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')
const html = readFileSync(resolve(root, 'index.html'), 'utf8')

it('index.html carries the tab icon, phone and sharing tags', () => {
  for (const tag of [
    '<html lang="tr">',
    '<title>audiovibe</title>',
    'rel="icon" href="/favicon.svg"',
    'rel="apple-touch-icon" href="/apple-touch-icon.png"',
    'rel="manifest" href="/site.webmanifest"',
    'name="description"',
    'name="theme-color"',
    'property="og:title"',
    'property="og:image"',
  ]) expect(html).toContain(tag)
})

it('every icon the head and manifest name exists in public/', () => {
  const manifest = JSON.parse(readFileSync(resolve(root, 'public/site.webmanifest'), 'utf8'))
  const files = [...html.matchAll(/href="\/([^"]+\.(?:svg|png|ico|webmanifest))"/g)].map((m) => m[1])
  for (const icon of manifest.icons) files.push(icon.src.slice(1))
  for (const f of files) expect(existsSync(resolve(root, 'public', f)), f).toBe(true)
})
