// Locks your files, saves two copies with two friends, and gets them back.
//
// The rules it never breaks:
//   1. An original is only deleted after both friends read their copy back and it matches, and only if it hasn't changed since.
//   2. The list of what's saved is on disk before anything gets deleted.
//   3. Friends only ever see locked pieces with names that say nothing. The key stays with you.
import { EventEmitter } from "node:events";
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes } from "node:crypto";
import { access, lstat, mkdir, open, readFile, rename, rm, unlink, utimes } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { execFile } from "node:child_process";
import { hash } from "./friend.mjs";
import { inUse } from "./check.mjs";

const nap = (ms) => new Promise((done) => setTimeout(done, ms));
const run = (command, args) => new Promise((done) => execFile(command, args, (fail, out) => done(fail ? "" : out)));
const there = (path) => access(path).then(() => true, () => false);
const same = (a, b) => a.size === b.size && a.mtimeMs === b.mtimeMs && a.ino === b.ino;
const QUARANTINE = "com.apple.quarantine"; // the mark that makes macOS check a downloaded app before it runs

/* ---- locking */

const keyFor = (master, id) => Buffer.from(hkdfSync("sha256", master, Buffer.from(id, "hex"), "storage-share file", 32));
const nameOf = (key, i) => createHmac("sha256", key).update(`piece ${i}`).digest("hex").slice(0, 32);
function lock(key, plain, nonce, about) { const c = createCipheriv("aes-256-gcm", key, nonce).setAAD(Buffer.from(about)); return Buffer.concat([nonce, c.update(plain), c.final(), c.getAuthTag()]); }
function unlock(key, sealed, about) { const c = createDecipheriv("aes-256-gcm", key, sealed.subarray(0, 12)).setAAD(Buffer.from(about)); c.setAuthTag(sealed.subarray(-16)); return Buffer.concat([c.update(sealed.subarray(12, -16)), c.final()]); }
const counter = (i) => { const n = Buffer.alloc(12); n.writeUInt32BE(i, 8); return n; }; // each file has its own key, so counting up never repeats

// Written next to the old one and swapped in, so a crash can't leave half a file.
async function put(path, data) {
  const file = await open(`${path}.new`, "w", 0o600);
  try { await file.writeFile(data); await file.sync(); } finally { await file.close(); }
  await rename(`${path}.new`, path);
}

export class Vault extends EventEmitter {
  // home: where the key and the list live. friends: [Friend]. piece: how much goes in one piece.
  static async open({ home, friends, piece = 4 * 1024 * 1024, busy = inUse }) {
    const v = Object.assign(new Vault(), { home, friends: new Map(friends.map((f) => [f.id, f])), piece, busy, files: [], now: null, line: [], paused: false, writing: Promise.resolve() });
    await mkdir(home, { recursive: true, mode: 0o700 });
    if (await there(join(home, "key"))) v.key = await readFile(join(home, "key")); else { v.key = randomBytes(32); await put(join(home, "key"), v.key); }
    if (await there(join(home, "files.json"))) v.files = JSON.parse(await readFile(join(home, "files.json"), "utf8"));
    for (const f of v.files) f.here = await there(f.path); // in case it stopped halfway last time
    v.halfway = JSON.parse(await readFile(join(home, "halfway.json"), "utf8").catch(() => "null"));
    await v.tidy();
    return v;
  }
  // A new computer with only the recovery code: asks the friends for the locked list.
  static async restore({ home, friends, code, ...more }) {
    const key = Buffer.from(code.replace(/[^0-9a-f]/gi, ""), "hex");
    if (key.length !== 32) throw new Error("That recovery code isn't complete");
    let best = null;
    for (const f of friends) { try { const list = JSON.parse(unlock(key, await f.get(nameOf(key, "list")), "list")); if (!best || list.at > best.at) best = list; } catch {} }
    if (!best) throw new Error("No friend has anything saved with that code");
    await mkdir(home, { recursive: true, mode: 0o700 });
    if (await there(join(home, "key"))) throw new Error("This computer already has its own files saved");
    await put(join(home, "key"), key); await put(join(home, "files.json"), JSON.stringify(best.files));
    return Vault.open({ home, friends, ...more });
  }
  get code() { return this.key.toString("hex").match(/.{8}/g).join("-"); }
  find = (name) => this.files.find((f) => f.name === name);

