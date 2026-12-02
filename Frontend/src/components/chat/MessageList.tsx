import { useEffect, useRef } from 'react'
import { CircleAlert, RotateCw } from 'lucide-react'
import { ChatMessage } from './ChatMessage'
import { LoadingIndicator } from './LoadingIndicator'
import { Button } from '../ui/button'
import type { ChatMessage as Message } from '../../types/chat'

interface MessageListProps {
  messages: Message[]
  pending: boolean
  error: string | null
  onRetry: () => void
}

export function MessageList({ messages, pending, error, onRetry }: MessageListProps) {
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [messages, pending, error])

  return (
    <div className="transcript">
      <div role="log" aria-label="Conversation" aria-relevant="additions">
        {messages.map((message, index) => <ChatMessage key={index} message={message} />)}
      </div>
      {pending && <LoadingIndicator />}
      {error && (
        <div className="chat-error">
          <p role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</p>
          <Button className="min-h-11" variant="outline" onClick={onRetry}><RotateCw aria-hidden="true" />Retry</Button>
        </div>
      )}
      <div ref={end} />
    </div>
  )
}