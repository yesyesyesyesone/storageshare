// Draws the four tiles and the sheets. The rules live in core.js, the juice in juice.js.
"use strict";
const { gb, names, STEP, MOST, COLORS } = core;
const $ = (id) => document.getElementById(id);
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
const line = (name, ...value) => h("div", { class: "line" }, h("span", null, name), h("span", { class: "fig" }, value));
const say = (result) => { if (result?.no) toast(result.no); return !result?.no; };

// The same glass stays on screen when a tile is redrawn, so its juice keeps moving.
const glasses = new Map();
function juice(id, level) {
  if (!glasses.has(id)) glasses.set(id, new Juice());
  const g = glasses.get(id);
  g.fill(level);
  requestAnimationFrame(() => g.colors());
  return g.canvas;
}

let picked = core.friends()[0]?.id; // whose slider is showing
let line_up = []; // files waiting for the one that's sending

/* ---- top left: this computer */

function computer() {
  const { name, disks } = core.computer(), asked = core.request();
  const main = Math.max(0, asked ? asked.disk : disks.findIndex((d) => d.full)); // the one that needs you is the big one
  return [
    h("div", { class: "head" }, h("h2", null, name)),
    h("div", { class: "drives" }, disks.map((d, i) => {
      const level = 1 - d.left / d.size, waiting = asked?.disk === i;
      return h("div", { class: `glass drive ${i === main ? "big" : ""} ${level < 0.58 ? "low" : ""}`, "data-color": d.full ? "full" : "you" },
        juice(`drive ${d.name}`, level),
        h("div", { class: "say" }, waiting
          ? [h("p", { class: "num code" }, asked.code), h("p", null, `Send this to a friend to get ${gb(asked.size)}`), h("div", { class: "row" }, copy(asked.code, "ink"), btn("Cancel", () => core.cancelRequest(), "ink"))]
          : [big(d.left), h("p", null, `left on ${d.name}`), d.full && btn("Request storage", request, "ink")]));
    })),
  ];
}

/* ---- top right: friends */

// What you have on a friend's PC, counting the part of a file that's on its way.
function onFriend(f) {
  const s = core.sending();
  if (!s) return f.used;
  return f.used + (s.to === f.id ? s.sent : s.copy === 2 && s.both[0] === f.id ? s.size : 0);
}
const usage = (f) => (f.on ? [h("i", { class: "amount" }, String(Math.round(onFriend(f)))), ` of ${Math.round(f.gives)}`, h("i", { class: "unit" }, " GB")] : "PC is off");
function friends() {
  const groups = core.groups(), s = core.sending();
  return [
    h("div", { class: "head" }, h("h2", null, "Friends"), btn("New group", newGroup, "small")),
    groups.length ? [
      h("div", { class: "total" }, big(Math.max(0, core.drive().free)), h("span", { class: "muted" }, "free for your files")),
      h("div", { class: "groups" }, groups.map((g) => h("div", { class: "group", "data-color": g.color, style: `--n: ${Math.max(1, g.friends.length)}` },
        h("button", { type: "button", "data-key": `group ${g.id}`, title: "Change color", onclick: () => editGroup(g) }, h("i", { class: "dot" }), g.name),
        h("div", { class: "glasses" }, g.friends.length ? g.friends.map((f) => {
          const canvas = juice(f.id, f.gives ? onFriend(f) / f.gives : 0);
          glasses.get(f.id).pour(Boolean(s && !s.paused && !s.waiting && s.to === f.id));
          return h("button", { type: "button", class: `friend ${f.on ? "" : "off"}`, "data-key": f.id, "data-friend": f.id, onclick: () => aboutFriend(f.id) },
            h("span", { class: "glass" }, canvas), h("b", null, f.name), h("span", { class: "muted" }, usage(f)));
        }) : h("p", { class: "none" }, "Nobody here yet"))))),
    ] : h("p", { class: "none" }, "Share a code with a friend, or redeem one of theirs, and they show up here."),
  ];
}

/* ---- bottom left: your files */

