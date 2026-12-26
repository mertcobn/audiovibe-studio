import type { Tools } from './windowParts'
export function Recorder({ t }: { t: Tools }) { return <g data-rec="">{t.text(500, 300, 12, '')}</g> }
