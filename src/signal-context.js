import { Signal } from "./signal.js";

/**
 * Extracts signal names from an element's data-* attributes.
 *
 * @param {HTMLElement} el - The element to extract signal names from.
 * @returns {Array<string>} An array of signal names (the part after "data-").
 *
 * @example
 * // <div data-user="alice" data-count="5"></div>
 * dataSignalNames(div); // Returns ['user', 'count']
 */
function dataSignalNames(el) {
  return Array.from(el.attributes)
    .filter(attr => attr.name.startsWith("data-"))
    .map(attr => attr.name.slice(5));
}

/**
 * The event type used for signal context requests.
 * @constant {string}
 */
const CONTEXT_EVENT = "context-request";

/**
 * A custom event for requesting signals from ancestor signal-context elements.
 *
 * This event bubbles up the DOM tree until it reaches a signal-context element
 * that can provide the requested signal. If no context provides the signal,
 * an error will be thrown.
 *
 * @extends Event
 *
 * @example
 * const request = new SignalContextRequest('username', (signal) => {
 *   console.log('Received signal:', signal.value);
 * });
 * element.dispatchEvent(request);
 */
export class SignalContextRequest extends Event {
  /**
   * Creates a new signal context request event.
   *
   * @param {string} signalName - The name of the signal to request.
   * @param {Function} callback - Function called with the Signal when found.
   */
  constructor(signalName, callback) {
    super(CONTEXT_EVENT, { bubbles: true, composed: true });
    this.signalName = signalName;
    this.callback = callback;
  }
}

/**
 * A custom element that provides reactive signals to descendant elements.
 *
 * The `<signal-context>` element creates Signal instances from its data-* attributes
 * and makes them available to child elements. Child elements can request signals
 * using the requestSignal() function. Contexts can be nested, with child contexts
 * inheriting signals from parent contexts (closest match wins).
 *
 * @extends HTMLElement
 *
 * @example
 * // In HTML:
 * // <signal-context data-username="alice" data-count="0">
 * //   <my-component></my-component>
 * // </signal-context>
 *
 * @example
 * // Nested contexts - inner context overrides 'theme' for its children:
 * // <signal-context data-theme="light" data-lang="en">
 * //   <signal-context data-theme="dark">
 * //     <my-component></my-component> <!-- sees theme="dark", lang="en" -->
 * //   </signal-context>
 * // </signal-context>
 */
export class SignalContext extends HTMLElement {
  /**
   * Creates a new signal-context element.
   */
  constructor() {
    super();
    this._signals = new Map();
    this._contextHandler = this._contextHandler.bind(this);
    this._observer = null;
  }

  /**
   * Called when the element is added to the DOM.
   * Creates signals from all data-* attributes and sets up event listeners.
   */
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

  /**
   * Called when the element is removed from the DOM.
   * Cleans up all signals and event listeners.
   */
  disconnectedCallback() {
    this.removeEventListener(CONTEXT_EVENT, this._contextHandler);
    this._observer?.disconnect();
    this._observer = null;
    for (const signal of this._signals.values()) signal.dispose();
    this._signals.clear();
  }

  /**
   * Creates a Signal and sets up two-way synchronization with the DOM attribute.
   *
   * @param {string} name - The signal name (from data-* attribute).
   * @param {string} value - The initial value from the attribute.
   * @returns {Signal} The created signal.
   * @private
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
   * Synchronizes the signal value when the DOM attribute changes.
   *
   * @param {string} name - The signal name to sync.
   * @throws {Error} If the attribute was added dynamically (not present at creation).
   * @private
   */
  _syncSignalFromAttr(name) {
    const value = this.dataset[name];
    if (!this._signals.has(name))
      throw new Error(`<signal-context>: data-${name} was added dynamically but initial signals are fixed`);
    const sig = this._signals.get(name);
    if (sig.value !== value) sig.value = value;
  }

  /**
   * Handles signal context requests from descendant elements.
   *
   * When a descendant element requests a signal, this handler checks if this
   * context provides it. If not, the event continues bubbling to parent contexts.
   *
   * @param {SignalContextRequest} e - The context request event.
   * @throws {Error} If the signal name is invalid.
   * @private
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
   * Gets a signal by name from this context or any parent context.
   *
   * This method first checks if this context provides the signal. If not,
   * it dispatches a request event that bubbles up to parent signal-context
   * elements until one provides the signal.
   *
   * @param {string} name - The name of the signal to retrieve.
   * @returns {Signal} The requested signal.
   * @throws {Error} If the signal name is invalid or no context provides the signal.
   *
   * @example
   * const usernameSignal = contextElement.getSignal('username');
   * console.log(usernameSignal.value); // "alice"
   * usernameSignal.value = "bob"; // Update the signal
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
 * Requests a signal by name from the nearest signal-context ancestor.
 *
 * This function dispatches a SignalContextRequest event that bubbles up the DOM
 * tree until it reaches a signal-context element that provides the requested signal.
 * The callback is called synchronously with the Signal when found.
 *
 * This is the primary way for custom elements to access signals from their
 * ancestor signal-context elements.
 *
 * @param {Node} node - The DOM node to dispatch the request from (usually 'this' in a custom element).
 * @param {string} signalName - The name of the signal to request.
 * @param {Function} callback - Function called with the Signal when found.
 * @throws {Error} If node doesn't support dispatchEvent, signalName is invalid,
 *                 callback is not a function, or no signal-context provides the signal.
 *
 * @example
 * // In a custom element's connectedCallback:
 * class MyComponent extends HTMLElement {
 *   connectedCallback() {
 *     requestSignal(this, 'username', (signal) => {
 *       this._unsubscribe = signal.subscribe(value => {
 *         this.textContent = `Hello, ${value}!`;
 *       });
 *     });
 *   }
 *
 *   disconnectedCallback() {
 *     this._unsubscribe?.();
 *   }
 * }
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
