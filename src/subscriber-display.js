import { requestSignal } from "./signal-context.js";

/**
 * A demo custom element that displays the value of a signal by name.
 *
 * This element requests a signal from its ancestor signal-context elements
 * and displays the current value. It automatically updates when the signal
 * changes. This serves as an example of how to use requestSignal in custom elements.
 *
 * @extends HTMLElement
 *
 * @example
 * // In HTML:
 * // <signal-context data-username="alice">
 * //   <subscriber-display name="username"></subscriber-display>
 * // </signal-context>
 * // Displays: <subscriber-display name="username"> value: alice
 */
export class SubscriberDisplay extends HTMLElement {
  /**
   * Declares which attributes should trigger attributeChangedCallback.
   * @returns {string[]} Array of attribute names to observe.
   */
  static get observedAttributes() {
    return ["name"];
  }

  /**
   * Creates a new subscriber-display element.
   */
  constructor() {
    super();
    this._unsub = null;
  }

  /**
   * Called when the element is added to the DOM.
   * Sets up the signal subscription.
   */
  connectedCallback() {
    this._setup();
  }

  /**
   * Called when the element is removed from the DOM.
   * Cleans up the signal subscription.
   */
  disconnectedCallback() {
    this._unsub?.();
    this._unsub = null;
  }

  /**
   * Called when an observed attribute changes.
   * Re-subscribes to the new signal if the name attribute changes.
   *
   * @param {string} name - The attribute name that changed.
   * @param {string} oldV - The previous value.
   * @param {string} newV - The new value.
   */
  attributeChangedCallback(name, oldV, newV) {
    if (name === "name" && this.isConnected) this._setup();
  }

  /**
   * Sets up or resets the signal subscription based on the name attribute.
   * @private
   */
  _setup() {
    this._unsub?.();
    this._unsub = null;
    const name = this.getAttribute("name");
    if (!name) {
      this.textContent = "(no name)";
      return;
    }
    try {
      requestSignal(this, name, (signal) => {
        this._unsub = signal.subscribe(val => {
          this.textContent = `<subscriber-display name="${name}"> value: ${val}`;
        });
      });
    } catch (err) {
      this.textContent = String(err);
      this._unsub = null;
    }
  }
}

customElements.define("subscriber-display", SubscriberDisplay);
