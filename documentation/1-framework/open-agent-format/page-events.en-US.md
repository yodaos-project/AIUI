# Events

In addition to lifecycle callbacks, AIUI pages also support page-level event handlers for input such as key presses, voice wakeup, and head gestures.

Page-level events are usually defined on the object exported by the page, for example:

```javascript
export default {
  onKeyDown(event) {
    console.log('key down:', event.code);
  },

  onKeyUp(event) {
    console.log('key up:', event.code);
  },

  onVoiceWakeup(event) {
    console.log('voice wakeup:', event.keyword);
  }
}
```

## Event Callback Table

| Callback | Description | Trigger Timing |
| :--- | :--- | :--- |
| `onKeyDown` | Listens for page-level key-down events | Triggered when the user presses a key |
| `onKeyUp` | Listens for page-level key-up events | Triggered when the user releases a key |
| `onVoiceWakeup` | Listens for page-level voice wakeup events | Triggered when voice wakeup is matched |
| `onHeadGesture` | Listens for recognized page-level head gestures | Triggered when a nod or shake is recognized after enabling world awareness |
| `onHeadGestureStateChange` | Listens for head-gesture recognition state | Triggered when tracking state changes after enabling world awareness |

## Recover Connections After Network Changes

A Page can observe network changes with `onNetworkStatus`. For example, `online` can remain `true` while the connection changes. Use `transport` to see the route used for new requests:

```javascript
export default {
  onNetworkStatus(event) {
    console.log('Online:', event.online);
    console.log('Network type:', event.networkType);
    console.log('Internet validated:', event.validated);
    console.log('Transport:', event.transport);
  },
};
```

`transport` is `direct` for the device network and `proxy` for a proxy connection. `validated` indicates whether internet access was verified; it does not guarantee that a particular service is reachable.

In environments that automatically switch connection routes, a change can interrupt pending requests, WebSockets, or EventSource connections. Handle each operation's failure or close event and recreate needed connections and subscriptions when the network recovers. A server may already have acted on a request, so retry only when repeating it is safe.

## Register and Clean Up Listeners

Global objects, Page, and Entity support DOM-style listeners. Keep callback identity and the same capture value when removing a listener, or use a signal to remove a group:

```javascript
const lifetime = new AbortController();
const onKeyDown = (event) => console.log(event.code);
addEventListener('keydown', onKeyDown, {
  capture: true,
  signal: lifetime.signal,
});

// Cleanup when this workflow or page ends:
removeEventListener('keydown', onKeyDown, true);
lifetime.abort();
```

| Option | Default | Behavior |
| --- | --- | --- |
| `capture` | `false` | Selects capture listeners; passing `true` as the third argument is equivalent. |
| `once` | `false` | Removes the listener before its first call, including nested dispatch. |
| `passive` | `false` | `preventDefault()` and `returnValue = false` cannot cancel from this listener. |
| `signal` | None | Removes the listener on abort; an already aborted signal prevents registration. |

Callbacks can be functions or objects with `handleEvent(event)`. Duplicate registrations with the same type, callback, and capture are ignored; changing other options does not update the original listener. Removal requires the original callback. Omitting it or passing `null` does not clear all listeners of that type.

## Dispatch Through the Entity Tree

Entities returned by queries are identity-stable `EventTarget` objects; `parentNode` follows the rendered entity tree. Events visit ancestor capture listeners, target listeners, and then ancestor bubble listeners when `bubbles` is true. Non-bubbling events still reach ancestor capture listeners; standalone `EventTarget` objects have no ancestor path.

`target` identifies the origin; `currentTarget` and `eventPhase` describe the current listener. `composedPath()` returns a copy of the path. After dispatch, `currentTarget` is `null`, `eventPhase` is `Event.NONE`, and the path is empty. Tree mutations during a callback do not change the current path.

`dispatchEvent()` runs synchronously and returns `false` only if the event was cancelled. Listener exceptions are reported without stopping later listeners. Dispatching the same event again while it is being dispatched throws `InvalidStateError`. Event construction accepts `bubbles`, `cancelable`, and `composed`; supplied target or dispatch-state fields are ignored. Constructed events are untrusted.

`preventDefault()` prevents a cancelable event's default action without stopping propagation. `stopPropagation()` prevents delivery to later targets, while `stopImmediatePropagation()` also stops remaining listeners on the current target.

## Handle Completed Taps

Primary mouse clicks, completed touch gestures, and navigation activation produce `tap`. Drags moving more than 8 logical pixels, scrolling, cancellation, unmatched releases, and non-primary buttons do not activate controls.

For `bindtap` and `catchtap`, `target` remains the original descendant or selected navigation node; `currentTarget` is the node with the binding. Capture listeners run first, then delivery proceeds from the target toward ancestors. An ancestor `catchtap` runs after handlers closer to the target and stops propagation beyond that ancestor. It does not undo handlers that already ran.

