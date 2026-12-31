// Serves the screen in ui/ and does what its buttons ask for. Only this computer can reach it.
import http from "node:http";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, normalize, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { agentFolders, check } from "./check.mjs";
import { show, tree } from "./drive.mjs";

const UI = join(dirname(fileURLToPath(import.meta.url)), "..", "ui");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
const clock = () => new Date().toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });

// world: { vault, friends, roots, root, drive, unit, settings, saveSettings(), left(), look, turn(), ... }. restart() makes a new one.
export async function startApp({ port, world, restart }) {
  let old = [], alerts = [], looking = null, again = false, sent = Promise.resolve();
  const screens = new Set();
  const size = (bytes) => bytes / world.unit.bytes;
  const sending = () => { const now = world.vault.now; return now?.both ? { name: now.name, size: size(now.size), sent: size(now.sent), copy: now.copy, both: now.both, out: now.out, paused: world.vault.paused } : null; };
  const state = async () => { const left = await (world.people ? world.drives() : world.left()); return { // everything after this line is read at the same moment
    ...(typeof world.look === "function" ? world.look() : world.look), unit: world.unit.name, drive: Boolean(world.drive), code: world.vault.code, sending: sending(), alerts,
    ...(!world.people && { disk0: { size: size(world.size), left: size(left) }, on: Object.fromEntries(world.friends.map((f) => [f.id, f.on])) }),
    line: [world.vault.now?.both ? null : world.vault.now, ...world.vault.line].filter(Boolean).map((job) => ({ name: job.name, size: size(job.size ?? 0), out: job.out })),
    files: world.vault.files.map((f) => ({ name: f.name, size: size(f.size), with: f.with, here: f.here && Boolean(f.keep), original: f.here && !f.keep })),
    ...(world.people && people(left)),
    old: { files: old.map((f) => ({ ...f, size: size(f.size), leave: world.settings.leave.includes(f.path) })), days: world.settings.days, auto: world.settings.auto },
  }; };
  const tell = (what, about = {}) => (sent = sent.then(async () => { // one at a time, so an older one never lands on top of a newer one
    if (!screens.size) return;
    const text = `data: ${JSON.stringify({ what, about, state: what === "progress" ? { sending: sending() } : await state() })}\n\n`;
    for (const r of screens) r.write(text);
  }).catch(console.error));
  // The real app: your friends, groups, codes and drives. In practice they come from ui/sample.js.
  function people(left) {
    const p = world.people, open = p.codes.filter((c) => !c.by), asked = open.find((c) => c.kind === "ask"), hours = (c) => { const h = Math.ceil((c.until - Date.now()) / 3600000); return h > 1 ? `${h} hours left` : "Less than an hour left"; };
    return {
      device: p.pc, me: p.name, groups: p.groups, disks: left.map((d) => ({ name: d.name, size: size(d.size), own: size(d.size - d.free - d.using) })), disk: left.findIndex((d) => d.sharing),
      friends: p.friends.map((f) => ({ id: f.id, name: f.name, pc: f.pc, group: f.group, on: p.isOn(f.id), how: p.link.how(f.id), gives: size(f.gives), gets: size(f.gets), using: size(p.using(f.id)), leaving: Boolean(f.leaving) })),
      codes: open.filter((c) => c.kind === "give").map((c) => ({ code: c.code, size: size(c.size), left: hours(c) })), request: asked ? { code: asked.code, size: size(asked.size), disk: 0 } : null,
    };
  }
  const alert = (text, more = "") => { alerts.unshift({ text, more, time: clock(), isNew: true }); alerts.length = Math.min(alerts.length, 30); };

  // Looks for old files again. Never picks one that's already on its way out. Asked while it's still looking, it starts over.
  const look = () => (looking ? (again = true, looking) : (looking = (async () => {
    let found;
    do { again = false; found = await check({ roots: world.roots, days: world.settings.days, min: world.min, dates: world.dates, leave: await agentFolders(world.root) }); } while (again);
    const busy = new Set([world.vault.now, ...world.vault.line, ...world.vault.files.filter((f) => f.here && f.keep)].map((f) => f?.path));
    old = found.old.filter((f) => !busy.has(f.path));
    if (world.settings.auto) moveOut(old.filter((f) => !world.settings.leave.includes(f.path)).map((f) => f.path));
    await tell("change");
  })().finally(() => { looking = null; })));
  async function moveOut(paths) {
    const picked = old.filter((f) => paths.includes(f.path)); // only files the checker found, whatever gets asked for
    old = old.filter((f) => !picked.includes(f));
    const saved = picked.filter((p) => world.vault.files.some((f) => f.path === p.path && f.here)), fresh = picked.filter((p) => !saved.includes(p));
    for (const p of saved) await letGo(world.vault.files.find((f) => f.path === p.path && f.here).name);
    if (fresh.length) { const all = world.vault.add(fresh.map((f) => f.path), { out: true }); for (const job of world.vault.line) job.size ??= fresh.find((f) => f.path === job.path)?.size; all.then(look); }
  }
  const letGo = (name) => world.vault.letGo(name);

  function listen(vault) {
    vault.on("progress", () => tell("progress"));
    vault.on("change", () => tell("change"));
    vault.on("saved", (f) => { alert(`${f.name} is saved with 2 friends`); });
    vault.on("gone", (f) => tell("gone", { name: f.name, size: size(f.size) }));
    vault.on("kept", ({ name, why }) => { alert(`${name} stayed on this computer`, `${why}.`); tell("kept", { name, why }); });
  }
  listen(world.vault);

  // Real friends come and go by themselves.
  function hear(p) {
    const gone = new Map(); // their internet can blink, so it only counts after a few seconds
    p.on("change", () => tell("change"));
    p.on("friend", (f) => { alert(`${f.name} is connected`, f.pc); tell("friend", { name: f.name }); });
    p.on("gift", ({ friend, size: more }) => { alert(`${friend.name} gave you ${words(more)}`); tell("gift", { id: friend.id, name: friend.name, size: size(more) }); });
    p.on("off", (f) => { clearTimeout(gone.get(f.id)); gone.set(f.id, setTimeout(() => { if (p.isOn(f.id)) return gone.delete(f.id); gone.set(f.id, null); const mine = world.vault.files.some((x) => x.with.includes(f.id)); alert(`${f.name}'s PC shut off`, mine ? "Your files still open. Someone else has a copy of each one." : ""); tell("off", { id: f.id, name: f.name }); }, 6000)); });
    p.on("on", (f) => { const was = gone.get(f.id); clearTimeout(was); if (was === null) { alert(`${f.name}'s PC is back on`); tell("on", { id: f.id, name: f.name }); } gone.delete(f.id); moveAway(); });
    p.on("leave", moveAway);
  }
  const words = (n) => `${Math.max(1, Math.round(size(n))).toLocaleString()} ${world.unit.name}`;
  const told = new Set();
  async function moveAway() { // a friend wants their space back
    for (const f of world.people.friends.filter((x) => x.left && world.vault.files.some((file) => file.with.includes(x.id)))) {
      const stuck = await world.vault.leave(f.id);
      if (!stuck) { told.delete(f.id); alert(`Your files moved out of ${f.name}'s PC`); tell("change"); }
      else if (!told.has(f.id)) { told.add(f.id); alert(`${f.name} wants their space back`, `${stuck} ${stuck === 1 ? "file needs" : "files need"} room with another friend first.`); tell("change"); }
    }
  }
  if (world.people) { hear(world.people); setInterval(moveAway, 60000); }

  const actions = {
    move: async ({ paths = [], leave = [], auto }) => { const known = new Set(old.map((f) => f.path)); world.settings.leave = [...world.settings.leave.filter((p) => !known.has(p)), ...leave.filter((p) => known.has(p))]; if (typeof auto === "boolean") world.settings.auto = auto; await world.saveSettings(); await moveOut(paths); },
    old: async ({ days, auto }) => { if ([90, 180, 365].includes(days)) world.settings.days = days; if (typeof auto === "boolean") world.settings.auto = auto; await world.saveSettings(); await look(); },
    pause: () => world.vault.pause(),
    letgo: ({ name }) => { const f = world.vault.find(name); if (f) f.keep = false; return letGo(name); },
    keep: async ({ name, here }) => { const f = world.vault.find(name); if (!f) return { no: "It's not saved" }; f.keep = here; const done = here ? await world.vault.bringBack(name) : await letGo(name); if (done.no) f.keep = !here; await world.vault.write(); await tell("change"); return done; },
    open: async ({ name }) => { const f = world.vault.find(name); if (!f) return { no: "It's not saved" }; if (f.here) { await show(f.path); return {}; } if (!f.with.some((id) => world.friends.find((x) => x.id === id)?.on)) return { no: `Can't open it until ${f.with.map((id) => world.friends.find((x) => x.id === id).name).join(" or ")} is back on` }; const [path] = [...tree(world.vault.files, world.root, world.inbox)].find(([, one]) => one.file === f); if (!world.drive) return { no: "The drive isn't showing" }; await show(join(world.drive, ...path.split("/"))); return {}; },
    drive: async () => { if (!world.drive) return { no: "The drive isn't showing" }; await show(world.drive); },
    turn: async ({ id, on }) => { const f = world.friends.find((x) => x.id === id); if (!f || f.on === on) return; await world.turn(id, on); alert(on ? `${f.name}'s PC is back on` : `${f.name}'s PC shut off`, on ? "" : "Your files still open. Someone else has a copy of each one."); await tell(on ? "on" : "off", { id, name: f.name }); },
    ...(world.quit && { quit: () => { setTimeout(world.quit, 100); } }),
    // These need real friends.
    ...(world.people && {
      give: ({ id, size: n }) => world.people.give(id, Number(n) * world.unit.bytes),
      back: ({ id }) => world.people.takeBack(id),
      code: async ({ kind, size: n }) => { const c = await world.people.code(kind === "ask" ? "ask" : "give", Number(n) * world.unit.bytes); return c.no ? c : { code: c.code, size: size(c.size) }; },
      uncode: ({ code }) => world.people.uncode(code),
      recode: ({ code }) => world.people.recode(code),
      redeem: async ({ code }) => { const r = await world.people.redeem(code); return r.no ? r : { ok: r.kind === "ask" ? `You gave ${r.friend.name} ${words(r.size)}` : `${r.friend.name} gave you ${words(r.size)}` }; },
      group: async ({ name, color }) => { await world.people.group(name, color); },
      recolor: ({ id, color }) => world.people.recolor(id, color),
      into: ({ id, group }) => world.people.move(id, group),
      rename: ({ name }) => world.people.rename(name),
      disk: async ({ which }) => { const r = await world.shareFrom(which); await tell("change"); return r; },
    }),
    read: () => { for (const a of alerts) a.isNew = false; },
    restart: async () => { world = await restart(); old = []; alerts = []; listen(world.vault); await look(); await tell("reload"); },
  };

  async function answer(q, r) {
    const url = new URL(q.url, "http://x"), say = (code, body, type = "application/json") => { r.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }); r.end(body); };
    // A website open in your browser can send requests here too, so only this page itself gets answers.
    if (!["127.0.0.1", "localhost"].includes((q.headers.host ?? "").replace(/:\d+$/, "")) || !["same-origin", "none", undefined].includes(q.headers["sec-fetch-site"]) || (q.headers.origin && q.headers.origin !== `http://${q.headers.host}`)) return say(403, "");
    if (url.pathname === "/api/live") { r.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" }); r.write(`data: ${JSON.stringify({ what: "change", about: {}, state: await state() })}\n\n`); screens.add(r); q.on("close", () => screens.delete(r)); return; }
    if (q.method === "POST" && url.pathname === "/api/add") { // a file dropped on the page: goes onto this computer first, then gets saved
      const name = basename(normalize(url.searchParams.get("name") ?? "")).replace(/[\\/:*?"<>|\0]/g, "_"), folder = world.inbox ?? join(world.root, "Dropped in");
      if (!name || name.startsWith(".")) return say(200, JSON.stringify({ no: "That file needs a name" }));
      if (Number(q.headers["content-length"]) > (world.people ? (await world.drives())[0].free : await world.left())) { q.resume(); return say(200, JSON.stringify({ no: "There isn't enough room on this computer" })); }
      await mkdir(folder, { recursive: true });
      const at = join(folder, name);
      if (await stat(at).catch(() => null) || world.vault.find(name)) { q.resume(); return say(200, JSON.stringify({ no: `${name} is already in your drive` })); }
      await pipeline(q, createWriteStream(at, { flags: "wx" }));
      world.vault.add([at]);
      return say(200, "{}");
    }
    if (q.method === "POST" && url.pathname === "/api/do") {
      if (!/^application\/json/.test(q.headers["content-type"] ?? "")) return say(415, "");
      let text = ""; for await (const part of q) { text += part; if (text.length > 1e6) return say(413, ""); }
      const { what, ...about } = JSON.parse(text);
      return Object.hasOwn(actions, what) ? say(200, JSON.stringify((await actions[what](about)) ?? {})) : say(404, "");
    }
    if (q.method !== "GET") return say(405, "");
    const path = normalize(join(UI, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname)));
    if (!path.startsWith(UI + sep)) return say(404, "");
    let body = await readFile(path).catch(() => null);
    if (!body) return say(404, "");
    if (path === join(UI, "sample.js")) body = `${body}\nSAMPLE.live = ${JSON.stringify(await state()).replace(/</g, "\\u003c")};`; // the real files take over from the made-up ones
    say(200, body, TYPES[extname(path)] ?? "application/octet-stream");
  }
  const server = http.createServer((q, r) => answer(q, r).catch((fail) => { console.error(fail); if (!r.headersSent) r.writeHead(500); r.end(); }));
  if (!world.people) await look();
  await new Promise((done, fail) => server.once("error", fail).listen(port, "127.0.0.1", done));
  if (world.people) look(); // your real drive takes a few seconds
  setInterval(look, 10 * 60000);
  return { port: server.address().port, look };
}
