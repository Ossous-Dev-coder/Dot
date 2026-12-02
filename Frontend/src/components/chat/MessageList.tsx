import { useEffect, useRef } from 'react'
import { CircleAlert, RotateCw } from 'lucide-react'
import { ChatMessage } from './ChatMessage'
import { Button } from '../ui/button'
import type { ChatMessage as Message } from '../../types/chat'

interface MessageListProps {
  messages: Message[]
  liveReply: Message | null
  error: string | null
  onRetry: () => void
}

export function MessageList({ messages, liveReply, error, onRetry }: MessageListProps) {
  const end = useRef<HTMLDivElement>(null)
  const visibleMessages = liveReply ? [...messages, liveReply] : messages

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: liveReply ? 'instant' : 'auto' })
  }, [messages, liveReply, error])

  return (
    <div className="transcript">
      <div role="log" aria-label="Conversation" aria-relevant="additions">
        {visibleMessages.map((message, index) => (
          <ChatMessage key={index} message={message} streaming={message === liveReply} />
        ))}
      </div>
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
