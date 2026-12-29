# API stability index

AIUI assigns stability levels to modules. When choosing an API, start with the module’s level to understand how likely the API’s signature or behavior is to change.

Members inherit their module’s level by default. If a page covers several modules, check the level of each module separately. An explicit level overrides the default only for the member it describes. For example, a method’s level has no effect on the constructor, other members, or the module itself.

If a module has no assigned level, only members with an explicit level are classified. **Do not assume an unclassified API is stable.**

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

**Platform support** tells you which devices or environments provide a feature. **Added in** identifies the first AIUI version to include it. Neither determines stability.

The table lists members with individual ratings and the versions that introduced them.

| Entry | Added in |
| --- | --- |
| [WXSS `random()`](../1-framework/wxss/function.en-US.md#random-values-with-random) | [0.19.0](../8-changelog/latest.en-US.md#v0190) |
| [`initCustomEvent()`](./window.en-US.md#initcustomeventtype-bubbles-cancelable-detail) | [0.22.0](../8-changelog/latest.en-US.md#v0220) |
