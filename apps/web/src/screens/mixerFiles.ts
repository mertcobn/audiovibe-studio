import { mixerFileApp, mixerFileModel, mixerFileName, readMixerState, writeMixerFile } from '@audiovibe/device-kit'
import { markStartup, mixerStartup, savedStartup, sourceDevices, type Device, type Workspace } from '../domain/workspace'
import { isLiveCl5 } from './workspace/cl5Live'

/**
 * Mikser dosyası (docs/mikser-dosyasi.md): her mikser tek başına bir JSON dosyası olarak paylaşılır ve
 * "Mikser dosyasını içe aktar" ile yeni bir projede açılır. Üst alanlar hepsinde aynı: app
 * ('audiovibe.<model>'), version, saved. Kendi gerçek dosyası olan mikserde (X32 .scn) o da yanında iner.
 */
export const MIXER_FILE_TYPES: readonly string[] = ['cl5', 'dm7', 'pm7', 'x32']

export interface DownloadFile {
  name: string
  /** JSON ve .scn metin, CL5 .CLF bayt */
  text: string | Uint8Array
  type: string
}

/** Dışa aktar menüsünde mikserin satırında yazan dosya biçimleri. */
export const MIXER_FORMATS: Record<string, string> = { cl5: 'JSON · .CLF', dm7: 'JSON', pm7: 'JSON', x32: 'JSON · .scn' }

const JSON_TYPE = 'application/json'

/**
 * Bir mikserin indirilecek dosyaları. Konsol ekrandaysa güncel hâli, değilse projedeki kaydı, o da yoksa
 * açılış hâli (sitenin sesleri ya da sade).
 */
export async function mixerDownloads(ws: Workspace, m: Device): Promise<DownloadFile[]> {
  const fallback = m.type.toUpperCase()
  const json = (text: string): DownloadFile => ({ name: mixerFileName(m.label, fallback), text, type: JSON_TYPE })
  const saved = ws.deviceState?.[m.id]
  const mode = mixerStartup(ws)
  switch (m.type) {
    case 'cl5': {
      const cl5 = await import('@audiovibe/cl5')
      const state = isLiveCl5(ws.id, m.id) ? cl5.exportState() : (saved ?? cl5.factoryState(mode))
      // eski adla (cl5-demo-learning) kaydedilmiş bir kayıt yeni adla çıkar
      const files = [json(JSON.stringify({ ...withoutDrive(state), app: mixerFileApp('cl5') }))]
      // CL Editor'ün ve gerçek konsolun ayar dosyası (SETUP › SAVE/LOAD'daki gibi); yapılamazsa JSON yine iner
      const clf = await cl5.stateToClf(state).catch(() => null)
      if (clf) files.push({ name: `${mixerFileName(m.label, fallback, '')}.CLF`, text: clf, type: 'application/octet-stream' })
      return files
    }
    case 'dm7': {
      const d = await import('@audiovibe/dm7/host')
      const live = d.dm7Live.getState()
      const state = live.deviceId === m.id && live.state ? markStartup(live.state, mode)
        : saved !== undefined ? markStartup(d.parseDm7State(saved), savedStartup(saved)) : markStartup(d.startupState(mode), mode)
      return [json(writeMixerFile('dm7', state))]
    }
    case 'pm7': {
      const p = await import('@audiovibe/pm7/host')
      const live = p.pm7Live.getState()
      const state = live.deviceId === m.id && live.state ? markStartup(live.state, mode)
        : saved !== undefined ? markStartup(p.parsePm7State(saved), savedStartup(saved)) : markStartup(p.startupState(mode, null, sourceDevices(ws).length > 0), mode)
      return [json(writeMixerFile('pm7', withoutDrive(state)))]
    }
    case 'x32': {
      const x = await import('@audiovibe/x32')
      const live = x.x32Live.getState()
      const isLive = live.deviceId === m.id && !!live.state
      const state = isLive && live.state ? live.state : saved !== undefined ? x.parseX32State(saved) : x.startupState(mode)
      const name = mixerFileName(m.label, fallback, '')
      return [
        json(writeMixerFile('x32', markStartup(state, isLive || saved === undefined ? mode : savedStartup(saved)))),
        // gerçek konsolun sahne dosyası (USB bellekten yüklenir)
        { name: `${name}.scn`, text: x.writeScn(state, name), type: 'text/plain' },
      ]
    }
    default:
      return []
  }
}

/** Konsolun SAVE/LOAD listesi projede kalır: mikser dosyasıyla başka projeye gitmez. */
function withoutDrive(state: unknown): object {
  const { usbFiles: _list, ...rest } = state as { usbFiles?: unknown }
  return rest
}

/** Mikserin kendi okuyucusundan geçmiş kayıt; dosyadaki sürüm okuyucununkiyle aynı değilse null. */
function checked<S extends { version: number }>(raw: unknown, parse: (r: unknown) => S): unknown {
  if (!raw || typeof raw !== 'object') return null
  const parsed = parse(raw)
  return (raw as { version?: unknown }).version === parsed.version ? markStartup(parsed, savedStartup(raw)) : null
}

/**
 * Bir mikser dosyası: hangi mikser ve projeye yazılacak kaydı; mikser dosyası değilse null.
 * X32 sahne dosyası (.scn) ve bütün mikserlerin JSON dosyası (CL5'in eski adlı dosyaları da) okunur.
 */
export async function readMixerText(text: string): Promise<{ type: string; state: unknown } | null> {
  if (text.trimStart().startsWith('#')) {
    const x = await import('@audiovibe/x32')
    const state = x.readScn(text)
    return state ? { type: 'x32', state } : null
  }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  const model = mixerFileModel(data)
  let state: unknown = null
  if (model === 'cl5') {
    const cl5 = await import('@audiovibe/cl5')
    const r = cl5.parseFile(text)
    state = r.ok ? r.state : null
  } else if (model === 'dm7') {
    const d = await import('@audiovibe/dm7/host')
    state = checked(readMixerState(data, 'dm7'), d.parseDm7State)
  } else if (model === 'pm7') {
    const p = await import('@audiovibe/pm7/host')
    const file = readMixerState(data, 'pm7')
    state = checked(file && withoutDrive(file), p.parsePm7State)
  } else if (model === 'x32') {
    const x = await import('@audiovibe/x32')
    state = checked(readMixerState(data, 'x32'), x.parseX32State)
  }
  return model && state ? { type: model, state } : null
}

/** Dosyanın baytlarından: CL5 .CLF (CL Editor) ya da metin olarak öbür mikser dosyaları (`readMixerText`). */
export async function readMixerBytes(bytes: Uint8Array): Promise<{ type: string; state: unknown } | null> {
  const cl5 = await import('@audiovibe/cl5')
  if (cl5.isClf(bytes)) {
    const state = cl5.clfToState(bytes, 'plain')
    return state ? { type: 'cl5', state } : null
  }
  return readMixerText(new TextDecoder().decode(bytes))
}

/** Dosyanın içinden mikser dosyası olup olmadığı (projeyi içe aktar'a verilen bir mikser dosyası da açılır). */
export function isMixerText(text: string): boolean {
  try {
    return mixerFileModel(JSON.parse(text)) !== null
  } catch {
    return false
  }
}
