import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useText } from './language'

export function TopBar({ title, onBack, children }: { title: string; onBack?: () => void; children?: ReactNode }) {
  const { t } = useText()
  return (
    <header className="topbar">
      {onBack && <button className="icon-button back" aria-label={t.back} onClick={onBack}><ArrowLeft size={20} strokeWidth={1.75} /></button>}
      <h1>{title}</h1>
      {children}
    </header>
  )
}
