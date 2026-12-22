import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { EventEmitter, once } from 'node:events'
import test from 'node:test'
import WebSocket, { WebSocketServer } from 'ws'
import { CloudIntegration, CloudIntegrationError, CloudIntegrationValidationError } from './index.js'

const recipient = { accountId: 'user +&/', agentId: 'agent-1' }
const input = { messageId: 'id-1', message: '任务完成 ✓' }
const frame = { ...recipient, ...input, timestamp: 1700000000000 }
const subscription = { ...recipient, client: 'receiver + 测试', onError: assert.fail }
const realtimeSk = 'fixture-only'
const accepted = { code: 0, data: true }
const base = 'https://rcs.rokid.com/metis/openservice/ws/'

function expectedSign(...values) {
  return createHash('md5').update(values.join('') + realtimeSk, 'utf8').digest('hex')
}

test('a bound message object sends and pulls by HTTPS without a receiver', async () => {
  const calls = []
  let sockets = 0
  const cloud = new CloudIntegration({
    realtimeSk,
    WebSocket: class { constructor() { sockets++ } },
    fetch: async (url, options) => {
      calls.push([url, JSON.parse(options.body)])
      return Response.json(url.endsWith('/sendMessage') ? accepted : { code: 0, data: [frame] })
    },
  })
  assert.equal('sendMessage' in cloud, false)
  assert.equal('pullUnread' in cloud, false)
  const target = { ...recipient }
  const messages = cloud.connectMessages(target)
  target.accountId = 'changed'
  target.agentId = 'changed'
  await messages.send({ ...input, ...target })
  assert.deepEqual((await messages.pullUnread()).data, [frame])
  assert.deepEqual(calls, [
    [base + 'sendMessage', { ...recipient, ...input }],
    [base + 'pullUnread', recipient],
  ])
  assert.equal(await messages.close(), undefined)
  assert.equal(sockets, 0)
})

test('send signs only transmitted values, including explicit expiration and UTF-8 text', async () => {
  const requests = []
  const cloud = new CloudIntegration({
    realtimeSk, token: 'notification', accessToken: 'account',
    endpoint: 'https://example.test/notify', aiuiEndpoint: 'https://example.test/',
    fetch: async (url, options) => {
      requests.push({ url, ...options })
      return Response.json(accepted)
    },
  })
  const messages = cloud.connectMessages(recipient)
  for (const expiration of [undefined, 1, 7]) {
    const body = expiration === undefined ? input : { ...input, expiration }
    assert.deepEqual(await messages.send({ ...body, ignored: 'extra' }), accepted)
    const { method, url, body: json, headers, redirect } = requests.at(-1)
    assert.equal(url, base + 'sendMessage')
    assert.equal(method, 'POST')
    assert.equal(redirect, 'error')
    assert.deepEqual(JSON.parse(json), { ...recipient, ...body })
    assert.deepEqual(Object.keys(headers).sort(), ['Content-Type', 'sign'])
    assert.equal(headers['Content-Type'], 'application/json')
    assert.ok(headers.sign === expectedSign(recipient.accountId, recipient.agentId, expiration ?? '', input.message, input.messageId))
  }
  assert.equal(requests.length, 3)
})

test('messaging credentials coexist with the original notification and cache settings', async () => {
  const requests = []
  const cloud = new CloudIntegration({
    token: 'notification', accessToken: 'account', realtimeSk, aiuiEndpoint: 'https://example.test',
    fetch: async (url, { headers }) => {
      requests.push({ url, headers })
      return Response.json({ code: 1, data: { success: true } })
    },
  })
  await cloud.sendNotification({
    accountId: recipient.accountId, messageId: input.messageId, message: { agentId: recipient.agentId, content: input.message },
  })
  await cloud.saveTemporaryMessage(recipient.agentId, '/page', { customData: 'example', content: input.message })
  assert.deepEqual(requests, [
    {
      url: 'https://rcs.rokid.com/metis/callback/message',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer notification' },
    },
    {
      url: 'https://example.test/metis/openApi/v1/cacheAIUIMessage',
      headers: { 'Content-Type': 'application/json', access_token: 'account' },
    },
  ])
})

