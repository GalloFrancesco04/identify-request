const QUERY = "identify-request.ask";
const TIMEOUT = 5 * 60 * 1000;
const pending = new Set();

const notify = (type, key, item) => ui.notifications[type](`IDENTIFY_REQUEST.${key}`, { format: { item } });

// Player side: ask the GM, and tell the player how it went
async function ask(item) {
  if (pending.has(item.uuid)) return;
  const name = item.name; // the unidentified name, before an approval changes it
  const gm = game.users.activeGM;
  if (!gm) return notify("warn", "NoGM", name);
  pending.add(item.uuid);
  notify("info", "Sent", name);
  try {
    const approved = await gm.query(QUERY, { uuid: item.uuid }, { timeout: TIMEOUT });
    notify("info", approved ? "Approved" : "Refused", name);
  } catch (error) {
    console.error("identify-request |", error);
    notify("warn", "NoAnswer", name);
  } finally {
    pending.delete(item.uuid);
  }
}

// GM side: Foundry supplies the user who asks, so it can be trusted
async function answer({ uuid }, { user }) {
  const item = await fromUuid(uuid);
  if (!game.user.isGM || item?.system.identified !== false || !item.testUserPermission(user, "OWNER")) return false;
  const escape = foundry.utils.escapeHTML;
  const text = (key, data) => escape(game.i18n.format(`IDENTIFY_REQUEST.${key}`, data));
  const approved = await foundry.applications.api.DialogV2.confirm({
    window: { title: "IDENTIFY_REQUEST.Title", icon: "fa-solid fa-wand-sparkles" },
    content: `<div style="display: flex; align-items: center; gap: 16px">
      <button type="button" data-action="viewItem" data-tooltip aria-label="${escape(game.i18n.localize("DND5E.ItemView"))}"
        style="width: 100px; height: 100px; padding: 0; flex: none">
        <img src="${escape(item.img)}" alt="" style="width: 100%; height: 100%; object-fit: contain; border: none">
      </button>
      <div>
        <p>${text("Ask", { user: user.name, item: item.name, actor: item.actor?.name ?? "-" })}</p>
        <p><strong>${text("RealName", { name: item._source.name })}</strong></p>
      </div>
    </div>`,
    actions: { viewItem: () => item.sheet.render({ force: true }) },
    yes: { label: "IDENTIFY_REQUEST.Approve" },
    no: { label: "IDENTIFY_REQUEST.Refuse" },
  });
  if (approved) await item.update({ "system.identified": true });
  return !!approved;
}

const concealed = (item) => !game.user.isGM && item.system.identified === false;

// On every client, so the GM and the player see the same numbers. A monster's own gear keeps working
const dormant = (item) =>
  item?.system.identified === false && !!item.actor?.hasPlayerOwner && game.settings.get("identify-request", "dormant");

function wrapGetter(prototype, name, fn) {
  const { get } = Object.getOwnPropertyDescriptor(prototype, name);
  Object.defineProperty(prototype, name, {
    configurable: true,
    get() {
      return fn(this, () => get.call(this));
    },
  });
}

Hooks.once("init", () => {
  CONFIG.queries[QUERY] = answer;

  game.settings.register("identify-request", "dormant", {
    name: "IDENTIFY_REQUEST.DormantName",
    hint: "IDENTIFY_REQUEST.DormantHint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    requiresReload: true, // actors must be prepared again on every client
  });

  // A player cannot use a concealed item: dnd5e then posts its card with the unidentified description
  const Item5e = dnd5e.documents.Item5e.prototype;
  wrapGetter(Item5e, "canUse", (item, original) => !concealed(item) && original());

  // A dormant item gives no magical bonus, no effects and no spells, as if it were not attuned
  wrapGetter(Item5e, "areEffectsSuppressed", (item, original) => dormant(item) || original());
  wrapGetter(dnd5e.dataModels.abstract.ItemDataModel.prototype, "magicAvailable", (data, original) => !dormant(data.parent) && original());

  // Its inventory row shows no activities, bonuses, damage, properties or charges.
  // The labels are display text only, and dnd5e rebuilds them whenever the item changes
  const Sheet = dnd5e.applications.actor.BaseActorSheet.prototype;
  const prepareItem = Sheet._prepareItem;
  Sheet._prepareItem = function (item, ctx) {
    if (!concealed(item)) return prepareItem.call(this, item, ctx);
    item.labels = {};
    prepareItem.call(this, item, ctx);
    Object.assign(ctx, { activities: [], save: {}, uses: {} });
  };
});

// Runs only for the user who makes the change. The item sheet sends its whole form, so drop just this field
Hooks.on("preUpdateItem", (item, changes) => {
  const identified = changes.system?.identified;
  if (game.user.isGM || identified === undefined || identified === item.system.identified) return;
  delete changes.system.identified;
  if (identified) ask(item);
  else ui.notifications.warn("IDENTIFY_REQUEST.GMOnly", { localize: true });
});
