import { useEffect, useRef, useState } from 'react'
import { AuthForm } from './components/AuthForm'
import { Button } from './components/ui/button'
import { isSignedIn, signOut } from './services/authService'
import { ChatHeader } from './components/chat/ChatHeader'
import { ChatHistory } from './components/chat/ChatHistory'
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
  const [historyOpen, setHistoryOpen] = useState(false)
  const main = useRef<HTMLElement>(null)
  const chat = useChat(onSessionExpired)
  const { messages, liveReply, error, opening, openError } = chat

  async function leaveChat() {
    if (signingOut) return
    chat.cancel()
    setHistoryOpen(false)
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
    if (!signingOut && chat.send(content)) {
      setDraft('')
      setHistoryOpen(false)
    }
  }

  function newChat() {
    chat.reset()
    setDraft('')
    setHistoryOpen(false)
  }

  function openChat(id: string) {
    setHistoryOpen(false)
    setDraft('')
    void chat.openConversation(id)
    main.current?.focus()
  }

  return (
    <div className="app-shell">
      <div>
        <ChatHeader
          onReset={newChat}
          onSignOut={leaveChat}
          signingOut={signingOut}
          historyOpen={historyOpen}
          onToggleHistory={() => setHistoryOpen(!historyOpen)}
        />
        {historyOpen && <ChatHistory activeId={chat.conversationId} onOpen={openChat} onSessionExpired={onSessionExpired} />}
      </div>
      <main ref={main} tabIndex={-1} className="chat-main" aria-label="Dot chat">
        {signOutError && <p role="alert" className="mx-auto mt-4 text-sm text-rose-200">{signOutError}</p>}
        {opening && <p role="status" className="mx-auto mt-4 text-sm">Opening chat…</p>}
        {openError && (
          <div className="mx-auto mt-4 flex flex-wrap items-center gap-3 px-4">
            <p role="alert" className="text-sm text-rose-200">{openError.message}</p>
            <Button variant="outline" disabled={signingOut} onClick={() => openChat(openError.id)}>Try again</Button>
          </div>
        )}
        {!opening && !openError && (messages.length ? (
          <MessageList messages={messages} liveReply={liveReply} error={error} onRetry={() => { if (!signingOut) chat.retry() }} />
        ) : (
          <WelcomeScreen onPrompt={sendMessage} />
        ))}
      </main>
      <ChatInput value={draft} onChange={setDraft} onSend={() => sendMessage(draft)} blocked={Boolean(signingOut || opening || openError || liveReply || error)} />
    </div>
  )
}