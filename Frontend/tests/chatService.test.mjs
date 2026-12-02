import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true } })
after(() => vite.close())

const { requestReply } = await vite.ssrLoadModule('/src/services/chatService.ts')
const history = [
  { role: 'user', content: 'First question' },
  { role: 'assistant', content: 'First answer' },
  { role: 'user', content: 'Follow-up' },
]
const signal = new AbortController().signal

test('sends the complete history and returns the assistant reply', async (context) => {
  const message = { role: 'assistant', content: 'Follow-up answer' }
  const fetch = context.mock.method(globalThis, 'fetch', async () => Response.json({ message }))

  assert.deepEqual(await requestReply(history, signal), message)
  const [url, options] = fetch.mock.calls[0].arguments
  assert.match(url, /\/api\/chat$/)
  assert.equal(options.method, 'POST')
  assert.equal(options.signal, signal)
  assert.deepEqual(JSON.parse(options.body), { messages: history })
})

test('reports upstream failures with their HTTP status', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }))
  await assert.rejects(requestReply(history, signal), /HTTP 503/)
})

test('rejects an invalid assistant reply', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => Response.json({ message: { role: 'user', content: 'Invalid' } }))
  await assert.rejects(requestReply(history, signal), /invalid reply/)
})

test('reports connection failures', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Network error') })
  await assert.rejects(requestReply(history, signal), /Could not reach Dot/)
})