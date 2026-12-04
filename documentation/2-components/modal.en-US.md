# Modal

Use `<modal>` to show a confirmation or extra content above the current page. An open dialog displays a translucent backdrop and receives interaction above the page. It also works inside a scrolling or clipped container.

## Open and close a confirmation dialog

Bind the dialog's visibility to page data:

```xml
<button bindtap="openDialog">Open confirmation</button>
<modal open="{{dialogOpen}}" binddismiss="closeDialog"
  style="width: 280px; padding: 16px; border-radius: 12px; background-color: #111;">
  <text>Continue with the action?</text>
  <button bindtap="closeDialog">Close</button>
</modal>
```

Update the state in the page script:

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

Tapping the backdrop or built-in close button fires `dismiss`. Set the data bound to `open` to `false` in the handler to close the dialog.

## Attributes and events

| Name | Behavior |
| --- | --- |
| `open` | Closed by default. Set to `true` or `1` to open. |
| `show-close` | Shows the built-in close button. Defaults to `false`. |
| `has-header` | With `show-close` enabled, places the first child beside the close button as a header. |
| `close-style` / `content-style` | CSS declarations for the close button and content wrapper when the built-in close button is enabled. |
| `style` / `class` | Style the panel's background, border, radius, and padding. |
| `binddismiss` | `event.detail.reason` is `'backdrop'` for a backdrop tap and `'close'` for the built-in close button. |

In an interface generated from structured messages, use [A2UI Modal](/AIUI/components/a2ui).
