import type { ChatMessage } from '../types/chat'

const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')

export async function requestReply(messages: ChatMessage[], signal: AbortSignal): Promise<ChatMessage> {
  let response: Response
  try {
    response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal,
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error('Could not reach Dot. Check your connection and try again.', { cause: error })
  }

  if (!response.ok) {
    const detail = response.status >= 500 ? 'Dot is having trouble responding' : 'Dot could not accept this request'
    throw new Error(`${detail} (HTTP ${response.status}). Try again.`)
  }

  const payload = await response.json().catch((error: unknown) => {
    throw new Error('Dot returned an unreadable response. Try again.', { cause: error })
  }) as { message?: Partial<ChatMessage> } | null

  const message = payload?.message
  if (message?.role !== 'assistant' || typeof message.content !== 'string' || !message.content.trim()) {
    throw new Error('Dot returned an empty or invalid reply. Try again.')
  }

  return { role: message.role, content: message.content }
}