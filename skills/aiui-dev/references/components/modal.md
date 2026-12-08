# Modal

Use `modal` to show content above the current page. An open modal shows a translucent backdrop and receives pointer input above the page, even when nested in a scrolling or clipped container.

## Open and Close a Confirmation Dialog

```xml
<button bindtap="openDialog">Open</button>
<modal open="{{ dialogOpen }}" binddismiss="closeDialog"
  style="width: 300px; padding: 16px; background-color: white; border-radius: 12px;">
  <text>Continue?</text>
  <button bindtap="closeDialog">Close</button>
</modal>
```

```javascript
export default {
  data: { dialogOpen: false },
  openDialog() {
    this.setData({ dialogOpen: true });
  },
  closeDialog() {
    this.setData({ dialogOpen: false });
  },
};
```

## Properties

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | Boolean | `false` | Whether the modal is open. `true` or `1` opens it. The page owns this state. |
| `show-close` | Boolean | `false` | Whether to display the built-in close button. |
| `has-header` | Boolean | `false` | With `show-close` enabled, places the first child beside the close button as a header. Remaining children form the content. |
| `close-style` | String | - | CSS declarations for the close button when `show-close` is enabled. |
| `content-style` | String | - | CSS declarations for the content wrapper when `show-close` is enabled. |

## Events

| Event | Event Data | Description |
| --- | --- | --- |
| `binddismiss` | `{ detail: { reason: 'backdrop' \| 'close' } }` | Fires when the backdrop or the built-in close button is tapped. Update `open` in the handler to close the modal; the component does not change page data itself. |

The panel has no built-in border, background, padding, or corner radius; specify these when needed. The backdrop is translucent black. A2UI Modal maps its protocol trigger and content references to this component and uses the same built-in close button.
