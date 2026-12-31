// These go over the real internet: two computers find each other knowing only a code or an address.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import iroh from "@number0/iroh";
import { Link, newCode, tidyCode } from "./link.mjs";

const nap = (ms) => new Promise((r) => setTimeout(r, ms)), hash = (b) => createHash("sha256").update(b).digest("hex");
async function pc({ secret = randomBytes(32), friends = new Set() } = {}) {
  const asked = [], link = await Link.start({ secret, friend: (id) => friends.has(id), answer: async (id, about, body) => { asked.push({ id, about }); if (about.what === "fail") throw new Error("nope"); return { about: { status: 200, hash: hash(body) }, body }; } });
  return { secret, friends, asked, link, id: link.id };
}
const meet = async (a, b) => { a.friends.add(b.id); b.friends.add(a.id); const on = Promise.all([once(a.link, "on"), once(b.link, "on")]); a.link.keep(b.id); b.link.keep(a.id); await on; };

test("codes are easy to type and hard to guess", () => {
  const all = new Set(Array.from({ length: 2000 }, newCode));
  assert.equal(all.size, 2000);
  for (const code of all) { assert.match(code, /^[A-HJ-NP-RT-Z2346789]{4}(-[A-HJ-NP-RT-Z2346789]{4}){2}$/); assert.equal(tidyCode(` ${code.toLowerCase().replaceAll("-", " ")} `), code); }
  for (const bad of ["", "K7QM-4RZP", "K7QM-4RZP-9XD0", "K7QM-4RZP-9XDAA", null]) assert.equal(tidyCode(bad), null);
});
test("a code alone brings two computers together", async () => {
  const [a, b] = await Promise.all([pc(), pc()]), code = newCode(), seen = [];
  await a.link.host(code, async (id, about) => { seen.push([id, about.name]); return { ok: true, id: a.id }; });
  assert.deepEqual(await b.link.join(code, { name: "Maya" }), { ok: true, id: a.id });
  assert.deepEqual(seen, [[b.id, "Maya"]]);
  await a.link.unhost(code); await Promise.all([a.link.close(), b.link.close()]);
});
test("seeing a code's address isn't enough to use it, and a wrong code finds nobody", async () => {
  const [a, b] = await Promise.all([pc(), pc()]), code = newCode(); let joined = 0;
  await a.link.host(code, async () => { joined++; return { ok: true }; });
  const at = a.link.codes.get(code).id(), conn = await b.link.end.connect(new iroh.EndpointAddr(at), Buffer.from("storage-share/code/1")), both = await conn.openBi(), head = Buffer.from(JSON.stringify({ name: "Eve", proof: "00".repeat(32) })), size = Buffer.alloc(4); size.writeUInt32BE(head.length);
  await both.send.writeAll(Buffer.concat([size, head])); await both.send.finish();
  assert.match(await conn.closed(), /wrong code/);
  b.link.end.connect = (real => (...x) => Promise.race([real.apply(iroh, x), nap(1500).then(() => { throw new Error("nobody"); })]))(b.link.end.connect.bind(b.link.end));
  assert.equal(await b.link.join(newCode(), { name: "Maya" }), null);
  assert.equal(joined, 0);
  await Promise.all([a.link.close(), b.link.close()]);
});
test("friends ask each other both ways, with big pieces, and strangers get nothing", async () => {
  const [a, b, eve] = await Promise.all([pc(), pc(), pc()]); await meet(a, b);
  const big = randomBytes(4 * 1024 * 1024 + 28), r = await a.link.ask(b.id, { what: "x" }, big);
  assert.ok(r.body.equals(big)); assert.equal(r.about.hash, hash(big)); assert.equal(b.asked[0].id, a.id);
  const many = await Promise.all(Array.from({ length: 12 }, async (_, i) => { const body = randomBytes(1 + i * 40000), [from, to] = i % 2 ? [a, b] : [b, a]; return (await from.link.ask(to.id, { i }, body)).body.equals(body); }));
  assert.ok(many.every(Boolean)); assert.equal((await a.link.ask(b.id, { what: "fail" })).about.no, "nope");
  assert.equal(typeof a.link.how(b.id).direct, "boolean");
  eve.friends.add(a.id); eve.link.keep(a.id); await nap(2500);
  assert.equal(a.link.isOn(eve.id), false); assert.equal(await eve.link.ask(a.id, { what: "x" }), null); assert.ok(a.asked.every((q) => q.id === b.id));
  await Promise.all([a.link.close(), b.link.close(), eve.link.close()]);
});
test("hears when a friend's PC goes off, and finds it again when it's back", async () => {
  const [a, b] = await Promise.all([pc(), pc()]); await meet(a, b);
  const t = Date.now(), off = once(a.link, "off").then(([id]) => ({ id, took: Date.now() - t })); await b.link.close(); const { id, took } = await off; assert.equal(id, b.id); assert.ok(took < 3000, `it took ${took} ms`); // closing itself can take b a few seconds
  assert.equal(await a.link.ask(b.id, {}), null);
  const on = once(a.link, "on"), again = await pc({ secret: b.secret, friends: b.friends }); assert.equal(again.id, b.id); again.link.keep(a.id); await on;
  assert.equal((await a.link.ask(b.id, {}, Buffer.from("hi"))).body.toString(), "hi");
  await Promise.all([a.link.close(), again.link.close()]);
});