const avatar = (id) => { const f = core.friend(id); return h("span", { class: `avatar ${f.on ? "" : "away"}`, "data-color": f.color, title: f.on ? f.name : `${f.name}, PC is off` }, f.name[0]); };
const units = (part) => h("span", { class: "units", "aria-hidden": "true" }, Array.from({ length: 12 }, (_, i) => h("i", { style: `--w: ${Math.max(0, Math.min(1, part * 12 - i)) * 100}%` })));
const whole = (s) => (s.copy - 1 + s.part) / 2;
function files() {
  const s = core.sending(), list = core.files().reverse();
  return [
    h("div", { class: "head" }, h("div", null, h("h2", null, "Your files"), list.length > 0 && h("span", { class: "muted" }, "Each one is saved with 2 friends")), btn("Add files", () => chooser.click(), "small")),
    s || list.length ? h("ul", { class: "list" },
      s && h("li", { "data-color": core.friend(s.to).color, id: "sending" }, h("span", { class: "name" }, s.name), s.waiting ? h("span", { class: "muted" }, `Waiting for ${core.friend(s.to).name}`) : units(whole(s)), btn(s.paused ? "Resume" : "Pause", core.pause, "small", { "data-key": "pause" }), h("span", { class: "size muted" }, gb(s.size))),
      line_up.map((f) => h("li", null, h("span", { class: "name" }, f.name), h("span", { class: "muted" }, "Next"), h("span", { class: "size muted" }, gb(f.size)))),
      list.map((f) => h("li", null, h("button", { type: "button", class: "name", "data-key": `file ${f.name}`, onclick: () => aboutFile(f.name) }, f.name),
        f.original && btn("Delete original", () => dropOriginal(f), "small", { "data-key": `original ${f.name}` }),
        h("span", { class: "pair" }, f.with.map(avatar)), h("span", { class: "size muted" }, gb(f.size)))),
    ) : h("p", { class: "none" }, "Drop files here. They get locked and saved on two friends' PCs."),
  ];
}
function dropOriginal(f) { core.deleteOriginal(f.name); toast(`${gb(f.size)} freed up on this computer`); }

const chooser = h("input", { type: "file", multiple: true, onchange: (e) => { add(e.target.files); e.target.value = ""; } });
function add(list) {
  for (const f of list) line_up.push({ name: f.name, size: f.size / 1e9 }); // only the name and size are looked at
  sendNext();
}
function sendNext() {
  while (!core.sending() && line_up.length) { const f = line_up.shift(); say(core.send(f.name, f.size)); }
  draw();
}
core.on("sent", (f) => { toast(`${f.name} is saved with 2 friends`); sendNext(); });

/* ---- bottom right: space you give */

function giving() {
  const all = core.friends(), from = core.giving();
  if (!all.length) return [h("div", { class: "head" }, h("h2", null, "Space you give")), h("p", { class: "none" }, `You have ${gb(from.spare)} to spare on ${from.name}. Share some with a friend.`)];
  const f = core.friend(picked) ?? all[0], most = Math.min(MOST, f.gets + from.spare);
  const range = h("input", { type: "range", min: 0, max: MOST, step: STEP, value: f.gets, disabled: Boolean(f.leaving), "data-key": "give", "aria-label": `Space for ${f.name}`, "aria-valuetext": gb(f.gets), oninput: (e) => {
    const { size, why } = core.give(f.id, Number(e.target.value));
    e.target.value = size;
    paint(size, why);
  } });
  const strip = h("div", { class: "strip", "data-color": f.color }, Array.from({ length: MOST / STEP }, () => h("i")), range, h("div", { class: "handle" }));
  const bars = [...strip.querySelectorAll(":scope > i")], number = big(f.gets), left = h("p", { class: "fig" }), why = h("span");
  function paint(size, reason = "") {
    const at = size / STEP;
    strip.style.setProperty("--p", size / MOST);
    range.setAttribute("aria-valuetext", gb(size));
    bars.forEach((bar, i) => { // the bars rise up around your hand
      bar.className = i < f.using / STEP ? "used" : i < at ? "free" : i >= most / STEP ? "past" : "";
      bar.style.setProperty("--near", Math.exp(-(((i + 0.5 - at) / 2.6) ** 2)).toFixed(3));
    });
    number.firstChild.data = Math.round(size);
    left.textContent = `${gb(core.giving().spare)} left to give`;
    why.textContent = f.leaving ? `Moving ${f.name}'s files somewhere safe first` : reason || (f.using ? `${f.name} is using ${gb(f.using)}` : `${f.name} isn't using any yet`);
  }
  paint(f.gets);
  return [
    h("div", { class: "head" }, h("h2", null, "Space you give"), h("div", { class: "seg", role: "group", "aria-label": "Friend" }, all.map((one) =>
      h("button", { type: "button", "aria-pressed": String(one.id === f.id), "data-key": `pick ${one.id}`, onclick: () => { picked = one.id; draw(); } }, one.name)))),
    h("div", { class: "top" }, number, h("div", null, left, h("p", { class: "muted" }, `from ${from.name}`))),
    strip,
    h("div", { class: "axis" }, why, h("span", null, gb(MOST))),
  ];
}

