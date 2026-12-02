import { useState } from 'react'
import { ChatHeader } from './components/chat/ChatHeader'
import { ChatInput } from './components/chat/ChatInput'
import { MessageList } from './components/chat/MessageList'
import { WelcomeScreen } from './components/chat/WelcomeScreen'
import { useChat } from './hooks/useChat'

export default function App() {
  const [draft, setDraft] = useState('')
  const { messages, liveReply, error, send, retry, reset } = useChat()

  function sendMessage(content: string) {
    if (send(content)) setDraft('')
  }

  function newChat() {
    reset()
    setDraft('')
  }

  return (
    <div className="app-shell">
      <ChatHeader onReset={newChat} />
      <main className="chat-main" aria-label="Dot chat">
        {messages.length ? (
          <MessageList messages={messages} liveReply={liveReply} error={error} onRetry={retry} />
        ) : (
          <WelcomeScreen onPrompt={sendMessage} />
        )}
      </main>
      <ChatInput value={draft} onChange={setDraft} onSend={() => sendMessage(draft)} blocked={Boolean(liveReply || error)} />
    </div>
  )
}