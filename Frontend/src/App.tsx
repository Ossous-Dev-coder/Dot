import { useEffect, useState } from 'react'
import { AuthForm } from './components/AuthForm'
import { Button } from './components/ui/button'
import { isSignedIn, signOut } from './services/authService'
import { ChatHeader } from './components/chat/ChatHeader'
import { ChatInput } from './components/chat/ChatInput'
import { MessageList } from './components/chat/MessageList'
import { WelcomeScreen } from './components/chat/WelcomeScreen'
import { useChat } from './hooks/useChat'

type Session = 'checking' | 'unavailable' | 'signed-in' | 'signed-out' | 'expired'

export default function App() {
  const [session, setSession] = useState<Session>('checking')

  useEffect(() => {
    if (session !== 'checking') return
    const controller = new AbortController()
    isSignedIn(controller.signal).then(
      (signedIn) => {
        if (!controller.signal.aborted) setSession(signedIn ? 'signed-in' : 'signed-out')
      },
      () => {
        if (!controller.signal.aborted) setSession('unavailable')
      },
    )
    return () => controller.abort()
  }, [session])

  if (session === 'signed-in') {
    return <Chat onSessionExpired={() => setSession('expired')} onSignedOut={() => setSession('signed-out')} />
  }

  if (session === 'checking' || session === 'unavailable') {
    return (
      <main className="grid min-h-dvh place-content-center justify-items-center gap-4 p-4 text-center">
        {session === 'checking' ? <p role="status">Checking your session…</p> : (
          <>
            <p role="alert">Could not check your session.</p>
            <Button onClick={() => setSession('checking')}>Try again</Button>
          </>
        )}
      </main>
    )
  }

  return <AuthForm expired={session === 'expired'} onSignedIn={() => setSession('signed-in')} />
}

function Chat({ onSessionExpired, onSignedOut }: { onSessionExpired: () => void; onSignedOut: () => void }) {
  const [draft, setDraft] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const { messages, liveReply, error, send, retry, reset, cancel } = useChat(onSessionExpired)

  async function leaveChat() {
    if (signingOut) return
    cancel()
    setSigningOut(true)
    setSignOutError('')
    try {
      await signOut()
      onSignedOut()
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Could not sign out. Try again.')
      setSigningOut(false)
    }
  }

  function sendMessage(content: string) {
    if (!signingOut && send(content)) setDraft('')
  }

  function newChat() {
    reset()
    setDraft('')
  }

  return (
    <div className="app-shell">
      <ChatHeader onReset={newChat} onSignOut={leaveChat} signingOut={signingOut} />
      <main className="chat-main" aria-label="Dot chat">
        {signOutError && <p role="alert" className="mx-auto mt-4 text-sm text-rose-200">{signOutError}</p>}
        {messages.length ? (
          <MessageList messages={messages} liveReply={liveReply} error={error} onRetry={() => { if (!signingOut) retry() }} />
        ) : (
          <WelcomeScreen onPrompt={sendMessage} />
        )}
      </main>
      <ChatInput value={draft} onChange={setDraft} onSend={() => sendMessage(draft)} blocked={Boolean(signingOut || liveReply || error)} />
    </div>
  )
}