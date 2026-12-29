// The Storage Share window. This is the layout only: it runs on sample.js and nothing here touches real files yet.
"use strict";

const BLOCK = 5; // GB in one block, everywhere in the app
const MOST = 200; // GB you can give one friend with the slider
const COLORS = ["orange", "green", "blue", "pink", "gold"];
const MAC = /Mac/.test(navigator.platform);
const FINDER = MAC ? "Finder" : "File Explorer";

let data = structuredClone(SAMPLE);
let view = "drive";
const settings = { startup: true, games: true, recent: 10, off: true, back: true, saved: false, icloud: false };

const $ = (id) => document.getElementById(id);
const gb = (n) => `${Math.round(n).toLocaleString()} GB`;
const sum = (list, get) => list.reduce((total, one) => total + get(one), 0);
const names = (list) => new Intl.ListFormat("en").format(list);

// Makes an element. Text always goes in as text, so a friend's name can never run as code.
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key === "vars") for (const [name, v] of Object.entries(value)) el.style.setProperty(name, v);
    else if (value === true) el.setAttribute(key, "");
    else if (value !== false && value != null) el.setAttribute(key, value);
  }
  el.append(...kids.flat().filter((kid) => kid != null && kid !== false));
  return el;
}
const btn = (text, onclick, kind = "", more) => h("button", { type: "button", class: `btn ${kind}`, onclick, ...more }, text);

/* ---- working things out */

const friend = (id) => data.friends.find((f) => f.id === id);
const groupOf = (f) => data.groups.find((g) => g.id === f.group);
const usedOn = (f) => sum(data.files.filter((file) => file.with.includes(f.id)), (file) => file.size);
const lenders = () => data.friends.filter((f) => f.gives > 0);

// Every file is saved with two different friends, so the drive holds half of what they give,
// and never more than the others can match for the biggest one.
function drive() {
  const given = sum(data.friends, (f) => f.gives);
  const twice = lenders().length > 1;
  const size = twice ? Math.min(given / 2, given - Math.max(...data.friends.map((f) => f.gives))) : given;
  return { given, twice, size, free: size - sum(data.files, (file) => file.size) };
}

function space() {
  const disk = data.disks[data.disk];
  const given = sum(data.friends, (f) => f.gets);
  const codes = sum(data.codes, (c) => c.size); // held back, so the same space is never promised twice
  const free = disk.size - disk.own - given - codes;
  const keep = disk.size * 0.1; // always left alone, so your own computer never fills up
  return { disk, given, codes, free, keep, spare: Math.max(0, Math.floor((free - keep) / BLOCK) * BLOCK) };
}

/* ---- blocks */

const block = (kind = "", more) => h("i", { class: `block ${kind}`, ...more });
const blocks = (n, kind, more) => Array.from({ length: Math.max(0, Math.round(n / BLOCK)) }, (_, i) => block(kind, more?.(i)));

// Which file each full block on a friend's computer belongs to, so pointing at a file can light up its blocks.
function fileBlocks(f) {
  const files = data.files.filter((file) => file.with.includes(f.id));
  return blocks(usedOn(f), "full", (i) => {
    let end = 0;
    const at = (i + 0.5) * BLOCK;
    return { "data-of": (files.find((file) => at <= (end += file.size)) ?? files.at(-1)).name };
  });
}

function point(name) {
  const map = document.querySelector(".map, .disk");
  if (!map) return;
  map.classList.toggle("pointing", name != null);
  for (const el of map.querySelectorAll(".block")) el.classList.toggle("lit", el.dataset.of === name);
}
const points = (name) => ({ onmouseenter: () => point(name), onmouseleave: () => point(null), onfocusin: () => point(name), onfocusout: () => point(null) });

