// Deep copy of plain data that also works on immer drafts, or on objects holding drafts
// (structuredClone cannot copy a draft proxy, and JSON would turn -Infinity levels into null).

import { current, isDraft } from 'immer'

export function deepCopy<T>(v: T): T {
  if (isDraft(v)) return structuredClone(current(v as object)) as T
  if (Array.isArray(v)) return v.map(deepCopy) as T
  if (v !== null && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepCopy(x)])) as T
  return v
}
