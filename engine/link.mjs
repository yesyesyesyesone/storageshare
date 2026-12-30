// Connects computers over the internet, Mac or Windows, straight to each other when the routers allow it.
// When they don't, it goes through a relay that only sees scrambled bytes. The connecting itself is done by iroh.
//
// Every computer has its own secret key, and its public half is its address. Nobody can pretend to be a friend without that friend's key.
// A code works with no server of ours: both computers turn the same code into the same temporary address and meet there.
import { EventEmitter } from "node:events";
import { createHmac, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import iroh from "@number0/iroh";

const { Endpoint, EndpointAddr, EndpointId, SecretKey } = iroh;
const FRIEND = Buffer.from("storage-share/1"), CODE = Buffer.from("storage-share/code/1"), NONE = Buffer.alloc(0);
const BIGGEST = 18 * 1024 * 1024, SMALL = 8 * 1024, CHUNK = 256 * 1024;
const nap = (ms) => new Promise((done) => setTimeout(done, ms).unref?.());
const quiet = (promise) => promise.catch(() => null);
const within = (promise, ms, why = "It took too long") => { let timer; return Promise.race([promise, new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(why)), ms); })]).finally(() => clearTimeout(timer)); };

/* ---- codes */

const LETTERS = "ABCDEFGHJKLMNPQRTUVWXYZ2346789"; // nothing that looks like something else
const LONG = 12; // 59 bits, and every guess costs a scrypt, so nobody gets in by trying
export const newCode = () => tidyCode(Array.from({ length: LONG }, () => LETTERS[randomInt(LETTERS.length)]).join(""));
export function tidyCode(typed) { // null when it can't be a code
  const text = String(typed).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return text.length === LONG && [...text].every((c) => LETTERS.includes(c)) ? text.match(/.{4}/g).join("-") : null;
}
const open = (code) => new Promise((done, fail) => scrypt(code, "storage-share code 1", 64, { N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 26 }, (no, out) => (no ? fail(no) : done({ secret: out.subarray(0, 32), proof: out.subarray(32) }))));
const prove = (proof, who) => createHmac("sha256", proof).update(who).digest("hex"); // the address of a code can be seen, so knowing it isn't enough

/* ---- one question or answer: how long the first part is, the first part as JSON, then the raw bytes */

async function say(stream, about, body = NONE) {
  const head = Buffer.from(JSON.stringify(about)), size = Buffer.alloc(4);
  size.writeUInt32BE(head.length);
  await stream.writeAll(Buffer.concat([size, head]));
  for (let at = 0; at < body.length; at += CHUNK) await stream.writeAll(body.subarray(at, at + CHUNK));
  await stream.finish();
}
async function hear(stream, most) {
  const raw = await stream.readToEnd(most), all = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength), size = all.length >= 4 ? all.readUInt32BE() : Infinity;
  if (4 + size > all.length) throw new Error("Only half of it came");
  return { about: JSON.parse(all.subarray(4, 4 + size)), body: all.subarray(4 + size) };
}
async function askOn(conn, about, body, most, ms) {
  const both = await conn.openBi();
  await say(both.send, about, body);
  return within(hear(both.recv, most), ms);
}

/* ---- */

// Tells: on(id), off(id)
export class Link extends EventEmitter {
  // secret: 32 bytes that stay on this computer. friend(id): is this one of my friends? answer(id, about, body) → { about, body }
  static async start({ secret, friend, answer }) {
    const link = Object.assign(new Link(), { friend, answer, live: new Map(), keeping: new Map(), codes: new Map(), closed: false });
    link.end = await Endpoint.bind({ secretKey: secret, alpns: [FRIEND] });
    link.id = link.end.id().toString();
    link.listen(link.end, (conn, id) => { if (!friend(id)) return conn.close(1n, Buffer.from("not a friend")); link.hold(conn, id); });
    return link;
  }
  async listen(end, take) {
    for (;;) {
      const knock = await quiet(end.acceptNext());
      if (!knock) { if (end.isClosed()) return; await nap(50); continue; }
      quiet(within(knock.accept().then((a) => a.connect()), 20000).then((conn) => take(conn, conn.remoteId().toString())));
    }
  }

  /* ---- friends */

