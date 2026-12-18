import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

interface Redirect { source: string; destination: string; has?: { type: string; value: string }[]; permanent?: boolean }
const config = JSON.parse(readFileSync(resolve(__dirname, '../vercel.json'), 'utf8')) as { redirects?: Redirect[] }

// Oturum her adreste ayrı saklanır: site tek adresten açılmazsa her açılışta giriş istenir (Mert, 14 Aralık 2026).
it.each(['web-nine-azure-23.vercel.app', 'www.audiovibe.dev'])('%s sends visitors to https://audiovibe.dev, same path', (host) => {
  const r = config.redirects?.find((x) => x.has?.some((h) => h.type === 'host' && h.value === host))
  expect(r).toBeDefined()
  expect(r!.source).toBe('/:path*')
  expect(r!.destination).toBe('https://audiovibe.dev/:path*')
})
