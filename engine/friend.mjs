// Runs on a friend's PC and keeps locked pieces of your files in one folder, up to the size they picked.
// They can't read any of it: every piece is locked before it leaves your computer, and its name says nothing.
import http from "node:http";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, open, readdir, readFile, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";

const NAME = /^[0-9a-f]{32}$/, BIGGEST = 17 * 1024 * 1024, MINUTES = 5 * 60000;
const nap = (ms) => new Promise((done) => setTimeout(done, ms));
export const hash = (data) => createHash("sha256").update(data).digest("base64url");
const sign = (key, method, path, when) => createHmac("sha256", key).update(`${method}\n${path}\n${when}`).digest("hex");

// speed slows it down to so many bytes a second, so practice looks like real internet
export async function keepFor({ folder, limit, key, port = 0, address = "127.0.0.1", speed = 0 }) {
  await mkdir(folder, { recursive: true });
  const sizes = new Map();
  for (const name of await readdir(folder)) { if (NAME.test(name)) sizes.set(name, (await stat(join(folder, name))).size); else if (/^[0-9a-f]{32}\.part$/.test(name)) await rm(join(folder, name)); }
  let coming = 0;
  const used = () => coming + [...sizes.values()].reduce((sum, n) => sum + n, 0);
  const allowed = (q) => {
    const when = Number(q.headers["x-when"]), sent = Buffer.from(String(q.headers["x-sign"] ?? "")), right = Buffer.from(sign(key, q.method, q.url, when));
    return Math.abs(Date.now() - when) < MINUTES && sent.length === right.length && timingSafeEqual(sent, right);
  };
  async function answer(q, r) {
    const say = (code, body = "") => { r.writeHead(code, { "Content-Type": "application/octet-stream" }); r.end(body); };
    if (!allowed(q)) return say(403);
    const [, what, name] = q.url.split("/");
    if (what === "room") return say(200, JSON.stringify({ limit, used: used() }));
    if (!NAME.test(name ?? "")) return say(404);
    const at = join(folder, name);
    if (what === "check") return sizes.has(name) ? say(200, hash(await readFile(at))) : say(404); // read back from the disk, not from memory
    if (what !== "piece") return say(404);
    if (q.method === "GET") return sizes.has(name) ? say(200, await readFile(at)) : say(404);
    if (q.method === "DELETE") { await rm(at, { force: true }); sizes.delete(name); return say(200); }
    if (q.method !== "PUT") return say(405);
    const size = Number(q.headers["content-length"]);
    if (!(size > 0 && size <= BIGGEST)) return say(413);
    if (used() - (sizes.get(name) ?? 0) + size > limit) return say(507); // full
    coming += size;
    try {
      const parts = []; let got = 0;
      for await (const part of q) { got += part.length; if (got > size) return say(413); parts.push(part); }
      if (got !== size) return say(400);
      const file = await open(`${at}.part`, "w");
      try { await file.writeFile(Buffer.concat(parts)); await file.sync(); } finally { await file.close(); }
      await rename(`${at}.part`, at);
      sizes.set(name, size);
      if (speed) await nap((size / speed) * 1000);
    } finally { coming -= size; }
    say(200);
  }
  const server = http.createServer((q, r) => answer(q, r).catch(() => { if (!r.headersSent) r.writeHead(500); r.end(); }));
  await new Promise((done, fail) => server.once("error", fail).listen(port, address, done));
  return { port: server.address().port, used, stop: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }) };
}

// How your computer talks to a friend's.
export class Friend {
  constructor({ id, name, url, key }) { Object.assign(this, { id, name, url, key, on: true }); }
  async ask(method, path, body) {
    const when = Date.now();
    const r = await fetch(this.url + path, { method, body, headers: { "x-when": String(when), "x-sign": sign(this.key, method, path, when) }, signal: AbortSignal.timeout(30000) }).catch(() => null);
    this.on = Boolean(r);
    if (!r) throw Object.assign(new Error(`${this.name}'s PC is off`), { off: true });
    if (!r.ok) { await r.arrayBuffer(); throw Object.assign(new Error(r.status === 507 ? `${this.name} is out of room` : r.status === 404 ? `${this.name} doesn't have it` : `${this.name} said no (${r.status})`), { status: r.status }); }
    return Buffer.from(await r.arrayBuffer());
  }
  room = async () => JSON.parse(await this.ask("GET", "/room"));
  put = (name, piece) => this.ask("PUT", `/piece/${name}`, piece);
  get = (name) => this.ask("GET", `/piece/${name}`);
  drop = (name) => this.ask("DELETE", `/piece/${name}`);
  check = async (name) => (await this.ask("GET", `/check/${name}`)).toString();
}

// On its own process: the folder, size and key come from whoever starts it.
if (process.send && process.argv[2] === "keep") process.once("message", async (job) => { const { port } = await keepFor({ ...job, key: Buffer.from(job.key, "hex") }); process.send({ port }); process.on("disconnect", () => process.exit()); });