/* ---- sheets */

function sheet(title, note, ...body) {
  const wide = body.flat().some((el) => el?.classList?.contains("pick"));
  $("dialog").classList.toggle("split", wide);
  $("dialog").replaceChildren(...(wide ? body : [h("h2", { id: "dialog-title" }, title), note && h("p", { class: "muted" }, note), ...body]).flat().filter(Boolean));
  if (!$("dialog").open) $("dialog").showModal();
  ($("dialog").querySelector('.pick .options [aria-pressed="true"]') ?? $("dialog").querySelector(".btn.solid"))?.focus();
}
const close = () => $("dialog").close();
const acts = (...buttons) => h("div", { class: "acts" }, buttons);
const copy = (code, kind) => btn("Copy code", async (e) => {
  const button = e.currentTarget;
  try { await navigator.clipboard.writeText(code); button.textContent = "Copied"; } catch { button.textContent = "Couldn't copy"; }
  setTimeout(() => { button.textContent = "Copy code"; }, 1600);
}, kind);

// Asking for space and sharing it are the same sheet: pick how much, get a code.
function pickSize({ title, note, sizes, most, color, create, after }) {
  let size = sizes.filter((n) => n <= most).at(-1) ?? most;
  if (sizes.includes(50) && most >= 50) size = 50;
  const show = (code) => {
    sheet(title, "", h("div", { class: "pick", "data-color": color },
      h("div", { class: "glass" }, juice("pick", size / Math.max(...sizes) * 0.9)),
      h("div", null, h("h2", { id: "dialog-title" }, code ? "Send this to a friend" : title), h("p", { class: "muted" }, code ? after(size) : note),
        code ? h("p", { class: "num code" }, code) : big(size),
        !code && h("div", { class: "options", role: "group", "aria-label": "How much" }, sizes.map((n) => h("button", { type: "button", "aria-pressed": String(n === size), disabled: n > most, onclick: () => { size = n; show(); } }, gb(n)))),
        code ? acts(btn("Done", close), copy(code, "solid")) : acts(btn("Cancel", close), btn("Create code", () => { const made = create(size); if (say(made)) show(made.code); }, "solid")),
        !code && title.startsWith("Share") && waitingCodes())));
    if (code) $("dialog").querySelector(".btn.solid").focus();
  };
  show();
}
function waitingCodes() {
  const codes = core.codes();
  return codes.length > 0 && [h("h3", null, "Codes nobody has used yet"), codes.map((c) => {
    const row = h("div", { class: "line" }, h("span", null, h("b", { class: "fig" }, c.code), h("span", { class: "muted" }, ` ${gb(c.size)}, ${c.left}`)), btn("Cancel", () => { const undo = core.cancelCode(c.code); row.remove(); toast(`${c.code} won't work anymore`, undo); }, "small", { "aria-label": `Cancel ${c.code}` }));
    return row;
  })];
}
const request = () => pickSize({ title: "Request storage", note: "How much do you need?", sizes: [25, 50, 100, 200], most: 200, color: "full", create: (n) => core.ask(n), after: (n) => `When they say yes, you get ${gb(n)}.` });
function share() {
  const { spare, name } = core.giving();
  if (spare < 10) return toast(`${name} doesn't have any space to spare`);
  pickSize({ title: "Share with a friend", note: `You have ${gb(spare)} to spare on ${name}.`, sizes: [10, 25, 50, 100], most: spare, color: "you", create: (n) => core.giveCode(n), after: (n) => `It gives them ${gb(n)}, and works for 24 hours.` });
}
function redeem() {
  const wrong = h("p", { class: "wrong", role: "alert" }), field = h("input", { class: "field code", "aria-label": "Code", placeholder: "K7QM-4RZP", maxlength: 12, autocomplete: "off", spellcheck: "false" });
  sheet("Redeem a code", "Type the code your friend sent you.", h("form", { onsubmit: (e) => {
    e.preventDefault();
    const { ok, no } = core.redeem(field.value);
    if (no) { wrong.textContent = no; field.select(); return; }
    close(); toast(ok);
  } }, field, wrong, h("div", { class: "acts", style: "margin-top: 14px" }, btn("Cancel", close), h("button", { class: "btn solid" }, "Redeem"))));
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
    field, swatches(color, (c) => { color = c; }), acts(btn("Cancel", close), h("button", { class: "btn solid" }, "Create"))));
  field.focus();
}
const editGroup = (g) => sheet(g.name, g.friends.length ? names(g.friends.map((f) => f.name)) : "Nobody here yet", swatches(g.color, (c) => core.recolor(g.id, c)), acts(btn("Done", close, "solid")));
function aboutFriend(id) {
  picked = id; draw();
  const f = core.friend(id);
  sheet(f.name, `${f.pc}, ${f.on ? "on right now" : "turned off"}`,
    h("div", { class: "lines" }, line("Gives you", gb(f.gives)), line("You're using", gb(f.used)), line("You give them", gb(f.gets)), line("They're using", gb(f.using))),
    acts(f.gets > 0 && !f.leaving && btn("Take my space back", () => { core.takeBack(id); close(); toast(f.using ? `${f.name}'s ${gb(f.using)} moves somewhere safe first` : `You took back ${gb(f.gets)}`); }), btn("Done", close, "solid")));
}
function aboutFile(name) {
  const f = core.files().find((one) => one.name === name), who = f.with.map((id) => core.friend(id));
  sheet(name, f.stuck ? `Can't open until ${names(who.map((one) => one.name), "disjunction")} is back on` : `Saved with ${names(who.map((one) => one.name))}`,
    h("div", { class: "lines" }, line("Size", gb(f.size)),
      h("label", { class: "line" }, h("span", null, "Keep a copy on this computer"), h("input", { type: "checkbox", role: "switch", class: "switch", checked: f.here, onchange: (e) => core.keep(name, e.target.checked) }))),
    acts(btn("Done", close), btn("Open", () => { if (say(core.open(name))) { close(); toast(`Opening ${name}`); } }, "solid")));
}
const saved = { alerts: true, startup: true, icloud: false };
try { Object.assign(saved, JSON.parse(localStorage.getItem("settings"))); } catch {} // storage can be blocked
const toggle = (id, name, note) => h("label", { class: "line" }, h("div", null, h("p", null, name), note && h("p", { class: "muted" }, note)), h("input", { type: "checkbox", role: "switch", class: "switch", checked: saved[id], onchange: (e) => { saved[id] = e.target.checked; try { localStorage.setItem("settings", JSON.stringify(saved)); } catch {} } }));
function settings() {
  const { disks } = core.computer(), now = core.giving().name;
  sheet("Settings", "",
    h("h3", null, "Share space from"), h("div", { class: "options", style: "margin-top: 0", role: "group", "aria-label": "Share space from" }, disks.map((d, i) => h("button", { type: "button", "aria-pressed": String(d.name === now), onclick: () => { if (say(core.shareFrom(i))) settings(); } }, d.name))),
    h("div", { class: "lines" }, toggle("alerts", "Tell me when a friend's PC turns off"), toggle("startup", "Open when this computer starts"), ON_MAC && toggle("icloud", "Keep a locked copy in iCloud", "Only your files. Uses your iCloud space.")),
    acts(btn("Done", close, "solid")));
}

