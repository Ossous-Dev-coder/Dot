import type { ChatChunk, ChatMessage } from '../types/chat'

import { postJson, SessionExpiredError } from './api'
const interrupted = 'Dot’s reply was interrupted. Try again.'

function parseChunk(data: string): ChatChunk {
  const invalid = 'Dot sent an unreadable chat event. Try again.'
  let chunk: Partial<ChatChunk> | null

  try {
    chunk = JSON.parse(data)
  } catch (error) {
    throw new Error(invalid, { cause: error })
  }

  if (
    (chunk?.type !== 'thinking' && chunk?.type !== 'answer' && chunk?.type !== 'done')
    || typeof chunk.content !== 'string'
  ) throw new Error(invalid)

  return { type: chunk.type, content: chunk.content }
}

export async function* streamReply(
  messages: ChatMessage[],
  signal: AbortSignal,
): AsyncGenerator<ChatChunk> {
  const response = await postJson(
    '/chat/stream',
    { messages: messages.map(({ role, content }) => ({ role, content })) },
    signal,
    'text/event-stream',
  )
  if (response.status === 401) throw new SessionExpiredError()

  if (!response.ok) {
    const detail = response.status >= 500 ? 'Dot is having trouble responding' : 'Dot could not accept this request'
    throw new Error(`${detail} (HTTP ${response.status}). Try again.`)
  }

  const contentType = response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
  if (!response.body || contentType !== 'text/event-stream') {
    throw new Error('Dot did not return a chat stream. Try again.')
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  let data: string[] = []

  try {
    while (true) {
      const { done, value } = await reader.read().catch((error: unknown) => {
        if (signal.aborted) throw error
        throw new Error(interrupted, { cause: error })
      })
      signal.throwIfAborted()
      if (done && !buffer.endsWith('\r')) break

      buffer += value ?? ''
      let lineEnd = /\r\n|[\r\n]/.exec(buffer)
      while (lineEnd) {
        const nextLine = lineEnd.index + lineEnd[0].length
        // A trailing CR may be the first half of a CRLF split across reads.
        if (!done && lineEnd[0] === '\r' && nextLine === buffer.length) break

        const line = buffer.slice(0, lineEnd.index)
        buffer = buffer.slice(nextLine)
        if (line.startsWith('data:')) {
          data.push(line.slice(5).replace(/^ /, ''))
        } else if (line === '' && data.length) {
          const chunk = parseChunk(data.join('\n'))
          data = []
          yield chunk
          if (chunk.type === 'done') return
        }
        lineEnd = /\r\n|[\r\n]/.exec(buffer)
      }
      if (done) break
    }
    throw new Error(interrupted)
  } finally {
    // The terminal event can arrive before the connection closes.
    void reader.cancel().catch(() => { /* The stream may already be errored or aborted. */ })
    reader.releaseLock()
  }
}
