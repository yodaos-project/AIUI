# Initial data loading

A page can display the last successful result while requesting a fresh copy. Use the page lifecycle and local storage to implement this flow. AIUI currently has no general page-data prefetch API.

## Show cached data, then refresh it

Put this code in your page script and replace the URL with an HTTPS endpoint that returns `{ title: "..." }`. Display `{{title}}` and the `{{status}}` message in the template.

```javascript
export default {
  data: { title: '', status: '' },

  async onLoad() {
    const key = 'home:title';
    const cached = localStorage.getItem(key);
    this.setData({
      title: cached ?? '',
      status: cached === null ? 'Loading…' : 'Refreshing…',
    });

    try {
      const response = await fetch('https://api.example.com/home', {
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error(String(response.status));

      const { title } = await response.json();
      this.setData({ title, status: '' });

      try {
        localStorage.setItem(key, title);
      } catch (error) {
        console.warn('Could not save the cached title', error);
      }
    } catch (error) {
      console.error(error);
      this.setData({ status: cached === null ? 'Could not load' : 'Showing the previous result' });
    }
  },
};
```

After a successful load, disconnect from the network and reopen the page. The last title should appear immediately, followed by a status message if the refresh fails. For time-sensitive data, also record when it was saved and display an appropriate status when it expires.

For related steps, see [load and display remote data](../../4-tutorials/data/load-remote-data.en-US.md) and [storage](./storage.en-US.md).
