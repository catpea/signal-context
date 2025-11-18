import { Signal } from "./signal.js";

/**
 * Utility: Resolve all signal names from data-attributes.
 * @param {HTMLElement} el
 * @returns {Array<string>}
 */
function dataSignalNames(el) {
  return Array.from(el.attributes)
    .filter(attr => attr.name.startsWith("data-"))
    .map(attr => attr.name.slice(5));
}

const CONTEXT_EVENT = "context-request";

/**
 * Event for requesting signals by name from nearest signal-context ancestor.
 */
export class SignalContextRequest extends Event {
  /**
   * @param {string} signalName
   * @param {(signal: Signal)=>void} callback
   */
  constructor(signalName, callback) {
    super(CONTEXT_EVENT, { bubbles: true, composed: true });
    this.signalName = signalName;
    this.callback = callback;
  }
}

/**
 * Custom element: <signal-context>
 * Provides Signals created from its data-* attributes, resolves requests from descendants.
 * If a signal is not on this instance, requests bubble up to parent <signal-context>.
 * If none found, throws a clear error.
 */
export class SignalContext extends HTMLElement {
  constructor() {
    super();
    this._signals = new Map();
    this._contextHandler = this._contextHandler.bind(this);
    this._observer = null;
  }

  connectedCallback() {
    // Validate all data-* attributes & create signals
    for (const name of dataSignalNames(this)) {
      const value = this.dataset[name];
      if (this._signals.has(name))
        throw new Error(`<signal-context>: Duplicate signal "${name}" found on this node`);
      this._signals.set(name, this._createSignal(name, value));
    }
    this.addEventListener(CONTEXT_EVENT, this._contextHandler);

    // Observe attribute changes for two-way sync
    if (!this._observer) {
      this._observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === "attributes" && m.attributeName.startsWith("data-")) {
            const name = m.attributeName.slice(5);
            // If attribute is removed: throw, can't have broken context
            if (!this.hasAttribute(m.attributeName))
              throw new Error(`<signal-context>: data-${name} was removed; dynamic removal unsupported`);
            this._syncSignalFromAttr(name);
          }
        }
      });
      this._observer.observe(this, { attributes: true });
    }
  }

  disconnectedCallback() {
    this.removeEventListener(CONTEXT_EVENT, this._contextHandler);
    this._observer?.disconnect();
    this._observer = null;
    for (const signal of this._signals.values()) signal.dispose();
    this._signals.clear();
  }

  /**
   * Create a Signal initialized with string value, keeps dataset in sync.
   */
  _createSignal(name, value) {
    const signal = new Signal(value);
    signal.subscribe((v) => {
      // Always reflect signal → dataset (DOM attribute).
      if (this.dataset[name] !== String(v)) this.dataset[name] = String(v);
    });
    return signal;
  }

  /**
   * (Re)sync when attribute changes via DOM.
   */
  _syncSignalFromAttr(name) {
    const value = this.dataset[name];
    if (!this._signals.has(name))
      throw new Error(`<signal-context>: data-${name} was added dynamically but initial signals are fixed`);
    const sig = this._signals.get(name);
    if (sig.value !== value) sig.value = value;
  }

  /**
   * Resolve context signal requests from descendants.
   */
  _contextHandler(e) {
    if (!(e instanceof SignalContextRequest)) return;
    if (typeof e.signalName !== "string" || !e.signalName)
      throw new Error(`<signal-context> request: invalid or missing "signalName"`);
    if (this._signals.has(e.signalName)) {
      e.stopImmediatePropagation();
      e.callback(this._signals.get(e.signalName));
    }
    // otherwise let event bubble to next ancestor signal-context
  }

  /**
   * Get a Signal by name, inheriting from parent if not found here (throws if missing).
   */
  getSignal(name) {
    if (typeof name !== "string" || !name)
      throw new Error("<signal-context>.getSignal: signal name must be a non-empty string");
    if (this._signals.has(name)) return this._signals.get(name);

    // Bubble request: create a temporary handler for callback
    let foundSignal;
    const event = new SignalContextRequest(name, sig => { foundSignal = sig; });
    this.dispatchEvent(event);
    if (foundSignal) {
      // Optionally: cache for lookup (don't prevent GC: do not store reference unless needed).
      return foundSignal;
    }
    throw new Error(`<signal-context>: No signal "${name}" provided in this or any parent context`);
  }
}

customElements.define("signal-context", SignalContext);

/**
 * Request a Signal by name from the nearest signal-context ancestor.
 * Throws a clear error if not found.
 * @param {Node} node
 * @param {string} signalName
 * @param {(signal: Signal)=>void} callback
 */
export function requestSignal(node, signalName, callback) {
  if (!node || typeof node.dispatchEvent !== "function")
    throw new Error("requestSignal: node must support dispatchEvent");
  if (typeof signalName !== "string" || !signalName)
    throw new Error("requestSignal: signalName must be a non-empty string");
  if (typeof callback !== "function")
    throw new Error("requestSignal: callback must be a function");
  const evt = new SignalContextRequest(signalName, callback);
  node.dispatchEvent(evt);
  // If no context satisfied this, throw.
  // Some custom elements may swallow errors or do async, but for simplicity we check synchronously.
  if (!evt.defaultPrevented && !evt.cancelBubble) {
    throw new Error(
      `requestSignal: No signal "${signalName}" provided by any <signal-context> ancestor`
    );
  }
}
