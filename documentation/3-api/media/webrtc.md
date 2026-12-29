# WebRTC
<!-- aiui-stability: module=1 -->

用 `RTCPeerConnection` 在两个端点之间传输实时音频，用 `RTCDataChannel` 收发文本和二进制消息。AIUI 0.22 的 WebRTC 只支持音频轨道，不能发送或接收视频轨道。

要在 AI 眼镜上开发实时语音助手，可以从 [Agora AIUI SDK](https://github.com/yodaos-project/agora-aiui-sdk) 的示例开始。SDK 通过 WHIP 和 WebRTC 与声网或 Agora Cloud 建立双向音频连接。仓库还演示了如何让用户打断语音回复，以及如何让助手调用本地工具更新界面。

## 建立数据通道

在同一个 Page 中创建两个端点，发送一条 `hello` 消息。这个例子在本地交换连接信息，可以直接验证数据通道。先将下面两个函数放入 Page 脚本，后面的音频示例也会用到它们。

`connectPeers()` 交换会话描述（SDP）。发起端发送 `offer`，接收端设置远端描述后返回 `answer`。双方还会陆续收到可能的网络连接地址（ICE 候选）。`forwardIce()` 先缓存提前到达的候选，等对端设置好远端描述后再按顺序交给它，包括表示收集结束的 `null`。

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

在 Page 的异步方法中运行下面的代码。数据通道打开后，接收端会在控制台打印 `hello`。示例在收到消息、协商失败或等待超时后关闭两个端点。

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

## 发送并播放音频

在 `app.json` 的 `permissions` 中声明 `RECORD_AUDIO`，进入 `_blank` 页面后，通过按钮的异步回调运行以下代码。使用上面的 `connectPeers()` 和 `forwardIce()`。建议戴上耳机，避免扬声器的声音再次进入麦克风。

示例在协商前将麦克风轨道和所属的 `stream` 一起传给 `addTrack()`。接收端在 `track` 事件中将 `streams[0]` 接入 Web Audio 输出。协商完成约 5 秒后，示例会关闭连接、停止麦克风并释放音频上下文。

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

仅接收音频时无需麦克风权限。网页预览需要在 HTTPS 或 localhost 上获得浏览器的麦克风授权才能采集。`lifetime` 为 `cut` 的智能体无法采集麦克风音频。详见[媒体采集](/AIUI/api/media-media-capture)和[音频处理](/AIUI/api/media-web-audio)。

## 连接两台设备

在两台设备上各创建一个 `RTCPeerConnection`。通过应用自己的信令服务（例如 [WebSocket](/AIUI/api/network-websocket)）传递上面示例中直接交给另一端的数据。

- 发起端在创建 `offer` 前添加音频轨道或创建数据通道。双方用 `pc.localDescription.toJSON()` 发送本地描述，收到对端描述后调用 `await pc.setRemoteDescription(description)`。收到 `offer` 的一端创建、设置并发回 `answer`。
- 双方监听 `icecandidate`，将 `event.candidate?.toJSON() ?? null` 发给对端。收到候选后，按上例的顺序调用 `addIceCandidate()`。
- 跨网络连接时可配置 STUN 服务来发现公网地址，或使用 TURN 中继。以 `pc.connectionState` 和数据通道的 `open` 事件判断连接是否就绪。

## 可用环境与资源释放

AIUI 0.22 的 Android 眼镜版、桌面模拟器和网页预览提供 WebRTC。Android 手机精简版、iOS 和 OpenHarmony 移动端运行时不包含此功能。接口在 Page 和 Widget 的 Window 环境中提供，Agent Worker 中不可用。可用 `typeof RTCPeerConnection === 'function'` 检查当前环境。

眼镜切换网络时，如果连接因 `NetworkError` 关闭，请新建连接并重新交换描述和候选。仍处于打开状态的连接可以调用 `restartIce()` 后重新协商。详见[网络状态](/AIUI/api/weixin-compatible-apis-navigator)。

通话结束、Page 卸载或 Widget 销毁时，调用 `pc.close()` 关闭连接。它会结束远端轨道。应用还要对不再使用的本地轨道逐一调用 `stop()`，并关闭为通话创建的 `AudioContext`。

## API Reference

### `RTCPeerConnection`

连接与数据通道都支持 `addEventListener()` 和对应的 `on…` 事件属性。

#### `new RTCPeerConnection(configuration?)`

创建一个对等连接。省略配置时使用默认候选策略。

| 配置项 | 类型 | 说明 |
| --- | --- | --- |
| `iceServers` | `RTCIceServer[]` | 可选，提供 STUN 或 TURN 服务。每项的 `urls` 是一个 URL 字符串或字符串数组。使用 TURN 时提供 `username` 和 `credential`。 |
| `iceTransportPolicy` | `'all'` 或 `'relay'` | 默认 `'all'`，允许直连和中继。`'relay'` 只使用中继候选，需要可用的 TURN 服务。 |

#### `pc.connectionState`

连接的整体状态，只读。可取 `new`、`connecting`、`connected`、`disconnected`、`failed`、`closed`。

#### `pc.iceConnectionState`

ICE 连接检查的状态，只读。可取 `new`、`checking`、`connected`、`completed`、`disconnected`、`failed`、`closed`。

#### `pc.iceGatheringState`

本地候选收集进度，只读。可取 `new`、`gathering`、`complete`。

#### `pc.signalingState`

会话描述协商的状态，只读。可取 `stable`、`have-local-offer`、`have-remote-offer`、`have-local-pranswer`、`have-remote-pranswer`、`closed`。

#### `pc.canTrickleIceCandidates`

只读的 `boolean | null`，表示对端是否支持增量 ICE 候选。未知时为 `null`。

#### `pc.localDescription`

只读的 `RTCSessionDescription | null`。优先返回协商中的本地描述，其次是已生效的描述。尚未设置时为 `null`。

#### `pc.remoteDescription`

只读的 `RTCSessionDescription | null`。优先返回协商中的远端描述，其次是已生效的描述。尚未设置时为 `null`。

#### `pc.currentLocalDescription`

只读的 `RTCSessionDescription | null`。上一次成功协商的本地描述，首次协商完成前为 `null`。

#### `pc.currentRemoteDescription`

只读的 `RTCSessionDescription | null`。上一次成功协商的远端描述，首次协商完成前为 `null`。

#### `pc.pendingLocalDescription`

只读的 `RTCSessionDescription | null`。正在协商的本地描述，协商完成或回滚后为 `null`。

#### `pc.pendingRemoteDescription`

只读的 `RTCSessionDescription | null`。正在协商的远端描述，协商完成或回滚后为 `null`。

#### `pc.getConfiguration()`

返回当前连接的 `RTCConfiguration`，用于检查 ICE 服务器和候选策略。

#### `pc.createOffer(options?)`

返回 `Promise<RTCSessionDescriptionInit>`。可选 `iceRestart: true` 请求重新收集 ICE。

#### `pc.createAnswer()`

返回 `Promise<RTCSessionDescriptionInit>`，为已设置的远端 offer 创建 answer。

#### `pc.setLocalDescription(description?)`

返回 `Promise<void>`。省略描述时按当前信令状态自动生成 offer 或 answer。

#### `pc.setRemoteDescription(description)`

返回 `Promise<void>`，应用远端 `{ type, sdp }` 描述。

#### `pc.addIceCandidate(candidate?)`

返回 `Promise<void>`。接受候选对象。`null` 或省略参数表示候选收集结束。先设置远端描述。

#### `pc.restartIce()`

请求在后续协商中重启 ICE，返回 `undefined`。

#### `pc.createDataChannel(label, options?)`

返回 `RTCDataChannel`。`label` 是应用用于识别通道的字符串。第一条通道应在创建 `offer` 前建立。

| 选项 | 类型 | 说明 |
| --- | --- | --- |
| `ordered` | `boolean` | 默认 `true`，按发送顺序交付。 |
| `protocol` | `string` | 应用层子协议名，默认空字符串。 |
| `negotiated` | `boolean` | 默认 `false`，对端通过 `datachannel` 事件接收通道。设为 `true` 时双方都要创建通道。 |
| `id` | `number` | 手动协商时双方必须指定相同的通道 ID。 |
| `maxRetransmits` | `number` | 最大重传次数，与 `maxPacketLifeTime` 互斥。 |
| `maxPacketLifeTime` | `number` | 允许重传的最长时间，单位为毫秒。省略两项重传限制时使用可靠传输。 |

#### `pc.addTrack(track, ...streams)`

添加本地音频轨道并返回 `RTCRtpSender`。传入关联的 `MediaStream`，以便对端通过 `track` 事件的 `streams` 取得媒体流。传入视频轨道会抛出 `NotSupportedError`。重复添加同一轨道会抛出 `InvalidAccessError`。

#### `pc.removeTrack(sender)`

移除发送关联，返回 `undefined`。必要时重新协商。

#### `pc.addTransceiver(trackOrKind, init?)`

接受音频轨道或 `'audio'`，返回 `RTCRtpTransceiver`。`init.direction` 默认为 `'sendrecv'`，`init.streams` 指定关联的媒体流。音频使用 `init.sendEncodings` 中的第一项，`maxBitrate` 以 bit/s 限制发送的 RTP 媒体负载码率。

#### `pc.getSenders()`

返回 `RTCRtpSender[]`。用于选择要替换轨道的发送器。

#### `pc.getReceivers()`

返回 `RTCRtpReceiver[]`。用于查看接收端的远端轨道。

#### `pc.getTransceivers()`

返回 `RTCRtpTransceiver[]`。用于比较请求的方向和实际协商的方向。

#### `pc.getStats(selector?)`

返回 `Promise<Map<string, RTCStats>>`。可按音频轨道筛选。每项含 `id`、`type`、`timestamp` 和该类型的统计字段。

#### `pc.close()`

关闭连接，拒绝未完成操作并结束远端轨道。可重复调用，返回 `undefined`。

#### `negotiationneeded / onnegotiationneeded`

需要重新协商时触发。

#### `icecandidate / onicecandidate`

`event.candidate` 为 `RTCIceCandidate | null`，应转发给对端。

#### `icecandidateerror / onicecandidateerror`

事件提供 `url`、`errorCode` 和 `errorText`。

#### `signalingstatechange / onsignalingstatechange`

信令状态变化时读取 `pc.signalingState`，判断能否开始下一次协商。

#### `iceconnectionstatechange / oniceconnectionstatechange`

ICE 连接状态变化时读取 `pc.iceConnectionState`，检查连接是否中断。

#### `icegatheringstatechange / onicegatheringstatechange`

读取 `pc.iceGatheringState` 跟踪本地候选收集进度。

#### `connectionstatechange / onconnectionstatechange`

读取 `pc.connectionState`，据此更新通话状态或处理连接失败。

#### `datachannel / ondatachannel`

收到对端创建的通道，位于 `event.channel`。

#### `track / ontrack`

收到远端音频轨道时触发。事件包含 `track`、`receiver`、`transceiver` 和 `streams`。如果发送端未关联媒体流，`streams` 可能为空数组。

#### `error`

眼镜切换网络导致连接关闭时，`event.error.name` 为 `NetworkError`。使用 `pc.addEventListener('error', handler)` 监听。

### `RTCDataChannel`

#### `channel.label`

只读的 `string`。创建通道时指定的名称。

#### `channel.id`

只读的 `number | null`。SCTP 通道标识，分配前为 `null`。

#### `channel.ordered`

只读的 `boolean`。为 `true` 时按发送顺序交付消息。

#### `channel.protocol`

只读的 `string`。双方约定的应用层子协议名称。

#### `channel.negotiated`

只读的 `boolean`。为 `true` 时双方通过约定的 ID 手动建立通道。

#### `channel.maxRetransmits`

只读的 `number | null`。消息的重传次数上限，未设置时为 `null`。

#### `channel.maxPacketLifeTime`

只读的 `number | null`。重传时间上限，单位为毫秒，未设置时为 `null`。

#### `channel.readyState`

只读的 `'connecting' | 'open' | 'closing' | 'closed'`。仅在 `'open'` 状态下发送消息。

#### `channel.bufferedAmount`

只读的 `number`。已排队但尚未发送的字节数。

#### `channel.bufferedAmountLowThreshold`

可写的字节阈值。缓冲量下降到此阈值时触发 `bufferedamountlow`。

#### `channel.binaryType`

可写，`'blob'` 或 `'arraybuffer'`，决定二进制消息的 `event.data` 类型。默认为 `'arraybuffer'`。

#### `channel.send(data)`

发送字符串、`Blob`、`ArrayBuffer` 或数组缓冲区视图，返回 `undefined`。视图只发送自身区间。通道未打开时抛出 `InvalidStateError`。单条消息上限为 256 KiB，若协商的 SCTP 上限更低，以较低值为准。超过 256 KiB 会抛出 `TypeError`。队列满时发送也可能失败，可结合 `bufferedAmount` 和 `bufferedamountlow` 控制发送速度。

#### `channel.close()`

请求关闭通道，返回 `undefined`。

#### `open / onopen`

通道已打开，可以调用 `send()`。

#### `message / onmessage`

收到消息时触发。文本为字符串，二进制数据的类型由 `binaryType` 决定。

#### `error / onerror`

通道发生错误时触发。检查 `readyState` 和连接状态，决定是否重建通道。

#### `closing / onclosing`

通道开始关闭时触发，此时应停止发送。

#### `close / onclose`

通道关闭后触发，可清理待发送的消息。

#### `bufferedamountlow / onbufferedamountlow`

待发送字节数从阈值以上降到阈值或以下时触发，可继续发送排队的消息。

### `RTCSessionDescription`

#### `new RTCSessionDescription(init)`

`init.type` 为 `offer`、`answer`、`pranswer` 或 `rollback`。`sdp` 为可选字符串。

#### `description.type`

只读的 `RTCSdpType`，标识提议、应答、临时应答或回滚。

#### `description.sdp`

只读的 SDP 文本，类型为 `string`。构造时省略该字段会得到空字符串。

#### `description.toJSON()`

返回 `{ type, sdp }`，用于信令序列化。

### `RTCIceCandidate`

#### `new RTCIceCandidate(init?)`

可选字段为 `candidate`、`sdpMid`、`sdpMLineIndex` 和 `usernameFragment`。若 `candidate` 非空，必须提供 `sdpMid` 或 `sdpMLineIndex`，否则抛出 `TypeError`。无法从候选行解析的字段为 `null`。

#### `candidate.candidate`

只读的 `string`。完整的 ICE 候选行，空字符串表示候选收集结束。

#### `candidate.sdpMid`

只读的 `string | null`。候选关联的 SDP 媒体段标识。

#### `candidate.sdpMLineIndex`

只读的 `number | null`。对应的 SDP 媒体段序号，从 0 开始。

#### `candidate.usernameFragment`

只读的 `string | null`。用于区分不同轮次 ICE 协商的用户名片段。

#### `candidate.foundation`

只读的 `string | null`。用于将来源和传输方式相似的候选分组。

#### `candidate.component`

只读的 `'rtp' | 'rtcp' | null`。标识候选所属的媒体或控制组件。

#### `candidate.protocol`

只读的 `'udp' | 'tcp' | null`。候选使用的传输协议。

#### `candidate.priority`

只读的 `number | null`。ICE 用于选择连接路径的候选优先级。

#### `candidate.address`

只读的 `string | null`。候选的 IP 地址或主机名。

#### `candidate.port`

只读的 `number | null`。候选的网络端口。

#### `candidate.type`

只读的 `'host' | 'srflx' | 'prflx' | 'relay' | null`。依次表示本地、服务器反射、对端反射和中继候选。

#### `candidate.tcpType`

只读的 `'active' | 'passive' | 'so' | null`。TCP 候选的连接方式。

#### `candidate.relatedAddress`

只读的 `string | null`。与该候选关联的基础地址。

#### `candidate.relatedPort`

只读的 `number | null`。与 `relatedAddress` 对应的端口。

#### `candidate.toJSON()`

返回候选的初始化字段，用于信令序列化。

### `RTCRtpSender`

#### `track`

只读的 `MediaStreamTrack | null`。当前发送的音频轨道，未关联轨道时为 `null`。

#### `getStats()`

返回 `Promise<Map<string, RTCStats>>`，用于查看此对象的音频发送统计信息。

#### `replaceTrack(track)`

返回 `Promise<void>`，替换音频轨道。传入 `null` 暂停发送。

### `RTCRtpReceiver`

#### `track`

只读的 `MediaStreamTrack | null`。当前接收的音频轨道，未关联轨道时为 `null`。

#### `getStats()`

返回 `Promise<Map<string, RTCStats>>`，用于查看此对象的音频接收统计信息。

### `RTCRtpTransceiver`

#### `sender`

只读的 `RTCRtpSender`。此收发器用于发送音频的对象。

#### `receiver`

只读的 `RTCRtpReceiver`。此收发器用于接收音频的对象。

#### `mid`

只读的 `string | null`。收发器关联的 SDP 媒体段标识，尚未关联时为 `null`。

#### `currentDirection`

只读的 `RTCRtpTransceiverDirection | null`。最近一次协商确定的实际方向，尚未确定时为 `null`。

#### `direction`

可写。可取 `sendrecv`、`sendonly`、`recvonly` 或 `inactive`。变更后需要协商。

#### `stop()`

停止此收发器，返回 `undefined`。
