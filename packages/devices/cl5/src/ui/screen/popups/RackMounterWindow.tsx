// RACK MOUNTER (RM p128) and PREMIUM RACK MOUNTER (RM p145) windows. The choice is applied with OK;
// CANCEL and ✕ discard it.

import { produce } from 'immer'
import { useStore } from '../../store'
import { canMountPremium, freshPremium, effectAllowed, mountableModules, mountPremium, mountRack, PREMIUM_TYPES, premiumUnits, type PremiumType, type RackModule } from '../../../model/rack'
import { RackContainer } from '../RackScreen'
import { PremiumIcon } from '../PremiumIcon'

const LABELS: Record<RackModule, string> = {
  BLANK: 'BLANK',
  '31BandGEQ': '31BandGEQ',
  Flex15GEQ: 'Flex15GEQ',
  EFFECT: 'EFFECT',
  '8BandPEQ': '8BandPEQ',
  '16chAutomixer': '16ch\nAutomixer',
  '8chAutomixer': '8ch\nAutomixer',
}
const ORDER: RackModule[] = ['31BandGEQ', 'Flex15GEQ', 'EFFECT', '8BandPEQ', '16chAutomixer', '8chAutomixer']

export function RackMounterWindow() {
  const p = useStore((s) => s.surface.popup)
  const c = useStore((s) => s.console)
  if (p?.kind !== 'RACK_MOUNTER') return null
  const { editPopup, closePopup, editConsole } = useStore.getState()
  const set = (module: string, mount?: 'DUAL' | 'STEREO') => editPopup((x) => x.kind === 'RACK_MOUNTER' && ((x.module = module), mount && (x.mount = mount)))
  const premium = p.rack === 'premium'
  const ok = () => {
    editConsole((x) => {
      if (premium) mountPremium(x, p.n, p.module as PremiumType | 'BLANK', p.mount)
      else mountRack(x, p.rack as 'geq' | 'fx', p.n, p.module as RackModule)
    })
    closePopup()
  }
  // Preview: the rack container as it would look with the chosen module
  const preview = produce(c, (x) => {
    if (premium) {
      const r = x.racks.premium[p.n - 1]
      if (r.module !== p.module || r.mount !== p.mount) x.racks.premium[p.n - 1] = freshPremium(p.module as PremiumType | 'BLANK', p.mount)
    } else if (p.rack === 'geq') x.racks.geq[p.n - 1].module = p.module as RackModule
    else x.racks.fx[p.n - 1].module = p.module as RackModule
  })
  const offered = mountableModules(p.rack, p.n)
  // An effect type that only runs in odd racks cannot stay in an even one (RM p140 NOTE)
  const fxOk = p.rack !== 'fx' || effectAllowed(c.racks.fx[p.n - 1].effect, p.n)
  return (
    <div className="window window-yellow vr-mounter">
      <div className="win-title">
        <span>{premium ? 'PREMIUM RACK MOUNTER' : 'RACK MOUNTER'}</span>
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="win-body vrm-body">
        <div className="vrm-rack">{premium ? `PREMIUM ${p.n}` : `RACK ${p.n}`}</div>
        <div className="vrm-preview">
          <PreviewContainer state={preview} />
        </div>
        <div className="vrm-select">
          <div className="vrm-select-title">MODULE SELECT</div>
          {premium ? (
            <>
              <button type="button" className={`sb vrm-blank ${p.module === 'BLANK' ? 'sb-lit vrm-on' : ''}`} onClick={() => set('BLANK')}>
                BLANK
              </button>
              <div className="vrm-premium">
                {PREMIUM_TYPES.map((t) => (
                  <div key={t} className="vrm-proc">
                    <PremiumIcon type={t} className="vrm-proc-icon" />
                    <div className="vrm-proc-name">{t}</div>
                    <div className="vrm-proc-btns">
                      {(['DUAL', 'STEREO'] as const).map((mount) => (
                        <button
                          key={mount}
                          type="button"
                          className={`sb ${p.module === t && p.mount === mount ? 'sb-lit vrm-on' : ''}`}
                          disabled={!canMountPremium(c, p.n, t)}
                          onClick={() => set(t, mount)}
                        >
                          <small>{premiumUnits(t)}U</small>
                          {mount}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="vrm-modules">
              <button type="button" className={`sb vrm-blank ${p.module === 'BLANK' ? 'sb-lit vrm-on' : ''}`} onClick={() => set('BLANK')}>
                BLANK
              </button>
              <div className="vrm-group">
                {ORDER.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`sb ${p.module === m ? 'sb-lit vrm-on' : ''}`}
                    disabled={!offered.includes(m) || (m === 'EFFECT' && !fxOk)}
                    onClick={() => set(m)}
                  >
                    {LABELS[m]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="vrm-actions">
          <button type="button" className="sb" onClick={closePopup}>
            CANCEL
          </button>
          <button type="button" className="sb" onClick={ok}>
            OK
          </button>
        </div>
      </div>
    </div>
  )
}

/** The rack container drawn from a preview state. */
function PreviewContainer({ state }: { state: ReturnType<typeof useStore.getState>['console'] }) {
  const p = useStore.getState().surface.popup
  if (p?.kind !== 'RACK_MOUNTER') return null
  return <RackContainer kind={p.rack} n={p.n} state={state} />
}