const mini = (color, off, full, given) => h("div", { class: `mini ${off ? "off" : ""}`, "data-color": color, "aria-hidden": "true" }, blocks(full, "full"), blocks(given - full, "room"));
const lamp = (f) => h("span", { class: `lamp fine ${f.on ? "on" : ""}` }, f.on ? "On" : "Off");

/* ---- the screens */

const screens = {
  drive: {
    title: "My Drive",
    actions: () => lenders().length ? [btn(`Open in ${FINDER}`, () => toast(`This will open your drive in ${FINDER}.`), "main")] : [],
    draw() {
      if (!lenders().length) return blank();
      const d = drive();
      const total = sum(lenders(), (f) => f.gives);
      return [
        h("p", { class: "amount" }, h("span", { class: "big" }, `${gb(d.free)} free`), h("span", { class: "note num" }, `of ${gb(d.size)}`)),
        h("p", { class: "note" }, d.twice
          ? `Your friends give you ${gb(d.given)}. Every file is saved with two of them, so you can store ${gb(d.size)}.`
          : "Files are saved once, because only one friend gives you space. Add another friend for a second copy."),
        h("div", { class: "map", role: "group", "aria-label": "Where your files are" }, lenders().map((f) =>
          h("div", { class: `bay ${f.on ? "" : "off"}`, "data-color": groupOf(f).color, vars: { "--wide": Math.ceil(f.gives / BLOCK / 4), "--share": (f.gives / total) * 240 } },
            h("div", { class: "blocks", "aria-hidden": "true" }, fileBlocks(f), blocks(f.gives - usedOn(f), "room")),
            h("p", null, h("strong", null, f.name), h("span", { class: "fine num" }, f.on ? `${gb(usedOn(f))} of ${gb(f.gives)}` : `Off, ${gb(usedOn(f))} there`))))),
        data.files.filter((file) => file.original).map((file) => h("div", { class: "strip" },
          h("div", null, h("h3", null, `${file.name} is saved with ${names(file.with.map((id) => friend(id).name))}`), h("p", { class: "note" }, `Delete the original from this computer to get ${gb(file.size)} back?`)),
          h("div", { class: "actions" },
            btn("Keep It", () => { file.original = false; file.here = true; draw(); }, "quiet"),
            btn("Delete Original", () => { file.original = false; draw(); toast(`${gb(file.size)} freed up. ${file.name} is still in your drive.`); })))),
        data.sending && sending(data.sending),
        files(),
      ];
    },
  },

  friends: {
    title: "Friends",
    actions: () => data.groups.length ? [btn("New Group", newGroup)] : [],
    draw() {
      if (!data.groups.length) return blank();
      return data.groups.map((g) => {
        const people = data.friends.filter((f) => f.group === g.id);
        return h("section", { class: "group", "data-color": g.color },
          h("header", null,
            h("h2", null, g.name),
            h("button", { type: "button", class: "btn quiet", "aria-label": `Change the color of ${g.name}`, onclick: () => changeColor(g) }, block("full"), "Color"),
            btn("Add Friend", () => addFriend(g))),
          people.length ? people.map((f) => h("div", { class: "friend" },
            h("div", null, h("h3", null, f.name), h("p", { class: "fine" }, f.pc), lamp(f)),
            h("div", null, mini(g.color, !f.on, usedOn(f), f.gives), h("p", { class: "num" }, `Gives you ${gb(f.gives)}`), h("p", { class: "fine num" }, `You've used ${gb(usedOn(f))}`)),
            h("div", null, mini(g.color, false, f.using, f.gets), h("p", { class: "num" }, `You give ${gb(f.gets)}`), h("p", { class: "fine num" }, `${f.name} has used ${gb(f.using)}`)),
            btn(f.alerts ? "Mute" : "Unmute", () => { f.alerts = !f.alerts; draw(); toast(f.alerts ? `You'll hear when ${f.name}'s PC shuts off.` : `No more alerts about ${f.name}'s PC.`); }, "quiet", { "aria-label": `${f.alerts ? "Mute" : "Unmute"} alerts about ${f.name}'s PC` })))
            : h("p", { class: "note", style: "padding: 16px 0" }, "Nobody's in this group yet."));
      });
    },
  },

  space: {
    title: "My Space",
    actions: () => [btn("Make a Code", makeCode, "main", { disabled: space().spare < 10 })],
    draw() {
      const amount = h("span", { class: "big" });
      const left = h("span", { class: "note num" });
      const map = h("div", { class: "blocks", "aria-hidden": "true" });
      const key = h("ul", { class: "key" });
      const paint = () => {
        const s = space();
        amount.textContent = gb(s.given + s.codes);
        left.textContent = `for friends, ${gb(s.free)} still free for you`;
        map.replaceChildren(...blocks(s.disk.own, "own"),
          ...data.friends.flatMap((f) => blocks(f.gets, "", (i) => ({ class: `block ${i < Math.round(f.using / BLOCK) ? "full" : "room"}`, "data-of": f.name, "data-color": groupOf(f).color }))),
          ...blocks(s.codes, "saved"), ...blocks(s.free));
        key.replaceChildren(...[
          [block("own"), `Your stuff ${gb(s.disk.own)}`],
          ...data.groups.map((g) => [block("full", { "data-color": g.color }), `${g.name} ${gb(sum(data.friends.filter((f) => f.group === g.id), (f) => f.gets))}`]),
          s.codes && [block("saved"), `Codes ${gb(s.codes)}`],
          [block(), `Free ${gb(s.free)}`],
        ].filter(Boolean).map(([mark, text]) => h("li", { class: "num" }, mark, text)));
        $("actions").querySelector(".btn").disabled = s.spare < 10;
        nav();
      };
      const screen = [
        h("p", { class: "amount" }, amount, left),
        h("div", { class: "disk" }, map, key),
        h("section", { class: "part" },
          h("header", null, h("h2", { id: "disks" }, "Which drive to share")),
          h("div", { class: "disks", role: "radiogroup", "aria-labelledby": "disks" }, data.disks.map((disk, i) =>
            h("button", { type: "button", class: "pick", role: "radio", "aria-checked": String(i === data.disk), onclick: () => { data.disk = i; draw(); } },
              h("b", null, disk.name), h("span", { class: "fine num" }, `${gb(disk.size - disk.own)} of ${gb(disk.size)} not used by you`)))),
          space().disk.unplugs && h("p", { class: "note", style: "margin-top: 10px" }, "If you unplug this drive, your friends can't open their files until it's back.")),
        data.friends.length > 0 && h("section", { class: "part" },
          h("header", null, h("h2", null, "How much each friend gets")),
          data.friends.map((f) => give(f, paint))),
        h("section", { class: "part" },
          h("header", null, h("h2", null, "Codes nobody has used yet")),
          data.codes.length ? data.codes.map((c) => h("div", { class: "ticket" },
            h("span", { class: "big" }, c.code), h("span", { class: "fine num" }, `${gb(c.size)}, ${c.left}`),
            btn("Copy", () => copy(c.code), "quiet"),
            btn("Cancel Code", () => { data.codes = data.codes.filter((one) => one !== c); draw(); toast(`Code canceled. You have ${gb(c.size)} back.`); }, "quiet")))
            : h("p", { class: "note" }, "Make a code to give someone space. It works once.")),
      ];
      paint();
      return screen;
    },
  },

  settings: {
    title: "Settings",
    actions: () => [],
    draw: () => [
      set("This computer",
        toggle("startup", "Open when the computer starts", "Your friends can only reach their files while Storage Share is running."),
        toggle("games", "Slow down while I'm gaming", "Sending files won't make your game lag."),
        h("div", { class: "row" }, h("div", null, h("h3", null, "Space for files you opened lately"), h("span", { class: "fine" }, "They stay here for a while so they open fast.")), stepper())),
      set("Alerts",
        toggle("off", "A friend's PC shuts off"),
        toggle("back", "A friend's PC comes back on"),
        toggle("saved", "A file is safely saved")),
      set("Getting your files back",
        h("div", { class: "row" }, h("div", null, h("h3", null, "Recovery words"), h("span", { class: "fine" }, "If this computer breaks, these words open your files on a new one. Nobody else can get them back for you.")), btn("Show Words", () => toast("Your 12 words will show here."))),
        MAC && toggle("icloud", "Keep a locked copy in my iCloud Drive", "Only your own files, never your friends'. It uses your iCloud space.")),
      set("Look", h("div", { class: "row" }, h("h3", { id: "look" }, "Light or dark"), looks())),
    ],
  },
};