`preventDefault()` preserves propagation and prevents the subsequent pointer-focus update. If propagation reaches the Page, its `addEventListener('tap', listener)` callback runs last. All deliveries share the same event object.

## Interception Mechanism

Some page-level events not only notify the page, but also continue to trigger the host's built-in default behavior, such as going back, scrolling, or activating the current target.

If you want the page to take over this kind of behavior, call `event.preventDefault()` inside the corresponding event callback. After it is called, the default behavior of the current event will no longer continue, and the remaining logic will be handled by the page itself.

```javascript
export default {
  onKeyUp(event) {
    if (event.code === 'Backspace') {
      event.preventDefault();
      this.setData({ status: 'back action intercepted' });
    }
  }
}
```

When using the interception mechanism, you can follow these principles:

- If `event.preventDefault()` is not called, the host continues to execute the default behavior of the event after the callback finishes
- If `event.preventDefault()` is called, the current page takes over the event and the host's default behavior will no longer run
- Only events with default behavior are meaningful to intercept. Callbacks such as `onKeyDown`, which are more about immediate notification, are typically used to listen to the input itself
- Whether interception is supported and what the exact default behavior is depend on the event type and host implementation

## Callback Details

### `onKeyDown(Object event)`

Triggered when a key is pressed, corresponding to the page-level `keydown` event. It is suitable for immediate feedback logic for directional keys, confirm keys, or device buttons.

```javascript
export default {
  onKeyDown(event) {
    if (event.code === 'Enter') {
      this.setData({ status: 'enter pressed' });
    }
  }
}
```

### `onKeyUp(Object event)`

Triggered when a key is released, corresponding to the page-level `keyup` event. You can get the key code through `event.code`, and you can also call `event.preventDefault()` when needed to prevent the default behavior.

```javascript
export default {
  onKeyUp(event) {
    if (event.code === 'Backspace') {
      event.preventDefault();
      this.setData({ status: 'back key intercepted' });
    }
  }
}
```

By default, some keys in `keyup` have built-in behavior:

- `Backspace`: Go back to the previous level or request to close the app
- `ArrowUp` and `ArrowDown`: Scroll the root view
- `Enter`: Enter navigation mode or activate the current target

### `onVoiceWakeup(Object event)`

Triggered when voice wakeup or touch wakeup occurs, corresponding to the page-level `voicewakeup` event.

- **Recommended usage**: It is **not necessary to check `event.keyword`** by default; simply respond and start voice interaction whenever the event fires.
- **Conditional handling**: If you need to distinguish specific wake words or touch wakeup events, inspect `event.keyword`. Common values include voice wake words (`'乐奇'`, `'Hi Rokid'`) and touch wakeup events (such as `'clickAiAssist'`).
- To intercept the host's default behavior, call `event.preventDefault()`.

```javascript
export default {
  onVoiceWakeup(event) {
    event.preventDefault();
    // Recommended: respond directly without filtering keyword
    this.setData({ status: 'voice wakeup received' });

    // If you need to distinguish by wakeup source:
    // if (event.keyword === 'clickAiAssist') { /* Touch wakeup */ }
    // if (event.keyword === '乐奇' || event.keyword === 'Hi Rokid') { /* Voice wakeup */ }
  }
}
```

### Head Gestures

Call `this.enableWorldAwareness()` in the page's `onLoad`, then handle recognized nods and shakes with `onHeadGesture`. World awareness applies to the current page and is disabled automatically when it unloads; call `this.disableWorldAwareness()` to stop it earlier. The default is `normal` mode; `{ mode: 'micro' }` uses lower recognition thresholds for smaller movements.

```javascript
export default {
  data: { gesture: '', gestureState: '' },

  onLoad() {
    this.enableWorldAwareness({ mode: 'normal' });
  },

  onHeadGesture(event) {
    this.setData({ gesture: event.gesture });
  },

  onHeadGestureStateChange(event) {
    this.setData({ gestureState: event.state });
  }
}
```

`onHeadGesture(event)` corresponds to `headgesture` and fires only on successful recognition. `onHeadGestureStateChange(event)` corresponds to `headgesturestatechange` and can show tracking progress or clear temporary feedback when tracking is cancelled. Avoid performing the same action in both callbacks.

Both events contain these fields:

| Field | Description |
| --- | --- |
| `gesture` | `nod` or `shake`; may be `null` in a state event before it is determined. |
| `confidence` | Recognition confidence from `0` to `1`. |
| `sessionId` | Tracking session identifier for correlating events from the same gesture; may be `null` in a result event. |
| `duration` | Tracked motion duration in milliseconds. |
| `dominantAxis` | Dominant motion axis: `pitch` for a nod or `yaw` for a shake; may be `null` in a state event before it is determined. |

