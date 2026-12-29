// The Storage Share window. This is the layout only: it runs on sample.js and nothing here touches real files yet.
"use strict";

const BLOCK = 5; // GB in one block, everywhere in the app
const MOST = 200; // GB you can give one friend with the slider
const COLORS = ["orange", "green", "blue", "pink", "gold"];
const FINDER = ON_MAC ? "Finder" : "File Explorer";

let data = structuredClone(SAMPLE);
let usedCodes = new Set();
const settings = { snow: true, startup: true, games: true, recent: 10, off: true, back: true, saved: false, icloud: false };

const $ = (id) => document.getElementById(id);
const gb = (n) => `${Math.round(n).toLocaleString()} GB`;
const sum = (list, get) => list.reduce((total, one) => total + get(one), 0);
const names = (list, type = "conjunction") => new Intl.ListFormat("en", { type }).format(list);

// Makes an element. Text always goes in as text, so a friend's name can never run as code.
const h = (tag, props, ...kids) => make(document.createElement(tag), props, kids);
const svg = (tag, props, ...kids) => make(document.createElementNS("http://www.w3.org/2000/svg", tag), props, kids);
function make(el, props, kids) {
  for (const [key, value] of Object.entries(props ?? {})) {
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (value === true) el.setAttribute(key, "");
    else if (value !== false && value != null) el.setAttribute(key, value);
  }
  el.append(...kids.flat(Infinity).filter((kid) => kid != null && kid !== false));
  return el;
}
const btn = (text, onclick, kind = "", more) => h("button", { type: "button", class: `btn ${kind}`, onclick, ...more }, text);

/* ---- working things out */

const friend = (id) => data.friends.find((f) => f.id === id);
const groupOf = (f) => data.groups.find((g) => g.id === f.group);
const usedOn = (f) => sum(data.files.filter((file) => file.with.includes(f.id)), (file) => file.size);
const lenders = () => data.friends.filter((f) => f.gives > 0);

// Every file is saved with two different friends, so you can store half of what they give,
// and never more than the others can match for the biggest one.
function drive() {
  const given = sum(data.friends, (f) => f.gives);
  const twice = lenders().length > 1;
  const size = twice ? Math.min(given / 2, given - Math.max(...data.friends.map((f) => f.gives))) : given;
  return { given, twice, size, free: size - sum(data.files, (file) => file.size) };
}

// What's left on one of your own drives. Codes hold their space back, so the same space is never promised twice.
function room(disk) {
  const shared = disk === data.disks[data.disk] ? sum(data.friends, (f) => f.gets) + sum(data.codes, (c) => c.size) : 0;
  const free = disk.size - disk.own - shared;
  const keep = disk.size * 0.1; // always left alone, so your own computer never fills up
  return { shared, free, keep, full: free < keep, spare: Math.max(0, Math.floor((free - keep) / BLOCK) * BLOCK) };
}
const shared = () => room(data.disks[data.disk]);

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

// Pointing at a file lights up where it is in your groups. Pointing at a friend lights up their space on your drive.
function points(where, name) {
  const point = (on) => {
    $(where).classList.toggle("pointing", on);
    for (const el of $(where).querySelectorAll(".block, .globe [class]")) el.classList.toggle("lit", on && el.dataset.of === name);
  };
  return { onmouseenter: () => point(true), onmouseleave: () => point(false), onfocusin: () => point(true), onfocusout: () => point(false) };
}

/* ---- the snow globe and the snowball */

