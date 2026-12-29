# WebRTC
<!-- aiui-stability: module=1 -->

Use `RTCPeerConnection` to transmit live audio between two peers and `RTCDataChannel` to exchange text and binary messages. WebRTC in AIUI 0.22 supports audio tracks only. It cannot send or receive video tracks.

To build a real-time voice assistant for AI glasses, start with the example in the [Agora AIUI SDK](https://github.com/yodaos-project/agora-aiui-sdk) repository. The SDK uses WHIP and WebRTC for two-way audio with Agora Cloud or Shengwang Cloud. The example also shows how to let users interrupt spoken replies and how the assistant can call local tools to update the interface.

## Establish a data channel

Create two peers on the same Page and send `hello` between them. This example exchanges connection information locally so you can test the channel without a signaling server. Put these two functions in your Page script. The audio example uses them too.

`connectPeers()` exchanges session descriptions (SDP). The initiating peer sends an `offer` and the receiving peer sets its remote description before returning an `answer`. Both peers also discover possible network addresses (ICE candidates). `forwardIce()` queues early candidates until the receiving peer has set its remote description, then delivers them in order, including the final `null` that marks the end of gathering.

```javascript
function forwardIce(from, to) {
  const pending = [];
  let ready = false;
  from.onicecandidate = ({ candidate }) => {
    if (ready) {
      to.addIceCandidate(candidate).catch(error => console.error(error));
    } else {
      pending.push(candidate);
    }
  };
  return async (description) => {
    await to.setRemoteDescription(description);
    for (const candidate of pending) await to.addIceCandidate(candidate);
    pending.length = 0;
    ready = true;
  };
}

async function connectPeers(sender, receiver) {
  const acceptOffer = forwardIce(sender, receiver);
  const acceptAnswer = forwardIce(receiver, sender);
  await sender.setLocalDescription(await sender.createOffer());
  await acceptOffer(sender.localDescription);
  await receiver.setLocalDescription(await receiver.createAnswer());
  await acceptAnswer(receiver.localDescription);
}
```

Run the following code in an async Page method. Once the channel opens, the receiving peer logs `hello`. The example closes both peers after receiving the message, a negotiation failure, or a timeout.

```javascript
if (typeof RTCPeerConnection !== 'function') {
  throw new Error('WebRTC unavailable');
}

const sender = new RTCPeerConnection();
const receiver = new RTCPeerConnection();

let timeout;
try {
  const message = new Promise((resolve, reject) => {
    timeout = setTimeout(() => reject(new Error('WebRTC timeout')), 10000);
    receiver.ondatachannel = ({ channel }) => {
      channel.onmessage = ({ data }) => resolve(data);
    };
    const channel = sender.createDataChannel('messages');
    channel.onopen = () => channel.send('hello');
    channel.onerror = reject;
  });
  const [, received] = await Promise.all([connectPeers(sender, receiver), message]);
  console.log(received);
} finally {
  clearTimeout(timeout);
  sender.close();
  receiver.close();
}
```

## Send and play audio

Declare `RECORD_AUDIO` in the `permissions` array in `app.json`. Open the Page in the `_blank` target and run this code in an async button handler with the `connectPeers()` and `forwardIce()` functions above. Use headphones to keep the microphone from picking up the speaker output.

Before negotiation, the sender passes each microphone track and its stream to `addTrack()`. The receiving peer connects `streams[0]` from the `track` event to the Web Audio output. About five seconds after negotiation, the example closes both peers, stops the microphone, and releases the audio context.

```javascript
const sender = new RTCPeerConnection();
const receiver = new RTCPeerConnection();
const audio = new AudioContext();
let stream;

try {
  await audio.resume();
  stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  for (const track of stream.getAudioTracks()) {
    sender.addTrack(track, stream);
  }

  receiver.ontrack = ({ streams }) => {
    if (streams[0]) {
      const source = audio.createMediaStreamSource(streams[0]);
      source.connect(audio.destination);
    }
  };
  await connectPeers(sender, receiver);
  await new Promise(resolve => setTimeout(resolve, 5000));
} finally {
  sender.close();
  receiver.close();
  stream?.getTracks().forEach(track => track.stop());
  await audio.close();
}
```

Receiving audio alone requires no microphone permission. In web previews, microphone capture requires HTTPS or localhost and browser permission. Agents with a `cut` lifetime cannot capture microphone audio. See [Media Capture](/AIUI/api/media-media-capture) and [Audio Processing](/AIUI/api/media-web-audio).

## Connect two devices

Create one `RTCPeerConnection` on each device. Use your own signaling service, such as a [WebSocket](../network/websocket.en-US.md) connection, to deliver the information passed directly between peers in the example.

- Before creating the offer, the initiating peer adds an audio track or creates a data channel. Both peers send `pc.localDescription.toJSON()` and call `await pc.setRemoteDescription(description)` on receipt. The peer that receives the offer creates, sets, and sends back the answer.
- Both peers listen for `icecandidate` and send `event.candidate?.toJSON() ?? null` to the other side. Apply incoming candidates with `addIceCandidate()` in the order shown above.
- Across networks, configure STUN to discover public addresses or TURN to relay traffic. Check `pc.connectionState` and the channel’s `open` event to determine readiness.

## Availability and cleanup

AIUI 0.22 provides WebRTC on Android glasses, in the desktop simulator, and in web previews. The lightweight Android phone runtime and the iOS and OpenHarmony mobile runtimes omit WebRTC. The APIs are available in the Window environment of Pages and Widgets and unavailable in Agent Workers. Check `typeof RTCPeerConnection === 'function'` in your environment.

If a network change on the glasses closes a connection with `NetworkError`, create a new connection and exchange fresh descriptions and candidates. For a connection that is still open, call `restartIce()` and renegotiate. See [Network status](/AIUI/api/weixin-compatible-apis-navigator).

Call `pc.close()` when the call ends, the Page unloads, or the Widget is destroyed. This ends remote tracks. Call `stop()` on each local track you no longer need and close the `AudioContext` you created for the call.

## API Reference

### `RTCPeerConnection`

Both peer connections and data channels support `addEventListener()` and the corresponding `on…` handler properties.

#### `new RTCPeerConnection(configuration?)`

Creates a peer connection. Omit the configuration to use the default candidate policy.

| Option | Type | Description |
| --- | --- | --- |
| `iceServers` | `RTCIceServer[]` | Optional STUN or TURN servers. Each entry takes a URL string or string array in `urls`. Supply `username` and `credential` for TURN. |
| `iceTransportPolicy` | `'all'` or `'relay'` | Defaults to `'all'` for direct and relayed connections. `'relay'` uses only relay candidates and requires a working TURN server. |

#### `pc.connectionState`

Overall peer connection state (read-only). Values are `new`, `connecting`, `connected`, `disconnected`, `failed`, or `closed`.

#### `pc.iceConnectionState`

ICE connectivity check state (read-only). Values are `new`, `checking`, `connected`, `completed`, `disconnected`, `failed`, or `closed`.

#### `pc.iceGatheringState`

Local candidate gathering progress (read-only). Values are `new`, `gathering`, or `complete`.

#### `pc.signalingState`

Session description negotiation state (read-only). Values are `stable`, `have-local-offer`, `have-remote-offer`, `have-local-pranswer`, `have-remote-pranswer`, or `closed`.

#### `pc.canTrickleIceCandidates`

Read-only `boolean | null`, indicating remote support for trickle ICE. `null` when unknown.

#### `pc.localDescription`

Read-only `RTCSessionDescription | null`. Returns the pending local description if present, otherwise the current one, or `null` if neither exists.

#### `pc.remoteDescription`

Read-only `RTCSessionDescription | null`. Returns the pending remote description if present, otherwise the current one, or `null` if neither exists.

#### `pc.currentLocalDescription`

Read-only `RTCSessionDescription | null`. The local description from the last completed negotiation, or `null` before the first negotiation completes.

#### `pc.currentRemoteDescription`

Read-only `RTCSessionDescription | null`. The remote description from the last completed negotiation, or `null` before the first negotiation completes.

#### `pc.pendingLocalDescription`

Read-only `RTCSessionDescription | null`. The local description under negotiation. Returns to `null` after completion or rollback.

#### `pc.pendingRemoteDescription`

Read-only `RTCSessionDescription | null`. The remote description under negotiation. Returns to `null` after completion or rollback.

#### `pc.getConfiguration()`

Returns the current `RTCConfiguration`, including ICE servers and candidate policy.

#### `pc.createOffer(options?)`

Returns `Promise<RTCSessionDescriptionInit>`. Optional `iceRestart: true` requests an ICE restart.

#### `pc.createAnswer()`

Returns `Promise<RTCSessionDescriptionInit>`, answering an already-set remote offer.

#### `pc.setLocalDescription(description?)`

Returns `Promise<void>`. Omitting the description creates an offer or answer according to the signaling state.

#### `pc.setRemoteDescription(description)`

Returns `Promise<void>`, applying a remote `{ type, sdp }` description.

#### `pc.addIceCandidate(candidate?)`

Returns `Promise<void>`. Accepts a candidate object. `null` or omitted input ends candidates. Set the remote description first.

#### `pc.restartIce()`

Requests an ICE restart in subsequent negotiation. Returns `undefined`.

#### `pc.createDataChannel(label, options?)`

Returns an `RTCDataChannel` with the supplied string label. Create the first channel before making the offer.

| Option | Type | Description |
| --- | --- | --- |
| `ordered` | `boolean` | Defaults to `true` for in-order delivery. |
| `protocol` | `string` | Application subprotocol name. Defaults to an empty string. |
| `negotiated` | `boolean` | Defaults to `false`. The remote peer receives a `datachannel` event. When `true`, both peers create the channel. |
| `id` | `number` | Both peers must specify the same channel ID for manual negotiation. |
| `maxRetransmits` | `number` | Maximum retransmissions. Mutually exclusive with `maxPacketLifeTime`. |
| `maxPacketLifeTime` | `number` | Retransmission time limit in milliseconds. Omit both retransmission limits for reliable delivery. |

#### `pc.addTrack(track, ...streams)`

Adds a local audio track and returns an `RTCRtpSender`. Pass the associated `MediaStream` so the receiver can access it in the `track` event’s `streams` array. Passing a video track throws `NotSupportedError`. Adding the same track twice throws `InvalidAccessError`.

#### `pc.removeTrack(sender)`

Removes the sending association, returning `undefined`. Renegotiate as needed.

#### `pc.addTransceiver(trackOrKind, init?)`

Accepts an audio track or `'audio'` and returns an `RTCRtpTransceiver`. `init.direction` defaults to `'sendrecv'`. `init.streams` associates media streams with the track. Audio uses the first entry in `init.sendEncodings`. Its `maxBitrate` limits the outgoing RTP media payload in bits per second.

#### `pc.getSenders()`

Returns `RTCRtpSender[]`. Use the senders to find the track to replace.

#### `pc.getReceivers()`

Returns `RTCRtpReceiver[]`. Inspect each receiver for its remote track.

#### `pc.getTransceivers()`

Returns `RTCRtpTransceiver[]`. Compare each requested direction with the negotiated direction.

#### `pc.getStats(selector?)`

Returns `Promise<Map<string, RTCStats>>`. An optional audio track filters the report. Entries contain `id`, `type`, `timestamp`, and type-specific statistics.

#### `pc.close()`

Closes the connection, rejects pending operations, and ends remote tracks. Repeated calls are allowed. Returns `undefined`.

#### `negotiationneeded / onnegotiationneeded`

Fires when renegotiation is needed.

#### `icecandidate / onicecandidate`

`event.candidate` is `RTCIceCandidate | null`. Forward it to the peer.

#### `icecandidateerror / onicecandidateerror`

The event contains `url`, `errorCode`, and `errorText`.

#### `signalingstatechange / onsignalingstatechange`

Read `pc.signalingState` to determine when the next negotiation can start.

#### `iceconnectionstatechange / oniceconnectionstatechange`

Check `pc.iceConnectionState` for loss of connectivity.

#### `icegatheringstatechange / onicegatheringstatechange`

Read `pc.iceGatheringState` to track local candidate gathering.

#### `connectionstatechange / onconnectionstatechange`

Read `pc.connectionState` to update the call status or handle connection failure.

#### `datachannel / ondatachannel`

Receives a peer-created channel in `event.channel`.

#### `track / ontrack`

Fires for a remote audio track. The event includes `track`, `receiver`, `transceiver`, and `streams`. The array can be empty if the sender did not associate a stream.

#### `error`

When a network switch on the glasses closes the connection, `event.error.name` is `NetworkError`. Listen with `pc.addEventListener('error', handler)`.

### `RTCDataChannel`

#### `channel.label`

Read-only `string`. The name supplied at creation.

#### `channel.id`

Read-only `number | null`. The SCTP channel ID, or `null` before assignment.

#### `channel.ordered`

Read-only `boolean`. When true, messages arrive in send order.

#### `channel.protocol`

Read-only `string`. The application subprotocol name.

#### `channel.negotiated`

Read-only `boolean`. True when both peers create the channel with an agreed ID.

#### `channel.maxRetransmits`

Read-only `number | null`. The retransmission count limit, or `null` if unset.

#### `channel.maxPacketLifeTime`

Read-only `number | null`. The retransmission time limit in milliseconds, or `null` if unset.

#### `channel.readyState`

Read-only `'connecting' | 'open' | 'closing' | 'closed'`. Send messages only while the channel is `'open'`.

#### `channel.bufferedAmount`

Read-only `number`. Bytes queued but not yet sent.

#### `channel.bufferedAmountLowThreshold`

Writable byte threshold. Falling to this threshold fires `bufferedamountlow`.

#### `channel.binaryType`

Writable. Choose `'blob'` or `'arraybuffer'`, selecting the binary `event.data` type. Defaults to `'arraybuffer'`.

#### `channel.send(data)`

Sends a string, `Blob`, `ArrayBuffer`, or buffer view and returns `undefined`. Only the view’s byte range is sent. Throws `InvalidStateError` if the channel is not open and `TypeError` for messages over 256 KiB. A lower negotiated SCTP limit also applies. A full queue can cause sends to fail. Use `bufferedAmount` and `bufferedamountlow` to pace sends.

#### `channel.close()`

Requests channel closure. Returns `undefined`.

#### `open / onopen`

The channel is ready for `send()`.

#### `message / onmessage`

A message arrived. Text is a string and `binaryType` selects the type for binary data.

#### `error / onerror`

A channel error occurred. Check `readyState` and the peer connection state before retrying.

#### `closing / onclosing`

The channel has started closing. Stop sending messages.

#### `close / onclose`

The channel has closed. Release any pending messages.

#### `bufferedamountlow / onbufferedamountlow`

Queued bytes fell from above the low threshold to or below it. Resume sending queued messages.

### `RTCSessionDescription`

#### `new RTCSessionDescription(init)`

`init.type` is `offer`, `answer`, `pranswer`, or `rollback`. `sdp` is optional.

#### `description.type`

Read-only `RTCSdpType` identifying an offer, answer, provisional answer, or rollback.

#### `description.sdp`

Read-only SDP text as a `string`. Defaults to an empty string when omitted at construction.

#### `description.toJSON()`

Returns `{ type, sdp }` for signaling serialization.

### `RTCIceCandidate`

#### `new RTCIceCandidate(init?)`

Accepts optional `candidate`, `sdpMid`, `sdpMLineIndex`, and `usernameFragment` fields. A nonempty candidate requires `sdpMid` or `sdpMLineIndex`. Omitting both throws `TypeError`. Unavailable parsed fields are `null`.

#### `candidate.candidate`

Read-only `string`. The ICE candidate line. An empty string marks the end of gathering.

#### `candidate.sdpMid`

Read-only `string | null`. The SDP media section identifier for this candidate.

#### `candidate.sdpMLineIndex`

Read-only `number | null`. The zero-based index of the corresponding SDP media section.

#### `candidate.usernameFragment`

Read-only `string | null`. The username fragment identifying the ICE generation.

#### `candidate.foundation`

Read-only `string | null`. Groups candidates with similar origins and transports.

#### `candidate.component`

Read-only `'rtp' | 'rtcp' | null`. Identifies the media or control component.

#### `candidate.protocol`

Read-only `'udp' | 'tcp' | null`. The transport protocol for this candidate.

#### `candidate.priority`

Read-only `number | null`. Candidate priority used by ICE for path selection.

#### `candidate.address`

Read-only `string | null`. The candidate IP address or hostname.

#### `candidate.port`

Read-only `number | null`. The candidate network port.

#### `candidate.type`

Read-only `'host' | 'srflx' | 'prflx' | 'relay' | null`. Identifies host, server-reflexive, peer-reflexive, or relay candidates.

#### `candidate.tcpType`

Read-only `'active' | 'passive' | 'so' | null`. The connection mode of a TCP candidate.

#### `candidate.relatedAddress`

Read-only `string | null`. The base address associated with this candidate.

#### `candidate.relatedPort`

Read-only `number | null`. The port corresponding to `relatedAddress`.

#### `candidate.toJSON()`

Returns candidate initialization fields for signaling serialization.

### `RTCRtpSender`

#### `track`

Read-only `MediaStreamTrack | null`. The outbound audio track, or `null` if none is associated.

#### `getStats()`

Returns a `Promise<Map<string, RTCStats>>` with statistics for this outbound audio stream.

#### `replaceTrack(track)`

Returns `Promise<void>`, replacing the audio track. `null` stops sending.

### `RTCRtpReceiver`

#### `track`

Read-only `MediaStreamTrack | null`. The inbound audio track, or `null` if none is associated.

#### `getStats()`

Returns a `Promise<Map<string, RTCStats>>` with statistics for this inbound audio stream.

### `RTCRtpTransceiver`

#### `sender`

Read-only `RTCRtpSender`. Sends audio for this transceiver.

#### `receiver`

Read-only `RTCRtpReceiver`. Receives audio for this transceiver.

#### `mid`

Read-only `string | null`. The associated SDP media section identifier, or `null` before association.

#### `currentDirection`

Read-only `RTCRtpTransceiverDirection | null`. The direction established by negotiation, or `null` before a direction is established.

#### `direction`

Writable. Choose `sendrecv`, `sendonly`, `recvonly`, or `inactive`. Changes require negotiation.

#### `stop()`

Stops the transceiver. Returns `undefined`.
