// The touch screen: main area on the left, function access area on the right (OM p20).

import type { MainScreen } from '../../model/surface'
import { useStore } from '../store'
import { FunctionAccessArea } from './FunctionAccessArea'
import { Overview } from './Overview'
import { SelectedChannelView } from './SelectedChannelView'
import { PatchNameWindow } from './popups/PatchNameWindow'
import { OutputPortWindow } from './popups/OutputPortWindow'
import { CommentEditWindow, CreateUserKeyWindow, LoginWindow, PasswordChangeWindow, SaveKeyWindow, ScreenNotice } from './popups/UserWindows'
import { ConfirmDialog, Window } from './popups/Window'
import { CascadeWindow } from './popups/CascadeWindow'
import { SurroundPanWindow } from './SurroundParts'
import { SurroundSetupWindow } from './popups/SurroundSetupWindow'
import { ExHaEditWindow, ExHaPortWindow } from './IoExtraPages'
import { HelpScreen } from './HelpScreen'
import { NuendoSetupWindow, RecorderScreen, RecSelectWindow } from './RecorderScreen'
import { DanteSetupWindow } from './popups/DanteSetupWindow'
import { MidiGpiWindow } from './popups/MidiGpiWindow'
import { ConsoleLockScreen, DateTimeWindow, LockAuthWindow, NetworkWindow, WordClockWindow } from './popups/SystemWindows'
import { SetupScreen } from './SetupScreen'
import { GainPatchWindow } from './popups/GainPatchWindow'
import { IoDeviceScreen } from './IoDeviceScreen'
import { DanteInputPatchWindow, IoOutputPatchWindow } from './popups/DanteWindows'
import { SendWindow } from './popups/SendWindow'
import { ToStereoWindow } from './popups/ToStereoWindow'
import { InsertWindow } from './popups/InsertWindow'
import { BusSetupWindow } from './popups/BusSetupWindow'
import { ChJobMenu } from './popups/ChJobMenu'
import { GroupAssignWindow } from './popups/GroupAssignWindow'
import { ChLinkWindow } from './popups/ChLinkWindow'
import { ChSortWindow } from './popups/ChSortWindow'
import { RecallSafeWindow } from './popups/RecallSafeWindow'
import { MixMinusWindow } from './popups/MixMinusWindow'
import { RollOutWindow } from './popups/RollOutWindow'
import { InputDelayWindow } from './popups/InputDelayWindow'
import { EqWindow } from './popups/EqWindow'
import { DynamicsWindow } from './popups/DynamicsWindow'
import { ChannelLibraryWindow } from './popups/ChannelLibraryWindow'
import { MonitorScreen } from './MonitorScreen'
import { MeterScreen } from './MeterScreen'
import { MonitorWindows } from './popups/MonitorWindows'
import { RackScreen } from './RackScreen'
import { RackMounterWindow } from './popups/RackMounterWindow'
import { GeqEditWindow } from './popups/GeqEditWindow'
import { EffectEditWindow } from './popups/EffectEditWindow'
import { PeqEditWindow } from './popups/PeqEditWindow'
import { PremiumEditWindow } from './popups/PremiumEditWindow'
import { AutomixerWindow } from './popups/AutomixerWindow'
import { GlobalPasteWindow } from './popups/GlobalPasteWindow'
import { UserSetupWindow } from './popups/UserSetupWindow'
import { SaveLoadWindow } from './popups/SaveLoadWindow'
import { SceneConfirm, SceneFadeWindow, SceneListScreen, SceneStoreWindow, SceneTextWindow, SongSelectWindow } from './SceneListScreen'
import './screen.css'
import './popups/popups.css'

const TITLES: Partial<Record<MainScreen, string>> = {
  IO_DEVICE: 'I/O DEVICE',
  RACK: 'VIRTUAL RACK',
  MONITOR: 'MONITOR',
  METER: 'METER',
  SETUP: 'SETUP',
  RECORDER: 'RECORDER',
  SCENE: 'SCENE LIST',
  HELP: 'HELP',
}

/** Screens that are not drawn yet show only their title. */
function NotBuiltYet({ screen }: { screen: MainScreen }) {
  return (
    <div className="not-built">
      <div className="nb-title">{TITLES[screen]}</div>
    </div>
  )
}

