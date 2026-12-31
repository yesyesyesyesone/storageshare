// Draws the four parts and the pop-ups. The rules live in core.js, the juice in juice.js.
"use strict";
const { gb, names, STEP, MOST, COLORS, UNIT } = core;
const $ = (id) => document.getElementById(id);
const bubble = $("toast");
const EXPLORER = ON_MAC ? "Finder" : /Linux/.test(navigator.userAgent) ? "Files" : "File Explorer";
const ICONS = { // Lucide, ISC license
  bell: "M10.27 21a2 2 0 0 0 3.46 0M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33",
  settings: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  plus: "M5 12h14M12 5v14",
};

// Makes an element. Text always goes in as text, so a friend's name can never run as code.
const h = (tag, props, ...kids) => make(document.createElement(tag), props, kids);
const icon = (name) => { const at = "http://www.w3.org/2000/svg"; return make(document.createElementNS(at, "svg"), { class: "glyph", viewBox: "0 0 24 24", "aria-hidden": "true" }, [make(document.createElementNS(at, "path"), { d: ICONS[name] }, [])]); };
function make(el, props, kids) {
  for (const [key, value] of Object.entries(props ?? {})) {
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (value === true) el.setAttribute(key, "");
    else if (value !== false && value != null) el.setAttribute(key, value);
  }
  el.append(...kids.flat(Infinity).filter((kid) => kid != null && kid !== false));
  return el;
}
const btn = (text, onclick, kind = "", more) => h("button", { type: "button", class: `btn ${kind}`, onclick, "data-key": text, ...more }, text);
const big = (size, kind = "") => { const [n, unit] = gb(size).split(" "); return h("p", { class: `num ${kind}` }, n, h("small", null, unit)); };
const line = (name, value) => h("div", { class: "line" }, h("span", null, name), h("b", null, value));
const say = (result) => { if (result?.no) toast(result.no); return !result?.no; };

// The same glass stays on screen when a part is redrawn, so its juice keeps moving.
const glasses = new Map();
function glass(id, level, float = null) {
  if (!glasses.has(id)) glasses.set(id, new Juice());
  const g = glasses.get(id);
  g.fill(level);
  g.float = float;
  requestAnimationFrame(() => g.colors());
  return g.canvas;
}
// A glass you can pull the juice up and down in. "to" gets the size you pulled to and answers with the size it's allowed to be.
function pullable(id, { size, tall, label, locked, to }) {
  const float = h("div", { class: "float" }, big(size), h("i", { class: "slice" })), canvas = glass(id, size / tall, float);
  const range = h("input", { type: "range", class: "pull", min: 0, max: tall, step: STEP, value: size, disabled: locked, "data-key": `pull ${id}`, "aria-label": label, "aria-valuetext": gb(size), oninput: () => {
    const now = to(Number(range.value)), g = glasses.get(id);
    range.value = now;
    range.setAttribute("aria-valuetext", gb(now));
    float.querySelector(".num").firstChild.data = now;
    if (range.matches(":active")) { g.poke(0.5, (now / tall - g.level) * g.t * 2); g.jump(now / tall); } else g.fill(now / tall);
  } });
  return h("div", { class: "glass" }, canvas, range, float);
}

/* ---- top left: this computer. The foam on top is what you haven't touched in a while. */

function foamy(canvas, id, d) {
  const part = d.old / d.size;
  glasses.get(id).froths(part);
  return [canvas, part > 0.07 && h("p", { class: "foam", style: `--from: ${1 - (d.size - d.left) / d.size}; --deep: ${part}` }, "Not touched in a while")];
}

