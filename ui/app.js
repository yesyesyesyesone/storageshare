// The Storage Share window. This is the layout only: it runs on sample.js and nothing here touches real files yet.
"use strict";

const STEP_GB = 5; // sizes you pick go up in fives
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
  return { shared, free, keep, full: free < keep, spare: Math.max(0, Math.floor((free - keep) / STEP_GB) * STEP_GB) };
}
const shared = () => room(data.disks[data.disk]);

/* ---- pieces */

const ICONS = { // Lucide, ISC license
  bell: "M10.27 21a2 2 0 0 0 3.46 0M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33",
  settings: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  color: "M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z",
  plus: "M5 12h14M12 5v14",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  pause: "M8 5v14M16 5v14",
  play: "M7 4l13 8-13 8z",
};
const icon = (name) => svg("svg", { class: `glyph ${name}`, viewBox: "0 0 24 24", "aria-hidden": "true" }, svg("path", { d: ICONS[name] }));
const iconBtn = (name, label, onclick, more) => h("button", { type: "button", class: "btn quiet icon", "aria-label": label, title: label, onclick, ...more }, icon(name));

// One thick bar. Each piece is { size, kind, of, color }, as wide as it is big.
const bar = (pieces, more) => h("div", { class: "gauge", "aria-hidden": "true", ...more }, pieces.filter((p) => p.size > 0).map((p) =>
  h("i", { class: p.kind, style: `flex-grow: ${p.size}`, "data-of": p.of, "data-color": p.color })));

// Pointing at a file lights up where it is in your groups. Pointing at a friend lights up their space on your drive.
function points(where, name) {
  const point = (on) => {
    $(where).classList.toggle("pointing", on);
    for (const el of $(where).querySelectorAll("[data-of]")) el.classList.toggle("lit", on && el.dataset.of === name);
    if (where === "drives") snow.light(on ? name : null);
  };
  return { onmouseenter: () => point(true), onmouseleave: () => point(false), onfocusin: () => point(true), onfocusout: () => point(false) };
}

// A slider that fills up to where you drag it.
function track(range) {
  const paint = () => range.style.setProperty("--at", (range.value - range.min) / (range.max - range.min || 1));
  paint();
  return paint;
}

/* ---- the four parts */

const part = (title, note, action, ...body) => [
  h("header", null, h("div", null, h("h2", null, title), note && h("p", { class: "note" }, note)), action),
  h("div", { class: "body" }, body),
];

// The drive in the picture: the one you picked, else the fullest one.
const shownDrive = () => data.show ??= data.disks.reduce((best, disk, i, all) => (room(disk).free / disk.size < room(all[best]).free / all[best].size ? i : best), 0);
// What your friends have on a drive, plus codes nobody has used yet.
const friendsOn = (disk) => disk !== data.disks[data.disk] ? [] : [
  ...data.friends.filter((f) => f.gets).map((f) => ({ size: f.gets, kind: "theirs", of: f.name, color: groupOf(f).color })),
  ...data.codes.map((c) => ({ size: c.size, kind: "saved", of: c.code }))];

// Top left: the computer you're on, and its fullest drive as snow. The deeper the snow, the fuller the drive.
function device() {
  const disk = data.disks[shownDrive()], r = room(disk);
  const asked = data.request?.disk === data.show ? data.request : null;
  const rolled = asked ? 0 : data.rolled;
  return [
    h("header", null,
      h("h2", null, data.device),
      asked ? h("div", { class: "actions" }, btn("Cancel", cancelRequest, "quiet", { "aria-label": "Cancel your request" }), copyBtn(asked.code, "main", { "data-key": "asked" }))
        : rolled ? h("div", { class: "actions" }, btn("Put It Back", putBack, "quiet"), btn(`Request ${gb(rolled)}`, () => request(rolled), "main", { "data-key": "request" }))
        : r.full && !data.request && btn("Request Storage", requestStorage, "main", { "data-key": "request" })),
    h("p", { class: asked ? "big code" : "big num" }, asked ? asked.code : `${gb(r.free)} left`),
    h("p", { class: asked || rolled ? "about beside" : "about" }, asked ? `Send this code to a friend to ask for ${gb(asked.size)}`
      : rolled ? `With ${gb(rolled)} on a friend's PC you'd have ${gb(r.free + rolled)} left`
      : [r.full && h("b", { class: "tag" }, "Almost full"), `${disk.name}, ${Math.round(disk.own).toLocaleString()} of ${gb(disk.size)} used${r.shared ? ` and ${gb(r.shared)} for friends` : ""}`]),
    h("p", { id: "brim", class: "num" }, gb(disk.size)),
    r.full && !rolled && !data.request && h("p", { class: "tip" }, "Roll up snow to ask a friend for that much space"),
  ];
}

