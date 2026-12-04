import { Plus } from 'lucide-react'
import { Button } from '../ui/button'

export function ChatHeader({ onReset, onSignOut, signingOut, historyOpen, onToggleHistory }: {
  onReset: () => void
  onSignOut: () => void
  signingOut: boolean
  historyOpen: boolean
  onToggleHistory: () => void
}) {
  return (
    <header className="app-header">
      <div className="brand"><span className="brand-mark" aria-hidden="true"><i /></span>Dot<span className="brand-period">.</span></div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" className="h-11" disabled={signingOut} aria-expanded={historyOpen} onClick={onToggleHistory}>History</Button>
        <Button variant="outline" className="h-11" disabled={signingOut} onClick={onReset}><Plus aria-hidden="true" />New chat</Button>
        <Button variant="ghost" className="h-11" disabled={signingOut} onClick={onSignOut}>{signingOut ? 'Signing out…' : 'Sign out'}</Button>
      </div>
    </header>
  )
}