function sending(s) {
  const pause = btn("Pause", () => { s.paused = !s.paused; draw(); }, "quiet");
  if (s.paused) pause.textContent = "Resume";
  return h("div", { class: "strip" },
    h("div", null, h("h3", null, `${s.paused ? "Paused" : "Sending"} ${s.name}`),
      h("p", { class: "note num" }, `Copy ${s.copy} of 2, ${s.sent} of ${gb(s.size)}. ${s.paused ? "It'll pick up where it stopped." : `${s.left}. Keep this computer on.`}`)),
    h("div", { class: "progress", role: "progressbar", "aria-label": `Copy ${s.copy} of 2`, "aria-valuemin": 0, "aria-valuemax": s.size, "aria-valuenow": s.sent },
      Array.from({ length: 16 }, (_, i) => block(i < Math.round((s.sent / s.size) * 16) ? "done" : ""))),
    pause);
}

function files() {
  return h("section", { class: "part" },
    h("header", null, h("h2", null, "In your drive"), h("p", { class: "fine" }, `Add files by dragging them into the drive in ${FINDER}.`)),
    !data.files.length ? h("p", { class: "note" }, "Nothing in here yet.") : h("table", null,
      h("thead", null, h("tr", null, ["Name", "Size", "Saved with", "On this computer"].map((t) => h("th", { scope: "col" }, t)), h("th", { scope: "col", "aria-label": "Change" }))),
      h("tbody", null, data.files.map((file) => {
        const holders = file.with.map(friend);
        const stuck = !file.here && !file.original && holders.every((f) => !f.on);
        return h("tr", points(file.name),
          h("td", null, h("b", null, file.name), stuck && h("span", { class: "fine", style: "display: block" }, `Opens when ${names(holders.map((f) => f.name))} is back on`)),
          h("td", { class: "num" }, gb(file.size)),
          h("td", null, h("span", { class: "holders" }, holders.map((f) => h("span", { class: `who ${f.on ? "" : "off"}`, "data-color": groupOf(f).color }, block("full"), f.on ? f.name : `${f.name} (off)`)))),
          h("td", null, file.here || file.original ? "Yes" : "No"),
          h("td", null, file.original ? null : btn(file.here ? "Free Up Space" : "Keep Here", () => {
            file.here = !file.here;
            draw();
            toast(file.here ? `${file.name} will download and stay on this computer.` : `${gb(file.size)} freed up. ${file.name} is still in your drive.`);
          }, "quiet", { "aria-label": `${file.here ? "Free up space from" : "Keep here:"} ${file.name}` })));
      }))));
}