  // Saves the list here first, then a locked copy of it with every friend who's on.
  write() {
    const at = Date.now(), text = JSON.stringify(this.files);
    return (this.writing = this.writing.catch(() => {}).then(async () => {
      await put(join(this.home, "files.json"), text);
      this.newest = lock(this.key, JSON.stringify({ at, files: JSON.parse(text) }), randomBytes(12), "list");
      await Promise.race([Promise.all([...this.friends.values()].map((f) => this.mail(f))), nap(3000)]); // someone who just lost power shouldn't hold everything up
    }));
  }
  // Gets the newest list to one friend, never two at a time, so an old one can't land last.
  mail(f) {
    const going = (this.mailing ??= new Map());
    if (!going.has(f.id)) going.set(f.id, (async () => { for (let sent = null; sent !== this.newest;) { sent = this.newest; await f.put(nameOf(this.key, "list"), sent).catch(() => {}); } })().finally(() => going.delete(f.id)));
    return going.get(f.id);
  }

  // Clears out half a copy left behind when the app got closed in the middle of one.
  async tidy() {
    const { id, count, both } = this.halfway ?? {};
    if (!id) return;
    if (!this.files.some((f) => f.id === id)) for (const who of both) for (let i = 0; i < count; i++) try { await this.friends.get(who)?.drop(nameOf(keyFor(this.key, id), i)); } catch { return; } // their PC is off: next time
    this.halfway = null; await rm(join(this.home, "halfway.json"), { force: true });
  }

  /* ---- saving */

