# Signal Context Protocol 2.0

A lightweight, robust protocol for passing *reactive values* (“signals”) between custom elements in the DOM, with strong support for nesting, code safety, clear errors, and ideal for learning or rapid development.

---

## Introduction

When you build web components, passing state and info down a deep tree—without clumsy “prop drilling”—is surprisingly hard. Frameworks like React have “Context” and their own custom state tools. But you can get a similar, elegant solution using just Custom Elements and a tiny event-driven pattern. This proposal describes the best-practice, 2.0 generation “Signal Context” for sharing **Signals** (reactive, observable variables) between arbitrary custom elements.

This spec is perfect for learners: the API is ergonomic, the runtime is parameterized by readable HTML `data-*` attributes, type-checks itself, and throws clear errors on user faults.
**Signals** are always the “source of truth”: any consumer or context updater can change the value and all subscribers will see it immediately, and attributes update to match.

---

## Goals

- **Make reactive state easy:** Students or teams add `<signal-context ...>` wrappers, and just use get/set and subscribe on robust JavaScript “Signal” objects.
- **No boilerplate:** Each `data-*` attribute = a new signal. No code needed for new signals.
- **Nesting and inheritance:** Want to override a value for just some subtree? Nest another `<signal-context>`, and children always see the closest match.
- **One truth:** Signals are the canonical value; dataset/attribute reflects signal (never leads it).
- **Errors are clear:** If signals are missing, or you try to add/remove attributes at runtime etc, you get precise errors explaining why.

---

## API Overview

### Signal

A **Signal** is a reactive variable—like a “ref” or “atom”—that you can subscribe to.
It’s the *only* source of truth for its value.
See the full source below.

### `<signal-context>` element

- Create a signal for every `data-*` attribute (e.g. `data-foo="123"`)
- Provides those signals to all descendant elements.
- If a signal is not present, descendant requests “bubble” up to the next ancestor `<signal-context>`.

### Requesting a signal (consumer side)

Just call `requestSignal(this, name, callback)` in your consumer’s `connectedCallback`, and you get the live signal.
Throws if not found, prints the error in the UI.

---

## Complete, Self-Contained Code

### signal.js

TODO: list methods of classes no contents, and include exports
```javascript
export class Signal {
  // ... code as above ...
}
```

### signal-context.js

TODO: list methods of classes no contents, and include exports
```javascript
import { Signal } from "./signal.js";
// ... code as above ...
export function requestSignal(node, signalName, callback) { ... }
```

### subscriber-display.js

TODO: list methods of classes no contents, and include exports
```javascript
import { requestSignal } from "./signal-context.js";
export class SubscriberDisplay extends HTMLElement { ... }
customElements.define("subscriber-display", SubscriberDisplay);
```

### Example index.html

```html
<signal-context data-foo="0">
  <signal-context data-baz="a">
    <subscriber-display name="foo"></subscriber-display>
    <subscriber-display name="baz"></subscriber-display>
  </signal-context>
</signal-context>
<button id="incFoo">Increment foo</button>
<button id="incBaz">Increment baz</button>
```

That’s it!
You get bidirectional, reactive variables, all in 3 tiny, type-safe, friendly files.

---

## Learning Notes and Details

- **Signals are just objects**: Every value is a `.value` property.
- **Signal subscriptions:** Any consumer can subscribe and will always see the current value first, then on every change.
- **Dataset and attribute sync:** The HTML attribute always mirrors the current signal value. If you change the signal in JS, the DOM updates.
- **Requests and fallback:** If a consumer requests a signal name that their nearest `<signal-context>` does not provide, the request bubbles up the DOM tree.
- **Errors are clear:** If a consumer requests a signal name not available in any context above it, an error is thrown immediately, with the signal name.

---

## Why Not Just Use `window` or a store?

Because the event-driven protocol allows you to (1) override any value for part of the page, (2) garbage-collect unused contexts, and (3) have clear lineage/scope.

---

### Error cases

- If two `data-*` with the same name exist on the same element: throws.
- If attribute is deleted or added at runtime: throws (static-at-creation signals only).
- If consumer requests a non-existent signal: throws clearly.
- If a signal name is not a string, or callback not a function: throws.

---

## Conclusion

**Signal Context 2.0** is how sharing state in the platform should feel. Nothing magic, nothing heavy—just signals, context, and well-designed events.
It’s safe, hackable, and a great learning platform for the next generation of web devs and custom element authors.

---
