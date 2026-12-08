/** Testler için supabase-js'in kullandığımız kadarı: from('workspaces') select/order/eq/maybeSingle/upsert/delete. */
export function fakeSupabase() {
  const rows = new Map<string, Record<string, unknown>>()
  const state = { fail: false, calls: 0 }
  const result = <T>(data: T) => {
    state.calls++
    return Promise.resolve(state.fail ? { data: null, error: { message: 'network' } } : { data, error: null })
  }
  const all = () => [...rows.values()]
  const client = {
    from(table: string) {
      if (table !== 'workspaces') throw new Error(`unexpected table ${table}`)
      return {
        select() {
          return {
            order: (col: string, o: { ascending: boolean }) =>
              result(all().sort((a, b) => String(a[col]).localeCompare(String(b[col])) * (o.ascending ? 1 : -1))),
            eq: (col: string, v: unknown) => ({ maybeSingle: () => result(all().find((r) => r[col] === v) ?? null) }),
          }
        },
        upsert(row: Record<string, unknown>) {
          if (!state.fail) rows.set(String(row.id), { ...row })
          return result(null)
        },
        delete() {
          return {
            eq: (col: string, v: unknown) => {
              if (!state.fail && col === 'id') rows.delete(String(v))
              return result(null)
            },
          }
        },
      }
    },
  }
  return { client, rows, state }
}
