// The rules: who your friends are, what's stored where, and what each button does. app.js draws it.
// Opened as a plain page it runs on the made-up friends in sample.js and touches nothing.
// Opened from the engine, your files, old files, sending and the drive are real, and those buttons ask the engine.
//
//   core.computer()  { name, disks: [{ name, size, own, friends, codes, left, full, spare, sharing }] }
//   core.groups()    [{ id, name, color, friends: [{ id, name, pc, on, gives, used, free, files, gets, using, leaving }] }]
//   core.drive()     { size, used, free }   what you can store with friends, every file saved twice
//   core.files()     [{ name, size, with: [friend ids], here, original, stuck }]
//   core.sending()   null or { name, size, copy: 1 or 2, sent, part: 0 to 1, to: friend id, both: [ids], paused, waiting }
//   core.old()       { files: [{ name, path, kind, size, last, leave }], size, days, auto }   not touched in a while
//   core.line()      [{ name, size }]  waiting to be sent
//   core.request()   null or { code, size, disk }     core.codes()  [{ code, size, left }]     core.alerts()
//   core.real        true with real friends over the internet. Then the buttons answer later, so wait for them.
//   core.on(what, fn)  hears what happens. "change" fires after everything, so redraw the words there.
const core = (() => {
  "use strict";
  const STEP = 5, MOST = 200; // GB
  const COLORS = ["lilac", "lime", "sky", "teal", "pink", "yellow"]; // orange is you, red means almost full
  const LIVE = SAMPLE.live, UNIT = LIVE?.unit ?? "GB", LESS = UNIT === "GB" ? "MB" : "KB";
  let data = structuredClone(SAMPLE), used = new Set();
  const ears = {};
  const on = (what, fn) => { (ears[what] ??= new Set()).add(fn); return () => ears[what].delete(fn); };
  const tell = (what, about = {}) => { for (const fn of ears[what] ?? []) fn(about); if (what !== "progress" && what !== "change") for (const fn of ears.change ?? []) fn({ what, ...about }); };

  const gb = (n) => (n > 0 && n < 0.95 ? `${Math.max(1, Math.round(n * 1000))} ${LESS}` : `${Math.round(n).toLocaleString()} ${UNIT}`);
  const sum = (list, get) => list.reduce((all, one) => all + get(one), 0);
  const names = (list, type = "conjunction") => new Intl.ListFormat("en", { type }).format(list);
  const friend = (id) => data.friends.find((f) => f.id === id);
  const file = (name) => data.files.find((f) => f.name === name);
  const usedOn = (f) => sum(data.files.filter((one) => one.with.includes(f.id)), (one) => one.size);
  function newCode() {
    const letters = "ABCDEFGHJKLMNPQRTUVWXYZ2346789", pick = crypto.getRandomValues(new Uint8Array(12));
    const text = [...pick].map((n) => letters[n % letters.length]).join("");
    return text.match(/.{4}/g).join("-");
  }

  /* ---- what things look like right now */

  function disk(one, i) {
    const shares = i === data.disk, friends = shares ? sum(data.friends, (f) => f.gets) : 0, codes = shares ? sum(data.codes, (c) => c.size) : 0;
    const left = one.size - one.own - friends - codes, keep = one.size * 0.1; // a tenth always stays free for you
    const old = i === 0 ? sum(data.old.files, (f) => f.size) : 0;
    return { name: one.name, size: one.size, own: one.own, old, friends, codes, left, keep, full: left < keep, spare: Math.max(0, Math.floor((left - keep) / STEP) * STEP), sharing: shares };
  }
  const computer = () => ({ name: data.device, disks: data.disks.map(disk) });
  const giving = () => disk(data.disks[data.disk], data.disk);
  const look = (f) => ({ ...f, color: data.groups.find((g) => g.id === f.group)?.color, used: usedOn(f), free: f.gives - usedOn(f), files: data.files.filter((one) => one.with.includes(f.id)).map((one) => one.name) });
  const friends = () => data.friends.map(look);
  const groups = () => data.groups.map((g) => ({ ...g, friends: friends().filter((f) => f.group === g.id) }));
  function drive() {
    const gives = data.friends.map((f) => f.gives), given = sum(gives, (n) => n), twice = gives.filter(Boolean).length > 1;
    const size = twice ? Math.min(given / 2, given - Math.max(...gives)) : given, full = sum(data.files, (one) => one.size);
    return { size, used: full, free: size - full };
  }
  const files = () => data.files.map((one) => ({ ...one, stuck: !one.here && !one.original && one.with.every((id) => !friend(id).on) }));

  /* ---- sending a file: one copy to one friend, then another copy to a second friend */

  let timer = 0;
  const sending = () => data.sending && { name: data.sending.name, size: data.sending.size, copy: data.sending.copy, sent: data.sending.sent, part: data.sending.sent / data.sending.size, to: data.sending.both[data.sending.copy - 1], both: data.sending.both, out: Boolean(data.sending.out), paused: Boolean(data.sending.paused), waiting: !friend(data.sending.both[data.sending.copy - 1]).on };
  const takers = (size) => friends().filter((f) => f.on && !f.leaving && f.free >= size).sort((a, b) => b.free - a.free).slice(0, 2).map((f) => f.id);
  function run() {
    clearInterval(timer);
    let last = performance.now();
    timer = setInterval(() => {
      const s = data.sending, now = performance.now(), passed = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (!s) return clearInterval(timer);
      if (s.paused || !friend(s.both[s.copy - 1]).on) return; // picks up again when their PC is back on
      s.sent = Math.min(s.size, s.sent + (s.size / 3.2) * passed); // about three seconds a copy, so you can watch it
      tell("progress", sending());
      if (s.sent < s.size) return;
      if (s.copy === 1) { tell("copied", { name: s.name, to: s.both[0], copy: 1 }); s.copy = 2; s.sent = 0; return; }
      const done = { name: s.name, size: s.size, with: s.both, here: false, original: !s.out };
      data.files.push(done);
      data.sending = null;
      clearInterval(timer);
      tell("copied", { name: done.name, to: done.with[1], copy: 2 });
      alert(`${done.name} is saved with 2 friends`);
      if (s.out) { data.disks[0].own -= s.size; tell("gone", { name: s.name, size: s.size }); }
      next();
      tell("sent", { ...done, out: s.out });
    }, 50);
  }
  function next() {
    const job = !data.sending && data.line.shift();
    if (!job) return;
    const both = takers(job.size);
    if (both.length < 2) { tell("kept", { name: job.name, why: "Two friends need to be on, with enough room" }); return next(); }
    data.sending = { ...job, sent: 0, copy: 1, both };
    tell("send", sending());
    run();
  }
  function send(name, size, out = false) { // out: the original goes away once both copies are checked
    if (file(name) || [data.sending, ...data.line].some((job) => job?.name === name)) return { no: `${name} is already in your drive` };
    data.line.push({ name, size, out });
    next();
    return { ok: true };
  }
  const addFile = (f) => (LIVE ? fetch(`/api/add?name=${encodeURIComponent(f.name)}`, { method: "POST", body: f }).then((r) => r.json(), () => ({ no: "Storage Share isn't running" })) : send(f.name, f.size / 1e9)); // the plain page only looks at the name and size
  const pause = () => { const s = data.sending; if (s) { s.paused = !s.paused; tell("pause", sending()); } };

  /* ---- old files: what you haven't touched in a while and nothing needs */

  const old = () => ({ files: data.old.files.map((f) => ({ ...f, path: f.path ?? f.name })), size: sum(data.old.files, (f) => f.size), days: data.old.days, auto: data.old.auto });
  function moveOut(paths, auto) {
    const going = old().files.filter((f) => paths.includes(f.path));
    data.old.files = data.old.files.filter((f) => !paths.includes(f.path ?? f.name));
    data.old.auto = auto;
    for (const f of going) send(f.name, f.size, true);
    tell("move");
  }
  function setOld(how) { Object.assign(data.old, how); tell("old"); }

  /* ---- everything else you can do. Each returns { no: "why" } when it can't. */

  const alert = (text, more = "") => data.alerts.unshift({ text, more, time: new Date().toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" }), isNew: true });
  function turn(id, isOn) {
    const f = friend(id);
    if (!f || f.on === isOn) return { no: "Nothing to change" };
    f.on = isOn;
    alert(isOn ? `${f.name}'s PC is back on` : `${f.name}'s PC shut off`, isOn ? "" : "Your other friends have copies of most files.");
    tell(isOn ? "on" : "off", { id, name: f.name });
    return { ok: true };
  }
  function give(id, wanted) { // how much of your drive one friend can use
    const f = friend(id), least = Math.ceil(f.using / STEP) * STEP, most = Math.max(least, Math.min(MOST, f.gets + giving().spare));
    const size = Math.min(Math.max(Math.round(wanted / STEP) * STEP, least), most), why = wanted < least ? `${f.name} is using ${gb(f.using)}. Take the space back to go lower.` : wanted > most ? `That's all you can spare. ${gb(giving().keep)} always stays free for you.` : "";
    f.gets = size;
    tell("give", { id, size, why });
    return { size, why };
  }
  function takeBack(id) { const f = friend(id); if (f.using) f.leaving = true; else f.gets = 0; tell("takeback", { id, leaving: Boolean(f.leaving) }); }
  function ask(size, which = data.disks.findIndex((d, i) => disk(d, i).full)) { data.request = { code: newCode(), size, disk: Math.max(0, which) }; tell("request", { ...data.request }); return { ...data.request }; }
  function cancelRequest() { data.request = null; tell("request-cancel"); }
  function gift(id, size) { // a friend gives you space
    friend(id).gives += size;
    alert(`${friend(id).name} gave you ${gb(size)}`);
    tell("gift", { id, name: friend(id).name, size });
  }
  function giveCode(size) { const c = { code: newCode(), size: Math.min(size, giving().spare), left: "24 hours left" }; if (c.size < 10) return { no: "You don't have any space to spare" }; data.codes.push(c); tell("code", { ...c }); return { ...c }; }
  function cancelCode(code) { const c = data.codes.find((one) => one.code === code); data.codes = data.codes.filter((one) => one !== c); tell("code-cancel", { ...c }); return () => { data.codes.push(c); tell("code", { ...c }); }; } // returns an undo
  function redeem(typed) {
    const text = typed.toUpperCase().replace(/[^A-Z0-9]/g, ""), code = text.match(/.{1,4}/g)?.join("-"), found = SAMPLE_CODES[code];
    if (text.length !== 12) return { no: "Codes have 12 letters and numbers. Check that you have all of it." };
    if (!found) return { no: "That code doesn't work. Check it with your friend." };
    if (used.has(code)) return { no: "That code was already used. Each one works once." };
    const f = friend(found.friend);
    if (found.gives) { used.add(code); gift(f.id, found.gives); return { ok: `${f.name} gave you ${gb(found.gives)}` }; }
    if (giving().spare < 10) return { no: `${f.name} is asking for space, but you don't have any to spare` };
    const size = Math.min(found.asks, giving().spare);
    used.add(code); f.gets += size; tell("give", { id: f.id, size: f.gets, why: "" });
    return { ok: `You gave ${f.name} ${gb(size)}` };
  }
  function keep(name, here) { const one = file(name); one.here = here; tell(here ? "keep" : "free-up", { name, size: one.size }); }
  function open(name) { const one = files().find((f) => f.name === name); if (one.stuck) return { no: `Can't open until ${names(one.with.map((id) => friend(id).name), "disjunction")} is back on` }; tell("open", { ...one, from: one.here || one.original ? null : one.with.find((id) => friend(id).on) }); return { ok: true }; }
  function deleteOriginal(name) { file(name).original = false; data.disks[0].own -= file(name).size; tell("delete-original", { name, size: file(name).size }); }
  function createGroup(name, color = COLORS.find((c) => !data.groups.some((g) => g.color === c)) ?? COLORS[0]) { const g = { id: newCode(), name, color }; data.groups.push(g); tell("group", { ...g }); return g; }
  function recolor(id, color) { data.groups.find((g) => g.id === id).color = color; tell("recolor", { id, color }); }
  function shareFrom(which) { const one = data.disks[which], needed = giving().friends + giving().codes; if (which !== data.disk && one.size * 0.9 - one.own < Math.max(10, needed)) return { no: `${one.name} is too full` }; data.disk = which; tell("share-from", { disk: which }); return { ok: true }; }
  function readAlerts() { for (const a of data.alerts) a.isNew = false; tell("read"); }

  if (new URLSearchParams(location.search).has("empty")) Object.assign(data, { groups: [], friends: [], files: [], sending: null, codes: [], alerts: [] }); // how it looks on day one: add ?empty to the address
  if (data.sending) { data.sending.both = ["sam", "dad"]; if (!LIVE) addEventListener("load", () => setTimeout(run, 2500)); } // the file that was already on its way

  /* ---- when the engine is running, it does the real work */

  const please = (what, about) => fetch("/api/do", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ what, ...about }) }).then((r) => r.json(), () => ({ no: "Storage Share isn't running" }));
  const pulling = new Set(); // friends whose juice you're moving right now, so an update doesn't yank it back
  function take(state) {
    if (state.disk0) { data.disks = [{ name: "Practice drive", size: state.disk0.size, own: state.disk0.size - state.disk0.left }, ...data.disks.slice(1)]; data.device = state.device; }
    if (state.on) for (const f of data.friends) f.on = state.on[f.id] ?? f.on;
    if (state.friends) { const pulled = new Map([...pulling].map((id) => [id, friend(id)?.gets])); for (const key of ["device", "me", "groups", "friends", "disks", "disk", "codes", "request"]) data[key] = state[key]; for (const [id, gets] of pulled) if (friend(id)) friend(id).gets = gets; }
    for (const key of ["files", "line", "old", "alerts", "sending"]) if (key in state) data[key] = state[key];
  }
  if (LIVE) {
    take(LIVE);
    const live = new EventSource("/api/live");
    live.onmessage = (e) => { const { what, about, state } = JSON.parse(e.data); if (what === "reload") return location.reload(); take(state); if (what === "progress") { if (data.sending) tell("progress", sending()); } else tell(what, about); };
  }
  const real = LIVE && {
    live: true, practice: LIVE.practice, code: LIVE.code, hasDrive: LIVE.drive,
    pause: () => please("pause"), turn: (id, on) => please("turn", { id, on }), open: (name) => please("open", { name }), keep: (name, here) => please("keep", { name, here }), deleteOriginal: (name) => please("letgo", { name }),
    moveOut: (paths, auto) => please("move", { paths, auto, leave: data.old.files.map((f) => f.path).filter((p) => !paths.includes(p)) }), setOld: (how) => please("old", how), readAlerts() { readAlerts(); please("read"); }, showDrive: () => please("drive"), restart: () => please("restart"),
  };

  // The real app, with real friends over the internet. Practice keeps the made-up friends.
  let settle = 0;
  const far = LIVE?.friends && {
    real: true, test: LIVE.test, me: () => data.me,
    give(id, wanted) { const r = give(id, wanted); pulling.add(id); clearTimeout(settle); settle = setTimeout(() => { const all = [...pulling]; Promise.all(all.map((one) => please("give", { id: one, size: friend(one)?.gets ?? 0 }))).then(() => { for (const one of all) pulling.delete(one); }); }, 300); return r; },
    takeBack: (id) => please("back", { id }), ask: (size) => please("code", { kind: "ask", size }), giveCode: (size) => please("code", { kind: "give", size }),
    cancelRequest: () => please("uncode", { code: data.request?.code }), cancelCode(code) { please("uncode", { code }); return () => please("recode", { code }); }, redeem: (code) => please("redeem", { code }),
    createGroup: (name, color) => please("group", { name, color }), recolor: (id, color) => please("recolor", { id, color }), into: (id, group) => please("into", { id, group }), rename: (name) => please("rename", { name }), shareFrom: (which) => please("disk", { which }),
  };

  return { computer, groups, friends, friend: (id) => friends().find((f) => f.id === id), drive, files, sending, giving,
    request: () => data.request && { ...data.request }, codes: () => data.codes.map((c) => ({ ...c })), alerts: () => data.alerts.map((a) => ({ ...a })),
    old, line: () => data.line.map((job) => ({ ...job })), moveOut, setOld, addFile, UNIT,
    on, send, pause, turn, give, takeBack, ask, cancelRequest, giveCode, cancelCode, redeem, keep, open, deleteOriginal, createGroup, recolor, shareFrom, readAlerts, newCode, gb, names, COLORS, STEP, MOST, ...real, ...far };
})();
window.core = core; // so tests can reach it
