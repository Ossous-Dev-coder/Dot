import { useEffect, useRef, useState } from 'react'
import { requestReply } from '../services/chatService'
import type { ChatMessage } from '../types/chat'

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const activeRequest = useRef<AbortController | null>(null)

  useEffect(() => () => activeRequest.current?.abort(), [])

  async function sendHistory(history: ChatMessage[]) {
    if (activeRequest.current) return

    const controller = new AbortController()
    activeRequest.current = controller
    setMessages(history)
    setPending(true)
    setError(null)

    try {
      const reply = await requestReply(history, controller.signal)
      if (activeRequest.current === controller) setMessages([...history, reply])
    } catch (error) {
      if (activeRequest.current === controller) {
        setError(error instanceof Error ? error.message : 'Something went wrong. Try again.')
      }
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null
        setPending(false)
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

  function reset() {
    activeRequest.current?.abort()
    activeRequest.current = null
    setMessages([])
    setError(null)
    setPending(false)
  }

  return { messages, pending, error, send, retry, reset }
}