test('only explicit token mode sends the account credential, only on send', async () => {
  const requests = []
  const cloud = new CloudIntegration({
    token: 'notification', accessToken: 'account',
    fetch: async (_, options) => {
      requests.push(options)
      return Response.json(accepted)
    },
    WebSocket: class { constructor() { assert.fail('unexpected WebSocket') } },
  })
  const messages = cloud.connectMessages(subscription)
  const max = { messageId: 'i'.repeat(32), message: '文'.repeat(1024) }
  await messages.send({ ...max, auth: 'access_token' })
  assert.deepEqual(JSON.parse(requests[0].body), { ...recipient, ...max })
  assert.deepEqual(requests[0].headers, { 'Content-Type': 'application/json', access_token: 'account' })
  await assert.rejects(messages.send(input), /realtimeSk/)
  await assert.rejects(messages.pullUnread(), /realtimeSk/)
  messages.onMessage(assert.fail)
  await assert.rejects(messages.open(), /realtimeSk/)
  await messages.close()
  assert.equal(requests.length, 1)
})

test('validates fields and credentials before opening a transport', async () => {
  const cloud = new CloudIntegration({ realtimeSk, fetch: assert.fail, WebSocket: class { constructor() { assert.fail() } } })
  assert.throws(() => new CloudIntegration({ realtimeSk: '' }), CloudIntegrationValidationError)
  const messages = cloud.connectMessages(subscription)
  for (const patch of [
    { messageId: '' }, { messageId: 'x'.repeat(33) }, { message: 'x'.repeat(1025) },
    { message: {} }, { message: '' },
    { auth: 'token' }, { auth: 'access_token' },
    ...[0, 8, 1.5, '1', null, false].map(expiration => ({ expiration })),
  ]) {
    await assert.rejects(messages.send({ ...input, ...patch }), CloudIntegrationValidationError)
  }
  for (const patch of [{ client: '' }, { onError: null }, { agentId: null }, { accountId: 10 }]) {
    assert.throws(() => cloud.connectMessages({ ...subscription, ...patch }), CloudIntegrationValidationError)
  }
  assert.throws(() => messages.onMessage(null), CloudIntegrationValidationError)
  await assert.rejects(messages.open(), /onMessage/)
  for (const options of [recipient, { ...recipient, client: 'test' }]) {
    const receiver = cloud.connectMessages(options)
    receiver.onMessage(assert.fail)
    await assert.rejects(receiver.open(), CloudIntegrationValidationError)
    await receiver.close()
  }
  await assert.rejects(cloud.getToken(), /accessToken/)
  await assert.rejects(cloud.sendNotification({}), /token/)
})

test('pullUnread signs the two IDs and returns the full envelope, including an empty list', async () => {
  for (const data of [[frame], []]) {
    const payload = { code: 0, data, uuid: 'request' }
    let request
    const cloud = new CloudIntegration({
      realtimeSk, accessToken: 'account',
      fetch: async (url, options) => {
        request = { url, ...options }
        return Response.json(payload)
      },
    })
    const messages = cloud.connectMessages(recipient)
    assert.deepEqual(await messages.pullUnread(), payload)
    assert.equal(request.method, 'POST')
    assert.equal(request.url, base + 'pullUnread')
    assert.deepEqual(JSON.parse(request.body), recipient)
    assert.deepEqual(Object.keys(request.headers).sort(), ['Content-Type', 'sign'])
    assert.ok(request.headers.sign === expectedSign(recipient.accountId, recipient.agentId))
  }
})

test('HTTP and business errors expose status and code without echoing service or parser text', async () => {
  for (const [fetch, status, code] of [
    [async () => { throw new Error('sensitive') }],
    [async () => new Response('sensitive'), 200],
    [async () => Response.json({ ...accepted, msg: 'sensitive' }, { status: 500 }), 500, 0],
    [async () => Response.json({ code: 2001, msg: 'sensitive' }, { status: 401 }), 401, 2001],
    [async () => Response.json({ code: 1, data: true }), 200, 1],
    [async () => Response.json({ code: 0, data: false }), 200, 0],
    [async () => Response.json({ code: '0', data: true }), 200],
  ]) {
    const cloud = new CloudIntegration({ realtimeSk, fetch })
    await assert.rejects(cloud.connectMessages(recipient).send(input), error => {
      assert.ok(error instanceof CloudIntegrationError)
      assert.equal(error.response?.status, status)
      assert.equal(error.payload?.code, code)
      assert.equal(error.cause, undefined)
      assert.doesNotMatch(error.message + JSON.stringify(error.payload), /sensitive/)
      return true
    })
  }
  for (const data of [true, [null], [{ ...frame, accountId: 'other' }], [{ ...frame, timestamp: 'bad' }]]) {
    const cloud = new CloudIntegration({ realtimeSk, fetch: async () => Response.json({ code: 0, data }) })
    await assert.rejects(cloud.connectMessages(recipient).pullUnread(), CloudIntegrationError)
  }
})

