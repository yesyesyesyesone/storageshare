// Your friends, groups and codes. Each computer decides how much it gives and tells the other one, so the two always agree.
//
//   friends  [{ id, name, pc, group, gives, gets, leaving, folder }]   sizes in bytes. gives: what they let you use. gets: what you let them use.
//   codes    [{ code, kind: "give" or "ask", size, until, by, got }]   by: who used it
//
// Tells: change, friend(friend), gift({ friend, size }), on(friend), off(friend), leave(friend)
import { EventEmitter } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdir, open, readFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { Friend, Store } from "./friend.mjs";
import { Link, newCode, tidyCode } from "./link.mjs";

const DAY = 86400000, LEAST = 10e9, COLORS = ["lilac", "lime", "sky", "teal", "pink", "yellow"];
const words = (text, or) => (typeof text === "string" && text.trim() ? text.replace(/[\p{C}]/gu, "").trim().slice(0, 40) : or);
const bytes = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
async function put(path, data) { const file = await open(`${path}.new`, "w", 0o600); try { await file.writeFile(data); await file.sync(); } finally { await file.close(); } await rename(`${path}.new`, path); }

// A friend on another computer. The vault uses it the same way as a practice one.
class Far extends Friend {
  get on() { return this.link.isOn(this.id); }
  set on(_) {} // the connection knows
  async send(method, path, body) { const r = await this.link.ask(this.id, { what: "store", method, path }, body); return r && { status: r.about.status, body: r.body }; }
}

export class People extends EventEmitter {
  // spare(): how many bytes you can still give away. folder(id): where a friend's pieces go.
  static async open({ home, name, pc, spare, folder, pretend = false }) {
    const p = Object.assign(new People(), { home, spare, folder, pretend, name, pc, friends: [], groups: [], codes: [], stores: new Map(), far: new Map(), writing: Promise.resolve() });
    await mkdir(home, { recursive: true, mode: 0o700 });
    const secret = await readFile(join(home, "id")).catch(() => null) ?? randomBytes(32);
    await put(join(home, "id"), secret);
    Object.assign(p, JSON.parse(await readFile(join(home, "people.json"), "utf8").catch(() => "{}")));
    p.pc = pc;
    p.link = await Link.start({ secret, friend: (id) => Boolean(p.find(id)), answer: (id, about, body) => p.answer(id, about, body) });
    p.id = p.link.id;
    p.link.on("on", (id) => { const f = p.find(id); if (f) { p.hello(f); p.emit("on", f); p.emit("change"); } });
    p.link.on("off", (id) => { const f = p.find(id); if (f) { p.emit("off", f); p.emit("change"); } });
    for (const f of p.friends) await p.ready(f);
    p.codes = p.codes.filter((c) => c.until > Date.now() && !c.by);
    for (const c of p.codes) p.wait(c);
    p.clock = setInterval(() => p.expire(), 60000);
    return p;
  }
  find = (id) => this.friends.find((f) => f.id === id);
  using = (id) => this.stores.get(id)?.used ?? 0;
  isOn = (id) => this.link.isOn(id);
  save() { const { name, friends, groups, codes } = this, text = JSON.stringify({ name, friends, groups, codes }); return (this.writing = this.writing.catch(() => {}).then(() => put(join(this.home, "people.json"), text))); }
  async changed() { await this.save(); this.emit("change"); }
  async ready(f) {
    this.stores.set(f.id, await Store.open({ folder: f.folder, limit: f.leaving ? 0 : f.gets }));
    this.far.set(f.id, new Far({ id: f.id, name: f.name, pretend: Boolean(f.pretend), link: this.link }));
    this.link.keep(f.id);
  }

  /* ---- telling each other how much space there is */

  about = (f) => ({ what: "hello", name: this.name, pc: this.pc, gives: f.leaving ? 0 : f.gets, leaving: Boolean(f.leaving), pretend: this.pretend });
  async hello(f) { const r = await this.link.ask(f.id, this.about(f)); if (r?.about.what === "hello") await this.heard(f, r.about); }
  async heard(f, about) {
    const gives = bytes(about.gives), more = gives - f.gives, now = { name: words(about.name, f.name), pc: words(about.pc, "Their PC"), gives, left: Boolean(about.leaving), pretend: Boolean(f.pretend || about.pretend) };
    if (f.name === now.name && f.pc === now.pc && f.gives === now.gives && Boolean(f.left) === now.left && Boolean(f.pretend) === now.pretend) return;
    Object.assign(f, now);
    Object.assign(this.far.get(f.id), { name: f.name, pretend: f.pretend });
    await this.changed();
    if (more > 0) this.emit("gift", { friend: f, size: more });
    if (f.left) this.emit("leave", f);
  }
  async answer(id, about, body) {
    const f = this.find(id);
    if (!f) return { about: { status: 403 } };
    if (about.what === "hello") { await this.heard(f, about); return { about: this.about(f) }; }
    if (about.what !== "store") return { about: { status: 404 } };
    const store = this.stores.get(id), before = store.used, r = await store.handle(String(about.method), String(about.path), body);
    if (store.used !== before) { clearTimeout(this.soon); this.soon = setTimeout(() => this.emptied(), 400); }
    return { about: { status: r.status }, body: r.body };
  }
  async emptied() { // a friend you took your space back from has moved everything out
    for (const f of this.friends) if (f.leaving && !this.using(f.id)) { Object.assign(f, { leaving: false, gets: 0 }); this.hello(f); }
    await this.changed();
  }

  /* ---- giving space, and taking it back */

