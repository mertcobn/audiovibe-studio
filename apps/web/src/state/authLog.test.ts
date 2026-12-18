import { authLogLines, bootSnapshot, clearAuthLog, logAuth, logSupabase } from './authLog'

afterEach(() => { clearAuthLog(); localStorage.clear() })

it('keeps lines across reloads in this tab and never stores tokens', () => {
  logAuth('#_recoverAndRefresh()', 'session from storage', { access_token: 'SECRET', refresh_token: 'R' })
  logAuth('auth event', 'SIGNED_OUT')
  const text = authLogLines().join('\n')
  expect(text).toContain('#_recoverAndRefresh() session from storage {…}')
  expect(text).toContain('auth event SIGNED_OUT')
  expect(text).not.toContain('SECRET')
  expect(sessionStorage.getItem('av.authlog')).not.toContain('SECRET')
})

it('boot snapshot lists storage key names and the saved session expiry, not its contents', () => {
  localStorage.setItem('av.theme', 'dark')
  localStorage.setItem('sb-abc-auth-token', JSON.stringify({ access_token: 'SECRET', expires_at: 1797000000 }))
  bootSnapshot('/')
  const line = authLogLines().at(-1)!
  expect(line).toContain('boot / ')
  expect(line).toContain('av.theme')
  expect(line).toContain('sb-abc-auth-token(expires 2026-')
  expect(line).not.toContain('SECRET')
})

it('keeps only the last 300 lines', () => {
  for (let i = 0; i < 310; i++) logAuth(`l${i}`)
  const lines = authLogLines()
  expect(lines).toHaveLength(300)
  expect(lines.at(-1)).toContain('l309')
})

it('supabase debug: drops the per-call noise, keeps session decisions', () => {
  logSupabase('GoTrueClient@x (2.120.0) 2026', '#_useSession', 'begin')
  logSupabase('GoTrueClient@x (2.120.0) 2026', '#__loadSession()', 'end')
  logSupabase('GoTrueClient@x (2.120.0) 2026', '#_removeSession()')
  expect(authLogLines()).toHaveLength(1)
  expect(authLogLines()[0]).toContain('sb #_removeSession()')
})
