import type { ReactNode } from 'react'
import type { PlugUnit } from '../model/rackState'
import type { Tools } from './windowParts'
export interface PanelProps { t: Tools; at: number; side: number; u: PlugUnit }
export const PANELS: Record<string, (p: PanelProps) => ReactNode> = {}
export function Panel(p: PanelProps) { const P = PANELS[p.u.type]; return <P {...p} /> }