function computer() {
  const { name, disks } = core.computer(), asked = core.request();
  const main = Math.max(0, asked ? asked.disk : disks.findIndex((d) => d.full)); // the one that needs you is the big one
  return [
    h("div", { class: "head" }, h("h2", null, name), h("button", { type: "button", class: "btn icon", "data-key": "settings", "aria-label": "Settings", title: "Settings", onclick: settings }, icon("settings"))),
    h("div", { class: "row" }, disks.map((d, i) => h("div", { class: `glass drive ${i === main ? "big" : ""}`, "data-color": d.full ? "full" : "you" },
      foamy(glass(`drive ${d.name}`, 1 - d.left / d.size), `drive ${d.name}`, d),
      h("div", { class: "say" }, asked?.disk === i
        ? [h("p", { class: "num code" }, asked.code), h("p", null, `Send this to a friend to get ${gb(asked.size)}`), h("div", { class: "acts" }, copy(asked.code, "dark"), btn("Cancel", () => core.cancelRequest()))]
        : [big(d.left), h("p", null, `left on ${d.name}`), (d.full || d.old > 0) && h("div", { class: "acts" }, d.old > 0 && btn(`Free up ${gb(d.old)}`, freeUp, "dark", { "data-key": "free up" }), d.full && btn("Request storage", request, d.old > 0 ? "" : "dark"))])))),
  ];
}

/* ---- top right: friends. Each glass is what you're using of the space they gave you. */

// What you have on a friend's PC, counting the part of a file that's on its way.
function onFriend(f) {
  const s = core.sending();
  if (!s) return f.used;
  return f.used + (s.to === f.id ? s.sent : s.copy === 2 && s.both[0] === f.id ? s.size : 0);
}
const usage = (f) => (f.on ? [h("i", { class: "amount" }, String(Math.round(onFriend(f)))), ` of ${Math.round(f.gives)}`, h("i", { class: "unit" }, ` ${UNIT}`)] : "PC is off");
function friends() {
  const groups = core.groups(), s = core.sending(), fresh = core.alerts().filter((a) => a.isNew).length;
  return [
    h("div", { class: "head" }, h("h2", null, "Friends"), h("div", null,
      btn("Enter a code", redeem), btn("New group", newGroup),
      h("button", { type: "button", class: `btn icon ${fresh ? "new" : ""}`, id: "bell", popovertarget: "alerts", "data-key": "bell", "aria-label": fresh ? `Alerts, ${fresh} new` : "Alerts", title: "Alerts" }, icon("bell")))),
    groups.length ? h("div", { class: "groups" }, groups.map((g) => h("div", { class: "group", "data-color": g.color, style: `--n: ${Math.max(1, g.friends.length)}` },
      h("button", { type: "button", "data-key": `group ${g.id}`, title: "Change color", onclick: () => editGroup(g) }, h("i", { class: "drop" }), g.name),
      h("div", { class: "row glasses" }, g.friends.length ? g.friends.map((f) => {
        const canvas = glass(f.id, f.gives ? onFriend(f) / f.gives : 0), one = glasses.get(f.id);
        one.frozen = !f.on; // their PC is off, so nothing moves in there
        one.pour(Boolean(s && !s.paused && !s.waiting && s.to === f.id));
        return h("button", { type: "button", class: "friend", "data-color": f.on ? null : "off", "data-key": f.id, "data-friend": f.id, onclick: () => aboutFriend(f.id) },
          h("span", { class: "glass" }, canvas), h("b", null, f.name), h("span", { class: "soft" }, usage(f)));
      }) : h("p", { class: "none" }, "Nobody here yet"))))) : h("p", { class: "none" }, "Send a friend a code, or enter one of theirs, and their glass shows up here."),
  ];
}

/* ---- bottom left: your files */

