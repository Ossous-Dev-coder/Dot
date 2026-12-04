import { useEffect, useRef, useState } from 'react'
import { SessionExpiredError } from '../services/api'
import { createConversation, getConversation, streamReply } from '../services/chatService'
import type { ChatMessage, SendMessage } from '../types/chat'

export function useChat(onSessionExpired: () => void) {
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [liveReply, setLiveReply] = useState<ChatMessage | null>(null)
  const [pending, setPending] = useState<SendMessage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)
  const [openError, setOpenError] = useState<{ id: string; message: string } | null>(null)
  const activeRequest = useRef<AbortController | null>(null)

  useEffect(() => () => {
    activeRequest.current?.abort()
    activeRequest.current = null
  }, [])

  function reportError(cause: unknown, showError: (message: string) => void) {
    if (cause instanceof SessionExpiredError) onSessionExpired()
    else showError(cause instanceof Error ? cause.message : 'Something went wrong. Try again.')
  }

  async function generate(message: SendMessage, history: ChatMessage[]) {
    if (activeRequest.current) return

    const controller = new AbortController()
    activeRequest.current = controller
    let reply: ChatMessage = { role: 'assistant', content: '', thinking: '' }
    setPending(message)
    setMessages(history)
    setLiveReply(reply)
    setError(null)

    try {
      const id = conversationId ?? (await createConversation(controller.signal)).id
      if (activeRequest.current !== controller) return
      setConversationId(id)

      for await (const chunk of streamReply(id, message, controller.signal)) {
        if (activeRequest.current !== controller) return
        if (chunk.type === 'done') break

        reply = chunk.type === 'thinking'
          ? { ...reply, thinking: (reply.thinking ?? '') + chunk.content }
          : { ...reply, content: reply.content + chunk.content }
        setLiveReply(reply)
      }
      if (activeRequest.current !== controller) return
      setMessages([...history, { ...reply, content: reply.content || 'Popuq returned an empty reply.' }])
      setPending(null)
    } catch (cause) {
      if (activeRequest.current === controller) reportError(cause, setError)
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null
        setLiveReply(null)
      }
    }
  }

  async function openConversation(id: string) {
    reset()
    const controller = new AbortController()
    activeRequest.current = controller
    setOpening(true)

    try {
      const transcript = await getConversation(id, controller.signal)
      if (activeRequest.current !== controller) return

      setConversationId(transcript.id)
      setMessages(transcript.turns.flatMap<ChatMessage>(({ prompt, answer }) => [
        { role: 'user', content: prompt },
        ...(answer === null ? [] : [{ role: 'assistant' as const, content: answer || 'Popuq returned an empty reply.' }]),
      ]))
      const lastTurn = transcript.turns.at(-1)
      if (lastTurn?.answer === null) {
        setPending({ requestId: lastTurn.requestId, content: lastTurn.prompt })
        setError('This message has no saved reply. Try again.')
      }
    } catch (cause) {
      if (activeRequest.current === controller) {
        reportError(cause, (message) => setOpenError({ id, message }))
      }
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null
        setOpening(false)
      }
    }
  }

  function send(content: string) {
    const trimmed = content.trim()
    if (!trimmed || activeRequest.current || pending || openError) return false

    const message = { requestId: crypto.randomUUID(), content: trimmed }
    void generate(message, [...messages, { role: 'user', content: trimmed }])
    return true
  }

  function retry() {
    if (pending && error) void generate(pending, messages)
  }

  function cancel() {
    if (!activeRequest.current) return
    activeRequest.current.abort()
    activeRequest.current = null
    setOpening(false)
    setLiveReply(null)
    if (pending) setError('Reply canceled. Try again.')
  }

  function reset() {
    cancel()
    setConversationId(null)
    setMessages([])
    setPending(null)
    setError(null)
    setOpenError(null)
  }

  return { conversationId, messages, liveReply, error, opening, openError, openConversation, send, retry, reset, cancel }
}