// Under it: your other drives. Picking one puts it in the snow.
function drives() {
  return data.disks.map((disk, i) => {
    if (i === shownDrive()) return null;
    const r = room(disk);
    return h("button", { type: "button", class: "drive", "data-key": disk.name, "aria-label": `Show ${disk.name}, ${gb(r.free)} left of ${gb(disk.size)}`, onclick: () => { data.show = i; data.rolled = 0; draw(); } },
      h("b", null, disk.name),
      bar([{ size: disk.own, kind: "mine" }, ...friendsOn(disk), { size: r.free, kind: "room" }]),
      h("span", { class: "num" }, `${gb(r.free)} left`));
  });
}

// Top right: your groups, each in its own color, and how much of each friend's space you've used.
function groups() {
  if (!data.groups.length) return part("Groups", null, null, h("div", { class: "start" },
    h("h3", null, "Get your first friend in"),
    h("p", null, "Create a group and send them the code, or enter a code they sent you."),
    h("div", { class: "actions" }, btn("Create Group", createGroup, "main"), btn("Enter a Code", enterCode))));
  const longest = Math.max(1, ...data.friends.map((f) => f.gives));
  return part("Groups", null, btn("Create Group", createGroup), data.groups.map((g) => {
    const people = data.friends.filter((f) => f.group === g.id);
    return h("section", { class: "group", "data-color": g.color },
      h("header", null, h("h3", null, g.name),
        iconBtn("color", `Change the color of ${g.name}`, () => changeColor(g)),
        iconBtn("plus", `Add a friend to ${g.name}`, () => addFriend(g))),
      !people.length && h("p", { class: "nobody" }, "Nobody's in this group yet"),
      people.map((f) => h("div", { class: `friend ${f.on ? "" : "off"}` },
        h("b", null, f.name, !f.on && h("span", null, " is off")),
        f.gives ? bar([...data.files.filter((file) => file.with.includes(f.id)).map((file) => ({ size: file.size, kind: "used", of: file.name })), { size: f.gives - usedOn(f), kind: "room" }], { style: `width: ${(f.gives / longest) * 100}%` }) : h("span"),
        h("span", { class: "num" }, f.gives ? `${usedOn(f)} of ${gb(f.gives)}` : "No space yet"),
        iconBtn("more", `More about ${f.name}`, () => aboutFriend(f)))));
  }));
}

// Bottom left: what's in your drive. Just the name and size, plus a few words when something needs you.
function files() {
  if (!lenders().length) return part("Your files", null, null, h("p", { class: "note" }, `When a friend gives you space, a Storage Share drive shows up in ${FINDER}. Whatever you put in it is listed here.`));
  const d = drive();
  const s = data.sending;
  return part("Your files", h("span", { title: d.twice ? "Every file is saved with two friends, so you can use half of what they give you." : "Files are saved once, because only one friend gives you space." }, `${gb(d.free)} free of ${gb(d.size)}`),
    btn(`Open in ${FINDER}`, () => toast(`This will open your drive in ${FINDER}`)),
    !s && !data.files.length && h("p", { class: "note" }, "Nothing in here yet"),
    h("ul", { class: "files" },
      s && h("li", { class: "sending" },
        h("div", null, h("b", null, s.name), h("p", { class: "fine" }, s.paused ? "Paused" : `${s.left}, so keep this computer on`)),
        iconBtn(s.paused ? "play" : "pause", s.paused ? `Resume ${s.name}` : `Pause ${s.name}`, () => { s.paused = !s.paused; draw(); }, { "data-key": "sending" }),
        h("span", { class: "num" }, `${s.sent} of ${gb(s.size)}`),
        h("div", { class: "gauge thin", role: "progressbar", "aria-label": `${s.name}, copy ${s.copy} of 2`, "aria-valuemin": 0, "aria-valuemax": s.size, "aria-valuenow": s.sent },
          h("i", { class: "mine", style: `flex-grow: ${s.sent}` }), h("i", { class: "room", style: `flex-grow: ${s.size - s.sent}` }))),
      data.files.toSorted((a, b) => Boolean(b.original) - Boolean(a.original) || b.size - a.size).map((file) => {
        const holders = file.with.map(friend);
        const stuck = !file.here && !file.original && holders.every((f) => !f.on);
        const more = file.original ? "Saved, and still on this computer too"
          : stuck ? `Can't open until ${names(holders.map((f) => f.name), "disjunction")} is back on`
          : file.here && "Also on this computer";
        return h("li", points("groups", file.name),
          h("div", null, h("b", null, file.name), more && h("p", { class: "fine" }, more)),
          file.original ? btn("Delete Original", () => deleteOriginal(file), "small", { "aria-label": `Delete the original of ${file.name}` })
            : btn(file.here ? "Free Up Space" : "Keep Here", () => {
              file.here = !file.here;
              draw();
              toast(file.here ? `${file.name} will download and stay on this computer` : `${gb(file.size)} freed up. ${file.name} is still in your drive.`);
            }, "small later", { "data-key": file.name, disabled: stuck, "aria-label": `${file.here ? "Free up space from" : "Keep a copy here:"} ${file.name}` }),
          h("span", { class: "num" }, gb(file.size)));
      })));
}

