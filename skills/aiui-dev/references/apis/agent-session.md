# Agent Sessions

Get the current session with `getApp().getAgent()` in a Page or `this.getAgent()` in an App method. This API uses the active Agent connection. Standalone Agent Workers have no `getAgent()`. Use [LanguageModel](./ai.md#languagemodel) for a separate model session.

## Check Availability

Read `agent.connectionState` (`unavailable`, `connecting`, `ready`, or `closed`) and `agent.capabilities`. The capability snapshot exposes `operations`, `contentTypes` (currently only `text`), `toolListChanged`, and `resourceListChanged`. Local previews can be `unavailable` with empty lists and false flags. React to `connectionstatechange` and `capabilitieschange` and read the current values before starting work.

```javascript
async function sendUserText(text) {
  const agent = getApp().getAgent();
  const { operations, contentTypes } = agent.capabilities;
  if (!operations.includes('conversation.sendMessage') || !contentTypes.includes('text')) {
    return false;
  }
  await agent.conversation.sendMessage({
    role: 'user',
    content: [{ type: 'text', text }],
  });
  return true;
}
```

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