/* ---- alerts */

let fade;
function toast(text, undo) {
  $("toast").replaceChildren(h("span", null, text), ...(undo ? [h("button", { type: "button", onclick: () => { undo(); $("toast").classList.remove("up"); } }, "Undo")] : []));
  ($("dialog").open ? $("dialog") : document.body).append($("toast")); // stays above an open sheet
  $("toast").showPopover();
  requestAnimationFrame(() => $("toast").classList.add("up"));
  clearTimeout(fade);
  fade = setTimeout(() => $("toast").classList.remove("up"), undo ? 8000 : 3500);
}
core.on("off", (f) => { if (saved.alerts) toast(`${f.name}'s PC shut off`); });
core.on("on", (f) => { if (saved.alerts) toast(`${f.name}'s PC is back on`); });
$("alerts").addEventListener("beforetoggle", (e) => {
  if (e.newState !== "open") return core.readAlerts();
  const list = core.alerts();
  $("bell").classList.remove("new");
  $("alerts").replaceChildren(list.length ? h("ul", null, list.map((a) => h("li", null, h("div", null, h("b", { class: "fig" }, a.text), h("span", { class: "muted" }, a.time)), a.more && h("p", { class: "muted" }, a.more)))) : h("p", { class: "none", style: "padding: 14px 0" }, "You'll hear here when a friend's PC shuts off."));
});

