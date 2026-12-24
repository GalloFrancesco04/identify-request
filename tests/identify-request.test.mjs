// Run with: node --test
import assert from "node:assert/strict";
import { test } from "node:test";

const hooks = {};
const asked = [];
globalThis.Hooks = { once: (name, fn) => (hooks[name] = fn), on: (name, fn) => (hooks[name] = fn) };
globalThis.ui = { notifications: { info() {}, warn() {} } };
const user = { isGM: false };
globalThis.game = { user, users: { activeGM: { query: async (_, { uuid }) => asked.push(uuid) } } };
const settings = {};
globalThis.game.settings = { register: (_, key, data) => (settings[key] = data.default), get: (_, key) => settings[key] };
class ItemDataModel {
  get magicAvailable() {
    return true;
  }
}
class Item5e {
  constructor(identified, hasPlayerOwner) {
    this.system = Object.assign(new ItemDataModel(), { identified, parent: this });
    this.actor = { hasPlayerOwner };
    this.labels = { modifier: "+9" };
  }
  get canUse() {
    return true;
  }
  get areEffectsSuppressed() {
    return false;
  }
}
class BaseActorSheet {
  _prepareItem(item, ctx) {
    Object.assign(ctx, { activities: ["Attack"], save: { dc: 20 }, uses: { max: 3 }, toHit: item.labels.modifier });
  }
}
globalThis.CONFIG = { queries: {} };
globalThis.dnd5e = { dataModels: { abstract: { ItemDataModel } }, documents: { Item5e }, applications: { actor: { BaseActorSheet } } };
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

test("an unidentified item on a player's character is dormant, for the GM too", () => {
  const state = (identified, hasPlayerOwner) => {
    const item = new Item5e(identified, hasPlayerOwner);
    return { magic: item.system.magicAvailable, effectsOff: item.areEffectsSuppressed };
  };
  for (user.isGM of [true, false]) {
    assert.deepEqual(state(false, true), { magic: false, effectsOff: true });
    assert.deepEqual(state(true, true), { magic: true, effectsOff: false });
    assert.deepEqual(state(false, false), { magic: true, effectsOff: false });
  }
  settings.dormant = false;
  assert.deepEqual(state(false, true), { magic: true, effectsOff: false });
  settings.dormant = true;
});

test("clicking the image in the request opens the item sheet, and decides nothing", async () => {
  user.isGM = true;
  let opened = 0;
  let updated = 0;
  let dialog;
  const item = { name: "Ring", _source: { name: "Ring of Mind Shielding" }, img: "ring.webp", system: { identified: false } };
  Object.assign(item, { testUserPermission: () => true, update: () => updated++, sheet: { render: () => opened++ } });
  globalThis.fromUuid = async () => item;
  game.i18n = { format: (key) => key, localize: (key) => key };
  const DialogV2 = { confirm: async (config) => ((dialog = config), config.actions.viewItem(), false) };
  globalThis.foundry = { utils: { escapeHTML: (text) => text }, applications: { api: { DialogV2 } } };
  assert.equal(await CONFIG.queries["identify-request.ask"]({ uuid: "Item.ring" }, { user: { name: "Alex" } }), false);
  assert.match(dialog.content, /<button type="button" data-action="viewItem"/);
  assert.deepEqual([opened, updated], [1, 0]);
});
