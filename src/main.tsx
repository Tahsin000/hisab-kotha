import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App, OpenProblem } from './App'
import { createDriver } from './data/driver'
import { openRepository } from './data/repository'
import { listenForBack } from './platform/back'
import { applyTheme } from './ui/theme'
import './ui/app.css'

applyTheme('system')
listenForBack()

const root = createRoot(document.getElementById('root')!)

async function start() {
  const repository = await openRepository(createDriver())
  if (import.meta.env.DEV) await (await import('./preview-data')).fillPreview(repository, new URLSearchParams(location.search))
  const book = await repository.load()
  root.render(<StrictMode><App repository={repository} first={book} /></StrictMode>)
}

start().catch((error: Error) => {
  console.error(error)
  root.render(<OpenProblem newer={error.message === 'NEWER_DATABASE'} />)
})
