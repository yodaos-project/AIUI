import { createHash } from 'node:crypto'
import WebSocket from 'ws'

/** Default endpoint used by {@link CloudIntegration.sendNotification}. */
const DEFAULT_ENDPOINT = 'https://rcs.rokid.com/metis/callback/message'

const MESSAGING_URL = 'https://rcs.rokid.com/metis/openservice/ws/'

/** Path used by {@link CloudIntegration.getToken} relative to `aiuiEndpoint`. */
const GET_TOKEN_PATH = '/account/v1/token'

/** Path used by {@link CloudIntegration.saveTemporaryMessage} relative to `aiuiEndpoint`. */
const CACHE_MESSAGE_PATH = '/metis/openApi/v1/cacheAIUIMessage'

/**
 * A JSON object accepted by a notification destination page.
 *
 * @typedef {object} NotificationToolParameters
 * @property {'object'} type Must always be `"object"`.
 * @property {Record<string, unknown>} properties Values passed unchanged to the destination page.
 */

/**
 * Describes the AIUI page opened when a user selects a notification.
 *
 * @typedef {object} NotificationTool
 * @property {string} name Route registered in the agent's `app.json`.
 * @property {NotificationToolParameters} parameters Page input definition.
 */

/**
 * Notification content sent to a Rokid Glasses user.
 *
 * @typedef {object} NotificationMessage
 * @property {string} agentId ID of the AIUI agent sending the notification.
 * @property {string} content Text displayed in the notification.
 * @property {NotificationTool} [tool] Optional page to open when the notification is selected.
 */

/**
 * Common envelope returned by the message cache and notifications.
 *
 * @typedef {object} CommonResponse
 * @property {number} code Business status code. A value of `1` indicates success.
 * @property {string} msg Human-readable service message.
 * @property {number} timestamp Response time as a Unix timestamp in milliseconds.
 * @property {string} uuid Request identifier for redacted diagnostics.
 * @property {Record<string, unknown>} data Operation-specific response data.
 */

/**
 * @typedef {object} RealtimeMessage
 * @property {string} messageId Sender-generated ID scoped to the agent.
 * @property {string} accountId Recipient account.
 * @property {string} agentId Sending agent.
 * @property {number} timestamp Unix time in milliseconds.
 * @property {string} message Plain text.
 */

/**
 * @template T
 * @typedef {Omit<CommonResponse, 'code' | 'data'> & {code: 0, data: T}} MessagingResponse
 */

/**
 * Error raised for transport, HTTP, response parsing, or cloud business failures.
 *
 * The originating {@link Response} and parsed payload are retained when
 * available. Real-time messaging limits failure payloads to the numeric code.
 * Credentials are never included in the generated error message.
 */
export class CloudIntegrationError extends Error {
  /**
   * @param {string} message Safe, credential-free error description.
   * @param {object} [details] Additional diagnostic context.
   * @param {unknown} [details.cause] Original error raised by the transport or parser.
   * @param {Response} [details.response] HTTP response, when one was received.
   * @param {unknown} [details.payload] Parsed response body, when available.
   */
  constructor(message, { cause, response, payload } = {}) {
    super(message, cause === undefined ? undefined : { cause })
    this.name = 'CloudIntegrationError'
    this.response = response
    this.payload = payload
  }
}

/** Error raised before a request when a required option or field is invalid. */
export class CloudIntegrationValidationError extends CloudIntegrationError {
  /** @param {string} message Description of the invalid input. */
  constructor(message) {
    super(message)
    this.name = 'CloudIntegrationValidationError'
  }
}

/**
 * Server-side client for AIUI account services, messaging and Glasses notifications.
 *
 * Account services use `accessToken` in the `access_token` header. Notification
 * delivery uses the Rokid account SK supplied as `token`. Signed messages
 * require a separate developer credential, `realtimeSk`.
 */