test('a real ws client receives online frames and closure on loopback without pulling unread', { timeout: 5000 }, async t => {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 })
  t.after(() => {
    for (const socket of server.clients) socket.terminate()
    server.close()
  })
  await once(server, 'listening')
  let target
  class LoopbackSocket extends WebSocket {
    constructor(url, options) {
      target = new URL(url)
      super(`ws://127.0.0.1:${server.address().port}${target.pathname}${target.search}`, options)
    }
  }
  const incoming = once(server, 'connection')
  const events = new EventEmitter()
  const cloud = new CloudIntegration({ realtimeSk, WebSocket: LoopbackSocket, fetch: assert.fail })
  const messages = cloud.connectMessages({
    ...subscription,
    onError: error => events.emit('invalid', error),
  })
  messages.onMessage(value => events.emit('frame', value))
  const first = once(events, 'frame')
  server.once('connection', peer => peer.send(JSON.stringify(frame)))
  await messages.open()
  const [peer, request] = await incoming
  assert.deepEqual(await first, [frame])
  assert.equal(target.origin, 'wss://rcs.rokid.com')
  assert.equal(target.pathname, '/metis/openservice/ws/message')
  assert.deepEqual([...target.searchParams], Object.entries({ ...recipient, client: subscription.client }))
  assert.ok(request.headers.sign === expectedSign(recipient.accountId, recipient.agentId, subscription.client))
  assert.equal(request.headers.access_token, undefined)
  assert.equal(request.headers.authorization, undefined)
  for (const raw of ['sensitive', JSON.stringify({ ...frame, agentId: 'other' })]) {
    const invalid = once(events, 'invalid')
    peer.send(raw)
    const [error] = await invalid
    assert.ok(error instanceof CloudIntegrationError)
    assert.doesNotMatch(error.message, /sensitive/)
  }
  const received = once(events, 'frame')
  peer.send(JSON.stringify(frame))
  assert.deepEqual(await received, [frame])
  const peerClosed = once(peer, 'close')
  assert.equal(await messages.close(), 1000)
  assert.equal(await messages.closed, 1000)
  await peerClosed
  assert.equal(peer.readyState, WebSocket.CLOSED)
})

function mockReceiver(options = {}, onError) {
  const sockets = []
  const errors = []
  class MockSocket extends EventEmitter {
    constructor() {
      super()
      sockets.push(this)
    }

    close(code) {
      this.emit('close', code)
    }
  }
  const cloud = new CloudIntegration({ realtimeSk, WebSocket: MockSocket, fetch: assert.fail, ...options })
  const messages = cloud.connectMessages({ ...subscription, onError: onError ?? (error => errors.push(error)) })
  return { messages, sockets, errors }
}

test('one handshake serves multiple handlers, receives the first frame and stops on last unsubscribe', async () => {
  const { messages, sockets, errors } = mockReceiver()
  const seen = []
  const handler = item => seen.push(item.messageId)
  const remove = messages.onMessage(handler)
  assert.equal(messages.onMessage(handler), remove)
  const removeOther = messages.onMessage(() => seen.push('other'))
  assert.equal(sockets.length, 0)
  const opening = Promise.all([messages.open(), messages.open()])
  assert.equal(sockets.length, 1)
  const [socket] = sockets
  socket.emit('open')
  socket.emit('message', JSON.stringify(frame))
  assert.deepEqual(await opening, [undefined, undefined])
  assert.ok(!Object.values(messages).includes(socket))
  await messages.open()
  assert.equal(sockets.length, 1)
  assert.equal(socket.listenerCount('message'), 1)
  assert.deepEqual(seen, [frame.messageId, 'other'])
  remove()
  socket.emit('message', JSON.stringify(frame))
  const removeAgain = messages.onMessage(handler)
  remove()
  removeOther()
  socket.emit('message', JSON.stringify(frame))
  assert.deepEqual(seen, [frame.messageId, 'other', 'other', frame.messageId])
  removeAgain()
  assert.equal(await messages.closed, 1000)
  assert.equal(await messages.close(), 1000)
  assert.deepEqual(socket.eventNames(), [])
  assert.deepEqual(errors, [])
  assert.throws(() => messages.onMessage(handler), /closed/)
  await assert.rejects(messages.open(), /closed/)
})