const whole = (s) => (s.copy - 1 + s.part) / 2;
const holders = (f) => f.with.map((id) => core.friend(id).name).join(", ");
function files() {
  const s = core.sending(), list = core.files().reverse(), { free } = core.drive();
  return [
    h("div", { class: "head" }, h("h2", null, "Your files"), h("div", null, core.hasDrive && btn(`Open in ${EXPLORER}`, async () => say(await core.showDrive())), btn("Add a file", () => chooser.click(), "dark"))),
    core.friends().length > 0 && h("p", { class: "note" }, core.friends().filter((f) => f.gives > 0).length < 2 ? "Every file is saved with two friends, so you need space from one more." : `Room for ${gb(Math.max(0, free))} more. Every file is saved twice.`),
    s || list.length ? h("ul", { class: "list" },
      s && h("li", { "data-color": core.friend(s.to).color, id: "sending", style: `--part: ${whole(s)}` }, h("span", { class: "name" }, s.name), h("span", { class: "soft" }, s.waiting ? `Waiting for ${core.friend(s.to).name}` : `Pouring into ${core.friend(s.to).name}`), btn(s.paused ? "Resume" : "Pause", core.pause, "small", { "data-key": "pause" }), h("span", { class: "size soft" }, gb(s.size))),
      core.line().map((f) => h("li", null, h("span", { class: "name" }, f.name), h("span", { class: "soft" }, "Next"), h("span", { class: "size soft" }, gb(f.size)))),
      list.map((f) => h("li", null, h("button", { type: "button", class: "name", "data-key": `file ${f.name}`, onclick: () => aboutFile(f.name) }, f.name),
        f.original ? btn("Delete original", () => dropOriginal(f), "small", { "data-key": `original ${f.name}` }) : h("span", { class: "soft" }, holders(f)),
        h("span", { class: "size soft" }, gb(f.size)))),
    ) : h("p", { class: "none" }, "Drop a file here. It gets locked and saved on two friends' PCs."),
  ];
}
async function dropOriginal(f) { if (say(await core.deleteOriginal(f.name))) toast(`${gb(f.size)} freed up on this computer`); }

const chooser = h("input", { type: "file", multiple: true, onchange: (e) => { add(e.target.files); e.target.value = ""; } });
async function add(list) { for (const f of list) say(await core.addFile(f)); }
let freed = 0, adding;
core.on("sent", (f) => { if (!f.out) toast(`${f.name} is saved with 2 friends`); });
core.on("gone", (f) => { freed += f.size; }); // says it once, when they're all out
core.on("change", () => { clearTimeout(adding); if (freed) adding = setTimeout(() => { if (core.sending() || core.line().length) return; toast(`${gb(freed)} freed up. You can still open all of it.`); freed = 0; }, 400); });
core.on("kept", (f) => toast(`${f.name} stays here. ${f.why}.`));

/* ---- bottom right: space you give. Pull a friend's juice up and it comes out of your own glass. */

function giving() {
  const all = core.friends(), from = core.giving(), pool = all.reduce((sum, f) => sum + f.gets, 0) + from.spare;
  const tall = Math.min(MOST, Math.max(100, Math.ceil(pool / 40) * 20)), hint = all.length ? `Pull the juice up or down. It comes from your ${from.name}.` : `Send a friend a code to pour them some of your ${from.name}.`;
  const note = h("p", { class: "note", "aria-live": "polite" }, hint), mine = big(from.spare), float = h("div", { class: "float" }, mine);
  return [
    h("div", { class: "head" }, h("h2", null, "Space you give"), btn("Make a code", share, "dark")),
    note,
    h("div", { class: "row" },
      all.map((f) => h("div", { class: "give", "data-color": f.color },
        pullable(`give ${f.id}`, { size: f.gets, tall, label: `Space for ${f.name}`, locked: Boolean(f.leaving), to: (wanted) => {
          const { size, why } = core.give(f.id, wanted), { spare } = core.giving();
          note.textContent = why || hint;
          mine.firstChild.data = spare;
          glasses.get("left").fill(spare / tall);
          return size;
        } }),
        h("b", null, f.name), h("span", { class: "soft" }, f.leaving ? "Moving out" : ["using ", String(Math.round(f.using)), h("i", { class: "unit" }, ` ${UNIT}`)]))),
      h("div", { class: "give yours", "data-color": "you" }, h("div", { class: "glass" }, glass("left", from.spare / tall, float), float), h("b", null, "You"), h("span", { class: "soft" }, "to give"))),
  ];
}

/* ---- pop-ups */

function sheet(title, note, ...body) {
  $("dialog").replaceChildren(...[title && h("h2", { id: "dialog-title" }, title), note && h("p", { class: "soft" }, note), ...body].flat().filter(Boolean));
  if (!$("dialog").open) $("dialog").showModal();
  if (bubble.classList.contains("up")) moveBubble($("dialog"));
  else if (!bubble.isConnected) document.body.append(bubble);
  $("dialog").querySelector(".btn.dark")?.focus();
}
const close = () => $("dialog").close();
const acts = (...buttons) => h("div", { class: "acts" }, buttons);
async function toClipboard(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {} // not every window allows that, so try the old way too
  const field = h("textarea", { class: "hidden" });
  field.value = text;
  ($("dialog").open ? $("dialog") : document.body).append(field);
  const back = document.activeElement; field.select();
  const done = document.execCommand("copy"); field.remove(); back?.focus();
  return done;
}
const copy = (code, kind) => btn("Copy code", async (e) => {
  const button = e.currentTarget;
  button.textContent = await toClipboard(code) ? "Copied" : "Couldn't copy";
  setTimeout(() => { button.textContent = "Copy code"; }, 1600);
}, kind);