  async give(id, size) {
    const f = this.find(id);
    if (!f || f.leaving) return { no: "That friend isn't here anymore" };
    f.gets = Math.round(Math.min(Math.max(bytes(size), this.using(id)), f.gets + Math.max(0, await this.spare())));
    this.stores.get(id).limit = f.gets;
    await this.changed();
    this.hello(f);
    return {};
  }
  async takeBack(id) {
    const f = this.find(id);
    if (!f) return;
    if (this.using(id)) f.leaving = true; else f.gets = 0;
    this.stores.get(id).limit = 0;
    await this.changed();
    this.hello(f);
  }

  /* ---- groups */

  async group(name, color) { const g = { id: randomBytes(6).toString("hex"), name: words(name, "Friends"), color: COLORS.includes(color) ? color : COLORS.find((c) => !this.groups.some((x) => x.color === c)) ?? COLORS[0] }; this.groups.push(g); await this.changed(); return g; }
  async recolor(id, color) { const g = this.groups.find((x) => x.id === id); if (g && COLORS.includes(color)) { g.color = color; await this.changed(); } }
  async move(id, group) { const f = this.find(id); if (f && this.groups.some((g) => g.id === group)) { f.group = group; await this.changed(); } }
  async rename(name) { this.name = words(name, this.name); await this.changed(); for (const f of this.friends) this.hello(f); }

  /* ---- codes: one friend makes one, the other types it in, and the two computers know each other from then on */

  async code(kind, size) {
    if (this.codes.filter((c) => !c.by).length >= 8) return { no: "You have 8 codes waiting already. Cancel one first." };
    if (kind === "give") { size = Math.min(bytes(size), await this.spare()); if (size < LEAST) return { no: "You don't have any space to spare" }; }
    const c = { code: newCode(), kind, size, until: Date.now() + DAY };
    this.codes.push(c);
    await this.changed();
    this.wait(c);
    return c;
  }
  wait = (c) => this.link.host(c.code, (id, about) => this.joined(c, id, about)).catch((fail) => console.error("code:", fail.message));
  async uncode(code) { const c = this.codes.find((x) => x.code === code && !x.by); if (!c) return; this.codes = this.codes.filter((x) => x !== c); this.last = c; await this.changed(); await this.link.unhost(code); }
  async recode(code) { const c = this.last; if (c?.code !== code || c.until < Date.now()) return { no: "That code is gone" }; this.last = null; this.codes.push(c); await this.changed(); this.wait(c); return {}; }
  async expire() { const old = this.codes.filter((c) => c.until < Date.now()); if (!old.length) return; this.codes = this.codes.filter((c) => !old.includes(c)); await this.changed(); for (const c of old) this.link.unhost(c.code); }

  async meet(id, about, group) {
    let f = this.find(id);
    if (f) return f;
    let g = this.groups.find((x) => x.name === group?.name) ?? (group ? null : this.groups[0]);
    g ??= await this.group(group?.name, group?.color);
    f = { id, name: words(about.name, "Friend"), pc: words(about.pc, "Their PC"), group: g.id, gives: 0, gets: 0, pretend: Boolean(about.pretend), folder: await this.folder(id) };
    this.friends.push(f);
    await this.ready(f);
    this.emit("friend", f);
    return f;
  }
  // Someone came with one of your codes.
  async joined(c, id, about) {
    if (!this.codes.includes(c) || c.until < Date.now()) return { no: "That code ran out. Ask for a new one." };
    if (c.by && c.by !== id) return { no: "That code was already used. Each one works once." };
    if (!c.by) {
      const size = c.kind === "ask" ? Math.min(c.size, bytes(about.spare)) : c.size;
      if (size < LEAST) return { no: `${this.name} is asking for space, but you don't have any to spare` };
      Object.assign(c, { by: id, got: size }); // before anything slow, so two people can't both use it
      const f = await this.meet(id, about, null);
      if (c.kind === "give") { f.gets += size; f.leaving = false; this.stores.get(id).limit = f.gets; } else f.gives += size;
      await this.changed();
      if (c.kind === "ask") this.emit("gift", { friend: f, size });
      setTimeout(() => { this.codes = this.codes.filter((x) => x !== c); this.save(); this.link.unhost(c.code); }, 60000).unref(); // stays a minute in case they didn't hear the answer
    }
    const f = this.find(id), g = this.groups.find((x) => x.id === f.group);
    return { ok: true, id: this.id, name: this.name, pc: this.pc, pretend: this.pretend, kind: c.kind, size: c.got, group: g && { name: g.name, color: g.color } };
  }
  // You typed in a friend's code. → { no } or { friend, kind, size }
  async redeem(typed) {
    const code = tidyCode(typed);
    if (!code) return { no: "Codes have 12 letters and numbers. Check that you have all of it." };
    if (this.codes.some((c) => c.code === code)) return { no: "That's your own code. Send it to a friend." };
    const r = await this.link.join(code, { name: this.name, pc: this.pc, pretend: this.pretend, spare: Math.max(0, Math.floor(await this.spare())) });
    if (!r) return { no: "Can't find that code. Check it, and make sure your friend has Storage Share open." };
    if (r.no) return { no: String(r.no).slice(0, 140) };
    if (!/^[0-9a-f]{64}$/.test(r.id) || r.id === this.id) return { no: "That code doesn't work" };
    const f = await this.meet(r.id, r, r.group && { name: words(r.group.name, "Friends"), color: r.group.color }), size = bytes(r.size);
    if (r.kind === "ask") { f.gets += Math.min(size, Math.max(0, await this.spare())); f.leaving = false; this.stores.get(f.id).limit = f.gets; } else f.gives += size;
    await this.changed();
    if (this.isOn(f.id)) this.hello(f);
    return { friend: f, kind: r.kind, size };
  }
  async close() { clearInterval(this.clock); await this.save(); await this.link.close(); }
}