// A drive as a snow globe. The snow is as deep as the drive is full: yours at the bottom, then each friend's part in
// their group's color, then codes nobody took yet. When only the star on the tree sticks out, it's almost full.
function globe(disk, r) {
  const id = `globe-${data.disks.indexOf(disk)}`;
  const layers = [{ size: disk.own, class: "mine", fill: `url(#${id}-snow)` }];
  if (r.shared) layers.push(...data.friends.filter((f) => f.gets).map((f) => ({ size: f.gets, class: "theirs", "data-of": f.name, "data-color": groupOf(f).color })), { size: sum(data.codes, (c) => c.size), class: "saved" });
  let filled = 0;
  const snowed = layers.map(({ size, ...more }) => {
    const y = 106 - 95 * ((filled += size) / disk.size);
    return svg("path", { ...more, d: `M0 ${y}q15 -4 30 0t30 0t30 0t30 0V120H0z` });
  });
  return svg("svg", { class: "globe", viewBox: "0 0 120 142", "aria-hidden": "true" },
    svg("defs", null, svg("linearGradient", { id: `${id}-snow`, x2: 0, y2: 1 }, svg("stop", { offset: 0.1, "stop-color": "#FFF" }), svg("stop", { offset: 1, "stop-color": "#9DB9EC" })), svg("clipPath", { id }, svg("circle", { cx: 60, cy: 57, r: 52 }))),
    svg("path", { class: "stand", d: "M25 98H95L104 132a6 6 0 0 1-6 8H22a6 6 0 0 1-6-8z" }),
    svg("circle", { class: "air", cx: 60, cy: 57, r: 54 }),
    svg("g", { "clip-path": `url(#${id})` },
      svg("circle", { class: "moon", cx: 88, cy: 32, r: 9 }),
      svg("path", { class: "tree", d: "M60 14L74 38H67L82 62H73L92 92H28L47 62H38L53 38H46z" }),
      svg("path", { class: "star", d: "M60 5l2.6 5.6 6.1.7-4.5 4.2 1.2 6L60 18.500l-5.400 3 1.200-6-4.500-4.200 6.100-.700z" }),
      snowed.reverse(), // the deepest first, so each one shows as a band
      svg("g", { class: "flurry" }, [[24, 40], [38, 22], [50, 52], [74, 20], [84, 56], [96, 44], [32, 64]].map(([cx, cy], i) => svg("circle", { cx, cy, r: 1.2 + (i % 3) * 0.5, style: `--late: ${i * -0.9}s` })))),
    svg("circle", { class: "glass", cx: 60, cy: 57, r: 53 }),
    svg("path", { class: "shine", d: "M20 48a42 42 0 0 1 22-31" }),
    svg("text", { x: 60, y: 132 }, `${Math.round((disk.own / disk.size) * 100)}%`));
}

// Turns a slider into a snowball: it rolls to where you drag it, picks up snow, and gets bigger the more you give.
// Returns it, and a way to repaint it after the slider moves.
function snowball(range) {
  const el = h("div", { class: "roll" }, h("div", { class: "trail" }), h("div", { class: "bank" }), h("div", { class: "ball" }, h("i")), range);
  const paint = () => el.style.setProperty("--at", (range.value - range.min) / (range.max - range.min || 1));
  paint();
  return [el, paint];
}

/* ---- the four parts */

const part = (title, note, action, ...body) => [
  h("header", null, h("div", null, h("h2", null, title), note && h("p", { class: "note" }, note)), action),
  h("div", { class: "body" }, body),
];

// Top left: the computer you're on, its drives, and a way to ask for space when one is almost full.
function device() {
  const full = data.disks.some((disk) => room(disk).full);
  return part(data.device, "The computer you're on", full && !data.request && btn("Request Storage", requestStorage, "main"),
    data.request && h("div", { class: "strip" },
      h("div", null, h("p", { class: "stamp" }, data.request.code), h("p", { class: "note" }, `Send this to a friend to ask for ${gb(data.request.size)}.`)),
      h("div", { class: "actions" }, btn("Cancel", () => { data.request = null; draw(); }, "quiet", { "aria-label": "Cancel your request" }), btn("Copy Code", () => copy(data.request.code), "main"))),
    data.disks.map((disk) => {
      const r = room(disk);
      return h("div", { class: "disk" }, globe(disk, r),
        h("div", null,
          h("div", { class: "line" }, h("h3", null, disk.name), r.full && h("span", { class: "pill" }, "Almost full")),
          h("p", { class: "left num" }, `${gb(r.free)} left`),
          h("p", { class: "fine" }, `You've used ${gb(disk.own)} of ${gb(disk.size)}`),
          r.shared > 0 && h("p", { class: "fine" }, `${gb(r.shared)} set aside for friends`)));
    }));
}