// Asking for space and giving it are the same: fill the glass to how much, get a code.
function pickSize({ title, note, start, most, tall, color, create, after }) {
  let size = Math.min(start, most);
  const amount = big(size);
  const pour = pullable("pick", { size, tall, label: "How much", to: (wanted) => { size = Math.min(most, Math.max(10, wanted)); amount.firstChild.data = size; return size; } });
  const show = (code) => sheet("", "", h("div", { class: "pick", "data-color": color },
    code ? h("div", { class: "glass" }, glass("pick", size / tall)) : pour,
    h("div", null, h("h2", { id: "dialog-title" }, code ? "Send this to a friend" : title), h("p", { class: "soft" }, code ? after(size) : note),
      code ? h("p", { class: "num code" }, code) : amount,
      code ? acts(btn("Done", close), copy(code, "dark")) : acts(btn("Cancel", close), btn("Get a code", async () => { const made = await create(size); if (say(made)) { size = made.size ?? size; show(made.code); } }, "dark")))),
    !code && color === "you" && waitingCodes());
  show();
}
function waitingCodes() {
  const codes = core.codes();
  return codes.length > 0 && h("div", { class: "lines" }, codes.map((c) => {
    const row = h("div", { class: "line" }, h("span", null, h("b", null, c.code), h("span", { class: "soft" }, ` for ${gb(c.size)}, not used yet`)), btn("Cancel", () => { const undo = core.cancelCode(c.code); row.remove(); toast(`${c.code} won't work anymore`, undo); }, "small", { "aria-label": `Cancel ${c.code}` }));
    return row;
  }));
}
const request = () => pickSize({ title: "How much do you need?", note: "Pull the juice up or down.", start: 50, most: MOST, tall: MOST, color: "full", create: (n) => core.ask(n), after: (n) => (core.real ? `When they enter it, you get up to ${gb(n)}. Keep Storage Share open until then.` : `When they say yes, you get ${gb(n)}.`) });
function share() {
  const { spare, name } = core.giving();
  if (spare < 10) return toast(`${name} doesn't have any space to spare`);
  pickSize({ title: "How much do you want to give?", note: `You have ${gb(spare)} to spare on ${name}.`, start: 50, most: spare, tall: Math.max(spare, 50), color: "you", create: (n) => core.giveCode(n), after: (n) => `It gives them ${gb(n)}, and works once in the next 24 hours.${core.real ? " Keep Storage Share open until they use it." : ""}` });
}
// Old files: tick what can go, and it moves to two friends.
const ago = (when) => { const days = Math.round((Date.now() - when) / 864e5), n = days < 60 ? days : days < 700 ? Math.round(days / 30.4) : Math.round(days / 365); return `${n} ${days < 60 ? "days" : days < 700 ? "months" : "years"} ago`; };
const HOW_LONG = [[90, "3 months"], [180, "6 months"], [365, "1 year"]];
function freeUp() {
  const { files, days, auto } = core.old(), room = Math.max(0, core.drive().free), going = new Set(files.filter((f) => !f.leave).map((f) => f.path));
  const title = h("h2", { id: "dialog-title" }), full = h("p", { class: "wrong", role: "alert" }), itself = h("input", { type: "checkbox", role: "switch", class: "switch", checked: auto });
  const go = btn("Move them out", async () => { close(); say(await core.moveOut([...going], itself.checked)); }, "dark");
  const count = () => {
    const size = files.filter((f) => going.has(f.path)).reduce((all, f) => all + f.size, 0);
    title.textContent = size ? `Free up ${gb(size)}` : "Nothing picked";
    full.textContent = size > room ? `Your friends only have room for ${gb(room)}. Untick some.` : "";
    go.disabled = !size || size > room;
  };
  count();
  sheet("", "", title, h("p", { class: "soft" }, `You haven't opened these in ${HOW_LONG.find(([n]) => n === days)[1]}. They move to two friends, and you can still open them any time.`),
    h("div", { class: "lines old" }, files.map((f) => h("label", { class: "line" }, h("input", { type: "checkbox", class: "tick", checked: going.has(f.path), onchange: (e) => { if (e.target.checked) going.add(f.path); else going.delete(f.path); count(); } }),
      h("span", { class: "what" }, h("b", null, f.name), h("span", { class: "soft" }, `${f.kind}, opened ${ago(f.last)}`)), h("span", { class: "soft" }, gb(f.size))))),
    full, h("p", { class: "soft" }, "Apps, projects and anything it isn't sure about never show up here."),
    h("label", { class: "line" }, h("span", null, "Keep doing this by itself"), itself), acts(btn("Cancel", close), go));
}
function redeem() {
  const wrong = h("p", { class: "wrong", role: "alert" }), field = h("input", { class: "field code", "aria-label": "Code", placeholder: "K7QM-4RZP-9XDA", maxlength: 24, autocomplete: "off", spellcheck: "false" });
  const enter = h("button", { class: "btn dark" }, "Enter");
  sheet("Enter a code", "The one your friend sent you.", h("form", { onsubmit: async (e) => {
    e.preventDefault();
    if (enter.disabled) return;
    enter.disabled = true; enter.textContent = core.real ? "Finding them" : "Enter"; wrong.textContent = "";
    const { ok, no } = await core.redeem(field.value);
    enter.disabled = false; enter.textContent = "Enter";
    if (no) { wrong.textContent = no; field.select(); return; }
    if (field.isConnected) close();
    toast(ok);
  } }, field, wrong, h("div", { class: "acts", style: "margin-top: 14px" }, btn("Cancel", close), enter)));
  field.focus();
}
const swatches = (now, pick) => h("div", { class: "colors", role: "group", "aria-label": "Color" }, COLORS.map((c) => h("button", { type: "button", "data-color": c, "aria-label": c, "aria-pressed": String(c === now), onclick: (e) => {
  for (const el of e.currentTarget.parentElement.children) el.setAttribute("aria-pressed", String(el === e.currentTarget));
  pick(c);
} })));
function newGroup() {
  let color = COLORS.find((c) => !core.groups().some((g) => g.color === c)) ?? COLORS[0];
  const field = h("input", { class: "field", "aria-label": "Name", placeholder: "Name", maxlength: 24, required: true });
  sheet("New group", "", h("form", { onsubmit: (e) => { e.preventDefault(); if (!field.value.trim()) return; core.createGroup(field.value.trim(), color); close(); } },
    field, swatches(color, (c) => { color = c; }), acts(btn("Cancel", close), h("button", { class: "btn dark" }, "Make it"))));
  field.focus();
}
const editGroup = (g) => sheet(g.name, g.friends.length ? names(g.friends.map((f) => f.name)) : "Nobody here yet", swatches(g.color, (c) => core.recolor(g.id, c)), acts(btn("Done", close, "dark")));
function aboutFriend(id) {
  const f = core.friend(id);
  const choices = core.into && core.groups().length > 1 && h("div", { class: "choice", role: "group", "aria-label": "Group", style: "margin-top: 18px" }, core.groups().map((g) => h("button", { type: "button", "aria-pressed": String(g.id === f.group), onclick: async () => { await core.into(id, g.id); aboutFriend(id); } }, g.name)));
  sheet(f.name, `${f.pc}, ${f.on ? "on right now" : "turned off"}${f.on && f.how && !f.how.direct ? ". Your routers won't connect directly, so files move slowly" : ""}`, choices,
    h("div", { class: "lines" }, line("Gives you", gb(f.gives)), line("You're using", gb(f.used)), line("You give them", gb(f.gets)), line("They're using", gb(f.using))),
    core.practice && h("label", { class: "line" }, h("span", null, `${f.name}'s PC is on`), h("input", { type: "checkbox", role: "switch", class: "switch", checked: f.on, onchange: (e) => core.turn(id, e.target.checked) })),
    acts(f.gets > 0 && !f.leaving && btn("Take my space back", () => { core.takeBack(id); close(); toast(f.using ? `${f.name}'s ${gb(f.using)} moves somewhere safe first` : `You took back ${gb(f.gets)}`); }), btn("Done", close, "dark")));
}
function aboutFile(name) {
  const f = core.files().find((one) => one.name === name), who = f.with.map((id) => core.friend(id).name);
  sheet(name, f.stuck ? `Can't open until ${names(who, "disjunction")} is back on` : `Saved with ${names(who)}`,
    h("div", { class: "lines" }, line("Size", gb(f.size)),
      h("label", { class: "line" }, h("span", null, "Keep a copy on this computer"), h("input", { type: "checkbox", role: "switch", class: "switch", checked: f.here, onchange: async (e) => { const box = e.target; if (!say(await core.keep(name, box.checked))) box.checked = !box.checked; } }))),
    acts(btn("Done", close), btn("Open", async () => { if (say(await core.open(name))) { close(); toast(`Opening ${name}`); } }, "dark")));
}
const saved = { alerts: true, startup: true, icloud: false };
try { Object.assign(saved, JSON.parse(localStorage.getItem("settings"))); } catch {} // storage can be blocked
const toggle = (id, name, note) => h("label", { class: "line" }, h("div", null, h("p", null, name), note && h("p", { class: "soft" }, note)), h("input", { type: "checkbox", role: "switch", class: "switch", checked: saved[id], onchange: (e) => { saved[id] = e.target.checked; try { localStorage.setItem("settings", JSON.stringify(saved)); } catch {} } }));
function settings() {
  const { disks } = core.computer(), now = core.giving().name;
  const called = core.real && h("input", { class: "field", "aria-label": "Your name", value: core.me(), maxlength: 40, autocomplete: "off", onchange: (e) => { if (e.target.value.trim()) core.rename(e.target.value.trim()); } });
  sheet("Settings", "",
    called && [h("p", { style: "margin-top: 18px" }, "The name your friends see"), called],
    h("p", { style: "margin-top: 18px" }, "Give space from"), h("div", { class: "choice", role: "group", "aria-label": "Give space from" }, disks.map((d, i) => h("button", { type: "button", "aria-pressed": String(d.name === now), onclick: async () => { if (say(await core.shareFrom(i))) settings(); } }, d.name))),
    h("p", { style: "margin-top: 18px" }, "Move out files I haven't opened in"), h("div", { class: "choice", role: "group", "aria-label": "Move out files I haven't opened in" }, HOW_LONG.map(([days, name]) => h("button", { type: "button", "aria-pressed": String(days === core.old().days), onclick: async () => { await core.setOld({ days }); settings(); } }, name))),
    h("div", { class: "lines" }, h("label", { class: "line" }, h("span", null, "Do that by itself"), h("input", { type: "checkbox", role: "switch", class: "switch", checked: core.old().auto, onchange: (e) => core.setOld({ auto: e.target.checked }) })), toggle("alerts", "Tell me when a friend's PC turns off"), !core.real && [toggle("startup", "Open when this computer starts"), ON_MAC && toggle("icloud", "Keep a locked copy in iCloud", "Only your files. Uses your iCloud space.")], // these don't do anything with real friends yet
      !core.real && core.code && h("div", { class: "line" }, h("div", null, h("p", null, "Recovery code"), h("p", { class: "soft" }, "Gets your files back on a new computer. Keep it somewhere safe.")), copy(core.code, "small")),
      core.practice && h("div", { class: "line" }, h("span", null, "Practice files"), btn("Start over", () => { close(); toast("Making new practice files"); core.restart(); }, "small"))),
    acts(btn("Done", close, "dark")));
}

