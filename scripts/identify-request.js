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
  const text = (key, data) => foundry.utils.escapeHTML(game.i18n.format(`IDENTIFY_REQUEST.${key}`, data));
  const approved = await foundry.applications.api.DialogV2.confirm({
    window: { title: "IDENTIFY_REQUEST.Title", icon: "fa-solid fa-wand-sparkles" },
    content: `<p>${text("Ask", { user: user.name, item: item.name, actor: item.actor?.name ?? "-" })}</p>
      <p><strong>${text("RealName", { name: item._source.name })}</strong></p>`,
    yes: { label: "IDENTIFY_REQUEST.Approve" },
    no: { label: "IDENTIFY_REQUEST.Refuse" },
  });
  if (approved) await item.update({ "system.identified": true });
  return !!approved;
}

Hooks.once("init", () => {
  CONFIG.queries[QUERY] = answer;
});

// Runs only for the user who makes the change. The item sheet sends its whole form, so drop just this field
Hooks.on("preUpdateItem", (item, changes) => {
  const identified = changes.system?.identified;
  if (game.user.isGM || identified === undefined || identified === item.system.identified) return;
  delete changes.system.identified;
  if (identified) ask(item);
  else ui.notifications.warn("IDENTIFY_REQUEST.GMOnly", { localize: true });
});