export class CloudIntegration {
  #realtimeSk
  #WebSocket

  /**
   * @param {object} options Client configuration.
   * @param {string} [options.token] Rokid account SK used by {@link sendNotification}.
   * @param {string} [options.accessToken] Account credential for account services or explicit token-based sending.
   * @param {string} [options.realtimeSk] Developer SK for signed messaging requests.
   * @param {typeof WebSocket} [options.WebSocket] Node ws-compatible constructor for tests.
   * @param {string} [options.endpoint=DEFAULT_ENDPOINT] Complete notification endpoint URL.
   * @param {string} [options.aiuiEndpoint] AIUI service origin for account and cache requests.
   * @param {typeof globalThis.fetch} [options.fetch=globalThis.fetch] Fetch implementation, primarily for tests or custom runtimes.
   * @throws {CloudIntegrationValidationError} If no credential is supplied or an option has an invalid type.
   */
  constructor({
    token, accessToken, realtimeSk, endpoint = DEFAULT_ENDPOINT, aiuiEndpoint,
    fetch = globalThis.fetch, WebSocket: Socket = WebSocket,
  } = {}) {
    validateOptionalString(token, 'token')
    validateOptionalString(accessToken, 'accessToken')
    validateOptionalString(realtimeSk, 'realtimeSk')
    if (token === undefined && accessToken === undefined && realtimeSk === undefined) {
      throw new CloudIntegrationValidationError('token, accessToken or realtimeSk is required')
    }
    if (typeof Socket !== 'function') {
      throw new CloudIntegrationValidationError('WebSocket must be a constructor')
    }
    if (typeof endpoint !== 'string' || endpoint.length === 0) {
      throw new CloudIntegrationValidationError('endpoint must be a non-empty string')
    }
    validateOptionalString(aiuiEndpoint, 'aiuiEndpoint')
    if (typeof fetch !== 'function') {
      throw new CloudIntegrationValidationError('fetch must be available')
    }

    this.token = token
    this.accessToken = accessToken
    this.#realtimeSk = realtimeSk
    this.#WebSocket = Socket
    this.endpoint = endpoint
    this.aiuiEndpoint = aiuiEndpoint
    this.fetch = fetch
  }

  /**
   * Binds messaging to one account and agent without opening a socket.
   * Register a handler and await messages.open() for live delivery.
   *
   * @param {object} options
   * @param {string} options.accountId Recipient account.
   * @param {string} options.agentId Sending agent.
   * @param {string} [options.client] Client ID required for live delivery.
   * @param {(error: CloudIntegrationError) => void} [options.onError] Required for live delivery.
   * @returns {MessageClient}
   */
  connectMessages({ accountId, agentId, client, onError } = {}) {
    validateString(accountId, 'accountId')
    validateString(agentId, 'agentId')
    validateOptionalString(client, 'client')
    if (onError !== undefined && typeof onError !== 'function') {
      throw new CloudIntegrationValidationError('onError must be a function')
    }
    return new MessageClient({ accountId, agentId }, {
      client, onError, realtimeSk: this.#realtimeSk, accessToken: this.accessToken,
      WebSocket: this.#WebSocket, fetch: this.fetch,
    })
  }

  /**
   * Gets account information or an account token for the authenticated account.
   *
   * This endpoint is available only to system agents. Its response
   * is an opaque JSON string; callers must not assume an undocumented internal
   * object structure.
   *
   * @returns {Promise<string>} Parsed string returned by the account service.
   * @throws {CloudIntegrationValidationError} If `accessToken` or `aiuiEndpoint` is not configured.
   * @throws {CloudIntegrationError} If transport, HTTP, JSON parsing, or response type validation fails.
   */
  async getToken() {
    const response = await this.#requestAIUI(GET_TOKEN_PATH)

    let payload
    try {
      payload = await response.json()
    } catch (error) {
      throw new CloudIntegrationError('token response was not valid JSON', {
        cause: error,
        response,
      })
    }
    if (typeof payload !== 'string') {
      throw new CloudIntegrationError('token response was not a string', {
        response,
        payload,
      })
    }
    return payload
  }