// One friend's slider. You drag along the blocks themselves.
function give(f, paint) {
  const strip = h("div", { class: "blocks", "aria-hidden": "true" });
  const amount = h("p", { class: "big" });
  const limit = h("p", { class: "limit fine", role: "status" });
  const range = h("input", { type: "range", min: 0, max: MOST, step: BLOCK, value: f.gets, "aria-label": `Space for ${f.name}` });
  const show = () => {
    strip.replaceChildren(...Array.from({ length: MOST / BLOCK }, (_, i) => block(i < Math.round(f.using / BLOCK) ? "full" : i < f.gets / BLOCK ? "room" : "")));
    amount.textContent = gb(f.gets);
    range.setAttribute("aria-valuetext", gb(f.gets));
    paint();
  };
  range.addEventListener("input", () => {
    const wanted = Number(range.value);
    const least = Math.ceil(f.using / BLOCK) * BLOCK;
    const most = f.gets + space().spare;
    f.gets = Math.min(Math.max(wanted, least), Math.max(most, least));
    range.value = f.gets;
    limit.textContent = wanted < least ? `${f.name} is using ${gb(f.using)}. To go lower, take the space back and their files move first.`
      : wanted > most ? `That's all you can spare. ${gb(space().keep)} always stays free for you.` : "";
    show();
  });
  queueMicrotask(show); // after the screen is in place
  return h("div", { class: "give", "data-color": groupOf(f).color, ...points(f.name) },
    h("div", null, h("h3", null, f.name), h("p", { class: "fine num" }, f.using ? `${gb(f.using)} used` : "Nothing used yet")),
    h("div", { class: "reach" }, strip, range),
    amount,
    btn("Take Back", () => takeBack(f), "quiet", { "aria-label": `Take back space from ${f.name}`, disabled: f.gets === 0 }),
    limit);
}