export function TouchScreen() {
  const screen = useStore((s) => s.surface.screen)
  const popup = useStore((s) => s.surface.popup)
  const locked = useStore((s) => s.surface.locked)
  const patchConfirm = useStore((s) => s.patchConfirm)
  // Watch the panel the SELECTED CHANNEL knobs point at: subscribe so the view updates.
  useStore((s) => s.console)
  return (
    <div className="touch-screen">
      <div className="main-area">
        {screen === 'SELECTED_CHANNEL_VIEW' && <SelectedChannelView />}
        {screen === 'OVERVIEW' && <Overview />}
        {!['SELECTED_CHANNEL_VIEW', 'OVERVIEW', 'SETUP', 'IO_DEVICE', 'MONITOR', 'METER', 'RACK', 'SCENE', 'RECORDER', 'HELP'].includes(screen) && <NotBuiltYet screen={screen} />}
        {screen === 'HELP' && <HelpScreen />}
        {screen === 'RECORDER' && <RecorderScreen />}
        {screen === 'METER' && <MeterScreen />}
        {screen === 'RACK' && <RackScreen />}
        {screen === 'MONITOR' && <MonitorScreen />}
        {screen === 'SETUP' && <SetupScreen />}
        {screen === 'IO_DEVICE' && <IoDeviceScreen />}
        {screen === 'SCENE' && <SceneListScreen />}
        {popup?.kind === 'PATCH_NAME' && <PatchNameWindow />}
        {popup?.kind === 'RACK_MOUNTER' && <RackMounterWindow />}
        {popup?.kind === 'GEQ_EDIT' && <GeqEditWindow />}
        {popup?.kind === 'EFFECT_EDIT' && <EffectEditWindow />}
        {popup?.kind === 'PEQ_EDIT' && <PeqEditWindow />}
        {popup?.kind === 'PREMIUM_EDIT' && <PremiumEditWindow />}
        {popup?.kind === 'AUTOMIXER_EDIT' && <AutomixerWindow />}
        {popup?.kind === 'SCENE_STORE' && <SceneStoreWindow />}
        {popup?.kind === 'SCENE_TEXT' && <SceneTextWindow />}
        {popup?.kind === 'SCENE_CONFIRM' && <SceneConfirm />}
        {popup?.kind === 'SCENE_FADE' && <SceneFadeWindow />}
        {popup?.kind === 'SONG_SELECT' && <SongSelectWindow />}
        {popup?.kind === 'GLOBAL_PASTE' && <GlobalPasteWindow />}
        {popup?.kind === 'USER_SETUP' && <UserSetupWindow />}
        {popup?.kind === 'SAVE_LOAD' && <SaveLoadWindow />}
        {popup?.kind === 'OUTPUT_PORT' && <OutputPortWindow />}
        {popup?.kind === 'DANTE_INPUT_PATCH' && <DanteInputPatchWindow />}
        {popup?.kind === 'GAIN_PATCH' && <GainPatchWindow />}
        {popup?.kind === 'IO_OUTPUT_PATCH' && <IoOutputPatchWindow />}
        {popup?.kind === 'SEND' && <SendWindow />}
        {popup?.kind === 'TO_STEREO' && <ToStereoWindow />}
        {popup?.kind === 'INSERT_DO' && <InsertWindow />}
        {popup?.kind === 'BUS_SETUP' && <BusSetupWindow />}
        {popup?.kind === 'CH_JOB' && <ChJobMenu />}
        {popup?.kind === 'GROUP_ASSIGN' && <GroupAssignWindow />}
        {popup?.kind === 'CH_LINK' && <ChLinkWindow />}
        {popup?.kind === 'CH_SORT' && <ChSortWindow />}
        {popup?.kind === 'RECALL_SAFE' && <RecallSafeWindow />}
        {popup?.kind === 'MIX_MINUS' && <MixMinusWindow />}
        {popup?.kind === 'DCA_ROLL_OUT' && <RollOutWindow />}
        {popup?.kind === 'INPUT_DELAY' && <InputDelayWindow />}
        {popup?.kind === 'EQ' && <EqWindow />}
        {popup?.kind === 'DYNAMICS' && <DynamicsWindow />}
        {popup?.kind === 'CH_LIBRARY' && <ChannelLibraryWindow />}
        {popup?.kind === 'MONITOR_WIN' && <MonitorWindows />}
        {popup?.kind === 'STUB' && <Window title={popup.title}>{null}</Window>}
        {popup?.kind === 'LOGIN' && <LoginWindow p={popup} />}
        {popup?.kind === 'PASSWORD_CHANGE' && <PasswordChangeWindow p={popup} />}
        {popup?.kind === 'COMMENT_EDIT' && <CommentEditWindow />}
        {popup?.kind === 'CREATE_USER_KEY' && <CreateUserKeyWindow p={popup} />}
        {popup?.kind === 'SAVE_KEY' && <SaveKeyWindow p={popup} />}
        {popup?.kind === 'DATE_TIME' && <DateTimeWindow p={popup} />}
        {popup?.kind === 'NETWORK' && <NetworkWindow p={popup} />}
        {popup?.kind === 'LOCK_AUTH' && <LockAuthWindow />}
        {popup?.kind === 'WORD_CLOCK' && <WordClockWindow />}
        {popup?.kind === 'CASCADE' && <CascadeWindow p={popup} />}
        {popup?.kind === 'SURROUND_PAN' && <SurroundPanWindow p={popup} />}
        {popup?.kind === 'SURROUND_SETUP' && <SurroundSetupWindow p={popup} />}
        {popup?.kind === 'EXHA_PORT' && <ExHaPortWindow />}
        {popup?.kind === 'EXHA_EDIT' && <ExHaEditWindow p={popup} />}
        {popup?.kind === 'REC_SELECT' && <RecSelectWindow p={popup} />}
        {popup?.kind === 'NUENDO_SETUP' && <NuendoSetupWindow />}
        {popup?.kind === 'DANTE_SETUP' && <DanteSetupWindow p={popup} />}
        {popup?.kind === 'MIDI_GPI' && <MidiGpiWindow p={popup} />}
        {patchConfirm && <ConfirmDialog message={patchConfirm.message} onOk={() => useStore.getState().answerPatch(true)} onCancel={() => useStore.getState().answerPatch(false)} />}
        <ScreenNotice />
      </div>
      <FunctionAccessArea />
      {locked && <ConsoleLockScreen />}
    </div>
  )
}
