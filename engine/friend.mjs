// Runs on a friend's PC and keeps locked pieces of your files in one folder, up to the size they picked.
// They can't read any of it: every piece is locked before it leaves your computer, and its name says nothing.
import http from "node:http";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, open, readdir, readFile, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";

const NAME = /^[0-9a-f]{32}$/, BIGGEST = 17 * 1024 * 1024, MINUTES = 5 * 60000, NONE = Buffer.alloc(0);
const nap = (ms) => new Promise((done) => setTimeout(done, ms));
export const hash = (data) => createHash("sha256").update(data).digest("base64url");
const sign = (key, method, path, when) => createHmac("sha256", key).update(`${method}\n${path}\n${when}`).digest("hex");

// One friend's pieces in one folder. It answers the same way however the question got here: { status, body }
export class Store {
  static async open({ folder, limit, speed = 0 }) { // speed slows it down to so many bytes a second, so practice looks like real internet
    const s = Object.assign(new Store(), { folder, limit, speed, sizes: new Map(), coming: 0 });
    await mkdir(folder, { recursive: true });
    for (const name of await readdir(folder)) { if (NAME.test(name)) s.sizes.set(name, (await stat(join(folder, name))).size); else if (/^[0-9a-f]{32}\.\d+\.part$/.test(name)) await rm(join(folder, name)); }
    return s;
  }
  get used() { return this.coming + [...this.sizes.values()].reduce((sum, n) => sum + n, 0); }
  // null when a piece of this size is fine to send
  refuse(name, size) { return !NAME.test(name ?? "") ? 404 : !(size > 0 && size <= BIGGEST) ? 413 : this.used - (this.sizes.get(name) ?? 0) + size > this.limit ? 507 : null; }
  async handle(method, path, body = NONE) {
    const [, what, name] = String(path).split("/"), say = (status, out = NONE) => ({ status, body: Buffer.from(out) });
    if (what === "room") return say(200, JSON.stringify({ limit: this.limit, used: this.used }));
    if (!NAME.test(name ?? "")) return say(404);
    const at = join(this.folder, name);
    if (what === "check") return this.sizes.has(name) ? say(200, hash(await readFile(at))) : say(404); // read back from the disk, not from memory
    if (what !== "piece") return say(404);
    if (method === "GET") return this.sizes.has(name) ? say(200, await readFile(at)) : say(404);
    if (method === "DELETE") { await rm(at, { force: true }); this.sizes.delete(name); return say(200); }
    if (method !== "PUT") return say(405);
    const no = this.refuse(name, body.length);
    if (no) return say(no);
    const part = `${at}.${++parts}.part`;
    this.coming += body.length;
    try {
      const file = await open(part, "w");
      try { await file.writeFile(body); await file.sync(); } finally { await file.close(); }
      await rename(part, at);
      this.sizes.set(name, body.length);
      if (this.speed) await nap((body.length / this.speed) * 1000);
    } catch (fail) { await rm(part, { force: true }); throw fail; } finally { this.coming -= body.length; }
    return say(200);
  }
}
let parts = 0;

// Practice friends live on this computer, so they answer over plain HTTP. Real ones come in through link.mjs.
export async function keepFor({ folder, limit, key, port = 0, address = "127.0.0.1", speed = 0 }) {
  const store = await Store.open({ folder, limit, speed });
  const allowed = (q) => {
    const when = Number(q.headers["x-when"]), sent = Buffer.from(String(q.headers["x-sign"] ?? "")), right = Buffer.from(sign(key, q.method, q.url, when));
    return Math.abs(Date.now() - when) < MINUTES && sent.length === right.length && timingSafeEqual(sent, right);
  };
  async function answer(q, r) {
    const say = (code, body = "") => { r.writeHead(code, { "Content-Type": "application/octet-stream" }); r.end(body); };
    if (!allowed(q)) return say(403);
    const size = Number(q.headers["content-length"] ?? 0), list = [];
    if (q.method === "PUT") { const no = store.refuse(q.url.split("/")[2], size); if (no) return say(no); }
    let got = 0;
    for await (const part of q) { got += part.length; if (got > size) return say(413); list.push(part); }
    if (got !== size) return say(400);
    const { status, body } = await store.handle(q.method, q.url, Buffer.concat(list));
    say(status, body);
  }
  const server = http.createServer((q, r) => answer(q, r).catch(() => { if (!r.headersSent) r.writeHead(500); r.end(); }));
  await new Promise((done, fail) => server.once("error", fail).listen(port, address, done));
  return { port: server.address().port, used: () => store.used, stop: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }) };
}

// How your computer talks to a friend's.
export class Friend {
  constructor(about) { this.on = true; Object.assign(this, about); }
  async send(method, path, body) { // → { status, body }, or null when nobody answers
    const when = Date.now();
    const r = await fetch(this.url + path, { method, body, headers: { "x-when": String(when), "x-sign": sign(this.key, method, path, when) }, signal: AbortSignal.timeout(30000) }).catch(() => null);
    this.on = Boolean(r);
    return r && { status: r.status, body: Buffer.from(await r.arrayBuffer()) };
  }
  async ask(method, path, body) {
    const r = await this.send(method, path, body);
    if (!r) throw Object.assign(new Error(`${this.name}'s PC is off`), { off: true });
    if (r.status !== 200) throw Object.assign(new Error(r.status === 507 ? `${this.name} is out of room` : r.status === 404 ? `${this.name} doesn't have it` : `${this.name} said no (${r.status})`), { status: r.status });
    return r.body;
  }
  room = async () => JSON.parse(await this.ask("GET", "/room"));
  put = (name, piece) => this.ask("PUT", `/piece/${name}`, piece);
  get = (name) => this.ask("GET", `/piece/${name}`);
  drop = (name) => this.ask("DELETE", `/piece/${name}`);
  check = async (name) => (await this.ask("GET", `/check/${name}`)).toString();
}

// On its own process: the folder, size and key come from whoever starts it.
if (process.send && process.argv[2] === "keep") process.once("message", async (job) => { const { port } = await keepFor({ ...job, key: Buffer.from(job.key, "hex") }); process.send({ port }); process.on("disconnect", () => process.exit()); });