  // Puts files in line. out: true means the original goes away once both copies are checked.
  add(paths, { out = false } = {}) {
    for (const path of paths) if (![this.now, ...this.line].some((job) => job?.path === path) && !this.files.some((f) => f.path === path && f.here)) this.line.push({ path, out, name: basename(path) });
    this.emit("change");
    return (this.working ??= this.work().finally(() => { this.working = null; }));
  }
  async work() {
    while ((this.now = this.line.shift())) {
      const job = this.now;
      try { const file = await this.save(job); this.emit("saved", file); if (job.out) { const { no } = await this.letGo(file.name); if (no) this.emit("kept", { name: file.name, why: no }); } }
      catch (fail) { this.emit("kept", { name: job.name, why: fail.message }); }
    }
    this.emit("change");
  }
  pause() { this.paused = !this.paused; this.emit("change"); }
  async ready(friend) { // waits while it's paused or the friend's PC is off
    for (;;) {
      if (!this.paused && (await friend.room().then(() => true, (e) => !e.off))) break;
      this.emit("progress"); await nap(300);
    }
  }
  async pick(size) {
    const rooms = await Promise.all([...this.friends.values()].map(async (f) => ({ f, free: await f.room().then((r) => r.limit - r.used, () => -1) })));
    const two = rooms.filter((r) => r.free > size * 1.001 + 1e6).sort((a, b) => b.free - a.free).slice(0, 2).map((r) => r.f);
    if (two.length < 2) throw new Error("Two friends need to be on, with enough room");
    return two;
  }
  async save(job) {
    const before = await lstat(job.path), id = randomBytes(16).toString("hex"), key = keyFor(this.key, id), count = Math.max(1, Math.ceil(before.size / this.piece)), sums = [];
    if (!before.isFile()) throw new Error("It's not a file");
    const two = await this.pick(before.size), whole = [];
    Object.assign(job, { size: before.size, sent: 0, copy: 1, both: two.map((f) => f.id) });
    await this.tidy();
    if (!this.halfway) await put(join(this.home, "halfway.json"), JSON.stringify((this.halfway = { id, count, both: job.both })));
    const source = await open(job.path);
    try {
      for (const [n, friend] of two.entries()) {
        Object.assign(job, { copy: n + 1, sent: 0 }); this.emit("change");
        const sum = createHash("sha256");
        for (let i = 0; i < count; i++) {
          const size = Math.min(this.piece, before.size - i * this.piece), plain = Buffer.alloc(size);
          let got = 0;
          while (got < size) { const { bytesRead } = await source.read(plain, got, size - got, i * this.piece + got); if (!bytesRead) throw new Error("It changed while it was being saved"); got += bytesRead; }
          sum.update(plain);
          const sealed = lock(key, plain, counter(i), `${id} ${i} ${count}`);
          if (n === 0) sums.push(hash(sealed)); else if (sums[i] !== hash(sealed)) throw new Error("It changed while it was being saved"); // both copies have to be the same file
          for (;;) { await this.ready(friend); try { await friend.put(nameOf(key, i), sealed); break; } catch (fail) { if (!fail.off) throw fail; } }
          job.sent += size; this.emit("progress");
        }
        whole.push(sum.digest("hex"));
      }
      if (!same(before, await lstat(job.path))) throw new Error("It changed while it was being saved");
      const file = { id, name: this.unused(job.name), path: job.path, size: before.size, time: before.mtimeMs, ino: before.ino, piece: this.piece, sums, sha: whole[0], with: job.both, here: true, mark: process.platform === "darwin" ? (await run("xattr", ["-p", QUARANTINE, job.path])).trim() : "" };
      await this.checkCopies(file, true);
      this.files.push(file);
      await this.write();
      if (this.halfway?.id === id) { this.halfway = null; await rm(join(this.home, "halfway.json"), { force: true }); }
      return file;
    } catch (fail) {
      for (const f of two) for (let i = 0; i < count; i++) await f.drop(nameOf(key, i)).catch(() => {}); // don't leave half a copy taking up their space
      throw fail;
    } finally { await source.close(); }
  }
  unused(name) { const end = extname(name), start = name.slice(0, name.length - end.length); for (let n = 2, now = name; ; n++) { if (!this.find(now)) return now; now = `${start} (${n})${end}`; } }
  // Both friends read every piece back off their disk.
  async checkCopies(file, wait = false) {
    const key = keyFor(this.key, file.id);
    for (const id of file.with) {
      const friend = this.friends.get(id);
      for (let i = 0; i < file.sums.length; i++) {
        let sum;
        for (;;) { if (wait) await this.ready(friend); try { sum = await friend.check(nameOf(key, i)); break; } catch (fail) { if (!wait || !fail.off) throw fail; } }
        if (sum !== file.sums[i]) throw new Error(`${friend.name}'s copy doesn't match`);
      }
    }
  }

  /* ---- taking the original away, and bringing it back */

  async letGo(name) {
    const file = this.find(name);
    if (!file?.here) return { no: "It's not on this computer" };
    const pretend = !this.pretend && file.with.map((id) => this.friends.get(id)).find((f) => f?.pretend);
    if (pretend) return { no: `${pretend.name} is only a test PC, so the original stays` }; // a test PC is a folder on this same computer
    try { await this.checkCopies(file); } catch (fail) { return { no: `${fail.message}, so the original stays` }; }
    for (let tries = 5; ; tries--) { // the computer itself opens files for a moment, to index them or draw their icon
      const now = await lstat(file.path).catch(() => null);
      if (!now || !now.isFile() || now.size !== file.size || now.mtimeMs !== file.time || (file.ino && now.ino !== file.ino)) return { no: "It changed since it was saved, so the original stays" };
      if (!(await this.busy([file.path])).has(file.path)) break;
      if (!tries) return { no: "It's open right now, so the original stays" };
      await nap(400);
    }
    await this.write();
    await unlink(file.path);
    file.here = false;
    await this.write();
    this.emit("gone", file); this.emit("change");
    return { ok: true };
  }
  async bringBack(name) {
    const file = this.find(name);
    if (!file) return { no: "It's not saved" };
    if (file.here) return { ok: true };
    const end = extname(file.path), start = file.path.slice(0, file.path.length - end.length);
    let to = file.path;
    for (let n = 2; await there(to); n++) to = `${start} (${n})${end}`; // something else has that name now
    const part = join(dirname(to), `.${file.id}.part`), sum = createHash("sha256");
    await mkdir(dirname(to), { recursive: true });
    try {
      const out = await open(part, "w");
      try { for await (const plain of this.read(file)) { sum.update(plain); await out.writeFile(plain); } await out.sync(); } finally { await out.close(); }
      if (sum.digest("hex") !== file.sha) throw new Error("The copy doesn't match");
      await utimes(part, new Date(), new Date(file.time));
      if (file.mark) await run("xattr", ["-w", QUARANTINE, file.mark, part]);
      await rename(part, to);
    } catch (fail) { await rm(part, { force: true }); return { no: fail.message }; }
    const info = await lstat(to);
    Object.assign(file, { path: to, here: true, time: info.mtimeMs, ino: info.ino });
    await this.write();
    this.emit("change");
    return { ok: true };
  }