/* ---- alerts */

let fade;
// Inside an open pop-up, so it stays on top and Undo can be clicked. Moving it hides it, so it's shown again.
function moveBubble(to, show = bubble.classList.contains("up")) { to.append(bubble); if (show) bubble.showPopover(); }
function toast(text, undo) {
  bubble.replaceChildren(h("span", null, text), ...(undo ? [h("button", { type: "button", onclick: () => { undo(); bubble.classList.remove("up"); } }, "Undo")] : []));
  moveBubble($("dialog").open ? $("dialog") : document.body, true);
  requestAnimationFrame(() => bubble.classList.add("up"));
  clearTimeout(fade);
  fade = setTimeout(() => bubble.classList.remove("up"), undo ? 8000 : 3500);
}
core.on("friend", (f) => toast(`${f.name} is connected`));
if (core.real) core.on("gift", (f) => toast(`${f.name} gave you ${gb(f.size)}`));
core.on("off", (f) => { if (saved.alerts) toast(`${f.name}'s PC shut off`); });
core.on("on", (f) => { if (saved.alerts) toast(`${f.name}'s PC is back on`); });
$("alerts").addEventListener("beforetoggle", (e) => {
  if (e.newState !== "open") return core.readAlerts();
  const list = core.alerts();
  $("bell").classList.remove("new");
  $("alerts").replaceChildren(list.length ? h("ul", null, list.map((a) => h("li", null, h("div", null, h("b", null, a.text), h("span", { class: "soft" }, a.time)), a.more && h("p", { class: "soft" }, a.more)))) : h("p", { class: "none", style: "padding: 14px 0" }, "You'll hear here when a friend's PC shuts off."));
});

