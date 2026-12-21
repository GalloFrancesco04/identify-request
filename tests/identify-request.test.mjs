// Run with: node --test
import assert from "node:assert/strict";
import { test } from "node:test";

const hooks = {};
const asked = [];
globalThis.Hooks = { once: (name, fn) => (hooks[name] = fn), on: (name, fn) => (hooks[name] = fn) };
globalThis.ui = { notifications: { info() {}, warn() {} } };
const user = { isGM: false };
globalThis.game = { user, users: { activeGM: { query: async (_, { uuid }) => asked.push(uuid) } } };
class Item5e {
  constructor(identified) {
    this.system = { identified };
    this.labels = { modifier: "+9" };
  }
  get canUse() {
    return true;
  }
}
class BaseActorSheet {
  _prepareItem(item, ctx) {
    Object.assign(ctx, { activities: ["Attack"], save: { dc: 20 }, uses: { max: 3 }, toHit: item.labels.modifier });
  }
}
globalThis.CONFIG = { queries: {} };
globalThis.dnd5e = { documents: { Item5e }, applications: { actor: { BaseActorSheet } } };
await import("../scripts/identify-request.js");
hooks.init();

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

test("a player cannot use an unidentified item, nor read it from the inventory row", () => {
  const row = (identified, isGM) => {
    user.isGM = isGM;
    const item = new Item5e(identified);
    const ctx = {};
    new BaseActorSheet()._prepareItem(item, ctx);
    return [item.canUse, ctx.activities.length, ctx.toHit, ctx.save.dc, ctx.uses.max];
  };
  assert.deepEqual(row(false, false), [false, 0, undefined, undefined, undefined]);
  assert.deepEqual(row(true, false), [true, 1, "+9", 20, 3]);
  assert.deepEqual(row(undefined, false), [true, 1, "+9", 20, 3]);
  assert.deepEqual(row(false, true), [true, 1, "+9", 20, 3]);
});
