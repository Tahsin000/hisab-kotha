import { Capacitor, registerPlugin } from '@capacitor/core'

interface FilesPlugin {
  save: (o: { name: string; mime: string; text: string }) => Promise<{ saved: boolean }>
}
const phone = Capacitor.isNativePlatform() ? registerPlugin<FilesPlugin>('Files') : null

/** False when the person closed the "save as" screen. Throws when writing failed. */
export async function saveFile(name: string, mime: string, text: string): Promise<boolean> {
  if (phone) return (await phone.save({ name, mime, text })).saved
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: mime }))
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
  return true
}
