import { Capacitor, registerPlugin } from '@capacitor/core'

interface FilesPlugin {
  save: (o: { name: string; mime: string; text: string }) => Promise<{ saved: boolean }>
  share: (o: { images: string[] }) => Promise<void>
}
const phone = Capacitor.isNativePlatform() ? registerPlugin<FilesPlugin>('Files') : null

/** False when the person closed the "save as" screen. Throws when writing failed. */
export async function saveFile(name: string, mime: string, text: string): Promise<boolean> {
  if (phone) return (await phone.save({ name, mime, text })).saved
  download(name, new Blob([text], { type: mime }))
  return true
}

function download(name: string, blob: Blob) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
}

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1]!)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

/** Opens Android's share screen. In the browser preview the pictures are downloaded instead. */
export async function sharePictures(pictures: Blob[]) {
  if (phone) return phone.share({ images: await Promise.all(pictures.map(toBase64)) })
  pictures.forEach((p, i) => download(`hisab-kotha-${i + 1}.png`, p))
}
