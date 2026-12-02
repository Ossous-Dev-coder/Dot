import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import Markdown from 'react-markdown'
import rehypeHighlight from 'rehype-highlight'
import type { ChatMessage as Message } from '../../types/chat'
import { Button } from '../ui/button'

export function ChatMessage({ message }: { message: Message }) {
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

  return (
    <article className="message message-assistant" aria-label="Dot">
      <span className="brand-mark" aria-hidden="true"><i /></span>
      <div className="min-w-0">
        <div className="assistant-name">Dot</div>
        <div className="markdown">
          <Markdown skipHtml disallowedElements={['img']} rehypePlugins={[rehypeHighlight]}
            components={{ pre: ({ children }) => <pre tabIndex={0} role="region" aria-label="Code block">{children}</pre> }}>
            {message.content}
          </Markdown>
        </div>
        <Button className="mt-2 -ml-3.5 min-h-11" variant="ghost" onClick={() => void copy()} aria-label="Copy Dot response">
          {copyStatus === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          <span role="status">{copyStatus === 'copied' ? 'Copied' : copyStatus === 'failed' ? 'Copy failed' : 'Copy'}</span>
        </Button>
      </div>
    </article>
  )
}