/* ---- putting it on the screen */

function draw() {
  const key = document.activeElement?.dataset?.key, top = document.querySelector(".list")?.scrollTop ?? 0; // the button you just pressed gets replaced, so find it again
  for (const [id, tile] of Object.entries({ computer, friends, files, giving })) {
    if (id === "giving" && document.querySelector(".strip input:active")) continue; // you're holding the slider, so it waits until you let go
    $(id).replaceChildren(...tile().flat().filter(Boolean));
  }
  const list = document.querySelector(".list");
  if (list) list.scrollTop = top;
  if (key && !$("dialog").open) [...document.querySelectorAll("main [data-key]")].find((el) => el.dataset.key === key)?.focus({ preventScroll: true });
  const fresh = core.alerts().filter((a) => a.isNew).length;
  $("bell").classList.toggle("new", fresh > 0);
  $("bell").setAttribute("aria-label", fresh ? `Alerts, ${fresh} new` : "Alerts");
}
core.on("change", ({ what }) => { if (what !== "give" || !document.activeElement?.matches(".strip input")) draw(); }); // the slider keeps itself up to date
core.on("progress", (s) => { // only the parts that move
  const f = core.friend(s.to), spot = document.querySelector(`[data-friend="${s.to}"] .amount`), row = $("sending");
  if (spot) spot.textContent = Math.round(onFriend(f));
  if (f.gives) glasses.get(s.to)?.fill(onFriend(f) / f.gives);
  row?.querySelectorAll(".units i").forEach((bar, i) => bar.style.setProperty("--w", `${Math.max(0, Math.min(1, whole(s) * 12 - i)) * 100}%`));
});
document.addEventListener("change", (e) => { if (e.target.matches(".strip input")) setTimeout(draw); }); // after you let go

for (const what of ["dragenter", "dragover"]) addEventListener(what, (e) => { if (!e.dataTransfer?.types.includes("Files")) return; e.preventDefault(); $("files").classList.add("over"); });
addEventListener("dragleave", (e) => { if (!e.relatedTarget) $("files").classList.remove("over"); });
addEventListener("drop", (e) => { e.preventDefault(); $("files").classList.remove("over"); add(e.dataTransfer.files); });

$("dialog").addEventListener("pointerdown", (e) => { // a click outside closes it
  const r = e.currentTarget.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
});
$("dialog").addEventListener("close", () => {
  if ($("dialog").contains($("toast"))) { document.body.append($("toast")); if ($("toast").classList.contains("up")) $("toast").showPopover(); }
  draw();
});
$("bell").append(icon("bell"));
$("settings").append(icon("settings"));
$("settings").addEventListener("click", settings);
$("redeem").addEventListener("click", redeem);
$("share").addEventListener("click", share);
draw();
