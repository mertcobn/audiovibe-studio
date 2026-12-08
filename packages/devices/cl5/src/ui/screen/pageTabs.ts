// USER DEFINED key PAGE CHANGE PREVIOUS PAGE / NEXT PAGE: "Display the previous/next page."
// (RM p201). A page is what a tab shows: "Tabs enable you to switch between multiple pages.
// Each tab indicates its page name." (OM p19). With a window open the key turns the window's
// pages, otherwise the screen's. The tab bars carry data-pages="window" or "screen".

/** The tab buttons of a tab bar (other buttons in the same bar are left out). */
const TAB = '.win-tab:not(.us-forguest), .op-tab:not(.more), .mt-tab, .io-tab, .rec-tab, .sb-tab, .oscw-tab'

/**
 * Index of the tab to press, or null. Disabled tabs are skipped; the key stops at the first and
 * last page instead of wrapping around (TODO(verify): the manual does not say).
 */
export function pageStep(tabs: { on: boolean; disabled: boolean }[], dir: 1 | -1): number | null {
  const at = tabs.findIndex((t) => t.on)
  if (at < 0) return null
  for (let i = at + dir; i >= 0 && i < tabs.length; i += dir) if (!tabs[i].disabled) return i
  return null
}

/** Press the previous (-1) or next (+1) tab of the shown window, or of the screen if no window is open. */
export function changePage(dir: 1 | -1, windowOpen: boolean): void {
  const area = document.querySelector('.touch-screen .main-area')
  const bars = area?.querySelectorAll<HTMLElement>(`[data-pages="${windowOpen ? 'window' : 'screen'}"]`)
  const bar = bars?.[bars.length - 1]
  if (!bar) return
  const tabs = [...bar.querySelectorAll<HTMLButtonElement>(TAB)]
  const i = pageStep(
    tabs.map((b) => ({ on: b.classList.contains('on') || b.classList.contains('sb-lit'), disabled: b.disabled })),
    dir,
  )
  if (i !== null) tabs[i].click()
}