  /**
   * Caches one message for the authenticated account and an AIUI agent.
   *
   * The cached value expires after 10 minutes. A later write for the same
   * account and agent replaces the previous value. `getAIUICacheMessage`
   * atomically consumes and deletes the value, so this cache is not a queue and
   * does not support repeated reads.
   *
   * @param {string} targetAgentId AIUI agent ID used as part of the cache key.
   * @param {string} path Target AIUI page path.
   * @param {object} data Temporary message data.
   * @param {string} data.customData Application-defined message data.
   * @param {string} data.content Message content.
   * @returns {Promise<CommonResponse>} Complete service response when `code === 1`.
   * @throws {CloudIntegrationValidationError} If a request field, `accessToken`, or `aiuiEndpoint` is missing or invalid.
   * @throws {CloudIntegrationError} If transport, HTTP, JSON parsing, or business validation fails.
   */
  async saveTemporaryMessage(targetAgentId, path, { customData, content } = {}) {
    validateString(targetAgentId, 'targetAgentId')
    validateString(path, 'path')
    validateString(customData, 'customData')
    validateString(content, 'content')

    const response = await this.#requestAIUI(CACHE_MESSAGE_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentId: targetAgentId, path, customData, content }),
    })

    let payload
    try {
      payload = await response.json()
    } catch (error) {
      throw new CloudIntegrationError('cache message response was not valid JSON', {
        cause: error,
        response,
      })
    }
    if (payload?.code !== 1) {
      throw new CloudIntegrationError(`cache message request failed: ${payload?.msg ?? 'unknown error'}`, {
        response,
        payload,
      })
    }
    return payload
  }

  /**
   * Sends one agent notification to one Rokid Glasses account.
   *
   * The promise resolves only when the HTTP request succeeds and the service
   * reports both `code === 1` and `data.success === true`.
   *
   * @param {object} options Notification request.
   * @param {string} options.messageId Caller-generated unique ID used for tracing and idempotent retries.
   * @param {string} options.accountId Target Rokid account ID.
   * @param {NotificationMessage} options.message Notification content and optional page navigation.
   * @returns {Promise<CommonResponse & {data: Record<string, unknown> & {success: true}}>} Complete service response.
   * @throws {CloudIntegrationValidationError} If `token` or a required request field is missing or invalid.
   * @throws {CloudIntegrationError} If transport, HTTP, JSON parsing, or business validation fails.
   */
  async sendNotification({ messageId, accountId, message } = {}) {
    validateString(this.token, 'token')
    validateString(messageId, 'messageId')
    validateString(accountId, 'accountId')
    validateMessage(message)

    const body = {
      message_id: messageId,
      account_id: accountId,
      message: {
        agent_id: message.agentId,
        content: message.content,
      },
    }

    if (message.tool !== undefined) {
      validateTool(message.tool)
      body.message.tool = {
        name: message.tool.name,
        parameters: {
          type: message.tool.parameters.type,
          properties: message.tool.parameters.properties,
        },
      }
    }

    let response
    try {
      response = await this.fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify(body),
      })
    } catch (error) {
      throw new CloudIntegrationError('notification request failed', { cause: error })
    }

    let payload
    try {
      payload = await response.json()
    } catch (error) {
      throw new CloudIntegrationError('notification response was not valid JSON', {
        cause: error,
        response,
      })
    }

    if (!response.ok) {
      throw new CloudIntegrationError(`notification request returned HTTP ${response.status}`, {
        response,
        payload,
      })
    }
    if (payload?.code !== 1) {
      throw new CloudIntegrationError(`notification request failed: ${payload?.msg ?? 'unknown error'}`, {
        response,
        payload,
      })
    }
    if (payload?.data?.success !== true) {
      throw new CloudIntegrationError('notification was not delivered successfully', {
        response,
        payload,
      })
    }

    return payload
  }

  /**
   * Sends an authenticated request to an AIUI service path.
   *
   * @param {string} path Absolute path relative to the configured AIUI origin.
   * @param {RequestInit} [options] Additional fetch options.
   * @returns {Promise<Response>} Successful HTTP response for operation-specific parsing.
   * @throws {CloudIntegrationValidationError} If account-service configuration is incomplete.
   * @throws {CloudIntegrationError} If the request cannot be sent or returns a non-success HTTP status.
   * @private
   */
  async #requestAIUI(path, options = {}) {
    validateString(this.accessToken, 'accessToken')
    validateString(this.aiuiEndpoint, 'aiuiEndpoint')

    let response
    try {
      response = await this.fetch(`${this.aiuiEndpoint.replace(/\/$/, '')}${path}`, {
        ...options,
        headers: {
          ...options.headers,
          access_token: this.accessToken,
        },
      })
    } catch (error) {
      throw new CloudIntegrationError('AIUI cloud request failed', { cause: error })
    }
    if (!response.ok) {
      throw new CloudIntegrationError(`AIUI cloud request returned HTTP ${response.status}`, {
        response,
      })
    }
    return response
  }
}