  /* ---- when a friend wants their space back */

  // Moves your copies from one friend to another. A file only leaves the old friend after the new one has read it back. → how many couldn't move yet
  async leave(id) {
    if (this.leaving?.has(id)) return 0;
    (this.leaving ??= new Set()).add(id);
    let stuck = 0;
    try {
      const from = this.friends.get(id);
      for (const file of this.files.filter((f) => f.with.includes(id))) {
        const key = keyFor(this.key, file.id), others = file.with.filter((x) => x !== id);
        const rooms = await Promise.all([...this.friends.values()].filter((f) => !file.with.includes(f.id)).map(async (f) => ({ f, free: await f.room().then((r) => r.limit - r.used, () => -1) })));
        const to = rooms.filter((r) => r.free > file.size * 1.001 + 1e6).sort((a, b) => b.free - a.free)[0]?.f;
        if (!to) { stuck++; continue; }
        try {
          for (let i = 0; i < file.sums.length; i++) {
            let sealed = null;
            for (const who of [...others, id]) { const got = await this.friends.get(who)?.get(nameOf(key, i)).catch(() => null); if (got && hash(got) === file.sums[i]) { sealed = got; break; } }
            if (!sealed) throw new Error("Nobody with a good copy is on");
            await to.put(nameOf(key, i), sealed);
            if ((await to.check(nameOf(key, i))) !== file.sums[i]) throw new Error("The new copy doesn't match");
          }
        } catch { stuck++; for (let i = 0; i < file.sums.length; i++) await to.drop(nameOf(key, i)).catch(() => {}); continue; }
        file.with = [...others, to.id];
        await this.write();
        for (let i = 0; i < file.sums.length; i++) await from.drop(nameOf(key, i)).catch(() => {});
        this.emit("change");
      }
      if (!stuck && !this.files.some((f) => f.with.includes(id))) await from.drop(nameOf(this.key, "list")).catch(() => {});
    } finally { this.leaving.delete(id); }
    return stuck;
  }

  /* ---- reading, one piece at a time, from whichever friend is on */

  async *read(file, from = 0, to = file.size - 1) {
    const key = keyFor(this.key, file.id);
    for (let i = Math.floor(from / file.piece); i * file.piece <= to; i++) {
      const plain = await this.getPiece(file, key, i), start = i * file.piece;
      yield plain.subarray(Math.max(0, from - start), Math.min(plain.length, to - start + 1));
    }
  }
  async getPiece(file, key, i) {
    const who = file.with.map((id) => this.friends.get(id)).filter(Boolean).sort((a, b) => b.on - a.on);
    const from = async (friend) => unlock(key, await friend.get(nameOf(key, i)), `${file.id} ${i} ${file.sums.length}`), asked = [];
    for (const friend of who) { // off, damaged, or not answering for a few seconds: try the other copy too, and take whichever comes first
      asked.push(from(friend));
      const plain = await Promise.race([Promise.any(asked).catch(() => null), nap(4000)]);
      if (plain) return plain;
    }
    try { return await Promise.any(asked); } catch {}
    throw new Error(`Can't open it until ${who.map((f) => f.name).join(" or ")} is back on`);
  }
}
