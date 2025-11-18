import { requestSignal } from "./signal-context.js";

// <subscriber-display name="foo"></subscriber-display>
export class SubscriberDisplay extends HTMLElement {
  static get observedAttributes() { return ["name"]; }
  constructor() { super(); this._unsub = null; }

  connectedCallback() { this._setup(); }
  disconnectedCallback() { this._unsub?.(); this._unsub = null; }
  attributeChangedCallback(name, oldV, newV) { if (name === "name" && this.isConnected) this._setup(); }

  _setup() {
    this._unsub?.(); this._unsub = null;
    const name = this.getAttribute("name");
    if (!name) { this.textContent = "(no name)"; return; }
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