// Top right: your groups, and how much of each friend's space you've used.
function groups() {
  return part("Groups", data.friends.length ? "Space your friends give you" : null, btn("Create Group", createGroup),
    !data.groups.length && h("p", { class: "note" }, "No groups yet. Create one, then add your friends to it."),
    data.groups.map((g) => {
      const people = data.friends.filter((f) => f.group === g.id);
      return h("section", { class: "group", "data-color": g.color },
        h("header", null, h("h3", null, g.name),
          h("button", { type: "button", class: "btn quiet", "aria-label": `Change the color of ${g.name}`, onclick: () => changeColor(g) }, block("full"), "Color"),
          btn("Add Friend", () => addFriend(g), "quiet", { "aria-label": `Add a friend to ${g.name}` })),
        !people.length && h("p", { class: "note" }, "Nobody's in this group yet."),
        people.map((f) => h("div", { class: "friend" },
          h("div", null, h("b", null, f.name), h("p", { class: `lamp fine ${f.on ? "on" : ""}` }, f.on ? "On" : "Off")),
          h("div", { class: f.on ? "" : "off" },
            h("div", { class: "blocks strip-of", "aria-hidden": "true" }, fileBlocks(f), blocks(f.gives - usedOn(f), "room")),
            h("p", { class: "fine num" }, f.gives ? `You've used ${gb(usedOn(f))} of ${gb(f.gives)}` : "Doesn't give you space yet")),
          btn("•••", () => aboutFriend(f), "quiet", { "aria-label": `More about ${f.name}` }))));
    }));
}

// Bottom left: what's in your drive. One plain line each, and names only when something can't be opened.
function files() {
  if (!lenders().length) return part("Your files", null, null, h("p", { class: "note" }, `When a friend gives you space, a Storage Share drive shows up in ${FINDER}. Whatever you put in it is listed here.`));
  const d = drive();
  const s = data.sending;
  return part("Your files", `${gb(d.free)} free of ${gb(d.size)}`, btn(`Open in ${FINDER}`, () => toast(`This will open your drive in ${FINDER}.`), "main"),
    h("p", { class: "fine" }, d.twice ? `Your friends give you ${gb(d.given)}. Every file is saved with two of them, so ${gb(d.size)} fits.`
      : "Files are saved once, because only one friend gives you space. Add another for a second copy."),
    !s && !data.files.length && h("p", { class: "note", style: "margin-top: 14px" }, "Nothing in here yet."),
    h("ul", { class: "files" },
      s && h("li", null,
        h("div", null, h("b", null, s.name), h("p", { class: "fine" }, s.paused ? "Paused. It'll pick up where it stopped." : `Sending copy ${s.copy} of 2. ${s.left}, so keep this computer on.`),
          h("div", { class: "progress", role: "progressbar", "aria-label": `${s.name}, copy ${s.copy} of 2`, "aria-valuemin": 0, "aria-valuemax": s.size, "aria-valuenow": s.sent },
            Array.from({ length: 16 }, (_, i) => block(i < Math.round((s.sent / s.size) * 16) ? "own" : "")))),
        h("span", { class: "num" }, `${s.sent} of ${gb(s.size)}`),
        btn(s.paused ? "Resume" : "Pause", () => { s.paused = !s.paused; draw(); }, "quiet", { "data-key": "sending" })),
      data.files.toSorted((a, b) => Boolean(b.original) - Boolean(a.original)).map((file) => {
        const holders = file.with.map(friend);
        const stuck = !file.here && !file.original && holders.every((f) => !f.on);
        return h("li", points("groups", file.name),
          h("div", null, h("b", null, file.name), h("p", { class: "fine" },
            file.original ? "Safely saved. The original is still on this computer."
              : stuck ? `Can't open until ${names(holders.map((f) => f.name), "disjunction")} is back on`
              : file.here ? "Also on this computer" : "On your friends' PCs")),
          h("span", { class: "num" }, gb(file.size)),
          file.original ? btn("Delete Original", () => deleteOriginal(file), "", { "aria-label": `Delete the original of ${file.name}` })
            : btn(file.here ? "Free Up Space" : "Keep Here", () => {
              file.here = !file.here;
              draw();
              toast(file.here ? `${file.name} will download and stay on this computer.` : `${gb(file.size)} freed up. ${file.name} is still in your drive.`);
            }, "quiet", { "data-key": file.name, disabled: stuck, "aria-label": `${file.here ? "Free up space from" : "Keep here:"} ${file.name}` }));
      })));
}

