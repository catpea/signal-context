/**
 * A lightweight, reactive Signal class for managing observable state.
 *
 * A Signal represents a value that can be read, updated, and observed through
 * subscriptions. When the value changes, all subscribers are automatically notified.
 * This is similar to observables, refs, or atoms in other reactive frameworks.
 *
 * @example
 * const count = new Signal(0);
 * count.subscribe(value => console.log('Count:', value)); // Logs: "Count: 0"
 * count.value = 5; // Logs: "Count: 5"
 */
export class Signal {
  #value;
  #subscribers = new Set();
  #disposables = new Set();
  #onRead = null;

  /**
   * Creates a new Signal with the given initial value.
   *
   * @param {*} value - The initial value for this signal.
   *
   * @example
   * const username = new Signal('guest');
   * const count = new Signal(0);
   * const items = new Signal([]);
   */
  constructor(value) {
    this.#value = value;
  }

  /**
   * Gets or sets the current value of the signal.
   *
   * When setting a new value, the signal will only notify subscribers if the
   * new value is different from the current value (using Object.is comparison).
   *
   * @type {*}
   *
   * @example
   * const signal = new Signal(10);
   * console.log(signal.value); // 10
   * signal.value = 20; // Notifies all subscribers
   * signal.value = 20; // No notification (same value)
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
   * Subscribes to value changes on this signal.
   *
   * The subscriber function will be called with the current value immediately
   * (unless autorun is false), and then called again whenever the value changes.
   *
   * @param {Function} subscriber - A function that receives the new value as its argument.
   * @param {boolean} [autorun=true] - If true, immediately calls subscriber with current value.
   * @returns {Function} An unsubscribe function to remove this subscriber.
   * @throws {TypeError} If subscriber is not a function.
   *
   * @example
   * const signal = new Signal(0);
   * const unsubscribe = signal.subscribe(value => {
   *   console.log('Value changed:', value);
   * });
   * signal.value = 42; // Logs: "Value changed: 42"
   * unsubscribe(); // Stop receiving updates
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
   * Removes a subscriber from this signal.
   *
   * After unsubscribing, the subscriber will no longer be called when the value changes.
   *
   * @param {Function} subscriber - The subscriber function to remove.
   *
   * @example
   * const signal = new Signal(0);
   * const logValue = (val) => console.log(val);
   * signal.subscribe(logValue);
   * signal.unsubscribe(logValue); // Stop receiving updates
   */
  unsubscribe(subscriber) {
    this.#subscribers.delete(subscriber);
  }

  /**
   * Manually notifies all subscribers of the current value.
   *
   * This is called automatically when the value is set, but can be called
   * manually to force a re-notification with the current value.
   *
   * @example
   * const items = new Signal([1, 2, 3]);
   * items.value.push(4); // Mutates array but doesn't trigger setter
   * items.notify(); // Manually notify subscribers of the change
   */
  notify() {
    for (const s of Array.from(this.#subscribers)) {
      try { s(this.#value); } catch (err) { console.error(err); }
    }
  }

  /**
   * Cleans up all subscribers and disposables associated with this signal.
   *
   * This should be called when the signal is no longer needed to prevent memory leaks.
   * After calling dispose(), the signal should not be used again.
   *
   * @example
   * const signal = new Signal(0);
   * signal.subscribe(val => console.log(val));
   * // ... use signal ...
   * signal.dispose(); // Clean up when done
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
   * Tracks cleanup logic that should run when this signal is disposed.
   *
   * Pass any number of disposables (functions or objects with a dispose method),
   * and they will be called/invoked when signal.dispose() is called.
   *
   * @param {...(Function|Object|Array)} input - Functions to call or objects with dispose methods.
   *
   * @example
   * const signal = new Signal(0);
   * const cleanup1 = () => console.log('cleanup 1');
   * const cleanup2 = { dispose: () => console.log('cleanup 2') };
   * signal.collect(cleanup1, cleanup2);
   * signal.dispose(); // Calls both cleanup functions
   */
  collect(...input) {
    input.flat(Infinity).forEach((d) => { if (d != null) this.#disposables.add(d); });
  }
}
