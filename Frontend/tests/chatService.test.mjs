import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true } })
after(() => vite.close())

const { streamReply } = await vite.ssrLoadModule('/src/services/chatService.ts')
const { SessionExpiredError } = await vite.ssrLoadModule('/src/services/api.ts')
const { isSignedIn, submitCredentials, signOut } = await vite.ssrLoadModule('/src/services/authService.ts')

function mockProtectedFetch(context, handler) {
  return context.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/api/auth/csrf')) return Response.json({ token: 'request-token' })
    return handler(url, options)
  })
}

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
  const fetch = mockProtectedFetch(context, async () => events(body))

  assert.deepEqual(await readReply(), [
    { type: 'thinking', content: 'café' },
    { type: 'answer', content: 'Follow-up answer' },
    { type: 'done', content: '' },
  ])
  assert.equal(cancelled, true)
  const [url, options] = fetch.mock.calls[1].arguments
  assert.match(url, /\/api\/chat\/stream$/)
  assert.match(fetch.mock.calls[0].arguments[0], /\/api\/auth\/csrf$/)
  assert.equal(options.method, 'POST')
  assert.equal(options.credentials, 'include')
  assert.equal(options.headers.get('X-CSRF-TOKEN'), 'request-token')
  assert.equal(options.signal, signal)
  assert.deepEqual(JSON.parse(options.body), { messages: history.map(({ role, content }) => ({ role, content })) })
})

test('reports upstream failures with their HTTP status', async (context) => {
  mockProtectedFetch(context, async () => new Response(null, { status: 503 }))
  await assert.rejects(readReply(), /HTTP 503/)
})

test('rejects invalid events and non-stream responses', async (context) => {
  let reply = events('data: {"type":"answer"}\n\n')
  mockProtectedFetch(context, async () => reply)
  await assert.rejects(readReply(), /unreadable chat event/)
  reply = Response.json({})
  await assert.rejects(readReply(), /did not return a chat stream/)
})

test('rejects a stream that closes before its done event', async (context) => {
  mockProtectedFetch(context, async () => events('data: {"type":"answer","content":"Partial"}\n\n'))
  await assert.rejects(readReply(), /reply was interrupted/)
})

test('reports connection failures', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Network error') })
  await assert.rejects(readReply(), /Could not reach Dot/)
})

test('tells the chat UI when the session expires', async (context) => {
  mockProtectedFetch(context, async () => new Response(null, { status: 401 }))
  await assert.rejects(readReply(), SessionExpiredError)
})

test('checks sessions, registers, signs in, and signs out using the cookie and antiforgery API', async (context) => {
  let signedIn = false
  const credentials = { email: 'test@example.com', password: 'Test-password1!' }
  const fetch = mockProtectedFetch(context, async (url, options) => {
    assert.equal(options.credentials, 'include')
    const action = url.split('/').at(-1)
    if (action === 'me') return signedIn ? Response.json({ id: 'user-id' }) : new Response(null, { status: 401 })
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.get('X-CSRF-TOKEN'), 'request-token')
    if (action === 'logout') {
      signedIn = false
      return new Response(null, { status: 204 })
    }
    assert.deepEqual(JSON.parse(options.body), credentials)
    if (action === 'register') return new Response(null, { status: 201 })
    assert.equal(action, 'login')
    signedIn = true
    return new Response(null, { status: 204 })
  })

  assert.equal(await isSignedIn(), false)
  await submitCredentials('register', credentials.email, credentials.password)
  await submitCredentials('login', credentials.email, credentials.password)
  assert.equal(await isSignedIn(), true)
  await signOut()
  assert.equal(await isSignedIn(), false)
  assert.equal(fetch.mock.calls.filter(({ arguments: [url] }) => url.endsWith('/auth/csrf')).length, 3)
})

test('surfaces registration validation and refuses to post without a CSRF token', async (context) => {
  const fetch = mockProtectedFetch(context, async () => Response.json({
    errors: { Password: ['Password needs a symbol.'] },
  }, { status: 400 }))
  await assert.rejects(submitCredentials('register', 'test@example.com', 'invalid'), /Password needs a symbol/)
  fetch.mock.mockImplementation(async () => Response.json({}))
  await assert.rejects(readReply(), /invalid security token/)
  assert.equal(fetch.mock.callCount(), 3)
})
