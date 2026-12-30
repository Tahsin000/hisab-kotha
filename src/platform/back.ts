import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useEffect, useRef } from 'react'

type Handler = () => void
const handlers: Handler[] = []

/** Sends Android's back button to the newest active handler. With none, the app goes to the background. */
export function listenForBack() {
  if (!Capacitor.isNativePlatform()) return
  void App.addListener('backButton', () => {
    const last = handlers.at(-1)
    if (last) last()
    else void App.minimizeApp()
  })
}

export function useBack(active: boolean, handler: Handler) {
  const latest = useRef(handler)
  latest.current = handler
  useEffect(() => {
    if (!active) return
    const entry = () => latest.current()
    handlers.push(entry)
    return () => void handlers.splice(handlers.indexOf(entry), 1)
  }, [active])
}