// Bottom right: how much of your own drive each friend gets.
function giving() {
  if (!data.friends.length && !data.codes.length) return part("Space you give", null, null, h("p", { class: "note" }, "When a friend joins, pick how much of your empty space they can use. You can change it any time."));
  const needed = shared().shared;
  return part("Space you give", needed ? `${gb(needed)} for your friends` : "You aren't sharing any space yet",
    btn("Give Storage", giveStorage, "", { id: "give", disabled: shared().spare < 10 }),
    h("div", { class: "from" }, h("span", { id: "from" }, "From"),
      h("div", { class: "choice", role: "radiogroup", "aria-labelledby": "from" }, data.disks.map((one, i) => {
        const fits = i === data.disk || one.size * 0.9 - one.own >= Math.max(needed, 10);
        return h("button", { type: "button", role: "radio", "aria-checked": String(i === data.disk), tabindex: i === data.disk ? 0 : -1, "data-key": one.name, disabled: !fits, onclick: () => {
          data.disk = i;
          draw();
          if (one.unplugs) toast("If you unplug this drive, your friends can't open their files until it's back");
        } }, fits ? one.name : `${one.name} is too full`);
      }))),
    h("div", { class: "gives" }, data.friends.map(slider)),
    data.codes.map((c) => h("div", { class: "ticket" },
      h("div", null, h("p", { class: "code" }, c.code), h("p", { class: "fine num" }, `${gb(c.size)} for whoever enters it, ${c.left}`)),
      h("div", { class: "actions" }, btn("Cancel", () => {
        const before = data.codes;
        data.codes = data.codes.filter((one) => one !== c);
        draw();
        toast(`Code canceled. You have ${gb(c.size)} back.`, () => { data.codes = before; draw(); });
      }, "quiet small", { "aria-label": `Cancel the code ${c.code}` }), copyBtn(c.code, "small", { "data-key": c.code })))));
}

// One friend's slider.
function slider(f) {
  const amount = h("p", { class: "num" });
  const limit = h("p", { class: "limit fine", role: "status" });
  const range = h("input", { type: "range", min: 0, max: MOST, step: STEP_GB, value: f.gets, disabled: f.leaving, "aria-label": `Space for ${f.name}` });
  const paint = track(range);
  const show = () => {
    paint();
    amount.textContent = gb(f.gets);
    range.setAttribute("aria-valuetext", gb(f.gets));
  };
  range.addEventListener("input", () => {
    const wanted = Number(range.value);
    const least = Math.ceil(f.using / STEP_GB) * STEP_GB;
    const most = f.gets + shared().spare;
    f.gets = Math.min(Math.max(wanted, least), Math.max(most, least));
    range.value = f.gets;
    limit.textContent = wanted < least ? `${f.name} is using ${gb(f.using)}. To go lower, take the space back and their files move first.`
      : wanted > most ? `That's all you can spare. ${gb(shared().keep)} always stays free for you.` : "";
    show();
    // The slider stays put while you drag it, so only what's around it changes.
    drawDrives();
    $("giving").querySelector("header .note").textContent = `${gb(shared().shared)} for your friends`;
    $("give").disabled = shared().spare < 10;
  });
  show();
  return h("div", { class: "give", "data-color": groupOf(f).color, ...points("drives", f.name) },
    h("div", null, h("b", null, f.name), h("p", { class: "fine num" }, f.leaving ? "Moving out" : f.using ? `${gb(f.using)} used` : "Not used yet")),
    range, amount, limit);
}

