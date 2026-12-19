/** audiovibe Send (DAW eklentisi): GitHub'daki son sürümün kurulum dosyaları (packages/daw-plugin, imzasız). */
const SEND_DOWNLOAD = 'https://github.com/mertcobn/audiovibe-studio/releases/latest/download/'

export const SEND_FILES = [
  { os: 'mac', href: `${SEND_DOWNLOAD}audiovibe-Send-mac.pkg`, label: 'downloadMac', note: 'unsignedMac', formats: 'AU · VST3 · macOS' },
  { os: 'win', href: `${SEND_DOWNLOAD}audiovibe-Send-win.exe`, label: 'downloadWin', note: 'unsignedWin', formats: 'VST3 · Windows' },
] as const
