import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import type { Language } from '../domain/money'

export type VoiceProblem = 'denied' | 'missing' | 'network' | 'silent' | 'language' | 'failed'
export type Offline = 'installed' | 'downloadable' | 'unknown'

interface VoicePlugin {
  check: (o: { language: string }) => Promise<{ available: boolean; offline: Offline }>
  download: (o: { language: string }) => Promise<void>
  start: (o: { language: string }) => Promise<void>
  stop: () => Promise<void>
  cancel: () => Promise<void>
  addListener: {
    (name: 'text', listener: (e: { text: string }) => void): Promise<PluginListenerHandle>
    (name: 'end', listener: (e: { problem: VoiceProblem | '' }) => void): Promise<PluginListenerHandle>
  }
}

const phone = Capacitor.isNativePlatform() ? registerPlugin<VoicePlugin>('Voice') : null
const tag = (language: Language) => (language === 'bn' ? 'bn-BD' : 'en-US')

export interface VoiceSession {
  /** Stops listening and waits for the last words. */
  stop: () => void
  /** Stops at once. No more handlers are called. */
  cancel: () => void
}

interface Handlers {
  onText: (text: string) => void
  /** Called once. The problem is null when speech was read normally. */
  onEnd: (problem: VoiceProblem | null) => void
}

export async function checkVoice(language: Language) {
  if (phone) return phone.check({ language: tag(language) })
  return { available: Boolean(browserRecognition), offline: 'unknown' as Offline }
}

export async function downloadVoice(language: Language) {
  if (!phone) throw new Error('unsupported')
  await phone.download({ language: tag(language) })
}

export function startVoice(language: Language, { onText, onEnd }: Handlers): VoiceSession {
  let active = true
  const finish = (problem: VoiceProblem | null) => {
    if (!active) return
    active = false
    onEnd(problem)
  }
  const text = (value: string) => active && onText(value)
  return phone ? phoneSession(phone, language, text, finish, () => (active = false)) : browserSession(language, text, finish, () => (active = false))
}

function phoneSession(plugin: VoicePlugin, language: Language, onText: (t: string) => void, finish: (p: VoiceProblem | null) => void, silence: () => void): VoiceSession {
  const listeners = [plugin.addListener('text', (e) => onText(e.text)), plugin.addListener('end', (e) => end(e.problem || null))]
  const tidy = () => listeners.forEach((l) => void l.then((handle) => handle.remove()))
  const end = (problem: VoiceProblem | null) => {
    tidy()
    finish(problem)
  }
  Promise.all(listeners)
    .then(() => plugin.start({ language: tag(language) }))
    .catch((error: { code?: string }) => end((['denied', 'missing'] as const).find((c) => c === error.code) ?? 'failed'))
  return {
    stop: () => void plugin.stop(),
    cancel: () => {
      silence()
      tidy()
      void plugin.cancel()
    },
  }
}

// Browser speech, only for `npm run dev`

interface BrowserRecognition {
  lang: string
  interimResults: boolean
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onerror: (event: { error: string }) => void
  onend: () => void
  start: () => void
  stop: () => void
  abort: () => void
}

const browser = globalThis as unknown as Record<string, (new () => BrowserRecognition) | undefined>
const browserRecognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition

function browserSession(language: Language, onText: (t: string) => void, finish: (p: VoiceProblem | null) => void, silence: () => void): VoiceSession {
  if (!browserRecognition) {
    queueMicrotask(() => finish('missing'))
    return { stop: () => {}, cancel: silence }
  }
  const session = new browserRecognition()
  const problems: Record<string, VoiceProblem> = { 'not-allowed': 'denied', network: 'network', 'no-speech': 'silent' }
  session.lang = tag(language)
  session.interimResults = true
  session.onresult = ({ results }) => onText(Array.from(results, (r) => r[0]?.transcript ?? '').join(' ').trim())
  session.onerror = ({ error }) => finish(problems[error] ?? 'failed')
  session.onend = () => finish(null)
  session.start()
  return {
    stop: () => session.stop(),
    cancel: () => {
      silence()
      session.abort()
    },
  }
}
