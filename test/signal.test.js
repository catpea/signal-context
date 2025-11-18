import { describe, it } from 'node:test';
import assert from 'node:assert';
import { Signal } from '../src/signal.js';

describe('Signal', () => {
  describe('constructor', () => {
    it('should create a signal with initial value', () => {
      const signal = new Signal(42);
      assert.strictEqual(signal.value, 42);
    });

    it('should accept any type of value', () => {
      assert.strictEqual(new Signal('hello').value, 'hello');
      assert.strictEqual(new Signal(true).value, true);
      assert.strictEqual(new Signal(null).value, null);
      assert.deepStrictEqual(new Signal([1, 2, 3]).value, [1, 2, 3]);
      assert.deepStrictEqual(new Signal({ foo: 'bar' }).value, { foo: 'bar' });
    });
  });

  describe('value getter/setter', () => {
    it('should get the current value', () => {
      const signal = new Signal(10);
      assert.strictEqual(signal.value, 10);
    });

    it('should set a new value', () => {
      const signal = new Signal(10);
      signal.value = 20;
      assert.strictEqual(signal.value, 20);
    });

    it('should not notify subscribers if value is the same (Object.is)', () => {
      const signal = new Signal(10);
      let callCount = 0;
      signal.subscribe(() => callCount++);
      callCount = 0; // Reset after initial autorun
      signal.value = 10; // Same value
      assert.strictEqual(callCount, 0);
    });

    it('should notify subscribers when value changes', () => {
      const signal = new Signal(10);
      let received = null;
      signal.subscribe(val => { received = val; });
      signal.value = 20;
      assert.strictEqual(received, 20);
    });
  });

  describe('subscribe', () => {
    it('should throw if subscriber is not a function', () => {
      const signal = new Signal(0);
      assert.throws(
        () => signal.subscribe('not a function'),
        TypeError
      );
    });

    it('should call subscriber immediately with current value (autorun=true)', () => {
      const signal = new Signal(42);
      let received = null;
      signal.subscribe(val => { received = val; });
      assert.strictEqual(received, 42);
    });

    it('should not call subscriber immediately if autorun=false', () => {
      const signal = new Signal(42);
      let received = null;
      signal.subscribe(val => { received = val; }, false);
      assert.strictEqual(received, null);
    });

    it('should call subscriber when value changes', () => {
      const signal = new Signal(10);
      let received = null;
      signal.subscribe(val => { received = val; });
      signal.value = 20;
      assert.strictEqual(received, 20);
    });

    it('should return an unsubscribe function', () => {
      const signal = new Signal(0);
      const unsub = signal.subscribe(() => {});
      assert.strictEqual(typeof unsub, 'function');
    });

    it('should stop receiving updates after unsubscribing', () => {
      const signal = new Signal(0);
      let count = 0;
      const unsub = signal.subscribe(() => count++);
      count = 0; // Reset after initial autorun
      signal.value = 1;
      assert.strictEqual(count, 1);
      unsub();
      signal.value = 2;
      assert.strictEqual(count, 1); // Should not increase
    });

    it('should support multiple subscribers', () => {
      const signal = new Signal(0);
      let count1 = 0;
      let count2 = 0;
      signal.subscribe(() => count1++);
      signal.subscribe(() => count2++);
      count1 = count2 = 0; // Reset after autoruns
      signal.value = 1;
      assert.strictEqual(count1, 1);
      assert.strictEqual(count2, 1);
    });

    it('should not autorun if value is null', () => {
      const signal = new Signal(null);
      let called = false;
      signal.subscribe(() => { called = true; });
      assert.strictEqual(called, false);
    });
  });

  describe('unsubscribe', () => {
    it('should remove a subscriber', () => {
      const signal = new Signal(0);
      let count = 0;
      const subscriber = () => count++;
      signal.subscribe(subscriber);
      count = 0; // Reset after autorun
      signal.unsubscribe(subscriber);
      signal.value = 1;
      assert.strictEqual(count, 0);
    });
  });

  describe('notify', () => {
    it('should manually notify all subscribers with current value', () => {
      const signal = new Signal([1, 2, 3]);
      let received = null;
      signal.subscribe(val => { received = val; }, false);
      signal.notify();
      assert.deepStrictEqual(received, [1, 2, 3]);
    });

    it('should be useful for mutations that do not trigger setter', () => {
      const signal = new Signal([1, 2]);
      let notifyCount = 0;
      signal.subscribe(() => notifyCount++, false);
      signal.value.push(3); // Mutates array without triggering setter
      assert.strictEqual(notifyCount, 0);
      signal.notify(); // Manually notify
      assert.strictEqual(notifyCount, 1);
    });
  });

  describe('dispose', () => {
    it('should clear all subscribers', () => {
      const signal = new Signal(0);
      let count = 0;
      signal.subscribe(() => count++);
      count = 0; // Reset after autorun
      signal.dispose();
      signal.value = 1;
      assert.strictEqual(count, 0);
    });

    it('should call disposables that are functions', () => {
      const signal = new Signal(0);
      let cleaned = false;
      signal.collect(() => { cleaned = true; });
      signal.dispose();
      assert.strictEqual(cleaned, true);
    });

    it('should call dispose method on disposables that are objects', () => {
      const signal = new Signal(0);
      let cleaned = false;
      signal.collect({ dispose: () => { cleaned = true; } });
      signal.dispose();
      assert.strictEqual(cleaned, true);
    });
  });

  describe('collect', () => {
    it('should track multiple disposables', () => {
      const signal = new Signal(0);
      let count = 0;
      signal.collect(
        () => count++,
        { dispose: () => count++ },
        () => count++
      );
      signal.dispose();
      assert.strictEqual(count, 3);
    });

    it('should flatten nested arrays', () => {
      const signal = new Signal(0);
      let count = 0;
      signal.collect([
        () => count++,
        [() => count++, () => count++]
      ]);
      signal.dispose();
      assert.strictEqual(count, 3);
    });

    it('should ignore null and undefined disposables', () => {
      const signal = new Signal(0);
      signal.collect(null, undefined, () => {});
      signal.dispose(); // Should not throw
      assert.ok(true);
    });
  });
});
