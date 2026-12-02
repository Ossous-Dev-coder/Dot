import { Plus } from 'lucide-react'
import { Button } from '../ui/button'

export function ChatHeader({ onReset }: { onReset: () => void }) {
  return (
    <header className="app-header">
      <div className="brand"><span className="brand-mark" aria-hidden="true"><i /></span>Dot<span className="brand-period">.</span></div>
      <Button variant="outline" className="h-11" onClick={onReset}><Plus aria-hidden="true" />New chat</Button>
    </header>
  )
}