  isOn = (id) => Boolean(this.live.get(id)?.size);
  // Through a relay, or straight to them?
  how(id) { const path = [...(this.live.get(id) ?? [])].at(-1)?.paths().find((p) => p.isSelected); return path && { direct: !path.isRelay, ms: Math.round(path.rttMs) }; }
  hold(conn, id) {
    if (!this.live.has(id)) this.live.set(id, new Set());
    const all = this.live.get(id), first = !all.size;
    all.add(conn);
    this.serve(conn, id);
    conn.closed().catch(() => {}).then(() => { all.delete(conn); if (all.size) return; if (!this.closed) this.emit("off", id); this.keeping.get(id)?.wake(); });
    if (first) this.emit("on", id);
  }
  async serve(conn, id) {
    for (;;) {
      const both = await quiet(conn.acceptBi());
      if (!both) return;
      quiet((async () => {
        const { about, body } = await hear(both.recv, BIGGEST);
        const out = await this.answer(id, about, body).catch((fail) => ({ about: { status: 500, no: fail.message } }));
        await say(both.send, out.about, out.body);
      })());
    }
  }
  // Stays connected to a friend: tries again a few seconds after they go, then less and less often. They try too, so whoever comes back first finds the other.
  async keep(id) {
    if (this.keeping.has(id)) return;
    const mine = { wake() {} };
    this.keeping.set(id, mine);
    for (let wait = 2000; !this.closed && this.keeping.get(id) === mine;) {
      if (this.isOn(id)) wait = 2000;
      else {
        const conn = await quiet(within(this.end.connect(new EndpointAddr(EndpointId.fromString(id)), FRIEND), 20000));
        if (conn) { if (this.closed || this.keeping.get(id) !== mine) conn.close(0n, NONE); else this.hold(conn, id); }
        else wait = Math.min(wait * 1.7, 60000);
      }
      await Promise.race([nap(this.isOn(id) ? 30000 : wait), new Promise((go) => { mine.wake = go; })]);
    }
  }
  forget(id) { this.keeping.get(id)?.wake(); this.keeping.delete(id); for (const conn of this.live.get(id) ?? []) conn.close(0n, NONE); }
  // Asks a friend something. null when their PC is off.
  async ask(id, about, body = NONE) {
    const conn = [...(this.live.get(id) ?? [])].at(-1);
    if (!conn) return null;
    return Promise.race([quiet(askOn(conn, about, body, BIGGEST, 60000 + body.length / 20)), conn.closed().then(() => null, () => null)]); // slow internet gets time: 20 KB a second is enough
  }

  /* ---- codes */

  // Waits at a code's address. joined(id, about) → what to answer.
  async host(code, joined) {
    if (this.codes.has(code)) return;
    this.codes.set(code, null);
    const { secret, proof } = await open(code), end = await Endpoint.bind({ secretKey: secret, alpns: [CODE] });
    if (this.closed || !this.codes.has(code)) return end.close();
    this.codes.set(code, end);
    this.listen(end, async (conn, id) => {
      const both = await within(conn.acceptBi(), 10000), { about } = await within(hear(both.recv, SMALL), 10000), right = Buffer.from(prove(proof, id)), sent = Buffer.from(String(about.proof));
      if (sent.length !== right.length || !timingSafeEqual(sent, right)) return conn.close(1n, Buffer.from("wrong code"));
      await say(both.send, await joined(id, about));
      await quiet(within(conn.closed(), 10000)); // they hang up when they have the answer
      conn.close(0n, NONE);
    });
    await quiet(within(end.online(), 15000));
  }
  async unhost(code) { const end = this.codes.get(code); this.codes.delete(code); await end?.close(); }
  // Goes to a code's address and asks. null when nobody's there.
  async join(code, about) {
    const { secret, proof } = await open(code), at = new EndpointAddr(SecretKey.fromBytes(secret).public());
    for (let tries = 0; tries < 4; tries++) {
      const conn = await quiet(within(this.end.connect(at, CODE), 12000));
      if (conn) { const r = await quiet(askOn(conn, { ...about, proof: prove(proof, this.id) }, NONE, SMALL, 15000)); conn.close(0n, NONE); if (r) return r.about; }
      await nap(700);
    }
    return null;
  }
  online = (ms = 15000) => quiet(within(this.end.online(), ms));
  async close() {
    this.closed = true;
    for (const mine of this.keeping.values()) mine.wake();
    await Promise.all([...this.codes.values(), this.end].map((end) => end && quiet(within(end.close(), 4000))));
  }
}
