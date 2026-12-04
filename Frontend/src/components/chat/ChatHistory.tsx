import { useEffect, useState } from 'react'
import { SessionExpiredError } from '../../services/api'
import { listConversations } from '../../services/chatService'
import type { ConversationSummary } from '../../types/chat'
import { Button } from '../ui/button'

type HistoryPage = { items: ConversationSummary[] } | { error: string }
const pageSize = 25

export function ChatHistory({ activeId, onOpen, onSessionExpired }: {
  activeId: string | null
  onOpen: (id: string) => void
  onSessionExpired: () => void
}) {
  const [offset, setOffset] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [page, setPage] = useState<HistoryPage | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    listConversations(offset, pageSize, controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) setPage({ items })
      },
      (cause: unknown) => {
        if (controller.signal.aborted) return
        if (cause instanceof SessionExpiredError) onSessionExpired()
        else setPage({ error: cause instanceof Error ? cause.message : 'Could not load chat history.' })
      },
    )
    return () => controller.abort()
  }, [attempt, offset, onSessionExpired])

  function changePage(nextOffset: number) {
    setPage(null)
    setOffset(nextOffset)
  }

  return (
    <section id="chat-history" aria-label="Chat history" className="mx-auto w-full max-w-3xl shrink-0 border-b border-white/10 px-4 py-3">
      {!page && <p role="status" className="text-sm">Loading chat history…</p>}
      {page && 'error' in page && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-rose-200">{page.error}</p>
          <Button variant="outline" onClick={() => { setPage(null); setAttempt(attempt + 1) }}>Try again</Button>
        </div>
      )}
      {page && 'items' in page && (
        <>
          {!page.items.length && <p className="text-sm">{offset ? 'No more chats.' : 'No saved chats yet.'}</p>}
          <ul className="max-h-[30dvh] space-y-1 overflow-y-auto">
            {page.items.map(({ id, firstPrompt }) => (
              <li key={id}>
                <Button
                  variant={activeId === id ? 'outline' : 'ghost'}
                  aria-current={activeId === id ? 'true' : undefined}
                  className="w-full min-w-0 justify-start"
                  onClick={() => onOpen(id)}
                >
                  <span className="truncate">{firstPrompt || 'Untitled chat'}</span>
                </Button>
              </li>
            ))}
          </ul>
          {(offset > 0 || page.items.length === pageSize) && (
            <div className="mt-2 flex gap-2">
              <Button variant="outline" disabled={!offset} onClick={() => changePage(offset - pageSize)}>Previous</Button>
              <Button variant="outline" disabled={page.items.length < pageSize} onClick={() => changePage(offset + pageSize)}>Next</Button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
