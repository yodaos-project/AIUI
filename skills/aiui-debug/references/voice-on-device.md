# Optional voice verification on glasses

After the [package review](aix-and-voice.md), use this path for an explicit device test or a remaining runtime question. If only the package is in scope, finish with the static findings.

Match `aix show`'s `agentId` with installation records and the device listing. A stable ID may span builds. Compare `VERSION`, the artifact hash or a distinctive build change separately.

Use [device and log capture](device-and-logs.md) before reproducing. Use the same authorized device throughout, specifying `--serial` for device commands when needed. Check existing evidence first. Do not install, upload, switch developer mode, or refresh resources without authorization.

1. **Confirm deployment.** For CLI development builds, inspect `aix device`, developer mode, the installed agent and the original install result. Separate device apply, phone upload and cloud indexing. Upload acknowledgement alone leaves voice discovery unverified. For Studio, check upload and saved version, the paired account and the Rokid AI app's glasses resource update result.
2. **Try direct launch as a control.** For an installed CLI build, use `aix launch-page ./bundle.aix` with the matching identity. Omit the route first to test the default. If needed, compare an explicit route with the same target and inputs, e.g. `aix launch-page ./bundle.aix pages/weather/index --card --params '{"city":"杭州"}'`. Check the visible first frame and usability. Record command acceptance separately.
3. **Test spoken launch independently.** Start outside the agent so the previous screen cannot masquerade as a launch. Wake the assistant and say “打开天气助手” with the actual registered name substituted. Also reproduce the user's original phrase if different. Record time, recognized text, selected agent ID, tool or route, arguments, Page lifecycle and visible result where available. Confirm the intended build and usable Page or card. A touch wakeup, `onVoiceWakeup`, simulated text input or a spoken acknowledgement alone cannot verify this path.

| Observation | Next check |
| --- | --- |
| Direct launch also fails | Check identity and version, runtime compatibility, extraction, entry route and startup errors. Compare explicit and default routes. |
| Direct launch works, transcript is wrong | Compare the exact phrase, recognition language and name. Repeat in the same device state. |
| Transcript is correct, wrong or no agent opens | Compare saved and installed names, duplicate IDs or names, account, sync and available routing or index evidence. Missing logs alone cannot establish an indexing failure. |
| Right agent selected, wrong card or no usable content | Trace tool choice, target, required arguments, dispatch, load errors and presentation. Compare direct launch with matching parameters. |

Report **archive and definition**, **deployed build**, **direct Page launch** and **spoken launch** separately. Mark each passed, failed, unverified or inapplicable with evidence. Reserve “opens by voice” for an observed spoken attempt reaching the intended usable result.