State events also contain:

| Field | Description |
| --- | --- |
| `state` | `start` when tracking begins, `update` while tracking, `end` on successful recognition, or `cancel` when tracking ends without recognition. |
| `displacement` | Peak-to-peak angular displacement on the dominant axis, in radians. |
| `peakVelocity` | Maximum absolute angular velocity on the dominant axis, in radians per second. |
| `stable` | Stability of the latest orientation sample. |

See the [Page API](/AIUI/api/framework-page) for more world-awareness methods and [Interaction Design](/AIUI/design/interaction) for design guidance.

## Rokid Glasses

On Rokid Glasses, page-level key events usually provide key codes through `event.code`. Common `code` values include `Backspace`, `ArrowUp`, `ArrowDown`, and `Enter`. Some host integrations also report an additional device-side key code named `GlobalHook`.

### `Backspace`

`Backspace` represents a back action.

- In `onKeyDown`, it is usually used to listen for the instant when the user presses the back key
- In `onKeyUp`, if it is not intercepted, the default behavior is to go back one level or request to close the app when there is no page to return to
- If your page needs to take over the back logic, you can call `event.preventDefault()` in `onKeyUp`

```javascript
export default {
  onKeyUp(event) {
    if (event.code === 'Backspace') {
      event.preventDefault();
      this.setData({ status: 'back action intercepted' });
    }
  }
}
```

### `ArrowUp`

`ArrowUp` represents the up directional key.

- In `onKeyDown`, it is suitable for handling instant focus movement or state feedback on key press
- In `onKeyUp`, if it is not intercepted, the default behavior is to scroll the root view upward
- It is commonly used for upward navigation in lists, menus, or scrollable content

```javascript
export default {
  onKeyDown(event) {
    if (event.code === 'ArrowUp') {
      this.setData({ status: 'arrow up pressed' });
    }
  }
}
```

### `ArrowDown`

`ArrowDown` represents the down directional key.

- In `onKeyDown`, it is suitable for handling instant focus movement or state feedback on key press
- In `onKeyUp`, if it is not intercepted, the default behavior is to scroll the root view downward
- It is commonly used for downward navigation in lists, menus, or scrollable content

```javascript
export default {
  onKeyDown(event) {
    if (event.code === 'ArrowDown') {
      this.setData({ status: 'arrow down pressed' });
    }
  }
}
```

### `Enter`

`Enter` represents confirming or activating the current target.

- In `onKeyDown`, it is suitable for handling immediate interaction feedback when the confirm key is pressed
- In `onKeyUp`, if it is not intercepted, the default behavior is to enter navigation mode or activate the current target
- It is commonly used for button confirmation, list item selection, or entering a specific interaction flow

```javascript
export default {
  onKeyDown(event) {
    if (event.code === 'Enter') {
      this.setData({ status: 'enter pressed' });
    }
  }
}
```

### `GlobalHook`

`GlobalHook` is a special key code on Rokid Glasses devices.

- It represents a touch event from the button on the glasses temple
- It is not a standard Web key value, but an additional input signal provided by the device
- It can be handled in `onKeyDown` and `onKeyUp` like a normal key
- It is suitable for device-specific shortcut interactions, such as opening a panel, switching modes, or triggering a custom action

```javascript
export default {
  onKeyUp(event) {
    if (event.code === 'GlobalHook') {
      this.setData({ status: 'temple button touched' });
    }
  }
}
```

## Rokid Ring

Declare `onRingEvent(event)` in the Page's default export to listen for Rokid Ring gestures. A Page that is in the foreground, focused, and interactive receives them without opening an XR session. Common `code` values are `Swipe`, `Tap`, `DoubleTap`, `Snap`, `Fist`, `Pinch`, and `DrawCircle`.

Each gesture is dispatched twice: once with `event.type` set to `keydown` and once to `keyup`, and both phases carry the same `event.code` and `event.parameters`. Handle only one phase to run your action once per gesture. Call `event.preventDefault()` synchronously in `onRingEvent` to take over the gesture; either phase works, and AIUI runs the default action only when neither phase cancels it. If the Page loses input ownership after `keydown`, it does not receive `keyup` for that gesture. Defaults are suspended while focus is in an editable control. An authorized [XR controller session](/AIUI/api/webxr) receives its own controller actions.

### `Swipe`

Swipe. `event.parameters.direction` is `left` or `right`; up and down swipes are not supported yet.

- Both `keydown` and `keyup` deliver the same `direction`
- Without interception, a swipe left scrolls the Page root up one step and a swipe right scrolls it down one step, including in navigation mode
- Scrolling is smooth within the root's scroll limits, moves about one third of the viewport height per step, and respects `disableScroll` and modal protection
- Call `event.preventDefault()` synchronously in either phase when the Page handles the swipe itself