// Bottom right: how much of your own drive each friend gets.
function giving() {
  const disk = data.disks[data.disk];
  const needed = shared().shared;
  return part("Space you give", needed ? `${gb(needed)} for your friends` : "You aren't sharing any space yet",
    btn("Give Storage", giveStorage, "", { id: "give", disabled: shared().spare < 10 }),
    h("div", { class: "line from" }, h("span", { id: "from" }, "Share from"),
      h("div", { class: "choice", role: "radiogroup", "aria-labelledby": "from" }, data.disks.map((one, i) => {
        const fits = one.size * 0.9 - one.own >= Math.max(needed, 10);
        return h("button", { type: "button", role: "radio", "aria-checked": String(i === data.disk), "data-key": one.name, disabled: !fits && i !== data.disk, title: fits ? null : "Not enough room on this drive", onclick: () => { data.disk = i; draw(); } }, one.name);
      }))),
    disk.unplugs && needed > 0 && h("p", { class: "fine" }, "If you unplug this drive, your friends can't open their files until it's back."),
    h("div", { class: "gives" }, data.friends.map(slider)),
    data.codes.map((c) => h("div", { class: "ticket" },
      h("div", null, h("p", { class: "stamp" }, c.code), h("p", { class: "fine num" }, `${gb(c.size)} nobody has taken yet, ${c.left}`)),
      btn("Copy", () => copy(c.code), "quiet", { "aria-label": `Copy the code ${c.code}` }),
      btn("Cancel", () => { data.codes = data.codes.filter((one) => one !== c); draw(); toast(`Code canceled. You have ${gb(c.size)} back.`); }, "quiet", { "aria-label": `Cancel the code ${c.code}` }))));
}

// One friend's slider.
function slider(f) {
  const amount = h("p", { class: "stamp num" });
  const limit = h("p", { class: "limit fine", role: "status" });
  const range = h("input", { type: "range", min: 0, max: MOST, step: BLOCK, value: f.gets, "aria-label": `Space for ${f.name}` });
  const [ball, paint] = snowball(range);
  const show = () => {
    paint();
    amount.textContent = gb(f.gets);
    range.setAttribute("aria-valuetext", gb(f.gets));
  };
  range.addEventListener("input", () => {
    const wanted = Number(range.value);
    const least = Math.ceil(f.using / BLOCK) * BLOCK;
    const most = f.gets + shared().spare;
    f.gets = Math.min(Math.max(wanted, least), Math.max(most, least));
    range.value = f.gets;
    limit.textContent = wanted < least ? `${f.name} is using ${gb(f.using)}. To go lower, take the space back and their files move first.`
      : wanted > most ? `That's all you can spare. ${gb(shared().keep)} always stays free for you.` : "";
    show();
    // The slider stays put while you drag it, so only what's around it changes.
    fill("device", device());
    $("giving").querySelector("header .note").textContent = `${gb(shared().shared)} for your friends`;
    $("give").disabled = shared().spare < 10;
  });
  show();
  return h("div", { class: "give", "data-color": groupOf(f).color, ...points("device", f.name) },
    h("div", null, h("b", null, f.name), h("p", { class: "fine num" }, f.using ? `${gb(f.using)} used` : "Not used yet")),
    ball, amount, limit);
}

/* ---- things that open on top */

function ask(title, body, buttons, done) {
  $("dialog").replaceChildren(h("form", { method: "dialog", onsubmit: (e) => { e.preventDefault(); if (done?.() !== false) $("dialog").close(); } },
    h("h2", { id: "dialog-title" }, title), body, h("div", { class: "actions" }, buttons)));
  $("dialog").classList.toggle("roomy", title === "Settings");
  if (!$("dialog").open) $("dialog").showModal();
}
const cancel = (text = "Cancel") => btn(text, () => $("dialog").close(), "quiet");
const submit = (text) => h("button", { class: "btn main" }, text);

