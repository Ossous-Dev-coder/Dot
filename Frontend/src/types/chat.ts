export type ChatRole = 'user' | 'assistant'

export interface ChatMessage {
  role: ChatRole
  content: string
  thinking?: string
}

export interface ChatChunk {
  type: 'thinking' | 'answer' | 'done'
  content: string
}
