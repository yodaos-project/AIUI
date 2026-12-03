# Agent Sessions

Get the current session with `getApp().getAgent()` in a Page or `this.getAgent()` in an App method. This API uses the active Agent connection. Standalone Agent Workers have no `getAgent()`. Use [LanguageModel](./ai.md#languagemodel) for a separate model session.

## Check Availability

Read `agent.connectionState` (`unavailable`, `connecting`, `ready`, or `closed`) and `agent.capabilities`. The capability snapshot exposes `operations`, `contentTypes` (currently only `text`), `toolListChanged`, and `resourceListChanged`. Local previews can be `unavailable` with empty lists and false flags. A session can also report empty capabilities while connecting.

## Send Text from a Page Button

Save this example as `pages/send/index.ink` and add `pages/send/index` to `app.json` under `pages`. The Page reads the current state and capabilities on load and again on `connectionstatechange` or `capabilitieschange`. The button enables when the session is `ready` and supports both the send operation and text content.

To try sending, open the Page in an active Agent conversation that supports text messages. In a local preview opened with `aix launch-page`, the session may be `unavailable` with `operations: []`. In that case the Page reports that text messages are unavailable and keeps the button disabled. A `ready` session with empty operations also keeps the button disabled.

```html
<script def>
{
  "navigationBarTitleText": "Agent Session"
}
</script>

<script setup>
function canSendText(agent) {
  const { operations, contentTypes } = agent.capabilities;
  return agent.connectionState === 'ready' &&
    operations.includes('conversation.sendMessage') &&
    contentTypes.includes('text');
}

export default {
  data: {
    canSend: false,
    sending: false,
    availabilityMessage: '',
    sendError: '',
  },

  onLoad() {
    const agent = getApp().getAgent();
    this.agent = agent;
    this.refreshSendButton = () => {
      const canSend = canSendText(agent);
      let availabilityMessage = '';
      if (!canSend) {
        availabilityMessage = agent.connectionState === 'connecting'
          ? 'Connecting to the conversation…'
          : 'Text messages are unavailable in this conversation.';
      }
      this.setData({ canSend, availabilityMessage });
    };
    agent.addEventListener('connectionstatechange', this.refreshSendButton);
    agent.addEventListener('capabilitieschange', this.refreshSendButton);
    this.refreshSendButton();
  },

  onUnload() {
    this.agent.removeEventListener('connectionstatechange', this.refreshSendButton);
    this.agent.removeEventListener('capabilitieschange', this.refreshSendButton);
    this.agent = null;
    this.refreshSendButton = null;
  },

  async sendUserText() {
    const agent = this.agent;
    if (!agent || this.data.sending || !canSendText(agent)) {
      return;
    }

    this.setData({ sending: true, sendError: '' });
    try {
      await agent.conversation.sendMessage({
        role: 'user',
        content: [{ type: 'text', text: 'Tell me about this product.' }],
      });
    } catch (error) {
      console.error('Agent message failed', error);
      if (this.agent === agent) {
        this.setData({ sendError: 'Could not send the message.' });
      }
    } finally {
      if (this.agent === agent) {
        this.setData({ sending: false });
        this.refreshSendButton();
      }
    }
  },
};
</script>

<page>
  <view>
    <button disabled="{{!canSend || sending}}" bindtap="sendUserText">
      {{sending ? 'Sending…' : 'Send message'}}
    </button>
    <text ink:if="{{availabilityMessage || sendError}}">
      {{availabilityMessage || sendError}}
    </text>
  </view>
</page>
```

The session listeners refresh availability. The tap handler rechecks availability before submitting one message. The button stays disabled while the request is pending and returns to its current availability when the request settles.

## Operations

| Capability to check | Call and result |
| --- | --- |
| `conversation.sendMessage` | `agent.conversation.sendMessage(message, options?)` resolves on acknowledgment. It does not return a model reply. |
| `conversation.sendCard` | `agent.conversation.sendCard({ title, description?, href?, data? }, options?)` resolves to a handle with a read-only `id`. Supply a nonempty title and handle `DataError` if the current environment rejects an optional field. |
| `conversation.updateContext` | `agent.provideContext({ key, description, value }, options?)` resolves to a `ContextEntry`. Keys are session-unique and use 1–128 letters, digits, underscores, dots, or hyphens. Use a nonempty description and a JSON value. `entry.update(value, options?)` replaces the value. `entry.dispose()` removes it immediately and schedules publication. |
| `tools.call` | `agent.callTool(name, input, options?)` takes a JSON object and resolves to a result with text `content` and optional `structuredContent`, `isError`, and `uiMetadata`. |
| `resources.list` | `agent.listResources(options?)` accepts an optional `cursor` and resolves to `{ resources, nextCursor? }`. |
| `resources.read` | `agent.readResource(uri, options?)` resolves to resource content with `uri`, optional `mimeType`, and text or a base64 `blob`. |

Request options include `signal` and `timeoutMs` (1–120000, default 30000, including queueing). Context creation also accepts `lifetime: AbortSignal` to dispose the entry later. Cancelling a request cannot undo work already processed. Handle unsupported capabilities and closed sessions and avoid automatic retries of mutations.

Obtain a current session for each workflow. A rebound connection invalidates old sessions, entries, and handles. Dispose of context when it is no longer needed. `toolschange` and `resourceschange` depend on their corresponding capability flags. `agent.invocation` and the `toolinput`, `toolinputpartial`, `toolresult`, and `toolcancelled` events report invocation state. Wait for full input before acting on business arguments.

`getApp().environment` is a separate read-only object with optional `theme`, `locale`, `displayMode`, `availableDisplayModes`, and `safeAreaInsets`. Its `change` event supplies the updated snapshot.
