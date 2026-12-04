import { useEffect, useRef, useState } from 'react'
import { SessionExpiredError } from '../services/api'
import { streamReply } from '../services/chatService'
import type { ChatMessage } from '../types/chat'

export function useChat(onSessionExpired: () => void) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [liveReply, setLiveReply] = useState<ChatMessage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const activeRequest = useRef<AbortController | null>(null)

  useEffect(() => () => {
    activeRequest.current?.abort()
    activeRequest.current = null
  }, [])

  async function sendHistory(history: ChatMessage[]) {
    if (activeRequest.current) return

    const controller = new AbortController()
    activeRequest.current = controller
    let reply: ChatMessage = { role: 'assistant', content: '', thinking: '' }
    setMessages(history)
    setLiveReply(reply)
    setError(null)

    try {
      for await (const chunk of streamReply(history, controller.signal)) {
        if (activeRequest.current !== controller) return
        if (chunk.type === 'done') break

        reply = chunk.type === 'thinking'
          ? { ...reply, thinking: (reply.thinking ?? '') + chunk.content }
          : { ...reply, content: reply.content + chunk.content }
        setLiveReply(reply)
      }
      if (activeRequest.current !== controller) return
      if (!reply.content.trim()) throw new Error('Dot returned an empty reply. Try again.')
      setMessages([...history, reply])
    } catch (error) {
      if (activeRequest.current === controller) {
        if (error instanceof SessionExpiredError) onSessionExpired()
        else setError(error instanceof Error ? error.message : 'Something went wrong. Try again.')
      }
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null
        setLiveReply(null)
      }
    }
  }

  function send(content: string) {
    const trimmed = content.trim()
    if (!trimmed || activeRequest.current || error) return false

    void sendHistory([...messages, { role: 'user', content: trimmed }])
    return true
  }

  function retry() {
    if (error) void sendHistory(messages)
  }

  function cancel() {
    if (activeRequest.current) {
      activeRequest.current.abort()
      activeRequest.current = null
      setLiveReply(null)
      setError('Reply canceled. Try again.')
    }
  }

  function reset() {
    cancel()
    setMessages([])
    setError(null)
  }

  return { messages, liveReply, error, send, retry, reset, cancel }
}
