import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true } })
after(() => vite.close())

const { streamReply } = await vite.ssrLoadModule('/src/services/chatService.ts')
const history = [
  { role: 'user', content: 'First question' },
  { role: 'assistant', content: 'First answer', thinking: 'Only shown in the UI' },
  { role: 'user', content: 'Follow-up' },
]
const signal = new AbortController().signal

async function readReply(replySignal = signal) {
  const result = []
  for await (const chunk of streamReply(history, replySignal)) result.push(chunk)
  return result
}

function events(body) {
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } })
}

test('streams fragmented SSE, including UTF-8 and CRLF, and sends answer-only history', async (context) => {
  const bytes = new TextEncoder().encode(
    ': keepalive\r\n\r\ndata: {"type":"thinking",\r\ndata: "content":"café"}\r\n\r\n'
    + 'data: {"type":"answer","content":"Follow-up answer"}\n\n'
    + 'data: {"type":"done","content":""}\n\n',
  )
  let cancelled = false
  const body = new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
    },
    cancel() { cancelled = true },
  })
  const fetch = context.mock.method(globalThis, 'fetch', async () => events(body))

  assert.deepEqual(await readReply(), [
    { type: 'thinking', content: 'café' },
    { type: 'answer', content: 'Follow-up answer' },
    { type: 'done', content: '' },
  ])
  assert.equal(cancelled, true)
  const [url, options] = fetch.mock.calls[0].arguments
  assert.match(url, /\/api\/chat\/stream$/)
  assert.equal(options.method, 'POST')
  assert.equal(options.signal, signal)
  assert.deepEqual(JSON.parse(options.body), { messages: history.map(({ role, content }) => ({ role, content })) })
})

test('reports upstream failures with their HTTP status', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }))
  await assert.rejects(readReply(), /HTTP 503/)
})

test('rejects invalid events and non-stream responses', async (context) => {
  const fetch = context.mock.method(globalThis, 'fetch', async () => events('data: {"type":"answer"}\n\n'))
  await assert.rejects(readReply(), /unreadable chat event/)
  fetch.mock.mockImplementation(async () => Response.json({}))
  await assert.rejects(readReply(), /did not return a chat stream/)
})

test('rejects a stream that closes before its done event', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => events('data: {"type":"answer","content":"Partial"}\n\n'))
  await assert.rejects(readReply(), /reply was interrupted/)
})

test('reports connection failures', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Network error') })
  await assert.rejects(readReply(), /Could not reach Dot/)
})
