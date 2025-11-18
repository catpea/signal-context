/**
 * Lightweight, robust, reactive Signal class.
 * A Signal represents a value that can be read/safely updated and
 * observed via subscription; subscribers are notified when value changes.
 */
export class Signal {
  #value;
  #subscribers = new Set();
  #disposables = new Set();
  #onRead = null;

  /**
   * Create a Signal with given initial value.
   * @param {*} value Initial value.
   */
  constructor(value) {
    this.#value = value;
  }

  /**
   * Current value of the signal. Assign to update; read to get.
   */
  get value() {
    if (this.#onRead) this.#onRead(this);
    return this.#value;
  }

  set value(newValue) {
    if (Object.is(newValue, this.#value)) return;
    this.#value = newValue;
    this.notify();
  }

  /**
   * Subscribe to updates.
   * @param {function} subscriber Called with (value) whenever value changes.
   * @param {boolean} autorun Immediately call with latest value if true (default true).
   * @returns {function} Unsubscribe function.
   */
  subscribe(subscriber, autorun = true) {
    if (typeof subscriber !== "function")
      throw new TypeError("Signal.subscribe: subscriber must be a function");
    if (autorun && this.#value != null) {
      try { subscriber(this.#value); } catch (err) { console.error(err); }
    }
    this.#subscribers.add(subscriber);
    return () => this.unsubscribe(subscriber);
  }

  /**
   * Remove a subscriber.
   * @param {function} subscriber
   */
  unsubscribe(subscriber) {
    this.#subscribers.delete(subscriber);
  }

  /**
   * Notify all subscribers of new value.
   */
  notify() {
    for (const s of Array.from(this.#subscribers)) {
      try { s(this.#value); } catch (err) { console.error(err); }
    }
  }

  /**
   * Cleanup everything for this Signal.
   */
  dispose() {
    this.#subscribers.clear();
    for (const disposable of Array.from(this.#disposables)) {
      try {
        if (typeof disposable?.dispose === "function") disposable.dispose();
        else if (typeof disposable === "function") disposable();
      } catch (err) { console.error(err); }
    }
    this.#disposables.clear();
  }

  /**
   * Track cleanup logic tied to this signal.
   */
  collect(...input) {
    input.flat(Infinity).forEach((d) => { if (d != null) this.#disposables.add(d); });
  }
}
