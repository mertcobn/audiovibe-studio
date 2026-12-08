// Channel icons and sample names on the PATCH/NAME ICON tab (RM p28 screenshot).

export const CHANNEL_ICONS = [
  'Kick', 'Snare', 'Hi-Hat', 'Tom', 'DrumKit', 'Perc.', 'A.Bass', 'Strings',
  'E.Bass', 'A.Guitar', 'E.Guitar', 'BassAmp', 'GuitarAmp', 'Trumpet', 'Trombone', 'Saxophone',
  'Piano', 'Organ', 'Keyboard', 'Male', 'Female', 'Choir', 'Dynamic', 'Condenser',
  'Wireless', 'Podium', 'Wedge', '2way', 'In-Ear', 'Effector', 'Media1', 'Media2',
  'Video', 'Mixer', 'PC', 'Processor', 'Audience', 'Star1', 'Star2', 'Blank',
]

/**
 * Sample names offered for an icon. Only the "Dynamic" set is shown in the manual (RM p28).
 * TODO(verify): sample names of the other icons.
 */
export function sampleNames(icon: string): string[] {
  if (icon === 'Dynamic') return ['Vocal', 'Vo', 'Cho', 'Dynamic', 'Inst', 'Perc.', 'MC', 'Talkback']
  if (icon === 'Blank') return []
  return [icon]
}

/** Longest channel name. TODO(verify): not stated in the manuals. */
export const CHANNEL_NAME_MAX = 8
