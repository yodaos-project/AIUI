import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { EventEmitter, once } from 'node:events'
import test from 'node:test'
import WebSocket, { WebSocketServer } from 'ws'
import { CloudIntegration, CloudIntegrationError, CloudIntegrationValidationError } from './index.js'

const recipient = { accountId: 'user +&/', agentId: 'agent-1' }
const input = { ...recipient, messageId: 'id-1', message: '任务完成 ✓' }
const frame = { ...input, timestamp: 1700000000000 }
const subscription = { ...recipient, client: 'receiver + 测试', onMessage: assert.fail, onError: assert.fail }
const realtimeSk = 'fixture-only'
const accepted = { code: 0, data: true }
const base = 'https://rcs.rokid.com/metis/openservice/ws/'

function expectedSign(...values) {
  return createHash('md5').update(values.join('') + realtimeSk, 'utf8').digest('hex')
}

test('sendMessage signs only transmitted values, including explicit expiration and UTF-8 text', async () => {
  const requests = []
  const cloud = new CloudIntegration({
    realtimeSk, token: 'notification', accessToken: 'account',
    endpoint: 'https://example.test/notify', aiuiEndpoint: 'https://example.test/',
    fetch: async (url, options) => {
      requests.push({ url, ...options })
      return Response.json(accepted)
    },
  })
  for (const expiration of [undefined, 1, 7]) {
    const body = expiration === undefined ? input : { ...input, expiration }
    assert.deepEqual(await cloud.sendMessage({ ...body, ignored: 'extra' }), accepted)
    const { method, url, body: json, headers, redirect } = requests.at(-1)
    assert.equal(url, base + 'sendMessage')
    assert.equal(method, 'POST')
    assert.equal(redirect, 'error')
    assert.deepEqual(JSON.parse(json), body)
    assert.deepEqual(Object.keys(headers).sort(), ['Content-Type', 'sign'])
    assert.equal(headers['Content-Type'], 'application/json')
    assert.ok(headers.sign === expectedSign(input.accountId, input.agentId, expiration ?? '', input.message, input.messageId))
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
    accountId: input.accountId, messageId: input.messageId, message: { agentId: input.agentId, content: input.message },
  })
  await cloud.saveTemporaryMessage(input.agentId, '/page', { customData: 'example', content: input.message })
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

test('only explicit token mode sends the account credential, only on sendMessage', async () => {
  const requests = []
  const cloud = new CloudIntegration({
    token: 'notification', accessToken: 'account',
    fetch: async (_, options) => {
      requests.push(options)
      return Response.json(accepted)
    },
    WebSocket: class { constructor() { assert.fail('unexpected WebSocket') } },
  })
  const max = { ...input, messageId: 'i'.repeat(32), message: '文'.repeat(1024) }
  await cloud.sendMessage({ ...max, auth: 'access_token' })
  assert.deepEqual(JSON.parse(requests[0].body), max)
  assert.deepEqual(requests[0].headers, { 'Content-Type': 'application/json', access_token: 'account' })
  await assert.rejects(cloud.sendMessage(input), /realtimeSk/)
  await assert.rejects(cloud.pullUnread(recipient), /realtimeSk/)
  await assert.rejects(cloud.connectMessages(subscription), /realtimeSk/)
  assert.equal(requests.length, 1)
})

test('validates fields and credentials before opening a transport', async () => {
  const cloud = new CloudIntegration({ realtimeSk, fetch: assert.fail, WebSocket: class { constructor() { assert.fail() } } })
  assert.throws(() => new CloudIntegration({ realtimeSk: '' }), CloudIntegrationValidationError)
  for (const patch of [
    { messageId: '' }, { messageId: 'x'.repeat(33) }, { message: 'x'.repeat(1025) },
    { message: {} }, { message: '' }, { agentId: null }, { accountId: 10 },
    { auth: 'token' }, { auth: 'access_token' },
    ...[0, 8, 1.5, '1', null, false].map(expiration => ({ expiration })),
  ]) {
    await assert.rejects(cloud.sendMessage({ ...input, ...patch }), CloudIntegrationValidationError)
  }
  await assert.rejects(cloud.pullUnread({ agentId: 'agent' }), CloudIntegrationValidationError)
  for (const patch of [{ client: '' }, { onMessage: null }, { onError: null }, { agentId: '' }]) {
    await assert.rejects(cloud.connectMessages({ ...subscription, ...patch }), CloudIntegrationValidationError)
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
    assert.deepEqual(await cloud.pullUnread({ ...input, auth: 'access_token' }), payload)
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
    await assert.rejects(cloud.sendMessage(input), error => {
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
    await assert.rejects(cloud.pullUnread(recipient), CloudIntegrationError)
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
  const stream = await cloud.connectMessages({
    ...subscription,
    onMessage: value => events.emit('frame', value),
    onError: error => events.emit('invalid', error),
  })
  const [peer, request] = await incoming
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
  assert.equal(await stream.close(), await stream.closed)
  await peerClosed
  assert.equal(peer.readyState, WebSocket.CLOSED)
})

test('connection setup rejects cleanly and later failures reach onError', async () => {
  let socket
  class MockSocket extends EventEmitter {
    constructor() { super(); socket = this }
  }
  const cloud = new CloudIntegration({ realtimeSk, WebSocket: MockSocket })
  for (const event of ['error', 'close']) {
    const opening = cloud.connectMessages(subscription)
    socket.emit(event, new Error('sensitive'))
    await assert.rejects(opening, error => error instanceof CloudIntegrationError && !error.message.includes('sensitive'))
  }
  const errors = []
  const opening = cloud.connectMessages({ ...subscription, onError: error => errors.push(error) })
  socket.emit('open')
  const stream = await opening
  socket.emit('error', new Error('sensitive'))
  socket.emit('close', 1006)
  assert.equal(await stream.closed, 1006)
  assert.equal(errors.length, 1)
  assert.ok(errors[0] instanceof CloudIntegrationError)
  assert.doesNotMatch(errors[0].message, /sensitive/)
})