/* ---- things that open on top */

function ask(title, body, buttons, done) {
  $("dialog").replaceChildren(h("form", { method: "dialog", onsubmit: (e) => { e.preventDefault(); if (done?.() !== false) $("dialog").close(); } },
    h("h2", { id: "dialog-title" }, title), body, h("div", { class: "actions" }, buttons)));
  $("dialog").classList.toggle("roomy", title === "Settings");
  if (!$("dialog").open) $("dialog").showModal();
}
const cancel = (text = "Cancel") => btn(text, () => $("dialog").close(), "quiet");
const submit = (text, kind = "main") => h("button", { class: `btn ${kind}` }, text);

function newCode() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0 or 1, which look alike
  const eight = Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => letters[n % 32]).join("");
  return `${eight.slice(0, 4)}-${eight.slice(4)}`;
}
function showCode(title, code, note) {
  const button = copyBtn(code, "main");
  ask(title, [h("p", { class: "shown code" }, code), h("p", { class: "note" }, note)], [cancel("Done"), button]);
  button.focus();
}

// Picks an amount of space. Returns what to put in the dialog and a way to read it.
function amountPicker(size, most, label) {
  const out = h("p", { class: "big num" }, gb(size));
  const range = h("input", { type: "range", min: 10, max: most, step: STEP_GB, value: size, "aria-valuetext": gb(size), oninput: () => { out.textContent = gb(range.value); range.setAttribute("aria-valuetext", gb(range.value)); paint(); } });
  const paint = track(range);
  return { body: [out, h("label", null, h("span", null, label), range)], read: () => Number(range.value) };
}

function requestStorage() {
  const pick = amountPicker(100, 500, "How much do you need?");
  ask("Request Storage", [pick.body, h("p", { class: "note" }, "You'll get a code to send to a friend. They choose how much to give you.")], [cancel(), submit("Get Code")], () => request(pick.read()));
}
// The code shows up where the button was, so there's nothing to close or go looking for.
function request(size) {
  data.request = { code: newCode(), size, disk: shownDrive() };
  data.rolled = 0;
  draw();
  requestAnimationFrame(() => document.querySelector('[data-key="asked"]')?.focus());
}
function cancelRequest() { data.request = null; putBack(); }
function putBack() {
  data.rolled = 0;
  draw();
  document.querySelector('[data-key="request"]')?.focus({ preventScroll: true });
}

function giveStorage() {
  const { spare } = shared();
  const pick = amountPicker(Math.min(50, spare), spare, "How much do you want to give?");
  ask("Give Storage", [pick.body, h("p", { class: "note" }, "You'll get a code to send to a friend. It works once and runs out after a day.")], [cancel(), submit("Get Code")], () => {
    const code = newCode();
    data.codes.push({ code, size: pick.read(), left: "24 hours left" });
    draw();
    requestAnimationFrame(() => {
      const button = document.querySelector(`[data-key="${code}"]`);
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: "nearest" });
    });
  });
}