function newCode() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0 or 1, which look alike
  const eight = Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => letters[n % 32]).join("");
  return `${eight.slice(0, 4)}-${eight.slice(4)}`;
}
const showCode = (title, code, note) => ask(title, [h("p", { class: "shown" }, code), h("p", { class: "note" }, note)], [cancel("Done"), btn("Copy Code", () => copy(code), "main")]);

// Picks an amount of space. Returns what to put in the dialog and a way to read it.
function amountPicker(size, most, label) {
  const out = h("p", { class: "big num" }, gb(size));
  const range = h("input", { type: "range", min: 10, max: most, step: BLOCK, value: size, "aria-valuetext": gb(size), oninput: () => { out.textContent = gb(range.value); range.setAttribute("aria-valuetext", gb(range.value)); paint(); } });
  const [ball, paint] = snowball(range);
  return { body: [out, h("label", { class: "tall" }, h("span", null, label), ball)], read: () => Number(range.value) };
}

function requestStorage() {
  const pick = amountPicker(100, 500, "How much do you need?");
  ask("Request Storage", [pick.body, h("p", { class: "fine" }, "You'll get a code to send to a friend. They choose how much to give you.")], [cancel(), submit("Get Code")], () => {
    data.request = { code: newCode(), size: pick.read() };
    draw();
    showCode("Send this to your friend", data.request.code, "They enter it in their Storage Share app and pick how much space to give you.");
    return false;
  });
}

function giveStorage() {
  const { spare } = shared();
  const pick = amountPicker(Math.min(50, spare), spare, "How much do you want to give?");
  ask("Give Storage", [pick.body, h("p", { class: "fine" }, "The code works once and runs out after a day.")], [cancel(), submit("Make Code")], () => {
    const size = pick.read();
    const code = newCode();
    data.codes.push({ code, size, left: "24 hours left" });
    draw();
    showCode("Send this to your friend", code, `When they enter it, they get ${gb(size)} on your computer.`);
    return false;
  });
}

function enterCode() {
  const input = h("input", { class: "field code", placeholder: "XXXX-XXXX", maxlength: 9, autocomplete: "off", spellcheck: "false", required: true, "aria-describedby": "code-help" });
  const help = h("p", { id: "code-help", class: "fine", role: "status" }, "In this preview, K7QM-4RZP is Sam giving you space and N3WT-6HBE is Maya asking for some of yours.");
  const no = (text) => { help.className = "error"; help.textContent = text; input.select(); return false; };
  ask("Enter a Code", [h("label", null, h("span", null, "Code from your friend"), input), help], [cancel(), submit("Continue")], () => {
    const typed = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const code = `${typed.slice(0, 4)}-${typed.slice(4)}`;
    const found = SAMPLE_CODES[code];
    if (!found) return no("That code doesn't work. Check it with your friend.");
    if (usedCodes.has(code)) return no("That code was already used. Each one works once.");
    if (found.asks && shared().spare < 10) return no("Your friend is asking for space, but you don't have any to spare.");
    if (!friend(found.friend)) { // the preview starts empty, so bring in just this friend
      const f = SAMPLE.friends.find((one) => one.id === found.friend);
      if (!data.groups.length) data.groups.push(structuredClone(SAMPLE.groups[0]));
      data.friends.push({ ...f, group: data.groups[0].id, gives: 0, gets: 0, using: 0 });
    }
    const f = friend(found.friend);
    if (found.gives) {
      const before = drive().size;
      f.gives += found.gives;
      usedCodes.add(code);
      draw();
      toast(`${f.name} gave you ${gb(found.gives)}. You can store ${gb(drive().size - before)} more.`);
      return;
    }
    const pick = amountPicker(Math.min(found.asks, shared().spare), shared().spare, "How much do you want to give?");
    ask(`${f.name} is asking for ${gb(found.asks)}`, [pick.body], [cancel("Not Now"), submit("Give Storage")], () => {
      f.gets += pick.read();
      usedCodes.add(code);
      draw();
      toast(`You gave ${f.name} ${gb(pick.read())}.`);
    });
    return false;
  });
  input.focus();
}