function blank() {
  return h("section", { class: "blank" },
    h("div", { class: "blocks", "aria-hidden": "true" }, blocks(480)),
    h("h2", null, "No drive yet"),
    h("p", { class: "note" }, "Your drive is made of space your friends give you. To start one:"),
    h("ol", null, h("li", null, "Ask a friend to install Storage Share and make you a code."), h("li", null, "Enter the code here."), h("li", null, `Your drive shows up in ${FINDER}.`)),
    h("div", { class: "actions" }, btn("Enter a Code", enterCode, "main"), btn("Make a Code for a Friend", makeCode)));
}

const set = (title, ...rows) => h("section", { class: "set" }, h("h2", null, title), h("div", null, rows));
function toggle(key, title, more) {
  return h("label", { class: "row" }, h("div", null, h("h3", null, title), more && h("span", { class: "fine" }, more)),
    h("input", { type: "checkbox", role: "switch", checked: settings[key], onchange: (e) => { settings[key] = e.target.checked; } }));
}
function stepper() {
  const out = h("output", { class: "num" }, gb(settings.recent));
  const step = (by) => { settings.recent = Math.min(100, Math.max(5, settings.recent + by)); out.textContent = gb(settings.recent); };
  return h("div", { class: "stepper" }, btn("−", () => step(-5), "", { "aria-label": "Less" }), out, btn("+", () => step(5), "", { "aria-label": "More" }));
}
function looks() {
  let now = "auto";
  try { now = localStorage.getItem("look") ?? "auto"; } catch {}
  return h("div", { class: "choice", role: "radiogroup", "aria-labelledby": "look" }, [["auto", "Same as computer"], ["light", "Light"], ["dark", "Dark"]].map(([id, text]) =>
    h("button", { type: "button", role: "radio", "aria-checked": String(id === now), onclick: () => {
      try { localStorage.setItem("look", id); } catch {}
      wear(id);
      draw();
    } }, text)));
}
const night = matchMedia("(prefers-color-scheme: dark)");
const wear = (id) => { document.documentElement.dataset.theme = id === "auto" ? (night.matches ? "dark" : "light") : id; };
night.addEventListener("change", () => { let id; try { id = localStorage.getItem("look"); } catch {} wear(id ?? "auto"); });

/* ---- things that open on top */

