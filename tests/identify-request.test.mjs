// Run with: node --test
import assert from "node:assert/strict";
import { test } from "node:test";

const hooks = {};
const asked = [];
globalThis.Hooks = { once: (name, fn) => (hooks[name] = fn), on: (name, fn) => (hooks[name] = fn) };
globalThis.ui = { notifications: { info() {}, warn() {} } };
const user = { isGM: false };
globalThis.game = { user, users: { activeGM: { query: async (_, { uuid }) => asked.push(uuid) } } };
await import("../scripts/identify-request.js");

const update = (current, changes, isGM = false) => {
  user.isGM = isGM;
  asked.length = 0;
  hooks.preUpdateItem({ uuid: `Item.${Math.random()}`, name: "Ring", system: { identified: current } }, changes);
  return { changes, asked: asked.length };
};

test("a player's identify becomes a request, and the rest of the change is kept", () => {
  assert.deepEqual(update(false, { name: "Mine", system: { identified: true, quantity: 2 } }), {
    changes: { name: "Mine", system: { quantity: 2 } },
    asked: 1,
  });
});

test("a player cannot make an item unidentified, and asks nothing", () => {
  assert.deepEqual(update(true, { system: { identified: false } }), { changes: { system: {} }, asked: 0 });
});

test("the GM and unrelated changes pass untouched", () => {
  assert.deepEqual(update(false, { system: { identified: true } }, true), { changes: { system: { identified: true } }, asked: 0 });
  assert.deepEqual(update(false, { system: { quantity: 2 } }), { changes: { system: { quantity: 2 } }, asked: 0 });
});
