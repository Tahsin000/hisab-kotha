import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'

export const THEMES = ['system', 'light', 'dark'] as const
export type Theme = (typeof THEMES)[number]
export const asTheme = (value?: string): Theme => THEMES.find((t) => t === value) ?? 'system'

const dark = matchMedia('(prefers-color-scheme: dark)')
let chosen: Theme = 'system'

function paint() {
  const isDark = chosen === 'system' ? dark.matches : chosen === 'dark'
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
  // DARK here means "for a dark background", so it gives light status bar icons.
  if (Capacitor.isNativePlatform()) void SystemBars.setStyle({ style: isDark ? SystemBarsStyle.Dark : SystemBarsStyle.Light })
}
dark.addEventListener('change', paint)

export function applyTheme(theme: Theme) {
  chosen = theme
  paint()
}
