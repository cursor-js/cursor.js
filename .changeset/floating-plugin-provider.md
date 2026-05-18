---
"@cursor.js/pro": major
---

feat: replace per-plugin floating wrappers with FloatingPlugin

Adds a single FloatingPlugin that provides Floating UI positioners for say,
prompt, and wait-for-user flows.

Breaking change:

- remove FloatingSayPlugin
- remove FloatingPromptPlugin
- remove FloatingWaitForUserPlugin

Use FloatingPlugin together with SayPlugin, PromptPlugin, and WaitForUserPlugin
instead.
