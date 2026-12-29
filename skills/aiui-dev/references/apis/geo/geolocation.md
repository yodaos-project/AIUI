# Geolocation API Reference

## Permission

Declare location access in `app.json`:

```json
{ "permissions": ["GEOLOCATION"] }
```

## `navigator.geolocation`

The runtime supplies this object; agents do not construct it.

### `getCurrentPosition(success, error?, options?)`

Requests one position and reports it through callbacks. Returns `undefined`; `success` is required, and `error` and `options` are optional. The `reverseGeocode` option is temporarily unavailable for this method. Use the standalone `Geocoder` to look up the returned coordinates.

### `watchPosition(success, error?, options?)`

Returns a numeric watch ID and reports subsequent position changes. Release it with `clearWatch(watchId)`.

### `clearWatch(watchId)`

Stops the corresponding position watch.

Device location permission can still be denied after `GEOLOCATION` is declared
in the manifest. Handle failure callbacks for denial, temporary unavailability,
and timeout; clear watches when their owning Page or Widget stops needing them.

### Position options

| Field | Type | Meaning |
| --- | --- | --- |
| `enableHighAccuracy` | `boolean` | Prefer more accurate positioning; defaults to `false` and may use more power. |
| `timeout` | `number` | Maximum wait in milliseconds; specify an explicit value when timing matters. |
| `maximumAge` | `number` | Maximum acceptable cached-position age in milliseconds; specify an explicit value when timing matters. |

### Position result

`position.coords` contains numeric `latitude`, `longitude`, and `accuracy`
(meters), plus nullable `altitude`, `altitudeAccuracy`, `heading`, and `speed`.
Both `getCurrentPosition()` and `watchPosition()` report latitude and longitude
in WGS-84 decimal degrees.
`position.timestamp` is the acquisition time as a number.

Errors use codes `1` (`PERMISSION_DENIED`), `2` (`POSITION_UNAVAILABLE`), and `3` (`TIMEOUT`).

```javascript
const watchId = navigator.geolocation.watchPosition(
  (position) => {
    const { latitude, longitude } = position.coords;
    console.log(latitude, longitude);
  },
  (error) => console.error(error.code, error.message),
  { enableHighAccuracy: true, timeout: 10_000 },
);

// During cleanup:
navigator.geolocation.clearWatch(watchId);
```

## Addresses

For addresses from supplied coordinates, use the standalone `Geocoder` below. For a position watch, `reverseGeocode: { enabled: true, level, acceptLanguages }` requests an address with updates. `position.address` can be null even when coordinates succeed; inspect `reverseGeocodeStatus` (`not-requested`, `success`, `not-found`, `unavailable`, `timeout`, `error`, `rate-limited`). Address lookup can add up to 3 seconds; watches rate-limit lookups. `level` is `country`, `region`, `city`, `district`, or `street` (default `city`).

For supplied WGS-84 coordinates use `new Geocoder({ level, acceptLanguages, timeout }).getFromLocation(latitude, longitude)`. The constructor options are optional. `level` defaults to `city`, `acceptLanguages` is an ordered list of BCP 47 tags, and `timeout` defaults to 3000 ms (0–2147483647). An omitted or empty language list uses the service's default.

This lookup needs no device location permission. Pass finite latitude and longitude in decimal degrees, in the ranges −90 to 90 and −180 to 180 respectively. Invalid types throw `TypeError` synchronously and out-of-range coordinates throw `RangeError`. The Promise rejects with `UNAVAILABLE`, `TIMEOUT`, or `PROVIDER_ERROR` in `error.code`.

A successful lookup resolves to `GeocodeAddress` or `null` if there is no match. Address fields are nullable strings: `formattedAddress`, `country`, `countryCode`, `region`, `city`, `district`, `street`, `streetNumber`, and `postalCode`.