/* ---- putting it on the screen */

let late = false, held = false, missed = false;
function draw() {
  if (held) { missed = true; return; } // a button swapped out mid-click wouldn't hear the click
  const key = document.activeElement?.dataset?.key, top = document.querySelector(".list")?.scrollTop ?? 0; // the button you just pressed gets replaced, so find it again
  for (const [id, part] of Object.entries({ computer, friends, files, giving })) {
    if (id === "giving" && document.querySelector("#giving .pull:active")) continue; // you're holding the juice, so it waits until you let go
    if (id === "friends" && $("alerts").matches(":popover-open")) { late = true; continue; } // the open alerts hang off the bell in there
    $(id).replaceChildren(...part().flat().filter(Boolean));
  }
  const list = document.querySelector(".list");
  if (list) list.scrollTop = top;
  if (key && !$("dialog").open) [...document.querySelectorAll("main [data-key]")].find((el) => el.dataset.key === key)?.focus({ preventScroll: true });
}
core.on("change", ({ what }) => { if (what !== "give" || !document.activeElement?.matches("#giving .pull")) draw(); }); // the glass you're pulling keeps itself up to date
core.on("progress", (s) => { // only the parts that move
  const f = core.friend(s.to), spot = document.querySelector(`[data-friend="${s.to}"] .amount`), row = $("sending");
  if (spot) spot.textContent = Math.round(onFriend(f));
  if (f.gives) glasses.get(s.to)?.fill(onFriend(f) / f.gives);
  row?.style.setProperty("--part", whole(s).toFixed(3));
});
document.addEventListener("change", (e) => { if (e.target.matches("#giving .pull")) setTimeout(draw); }); // after you let go

addEventListener("pointerdown", (e) => { held = Boolean(e.target.closest?.("main button")); });
for (const what of ["pointerup", "pointercancel"]) addEventListener(what, () => { held = false; if (missed) { missed = false; setTimeout(draw); } });
for (const what of ["dragenter", "dragover"]) addEventListener(what, (e) => { if (!e.dataTransfer?.types.includes("Files")) return; e.preventDefault(); $("files").classList.add("over"); });
addEventListener("dragleave", (e) => { if (!e.relatedTarget) $("files").classList.remove("over"); });
addEventListener("drop", (e) => { e.preventDefault(); $("files").classList.remove("over"); add(e.dataTransfer.files); });

$("alerts").addEventListener("toggle", (e) => { if (e.newState === "closed" && late) { late = false; draw(); } });
$("dialog").addEventListener("pointerdown", (e) => { // a click outside closes it
  if (bubble.contains(e.target)) return;
  const r = e.currentTarget.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
});
$("dialog").addEventListener("close", () => {
  if (bubble.parentElement !== document.body) moveBubble(document.body);
  draw();
});
draw();
setTimeout(() => document.body.classList.add("poured"), 1100);
