# API stability index

A stability label tells you how likely an API’s signature or behavior is to change and helps you decide whether to use it in new code.

Each label applies only to the entry it appears under. For example, the Legacy label on `initCustomEvent()` does not apply to the `CustomEvent` constructor. **Do not assume an unlabeled API is stable.**

## Stability levels

| Level | Guidance |
| --- | --- |
| 0 | **Deprecated.** Future versions may break existing uses. Avoid this API in new code and follow the migration guidance for existing code. |
| 1 | **Experimental.** Future releases may introduce breaking changes or remove this API. Keep a fallback and avoid relying on it for critical features. |
| 1.0 | **Early development.** The feature is incomplete. Its signature and behavior may change substantially. |
| 1.1 | **Active development.** The core features are nearly ready, but details are still changing. Retest after upgrading. |
| 1.2 | **Release candidate.** The API is close to stable. Test it in real use cases. Feedback or changes to the specification may still lead to breaking changes. |
| 2 | **Stable.** The API is well established and suitable for new code. Breaking changes are unlikely. |
| 3 | **Legacy.** Existing code can keep using the API. For new code, prefer the alternative recommended in the entry. |

Levels 1.0, 1.1, and 1.2 are all experimental. A label of 1 leaves the development stage unspecified.

## Stability overview

**Platform support** tells you which devices or environments provide a feature. The **version in parentheses** is the first AIUI release to include it. Neither determines stability.

| Entry | Stability |
| --- | --- |
| [WXSS `random()`](../1-framework/wxss/function.en-US.md#random-values-with-random) ([0.19.0](../8-changelog/latest.en-US.md#v0190)) | 1 — Experimental |
| [`initCustomEvent()`](./window.en-US.md#initcustomeventtype-bubbles-cancelable-detail) ([0.22.0](../8-changelog/latest.en-US.md#v0220)) | 3 — Legacy |