function enterCode() {
  const input = h("input", { class: "field code", placeholder: "XXXX-XXXX", maxlength: 9, autocomplete: "off", spellcheck: "false", required: true, "aria-describedby": "code-help" });
  const help = h("p", { id: "code-help", class: "note", role: "status" }, "In this preview, K7QM-4RZP is Sam giving you space and N3WT-6HBE is Maya asking for some of yours.");
  const no = (text) => { help.className = "error"; help.textContent = text; input.select(); return false; };
  ask("Enter a Code", [h("label", null, h("span", null, "Code from your friend"), input), help], [cancel(), submit("Continue")], () => {
    const typed = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const code = `${typed.slice(0, 4)}-${typed.slice(4)}`;
    if (typed.length !== 8) return no("Codes have 8 letters and numbers. Check that you have all of it.");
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
    [f.gets > 0 && !f.leaving && btn("Take Back Space", () => takeBack(f), "quiet"), cancel("Done")]);
}

function takeBack(f) {
  ask(`Take back ${gb(f.gets)} from ${f.name}?`, h("p", { class: "note" }, f.using
    ? `${f.name} has ${gb(f.using)} of files here. They'll move somewhere safe first, and then you get the space back.`
    : `${f.name} hasn't put anything here, so you get it back right away.`), [cancel(), submit("Take It Back", "danger")], () => {
    toast(f.using ? `Moving ${f.name}'s files out first. This can take a while.` : `You have ${gb(f.gets)} back`);
    if (f.using) f.leaving = true; else f.gets = 0;
    draw();
  });
}

function deleteOriginal(file) {
  ask(`Delete the original of ${file.name}?`, h("p", { class: "note" }, `It's saved with ${names(file.with.map((id) => friend(id).name))}, and you can still open it from your drive. You get ${gb(file.size)} back on this computer.`), [cancel(), submit("Delete Original", "danger")], () => {
    file.original = false;
    draw();
    toast(`${gb(file.size)} freed up. ${file.name} is still in your drive.`);
  });
}

function addFriend(g) {
  showCode(`Add a friend to ${g.name}`, newCode(), "Send this to your friend. When they enter it, you'll be asked to let them in.");
}

const swatches = (now, pick) => h("div", { class: "swatches", role: "radiogroup", "aria-label": "Color" }, COLORS.map((color) =>
  h("button", { type: "button", class: "swatch", role: "radio", "data-color": color, "aria-checked": String(color === now), tabindex: color === now ? 0 : -1, "aria-label": color, onclick: (e) => {
    choose(e.currentTarget);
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
    h("section", null, h("h3", { id: "look" }, "Look"),
      h("div", { class: "choice", role: "radiogroup", "aria-labelledby": "look" }, [["auto", "Same as computer"], ["light", "Light"], ["dark", "Dark"]].map(([id, text]) =>
        h("button", { type: "button", role: "radio", "aria-checked": String(id === look), tabindex: id === look ? 0 : -1, onclick: (e) => {
          try { localStorage.setItem("look", id); } catch {}
          choose(e.currentTarget);
          wear(id);
        } }, text))),
      h("label", { class: "row" }, h("div", null, h("b", null, "Let it snow"), h("p", { class: "fine" }, "Turn it off to save battery. You can still roll the snow.")),
        h("input", { type: "checkbox", role: "switch", checked: settings.snow, onchange: (e) => {
          settings.snow = e.target.checked;
          snow.fall(settings.snow);
          try { localStorage.setItem("snow", settings.snow ? "on" : "off"); } catch {}
        } }))),
    h("section", null, h("h3", null, "Preview"),
      h("div", { class: "row" }, h("div", null, h("b", null, "Made-up friends"), h("p", { class: "fine" }, "The friends and files here aren't real yet.")), btn(data.friends.length ? "See It Empty" : "Bring Them Back", swap))),
  ], [cancel("Done")]);
}
const night = matchMedia("(prefers-color-scheme: dark)");
const wear = (id) => { document.documentElement.dataset.theme = id === "auto" ? (night.matches ? "dark" : "light") : id; };
night.addEventListener("change", () => { let id; try { id = localStorage.getItem("look"); } catch {} wear(id ?? "auto"); });

// Copies a code, and says so on the button itself.
const copyBtn = (code, kind, more) => btn("Copy Code", async (e) => {
  const button = e.currentTarget;
  try { await navigator.clipboard.writeText(code); button.textContent = "Copied"; } catch { button.textContent = "Couldn't Copy"; }
  setTimeout(() => { button.textContent = "Copy Code"; }, 2000);
}, kind, { "aria-live": "polite", ...more });

// Picks one of a few. Arrow keys work too.
function choose(button) {
  for (const el of button.parentElement.children) { el.setAttribute("aria-checked", String(el === button)); el.tabIndex = el === button ? 0 : -1; }
}
addEventListener("keydown", (e) => {
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!by || e.target.role !== "radio") return;
  e.preventDefault();
  const all = [...e.target.parentElement.children].filter((el) => !el.disabled);
  const next = all[(all.indexOf(e.target) + by + all.length) % all.length];
  next.focus();
  next.click();
});

let fade;
function toast(text, undo) {
  $("toast").replaceChildren(h("span", null, text), ...(undo ? [btn("Undo", () => { undo(); $("toast").classList.remove("up"); }, "quiet small")] : []));
  $("toast").classList.add("up");
  clearTimeout(fade);
  fade = setTimeout(() => $("toast").classList.remove("up"), undo ? 8000 : 4000);
}

/* ---- putting it on the screen */

function fill(id, kids) {
  $(id).classList.remove("pointing");
  const top = $(id).querySelector(".body")?.scrollTop ?? 0;
  $(id).replaceChildren(...kids.filter(Boolean));
  const body = $(id).querySelector(".body");
  if (!body) return;
  body.scrollTop = top;
  body.addEventListener("scroll", () => fades(body), { passive: true });
  fades(body);
}
// Fades out the bottom edge while there's more to scroll to.
const fades = (body) => body.classList.toggle("more", body.scrollHeight - body.clientHeight - body.scrollTop > 4);
const resized = new ResizeObserver((all) => { for (const { target } of all) target.querySelectorAll(".body").forEach(fades); });
for (const id of ["groups", "files", "giving"]) resized.observe($(id));

let inBall = ""; // what the ball was last made for, so drawing again doesn't take it out of your hand
function drawDrives() {
  fill("device", device());
  fill("drives", drives());
  const disk = data.disks[data.show];
  snow.show({ name: disk.name, size: disk.size, own: disk.own, ground: friendsOn(disk).map((p) => ({ name: p.of, size: p.size, color: p.color })), most: Math.min(500, disk.own), locked: Boolean(data.request) });
  const asked = data.request?.disk === data.show ? data.request.size : 0;
  const now = `${disk.name} ${asked || (data.rolled ? "rolled" : 0)}`;
  if (now !== inBall && !(data.rolled && !asked)) snow.ball(asked);
  inBall = now;
}
// While you roll, the ball says how big it is and the button asks for that much.
snow.watch((ball) => {
  const size = ball ? Math.round(ball.gb / STEP_GB) * STEP_GB : 0;
  $("ball-size").hidden = !(size >= 10);
  if (ball) {
    $("ball-size").textContent = gb(size);
    $("ball-size").style.transform = `translate(${ball.x}px, ${ball.r > 27 ? ball.y : ball.y - ball.r - 14}px) translate(-50%, -50%)`;
    $("ball-size").classList.toggle("over", ball.r <= 27);
  }
  const rolled = size >= 10 ? size : 0;
  if (data.request || rolled === data.rolled) return;
  data.rolled = rolled;
  inBall = `${data.disks[data.show].name} ${rolled ? "rolled" : 0}`;
  fill("device", device());
});

function draw() {
  const key = document.activeElement?.dataset.key; // the button you just pressed gets replaced, so find it again
  drawDrives();
  for (const [id, make] of Object.entries({ groups, files, giving })) fill(id, make());
  if (key) [...document.querySelectorAll("[data-key]")].find((el) => el.dataset.key === key)?.focus({ preventScroll: true });
  const fresh = data.alerts.filter((a) => a.isNew).length;
  $("bell-count").hidden = !fresh;
  $("bell-count").textContent = fresh;
  $("bell").setAttribute("aria-label", fresh ? `Alerts, ${fresh} new` : "Alerts");
}
try { settings.snow = localStorage.getItem("snow") !== "off"; } catch {}
snow.fall(settings.snow);

$("bell").prepend(icon("bell"));
$("settings").append(icon("settings"));
$("enter-code").addEventListener("click", enterCode);
$("settings").addEventListener("click", openSettings);
// Shows the app the way it looks before anyone has joined, and back.
function swap() {
  data = data.friends.length ? { ...structuredClone(SAMPLE), groups: [], friends: [], files: [], sending: null, codes: [], alerts: [] } : structuredClone(SAMPLE);
  usedCodes = new Set();
  $("dialog").close();
  draw();
}
$("dialog").addEventListener("pointerdown", (e) => { // a click outside closes it
  const r = e.currentTarget.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.currentTarget.close();
});
$("alerts").addEventListener("beforetoggle", (e) => {
  if (e.newState !== "open") { for (const a of data.alerts) a.isNew = false; $("bell-count").hidden = true; $("bell").setAttribute("aria-label", "Alerts"); return; }
  $("alerts").replaceChildren(data.alerts.length
    ? h("ul", null, data.alerts.map((a) => h("li", null, h("div", { class: "line" }, h("b", null, a.text), h("span", { class: "fine num" }, a.time)), a.more && h("p", { class: "fine" }, a.more))))
    : h("p", { class: "note" }, "Nothing yet. You'll hear here when a friend's PC shuts off."));
});

draw();