test('failed handshakes reject open, release listeners and do not invoke onError', async () => {
  for (const event of ['error', 'close']) {
    const { messages, sockets, errors } = mockReceiver()
    messages.onMessage(assert.fail)
    const opening = messages.open()
    const [socket] = sockets
    socket.emit(event, event === 'close' ? 1006 : new Error('sensitive'))
    await assert.rejects(opening, error => error instanceof CloudIntegrationError && !error.message.includes('sensitive'))
    assert.equal(await messages.close(), 1006)
    assert.deepEqual(socket.eventNames(), [])
    assert.deepEqual(errors, [])
    assert.throws(() => messages.onMessage(assert.fail), /closed/)
  }
  const { messages } = mockReceiver({ WebSocket: class { constructor() { throw new Error('sensitive') } } })
  messages.onMessage(assert.fail)
  await assert.rejects(messages.open(), /message connection failed/)
  assert.equal(await messages.closed, undefined)
  assert.throws(() => messages.onMessage(assert.fail), /closed/)
})

test('close during setup settles open and closed and releases subscriptions', async () => {
  const { messages, sockets, errors } = mockReceiver()
  messages.onMessage(assert.fail)
  const opening = messages.open()
  const closed = messages.close()
  assert.equal(messages.close(), closed)
  await assert.rejects(opening, CloudIntegrationError)
  assert.equal(await closed, 1000)
  assert.deepEqual(sockets[0].eventNames(), [])
  assert.deepEqual(errors, [])
})

test('live errors and failed handlers are sanitized and other listeners continue', async () => {
  const { messages, sockets, errors } = mockReceiver()
  const seen = []
  messages.onMessage(() => { throw new Error('sensitive') })
  messages.onMessage(async () => { throw new Error('sensitive') })
  messages.onMessage(item => seen.push(item))
  const opening = messages.open()
  const [socket] = sockets
  socket.emit('open')
  await opening
  socket.emit('error', new Error('sensitive'))
  socket.emit('message', JSON.stringify(frame))
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(seen, [frame])
  assert.equal(errors.length, 3)
  for (const error of errors) {
    assert.ok(error instanceof CloudIntegrationError)
    assert.doesNotMatch(error.message, /sensitive/)
    assert.equal(error.cause, undefined)
  }
  socket.emit('close', 1006)
  assert.equal(await messages.closed, 1006)
  assert.deepEqual(socket.eventNames(), [])
})

test('a rejected onError callback stops reception without an unhandled rejection', async () => {
  const { messages, sockets } = mockReceiver({}, async () => { throw new Error('sensitive') })
  messages.onMessage(assert.fail)
  const opening = messages.open()
  sockets[0].emit('open')
  await opening
  sockets[0].emit('message', 'invalid')
  assert.equal(await messages.closed, 1000)
  assert.deepEqual(sockets[0].eventNames(), [])
})

test('closing the receiver leaves HTTP delivery and recovery available for the same identity', async () => {
  const requests = []
  const { messages, sockets } = mockReceiver({
    fetch: async (url, options) => {
      requests.push(JSON.parse(options.body))
      return Response.json(url.endsWith('pullUnread') ? { code: 0, data: [] } : accepted)
    },
  })
  messages.onMessage(assert.fail)
  const opening = messages.open()
  sockets[0].emit('open')
  await opening
  await messages.close()
  await messages.send(input)
  await messages.pullUnread()
  assert.deepEqual(requests, [{ ...recipient, ...input }, recipient])
  assert.equal(sockets.length, 1)
})
