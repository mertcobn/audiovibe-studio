/** Advance widths of ' '…'~' in hundredths of the font size: the LCDs' Source Sans 3 500, the screens' Arial 700. */
const ADVANCE = {
  lcd: '20 30 45 50 50 83 62 26 31 31 43 50 26 32 26 35 50 50 50 50 50 50 50 50 50 50 26 26 50 50 50 43 86 55 59 57 62 53 50 62 66 27 49 59 49 74 65 67 57 67 58 54 54 65 53 79 53 49 54 31 35 31 50 50 55 51 56 46 56 50 30 51 55 25 25 51 26 84 55 55 56 56 36 42 35 55 48 73 46 48 43 31 25 31 50',
  screen: '28 33 47 56 56 89 72 24 33 33 39 58 28 33 28 28 56 56 56 56 56 56 56 56 56 56 33 33 58 58 58 61 98 72 72 72 72 67 61 78 72 28 56 72 61 83 72 78 67 78 72 67 61 72 67 94 67 67 61 33 28 33 58 56 33 56 61 56 61 56 33 61 61 28 28 56 28 89 61 61 61 61 39 56 33 61 56 78 56 56 50 39 28 39 58',
}
const TABLE = { lcd: ADVANCE.lcd.split(' ').map(Number), screen: ADVANCE.screen.split(' ').map(Number) }

export type Font = keyof typeof ADVANCE
/** Width of a line of text; `gap`: letter spacing, `word`: more at a space. */
export const textWidth = (font: Font, text: string, size: number, gap = 0, word = 0) =>
  [...text].reduce((w, c) => w + ((TABLE[font][c.charCodeAt(0) - 32] ?? 80) * size) / 100 + gap + (c === ' ' ? word : 0), 0)
/** What makes a <text> narrower so that it stays within `max`; nothing when it already does (names hold 8 characters). */
export const squeeze = (width: number, max?: number) => (max !== undefined && width > max ? { textLength: max, lengthAdjust: 'spacingAndGlyphs' as const } : {})