```javascript
export default {
  data: { selection: 0 },

  onRingEvent(event) {
    if (event.type !== 'keyup' || event.code !== 'Swipe') return;

    const { direction } = event.parameters;
    if (direction === 'left') {
      event.preventDefault();
      this.setData({ selection: Math.max(0, this.data.selection - 1) });
    }
    if (direction === 'right') {
      event.preventDefault();
      this.setData({ selection: Math.min(2, this.data.selection + 1) });
    }
  }
}
```

### `Tap`

Tap. There is no `event.parameters`.

- Without interception, the default enters navigation or activates the selected item
- Call `event.preventDefault()` synchronously in either phase when the Page handles the tap itself

```javascript
export default {
  data: { selection: 0, confirmed: -1 },

  onRingEvent(event) {
    if (event.type !== 'keyup' || event.code !== 'Tap') return;

    event.preventDefault();
    this.setData({ confirmed: this.data.selection });
  }
}
```

### `DoubleTap`

Double tap. There is no `event.parameters`.

- Without interception, the default exits navigation, goes back one Page, or requests close at the root
- Call `event.preventDefault()` synchronously in either phase when the Page handles the double tap itself

```javascript
export default {
  onRingEvent(event) {
    if (event.type !== 'keyup' || event.code !== 'DoubleTap') return;

    event.preventDefault();
    this.setData({ status: 'double tap handled' });
  }
}
```

### `Snap`

Snap. There is no `event.parameters` and no default action.

- To respond, check `event.code === 'Snap'` in `onRingEvent` and call `event.preventDefault()` synchronously in either phase

```javascript
export default {
  onRingEvent(event) {
    if (event.type !== 'keyup' || event.code !== 'Snap') return;

    event.preventDefault();
    this.setData({ status: 'snap handled' });
  }
}
```

### `Fist`

Fist. There is no `event.parameters` and no default action.

- To respond, check `event.code === 'Fist'` in `onRingEvent` and call `event.preventDefault()` synchronously in either phase

```javascript
export default {
  onRingEvent(event) {
    if (event.type !== 'keyup' || event.code !== 'Fist') return;

    event.preventDefault();
    this.setData({ status: 'fist handled' });
  }
}
```

### `Pinch`

Pinch. `event.parameters.finger` is `thumb`, `index`, `middle`, `ring`, or `little`. There is no default action.

- Both phases deliver the same `finger`
- Call `event.preventDefault()` synchronously in either phase when the Page handles the pinch itself

```javascript
export default {
  onRingEvent(event) {
    if (event.type !== 'keyup' || event.code !== 'Pinch') return;

    event.preventDefault();
    this.setData({ finger: event.parameters.finger });
  }
}
```

### `DrawCircle`

Draw a circle. `event.parameters.direction` is `clockwise` or `counterclockwise`. There is no default action.

- Both phases deliver the same `direction`
- Call `event.preventDefault()` synchronously in either phase when the Page handles the circle itself

```javascript
export default {
  onRingEvent(event) {
    if (event.type !== 'keyup' || event.code !== 'DrawCircle') return;

    event.preventDefault();
    this.setData({ direction: event.parameters.direction });
  }
}
```

## Example

```javascript
export default {
  onKeyUp(event) {
    switch (event.code) {
      case 'Backspace':
        event.preventDefault();
        this.setData({ status: 'back action intercepted' });
        break;
      case 'ArrowDown':
        this.setData({ status: 'arrow down received' });
        break;
      case 'Enter':
        this.setData({ status: 'enter received' });
        break;
      case 'GlobalHook':
        this.setData({ status: 'temple button touched' });
        break;
      default:
        break;
    }
  },

  onVoiceWakeup(event) {
    event.preventDefault();
    // Recommended: respond directly to wakeup
    this.setData({ status: 'voice wakeup received' });
  }
}
```

## Recommended Reading

- [Page Overview](/AIUI/framework/open-agent-format-page)
- [Page Definition](/AIUI/framework/open-agent-format-page-definition)
- [Lifecycle](/AIUI/framework/open-agent-format-page-lifecycle)

## Animation events

`bindanimationstart`, `bindanimationiteration`, `bindanimationend`, and `bindanimationcancel` receive an `AnimationEvent`. Fields are `animationName`, `elapsedTime` in seconds, and `pseudoElement`; `detail` mirrors them. Events bubble to the Page / Widget; use `catch` or `stopPropagation()` to stop propagation.

Animation callbacks can call `setData()` synchronously. Removing a node or closing an entry cancels active animations before unload / destruction callbacks. See [Animations and transforms](/AIUI/framework/wxss-animation) for complete examples.