function aboutFriend(f) {
  ask(f.name, [h("p", { class: "note" }, `${f.pc}, ${f.on ? "on now" : "off right now"}`),
    h("p", null, f.gives ? `Gives you ${gb(f.gives)}. You've used ${gb(usedOn(f))}.` : "Doesn't give you space yet."),
    h("p", null, f.gets ? `You give ${gb(f.gets)}. ${f.name} has used ${gb(f.using)}.` : `You don't give ${f.name} any space.`),
    h("label", { class: "row" }, h("b", null, "Tell me when this PC shuts off"), h("input", { type: "checkbox", role: "switch", checked: f.alerts, onchange: (e) => { f.alerts = e.target.checked; } }))],
    [f.gets > 0 && btn("Take Back Space", () => takeBack(f), "quiet"), cancel("Done")]);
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

function deleteOriginal(file) {
  ask(`Delete the original of ${file.name}?`, h("p", { class: "note" }, `It's saved with ${names(file.with.map((id) => friend(id).name))}, and you can still open it from your drive. You get ${gb(file.size)} back on this computer.`), [cancel(), submit("Delete Original")], () => {
    file.original = false;
    draw();
    toast(`${gb(file.size)} freed up. ${file.name} is still in your drive.`);
  });
}

function addFriend(g) {
  showCode(`Add a friend to ${g.name}`, newCode(), "Send this to your friend. When they enter it, you'll be asked to let them in.");
}

const swatches = (now, pick) => h("div", { class: "swatches", role: "radiogroup", "aria-label": "Color" }, COLORS.map((color) =>
  h("button", { type: "button", class: "swatch", role: "radio", "data-color": color, "aria-checked": String(color === now), "aria-label": color, onclick: (e) => {
    for (const el of e.target.parentElement.children) el.setAttribute("aria-checked", String(el === e.target));
    pick(color);
  } })));

function createGroup() {
  let color = COLORS.find((c) => !data.groups.some((g) => g.color === c)) ?? COLORS[0];
  const input = h("input", { class: "field", maxlength: 30, required: true, autocomplete: "off" });
  ask("Create Group", [h("label", null, h("span", null, "Name"), input), h("div", null, h("span", { class: "label" }, "Color"), swatches(color, (c) => { color = c; }))], [cancel(), submit("Create Group")], () => {
    const name = input.value.trim();
    if (!name) return false;
    data.groups.push({ id: newCode(), name, color });
    draw();
  });
  input.focus();
}

function changeColor(g) {
  ask(`Color for ${g.name}`, swatches(g.color, (c) => { g.color = c; draw(); }), [cancel("Done")]);
}

function openSettings() {
  const toggle = (key, title, more) => h("label", { class: "row" }, h("div", null, h("b", null, title), more && h("p", { class: "fine" }, more)),
    h("input", { type: "checkbox", role: "switch", checked: settings[key], onchange: (e) => { settings[key] = e.target.checked; } }));
  const recent = h("output", { class: "num" }, gb(settings.recent));
  const step = (by) => { settings.recent = Math.min(100, Math.max(5, settings.recent + by)); recent.textContent = gb(settings.recent); };
  let look = "auto";
  try { look = localStorage.getItem("look") ?? "auto"; } catch {}
  ask("Settings", [
    h("section", null, h("h3", null, "This computer"),
      toggle("startup", "Open when the computer starts", "Your friends can only reach their files while Storage Share is running."),
      toggle("games", "Slow down while I'm gaming"),
      h("div", { class: "row" }, h("div", null, h("b", null, "Space for files you opened lately"), h("p", { class: "fine" }, "They stay here for a while so they open fast.")),
        h("div", { class: "stepper" }, btn("−", () => step(-5), "", { "aria-label": "Less" }), recent, btn("+", () => step(5), "", { "aria-label": "More" })))),
    h("section", null, h("h3", null, "Alerts"),
      toggle("off", "A friend's PC shuts off"), toggle("back", "A friend's PC comes back on"), toggle("saved", "A file is safely saved")),
    h("section", null, h("h3", null, "Getting your files back"),
      h("div", { class: "row" }, h("div", null, h("b", null, "Recovery words"), h("p", { class: "fine" }, "If this computer breaks, these words open your files on a new one. Nobody else can get them back for you.")), btn("Show Words", () => { $("dialog").close(); toast("Your 12 words will show here."); })),
      ON_MAC && toggle("icloud", "Keep a locked copy in my iCloud Drive", "Only your own files, never your friends'. It uses your iCloud space.")),
    h("section", null, h("h3", { id: "look" }, "Light or dark"),
      h("div", { class: "choice", role: "radiogroup", "aria-labelledby": "look" }, [["auto", "Same as computer"], ["light", "Light"], ["dark", "Dark"]].map(([id, text]) =>
        h("button", { type: "button", role: "radio", "aria-checked": String(id === look), onclick: (e) => {
          try { localStorage.setItem("look", id); } catch {}
          for (const el of e.target.parentElement.children) el.setAttribute("aria-checked", String(el === e.target));
          wear(id);
        } }, text))),
      h("label", { class: "row" }, h("div", null, h("b", null, "Let it snow"), h("p", { class: "fine" }, "Turn it off to save battery. You can still roll snowballs.")),
        h("input", { type: "checkbox", role: "switch", checked: settings.snow, onchange: (e) => {
          settings.snow = e.target.checked;
          snow.fall(settings.snow);
          try { localStorage.setItem("snow", settings.snow ? "on" : "off"); } catch {}
        } }))),
  ], [cancel("Done")]);
}
const night = matchMedia("(prefers-color-scheme: dark)");
const wear = (id) => { document.documentElement.dataset.theme = id === "auto" ? (night.matches ? "dark" : "light") : id; };
night.addEventListener("change", () => { let id; try { id = localStorage.getItem("look"); } catch {} wear(id ?? "auto"); });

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

function fill(id, kids) {
  $(id).classList.remove("pointing");
  const top = $(id).querySelector(".body")?.scrollTop ?? 0;
  $(id).replaceChildren(...kids.filter(Boolean));
  $(id).querySelector(".body").scrollTop = top;
}

function draw() {
  const key = document.activeElement?.dataset.key; // the button you just pressed gets replaced, so find it again
  for (const [id, make] of Object.entries({ device, groups, files, giving })) fill(id, make());
  if (key) [...document.querySelectorAll("[data-key]")].find((el) => el.dataset.key === key)?.focus({ preventScroll: true });
  const fresh = data.alerts.filter((a) => a.isNew).length;
  $("bell-count").hidden = !fresh;
  $("bell-count").textContent = fresh;
  $("empty").textContent = data.friends.length ? "See it empty" : "Bring them back";
}
try { settings.snow = localStorage.getItem("snow") !== "off"; } catch {}
snow.fall(settings.snow);

$("enter-code").addEventListener("click", enterCode);
$("settings").addEventListener("click", openSettings);
$("empty").addEventListener("click", () => {
  data = data.friends.length ? { ...structuredClone(SAMPLE), groups: [], friends: [], files: [], sending: null, codes: [], alerts: [] } : structuredClone(SAMPLE);
  usedCodes = new Set();
  draw();
});
$("dialog").addEventListener("pointerdown", (e) => { // a click outside closes it
  const r = e.currentTarget.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.currentTarget.close();
});
$("alerts").addEventListener("beforetoggle", (e) => {
  if (e.newState !== "open") { for (const a of data.alerts) a.isNew = false; $("bell-count").hidden = true; return; }
  $("alerts").replaceChildren(data.alerts.length
    ? h("ul", null, data.alerts.map((a) => h("li", null, h("div", { class: "line" }, h("b", null, a.text), h("span", { class: "fine num" }, a.time)), a.more && h("p", { class: "fine" }, a.more))))
    : h("p", { class: "note", style: "padding: 12px 0" }, "Nothing yet. You'll hear here when a friend's PC shuts off."));
});

draw();
