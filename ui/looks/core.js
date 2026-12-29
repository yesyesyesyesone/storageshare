// The brain every look shares: who your friends are, what's stored where, and what each button does.
// It runs on the made-up friends in ../sample.js. Nothing here touches real files.
//
//   core.computer()  { name, disks: [{ name, size, own, friends, codes, left, full, spare, sharing }] }
//   core.groups()    [{ id, name, color, friends: [{ id, name, pc, on, gives, used, free, files, gets, using, leaving }] }]
//   core.drive()     { size, used, free }   what you can store with friends, every file saved twice
//   core.files()     [{ name, size, with: [friend ids], here, original, stuck }]
//   core.sending()   null or { name, size, copy: 1 or 2, sent, part: 0 to 1, to: friend id, both: [ids], paused }
//   core.request()   null or { code, size, disk }     core.codes()  [{ code, size, left }]     core.alerts()
//   core.on(what, fn)  hears what happens. "change" fires after everything, so redraw the words there.
const core = (() => {
  "use strict";
  const STEP = 5, MOST = 200; // GB
  const COLORS = ["orange", "green", "blue", "pink", "gold"];
  const MORE = [["Summer trip", 24], ["Old homework", 6], ["Game clips", 30], ["Music", 14], ["Wallpapers", 4], ["School photos", 18], ["Mod packs", 22]];
  let data = structuredClone(SAMPLE), used = new Set(), next = 0;
  const ears = {};
  const on = (what, fn) => { (ears[what] ??= new Set()).add(fn); return () => ears[what].delete(fn); };
  const tell = (what, about = {}) => { for (const fn of ears[what] ?? []) fn(about); if (what !== "progress" && what !== "change") for (const fn of ears.change ?? []) fn({ what, ...about }); };

  const gb = (n) => `${Math.round(n).toLocaleString()} GB`;
  const sum = (list, get) => list.reduce((all, one) => all + get(one), 0);
  const names = (list, type = "conjunction") => new Intl.ListFormat("en", { type }).format(list);
  const friend = (id) => data.friends.find((f) => f.id === id);
  const file = (name) => data.files.find((f) => f.name === name);
  const usedOn = (f) => sum(data.files.filter((one) => one.with.includes(f.id)), (one) => one.size);
  function newCode() {
    const letters = "ABCDEFGHJKLMNPQRTUVWXYZ2346789", pick = crypto.getRandomValues(new Uint8Array(8));
    const text = [...pick].map((n) => letters[n % letters.length]).join("");
    return `${text.slice(0, 4)}-${text.slice(4)}`;
  }

  /* ---- what things look like right now */

  function disk(one, i) {
    const shares = i === data.disk, friends = shares ? sum(data.friends, (f) => f.gets) : 0, codes = shares ? sum(data.codes, (c) => c.size) : 0;
    const left = one.size - one.own - friends - codes, keep = one.size * 0.1; // a tenth always stays free for you
    return { name: one.name, size: one.size, own: one.own, friends, codes, left, keep, full: left < keep, spare: Math.max(0, Math.floor((left - keep) / STEP) * STEP), sharing: shares };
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
  const sending = () => data.sending && { name: data.sending.name, size: data.sending.size, copy: data.sending.copy, sent: data.sending.sent, part: data.sending.sent / data.sending.size, to: data.sending.both[data.sending.copy - 1], both: data.sending.both, paused: Boolean(data.sending.paused) };
  const takers = (size) => friends().filter((f) => f.on && !f.leaving && f.free >= size).sort((a, b) => b.free - a.free).slice(0, 2).map((f) => f.id);
  function run() {
    clearInterval(timer);
    let last = performance.now();
    timer = setInterval(() => {
      const s = data.sending, now = performance.now(), passed = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (!s) return clearInterval(timer);
      if (s.paused) return;
      s.sent = Math.min(s.size, s.sent + (s.size / 3.2) * passed); // about three seconds a copy, so you can watch it
      tell("progress", sending());
      if (s.sent < s.size) return;
      if (s.copy === 1) { tell("copied", { name: s.name, to: s.both[0], copy: 1 }); s.copy = 2; s.sent = 0; return; }
      const done = { name: s.name, size: s.size, with: s.both, here: false, original: true };
      data.files.push(done);
      data.sending = null;
      clearInterval(timer);
      tell("copied", { name: done.name, to: done.with[1], copy: 2 });
      alert(`${done.name} is saved with 2 friends`);
      tell("sent", { ...done });
    }, 50);
  }
  function send(name, size) {
    if (data.sending) return { no: `${data.sending.name} is still sending` };
    if (!name) { [name, size] = MORE[next++ % MORE.length]; for (let n = 2, base = name; file(name); n++) name = `${base} ${n}`; }
    if (file(name)) return { no: `${name} is already in your drive` };
    const both = takers(size);
    if (both.length < 2) return { no: "Two friends need to be on, with enough room" };
    data.sending = { name, size, sent: 0, copy: 1, both };
    tell("send", sending());
    run();
    return { ok: true };
  }
  const pause = () => { const s = data.sending; if (s) { s.paused = !s.paused; tell("pause", sending()); } };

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
    const text = typed.toUpperCase().replace(/[^A-Z0-9]/g, ""), code = `${text.slice(0, 4)}-${text.slice(4)}`, found = SAMPLE_CODES[code];
    if (text.length !== 8) return { no: "Codes have 8 letters and numbers. Check that you have all of it." };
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
  function deleteOriginal(name) { file(name).original = false; tell("delete-original", { name, size: file(name).size }); }
  function createGroup(name, color = COLORS.find((c) => !data.groups.some((g) => g.color === c)) ?? COLORS[0]) { const g = { id: newCode(), name, color }; data.groups.push(g); tell("group", { ...g }); return g; }
  function recolor(id, color) { data.groups.find((g) => g.id === id).color = color; tell("recolor", { id, color }); }
  function shareFrom(which) { const one = data.disks[which], needed = giving().friends + giving().codes; if (which !== data.disk && one.size * 0.9 - one.own < Math.max(10, needed)) return { no: `${one.name} is too full` }; data.disk = which; tell("share-from", { disk: which }); return { ok: true }; }
  function readAlerts() { for (const a of data.alerts) a.isNew = false; tell("read"); }

  /* ---- the buttons on the page around it, for playing with the looks */

  const demo = {
    send: () => send(),
    power() { const off = data.friends.find((f) => !f.on), one = off ?? data.friends[1]; return turn(one.id, Boolean(off)); },
    ask: () => (data.request ? cancelRequest() : ask(100)),
    yes() { const size = data.request?.size ?? 50, who = data.friends.find((f) => f.on); data.request = null; gift(who.id, size); },
  };

  data.sending = { ...data.sending, both: ["sam", "dad"] };
  addEventListener("load", () => setTimeout(run, 1500)); // the file that was already on its way

  return { computer, groups, friends, friend: (id) => friends().find((f) => f.id === id), drive, files, sending, giving,
    request: () => data.request && { ...data.request }, codes: () => data.codes.map((c) => ({ ...c })), alerts: () => data.alerts.map((a) => ({ ...a })),
    on, send, pause, turn, give, takeBack, ask, cancelRequest, giveCode, cancelCode, redeem, keep, open, deleteOriginal, createGroup, recolor, shareFrom, readAlerts, newCode, gb, names, COLORS, STEP, MOST, demo };
})();
window.core = core;