/** One HTTP destination with an optional, single-use WebSocket receiver. */
class MessageClient {
  #target
  #options
  #handlers = new Map()
  #socket
  #ready
  #stopped = false
  #resolveClosed

  /** @readonly @type {Promise<number | undefined>} Close code, or undefined if no socket was created. */
  closed = new Promise(resolve => { this.#resolveClosed = resolve })

  constructor(target, options) {
    this.#target = target
    this.#options = options
  }

  /**
   * Submits a text message. Acceptance includes idempotent retries and does
   * not imply that a receiver is online.
   *
   * @param {object} options
   * @param {string} options.messageId Unique per agent, up to 32 characters.
   * @param {string} options.message Plain text, up to 1024 characters.
   * @param {number} [options.expiration] Unread lifetime in days (1–7). Omit for the service default.
   * @param {'sign'|'access_token'} [options.auth='sign'] Explicitly select account token authentication for sending only.
   * @returns {Promise<MessagingResponse<true>>}
   */
  async send({ messageId, message, expiration, auth = 'sign' } = {}) {
    validateString(messageId, 'messageId')
    validateString(message, 'message')
    if ([...messageId].length > 32) {
      throw new CloudIntegrationValidationError('messageId must be at most 32 characters')
    }
    if ([...message].length > 1024) {
      throw new CloudIntegrationValidationError('message must be at most 1024 characters')
    }
    const body = { ...this.#target, messageId, message }
    if (expiration !== undefined) {
      if (!Number.isInteger(expiration) || expiration < 1 || expiration > 7) {
        throw new CloudIntegrationValidationError('expiration must be an integer from 1 to 7')
      }
      body.expiration = expiration
    }
    if (auth !== 'sign' && auth !== 'access_token') {
      throw new CloudIntegrationValidationError('auth must be sign or access_token')
    }
    if (auth === 'access_token') validateString(this.#options.accessToken, 'accessToken')
    const headers = auth === 'sign' ? this.#signedHeaders(body) : { access_token: this.#options.accessToken }
    return this.#requestMessaging('sendMessage', body, headers, data => data === true)
  }

  /**
   * Consumes unread messages for one account and agent. Online deliveries
   * are already read and cannot be replayed here.
   *
   * @returns {Promise<MessagingResponse<RealtimeMessage[]>>}
   */
  async pullUnread() {
    const body = this.#target
    return this.#requestMessaging('pullUnread', body, this.#signedHeaders(body),
      data => Array.isArray(data) && data.every(item => isMessageFor(item, body)))
  }

  /**
   * Registers a listener once per function. Removing the last listener also
   * closes an active receiver so it cannot silently consume future messages.
   *
   * @param {(message: RealtimeMessage) => void} handler
   * @returns {() => void} Idempotent unsubscribe function.
   */
  onMessage(handler) {
    if (this.#stopped) throw new CloudIntegrationError('message receiver is closed')
    if (typeof handler !== 'function') {
      throw new CloudIntegrationValidationError('message handler must be a function')
    }
    if (this.#handlers.has(handler)) return this.#handlers.get(handler)
    const unsubscribe = () => {
      if (this.#handlers.get(handler) !== unsubscribe) return
      this.#handlers.delete(handler)
      if (this.#socket && !this.#handlers.size) this.close()
    }
    this.#handlers.set(handler, unsubscribe)
    return unsubscribe
  }

  /**
   * Opens the receive-only WebSocket after listeners are registered.
   * Concurrent callers share the same handshake. A failed handshake rejects
   * open(), while errors after opening are reported to onError.
   *
   * @returns {Promise<void>}
   */
  async open() {
    if (this.#stopped) throw new CloudIntegrationError('message receiver is closed')
    if (this.#ready) return this.#ready
    const { client, onError, WebSocket: Socket } = this.#options
    validateString(client, 'client')
    if (!onError || !this.#handlers.size) {
      throw new CloudIntegrationValidationError('onError and an onMessage listener are required')
    }
    const query = { ...this.#target, client }
    const url = new URL('message', MESSAGING_URL)
    url.protocol = 'wss:'
    url.search = new URLSearchParams(query).toString()
    const headers = this.#signedHeaders(query)
    let socket
    try {
      socket = new Socket(url.href, { headers, handshakeTimeout: 10000 })
    } catch {
      this.#stop()
      this.#resolveClosed()
      throw new CloudIntegrationError('message connection failed')
    }
    this.#socket = socket
    this.#ready = new Promise((resolve, reject) => {
      let opened = false
      const handleOpen = () => {
        if (this.#stopped) return
        opened = true
        resolve()
      }
      const handleMessage = raw => {
        if (opened && !this.#stopped) this.#receive(raw)
      }
      const handleClose = code => {
        socket.off('open', handleOpen)
        socket.off('message', handleMessage)
        socket.off('error', handleError)
        socket.off('close', handleClose)
        this.#socket = undefined
        this.#stop()
        if (!opened) reject(new CloudIntegrationError('message connection failed'))
        this.#resolveClosed(code)
      }
      const handleError = () => {
        if (!opened) handleClose(1006)
        else this.#report('message connection failed')
      }
      socket.once('open', handleOpen)
      socket.on('message', handleMessage)
      socket.on('error', handleError)
      socket.once('close', handleClose)
    })
    return this.#ready
  }

  /**
   * Stops live reception. HTTP operations remain available.
   * @returns {Promise<number | undefined>} The same promise as closed.
   */
  close() {
    if (!this.#stopped) {
      this.#stop()
      if (this.#socket) this.#socket.close(1000)
      else this.#resolveClosed()
    }
    return this.closed
  }

  #stop() {
    this.#stopped = true
    this.#handlers.clear()
    this.#options.onError = undefined
  }

  #receive(raw) {
    let frame
    try {
      frame = JSON.parse(raw.toString())
    } catch {
      return this.#report('invalid message JSON')
    }
    if (!isMessageFor(frame, this.#target)) return this.#report('invalid message frame')
    for (const handler of [...this.#handlers.keys()]) {
      if (this.#handlers.has(handler)) this.#deliver(handler, frame)
    }
  }

  async #deliver(handler, frame) {
    try {
      await handler(frame)
    } catch {
      this.#report('message handler failed')
    }
  }

  async #report(message) {
    const { onError } = this.#options
    if (!onError) return
    try {
      await onError(new CloudIntegrationError(message))
    } catch {
      // A failing error handler cannot safely receive another error.
      this.close()
    }
  }

  // Callers construct only the allowed, non-empty scalar fields. In particular
  // a default expiration must never be added before signing or serialization.
  #signedHeaders(fields) {
    validateString(this.#options.realtimeSk, 'realtimeSk')
    const values = Object.keys(fields).sort().map(key => fields[key]).join('')
    return { sign: createHash('md5').update(values, 'utf8').update(this.#options.realtimeSk, 'utf8').digest('hex') }
  }

  async #requestMessaging(operation, body, headers, accepts) {
    let response
    try {
      const { fetch } = this.#options
      response = await fetch(MESSAGING_URL + operation, {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      })
    } catch {
      throw new CloudIntegrationError(`${operation} request failed`)
    }
    let payload
    try {
      payload = await response.json()
    } catch {
      throw new CloudIntegrationError(`${operation} returned HTTP ${response.status} without valid JSON`, { response })
    }
    if (!response.ok || payload?.code !== 0) {
      const code = payload?.code
      throw new CloudIntegrationError(`${operation} failed (HTTP ${response.status})`, {
        response,
        payload: Number.isInteger(code) ? { code } : undefined,
      })
    }
    if (!accepts(payload.data)) {
      throw new CloudIntegrationError(`${operation} returned invalid data`, { response, payload: { code: 0 } })
    }
    return payload
  }
}

function isMessageFor(frame, { accountId, agentId }) {
  return frame?.accountId === accountId && frame.agentId === agentId &&
    typeof frame.messageId === 'string' && frame.messageId.length > 0 &&
    typeof frame.message === 'string' && frame.message.length > 0 &&
    Number.isFinite(frame.timestamp)
}

/**
 * Validates a required string field.
 *
 * @param {unknown} value Value to validate.
 * @param {string} name Field name used in the error message.
 * @throws {CloudIntegrationValidationError} If the value is not a non-empty string.
 */
function validateString(value, name) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new CloudIntegrationValidationError(`${name} is required`)
  }
}

/**
 * Validates an optional string configuration value when present.
 *
 * @param {unknown} value Value to validate.
 * @param {string} name Option name used in the error message.
 * @throws {CloudIntegrationValidationError} If the supplied value is not a non-empty string.
 */
function validateOptionalString(value, name) {
  if (value !== undefined && (typeof value !== 'string' || value.length === 0)) {
    throw new CloudIntegrationValidationError(`${name} must be a non-empty string`)
  }
}

/**
 * @param {unknown} message Notification message to validate.
 * @throws {CloudIntegrationValidationError} If required message fields are invalid.
 */
function validateMessage(message) {
  if (!message || typeof message !== 'object') {
    throw new CloudIntegrationValidationError('message is required')
  }
  validateString(message.agentId, 'message.agentId')
  validateString(message.content, 'message.content')
}

/**
 * @param {unknown} tool Notification page-navigation definition to validate.
 * @throws {CloudIntegrationValidationError} If the route or parameter schema is invalid.
 */
function validateTool(tool) {
  if (!tool || typeof tool !== 'object') {
    throw new CloudIntegrationValidationError('message.tool must be an object')
  }
  validateString(tool.name, 'message.tool.name')
  if (!tool.parameters || typeof tool.parameters !== 'object') {
    throw new CloudIntegrationValidationError('message.tool.parameters is required')
  }
  if (tool.parameters.type !== 'object') {
    throw new CloudIntegrationValidationError('message.tool.parameters.type must be "object"')
  }
  if (!tool.parameters.properties || typeof tool.parameters.properties !== 'object' || Array.isArray(tool.parameters.properties)) {
    throw new CloudIntegrationValidationError('message.tool.parameters.properties must be an object')
  }
}

export { CACHE_MESSAGE_PATH, DEFAULT_ENDPOINT, GET_TOKEN_PATH }
