import { useState } from 'react'
import { Check, ChevronRight, Copy } from 'lucide-react'
import Markdown from 'react-markdown'
import rehypeHighlight from 'rehype-highlight'
import type { ChatMessage as Message } from '../../types/chat'
import { Button } from '../ui/button'
import { LoadingIndicator } from './LoadingIndicator'

export function ChatMessage({ message, streaming = false }: { message: Message; streaming?: boolean }) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  if (message.role === 'user') {
    return <article className="message message-user" aria-label="You"><p>{message.content}</p></article>
  }

  const isThinking = streaming && !message.content
  const label = isThinking ? 'Dot is thinking…' : 'Thinking'

  return (
    <article className="message message-assistant" aria-label="Dot">
      <span className="brand-mark" aria-hidden="true"><i /></span>
      <div className="min-w-0">
        <div className="assistant-name">Dot</div>
        {(isThinking || message.thinking) && (
          <details className="thinking-panel">
            <summary>
              <ChevronRight className="thinking-chevron" size={16} aria-hidden="true" />
              {isThinking && <LoadingIndicator />}
              <span>{label}</span>
            </summary>
            <div className="thinking-text" role="region" aria-label="Model thinking" tabIndex={0}>
              {message.thinking || 'Waiting for the model…'}
            </div>
          </details>
        )}
        {message.content && (
          <div className="markdown">
            <Markdown skipHtml disallowedElements={['img']} rehypePlugins={[rehypeHighlight]}
              components={{ pre: ({ children }) => <pre tabIndex={0} role="region" aria-label="Code block">{children}</pre> }}>
              {message.content}
            </Markdown>
          </div>
        )}
        {streaming ? (
          <span className="sr-only" role="status">{isThinking ? label : 'Dot is writing…'}</span>
        ) : (
          <Button className="mt-2 -ml-3.5 min-h-11" variant="ghost" onClick={() => void copy()} aria-label="Copy Dot response">
            {copyStatus === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            <span role="status">{copyStatus === 'copied' ? 'Copied' : copyStatus === 'failed' ? 'Copy failed' : 'Copy'}</span>
          </Button>
        )}
      </div>
    </article>
  )
}