function ask(title, body, buttons, done) {
  const form = h("form", { method: "dialog", onsubmit: (e) => { e.preventDefault(); if (done?.() !== false) $("dialog").close(); } },
    h("h2", { id: "dialog-title" }, title), body, h("div", { class: "actions" }, buttons));
  $("dialog").replaceChildren(form);
  $("dialog").showModal();
}
const cancel = (text = "Cancel") => btn(text, () => $("dialog").close(), "quiet");
const submit = (text) => h("button", { class: "btn main" }, text);
const swatches = (now, pick) => h("div", { class: "swatches", role: "radiogroup", "aria-label": "Color" }, COLORS.map((color) =>
  h("button", { type: "button", class: "swatch", role: "radio", "data-color": color, "aria-checked": String(color === now), "aria-label": color, onclick: (e) => {
    for (const el of e.target.parentElement.children) el.setAttribute("aria-checked", String(el === e.target));
    pick(color);
  } })));

function newCode() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0 or 1, which look alike
  const eight = Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => letters[n % 32]).join("");
  return `${eight.slice(0, 4)}-${eight.slice(4)}`;
}

function enterCode() {
  const input = h("input", { class: "field code", placeholder: SAMPLE_CODE.code, maxlength: 9, autocomplete: "off", spellcheck: "false", required: true, "aria-describedby": "code-help" });
  const help = h("p", { id: "code-help", class: "fine", role: "status" }, `Your friend makes the code in their app. In this preview, try ${SAMPLE_CODE.code}.`);
  ask("Enter a Code", [h("label", null, h("span", null, "Code from your friend"), input), help], [cancel(), submit("Add Space")], () => {
    const typed = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (typed !== SAMPLE_CODE.code.replace("-", "")) { help.className = "error"; help.textContent = "That code doesn't work. Check it with your friend."; input.select(); return false; }
    if (SAMPLE_CODE.usedBy === data) { help.className = "error"; help.textContent = "That code was already used. Each one works once."; input.select(); return false; }
    if (!data.friends.length) { Object.assign(data, structuredClone({ groups: [SAMPLE.groups[0]], friends: [{ ...SAMPLE.friends[0], gives: 0, gets: 0, using: 0 }] })); }
    const before = drive().size;
    friend(SAMPLE_CODE.friend).gives += SAMPLE_CODE.size;
    SAMPLE_CODE.usedBy = data;
    go("drive");
    toast(`Sam gave you ${gb(SAMPLE_CODE.size)}. Your drive grew by ${gb(drive().size - before)}.`);
  });
  input.focus();
}

function makeCode() {
  const { spare } = space();
  let size = Math.min(50, spare);
  const out = h("span", { class: "big num" }, gb(size));
  const range = h("input", { type: "range", min: 10, max: spare, step: BLOCK, value: size, oninput: (e) => { size = Number(e.target.value); out.textContent = gb(size); } });
  const wrap = h("div", { class: "field", style: "background: var(--well); padding: 0 4px" }, range);
  ask("Make a Code", [h("p", { class: "amount" }, out), h("label", null, h("span", null, "How much space it gives"), wrap), h("p", { class: "fine" }, "It works once and runs out after a day.")], [cancel(), submit("Make Code")], () => {
    const code = newCode();
    data.codes.push({ code, size, left: "24 hours left" });
    draw();
    ask("Your Code", [h("p", { class: "shown" }, code), h("p", { class: "note" }, `Send it to a friend. When they enter it, they get ${gb(size)} on your computer.`)], [cancel("Done"), btn("Copy Code", () => copy(code), "main")]);
    return false;
  });
}

function addFriend(g) {
  const code = newCode();
  ask(`Add a Friend to ${g.name}`, [h("p", { class: "shown" }, code), h("p", { class: "note" }, "Send this to your friend. When they enter it, you'll be asked to let them in.")], [cancel("Done"), btn("Copy Code", () => copy(code), "main")]);
}

function newGroup() {
  let color = COLORS.find((c) => !data.groups.some((g) => g.color === c)) ?? COLORS[0];
  const input = h("input", { class: "field", maxlength: 30, required: true, autocomplete: "off" });
  ask("New Group", [h("label", null, h("span", null, "Name"), input), h("div", null, h("span", { class: "label" }, "Color"), swatches(color, (c) => { color = c; }))], [cancel(), submit("Make Group")], () => {
    const name = input.value.trim();
    if (!name) return false;
    data.groups.push({ id: crypto.randomUUID?.() ?? newCode(), name, color });
    draw();
  });
  input.focus();
}

function changeColor(g) {
  ask(`Color for ${g.name}`, swatches(g.color, (c) => { g.color = c; draw(); }), [cancel("Done")]);
}

function takeBack(f) {
  ask(`Take back ${gb(f.gets)} from ${f.name}?`, h("p", { class: "note" }, f.using
    ? `${f.name} has ${gb(f.using)} of files here. They'll move somewhere safe first, and then you get the space back.`
    : `${f.name} hasn't put anything here, so you get it back right away.`), [cancel(), submit("Take It Back")], () => {
    toast(f.using ? `Moving ${f.name}'s files out first. This can take a while.` : `You have ${gb(f.gets)} back.`);
    if (!f.using) f.gets = 0;
    draw();
  });
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast("Copied"); } catch { toast("Couldn't copy it. Select the code and copy it yourself."); }
}

let fade;
function toast(text) {
  $("toast").textContent = text;
  $("toast").classList.add("up");
  clearTimeout(fade);
  fade = setTimeout(() => $("toast").classList.remove("up"), 4000);
}

/* ---- putting it on the screen */

function nav() {
  const on = data.friends.filter((f) => f.on).length;
  const s = space();
  const say = {
    drive: lenders().length ? `${gb(drive().free)} free` : "Not set up",
    friends: data.friends.length ? `${on} of ${data.friends.length} on` : "None yet",
    space: s.given + s.codes ? `Sharing ${gb(s.given + s.codes)}` : "Not sharing",
    settings: "",
  };
  for (const el of $("nav").children) {
    el.toggleAttribute("aria-current", el.dataset.view === view);
    if (el.dataset.view === view) el.setAttribute("aria-current", "page");
    el.lastElementChild.textContent = say[el.dataset.view];
  }
}

function draw() {
  const screen = screens[view];
  $("title").textContent = screen.title;
  $("actions").replaceChildren(...[screen.actions()].flat());
  $("view").replaceChildren(...[screen.draw()].flat(2).filter(Boolean));
  const fresh = data.alerts.filter((a) => a.isNew).length;
  $("bell-count").hidden = !fresh;
  $("bell-count").textContent = fresh;
  $("empty").textContent = data.friends.length ? "See it empty" : "Bring them back";
  nav();
}

function go(to) {
  view = to;
  draw();
  scrollTo(0, 0);
}

$("nav").addEventListener("click", (e) => { const to = e.target.closest("[data-view]"); if (to) go(to.dataset.view); });
$("enter-code").addEventListener("click", enterCode);
$("empty").addEventListener("click", () => {
  data = data.friends.length ? { ...structuredClone(SAMPLE), groups: [], friends: [], files: [], sending: null, codes: [], alerts: [] } : structuredClone(SAMPLE);
  draw();
});
$("dialog").addEventListener("pointerdown", (e) => { // a click outside closes it
  const r = e.currentTarget.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.currentTarget.close();
});
$("alerts").addEventListener("beforetoggle", (e) => {
  if (e.newState !== "open") { for (const a of data.alerts) a.isNew = false; $("bell-count").hidden = true; return; }
  $("alerts").replaceChildren(data.alerts.length
    ? h("ul", null, data.alerts.map((a) => h("li", null, h("div", { class: "row" }, h("h3", null, a.text), h("span", { class: "fine num" }, a.time)), a.more && h("p", { class: "fine" }, a.more))))
    : h("p", { class: "note", style: "padding: 12px 0" }, "Nothing yet. You'll hear here when a friend's PC shuts off."));
});

draw();
