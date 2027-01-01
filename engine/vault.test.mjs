import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { appendFile, mkdir, mkdtemp, readdir, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { Friend, keepFor } from "./friend.mjs";
import { Vault } from "./vault.mjs";
import { mount, serveDrive } from "./drive.mjs";

const NO = /Read-only|denied|not permitted|not supported|Input\/output/, PIECE = 64 * 1024, MB = 1e6, nap = (ms) => new Promise((r) => setTimeout(r, ms));
async function world({ limits = [50 * MB, 50 * MB], speed = 0, busy = async () => new Set() } = {}) {
  const top = await mkdtemp(join(tmpdir(), "vault-")), mine = join(top, "mine"), pcs = [], friends = [];
  await mkdir(join(mine, "Movies"), { recursive: true });
  for (const [i, limit] of limits.entries()) {
    const id = ["sam", "maya", "leo"][i], key = randomBytes(32), folder = join(top, id), pc = await keepFor({ folder, limit, key, speed });
    pcs.push({ ...pc, folder, off() { return this.stop(); }, async on() { Object.assign(this, await keepFor({ folder, limit, key, port: pc.port })); } });
    friends.push(new Friend({ id, name: id, url: `http://127.0.0.1:${pc.port}`, key }));
  }
  const vault = await Vault.open({ home: join(top, "home"), friends, piece: PIECE, busy }), kept = []; vault.on("kept", (k) => kept.push(k));
  return { top, mine, pcs, friends, vault, kept, async file(name, size = 200000) { const at = join(mine, name), data = randomBytes(size); await writeFile(at, data); const when = new Date("2024-05-01T10:00:00Z"); await utimes(at, when, when); return { at, data }; }, async end() { for (const pc of this.pcs) await pc.stop().catch(() => {}); await rm(top, { recursive: true, force: true }); } };
}
const all = async (vault, file, ...range) => { const parts = []; for await (const p of vault.read(file, ...range)) parts.push(p); return Buffer.concat(parts); };
const pieces = async (pc) => (await readdir(pc.folder)).filter((n) => !n.endsWith(".part"));

test("saves two locked copies, then lets the original go", async () => {
  const w = await world(), { at, data } = await w.file("Movies/trip.mov");
  await w.vault.add([at], { out: true });
  const file = w.vault.find("trip.mov");
  assert.deepEqual([existsSync(at), file.here, file.with.length, w.kept.length], [false, false, 2, 0]);
  assert.ok((await all(w.vault, file)).equals(data));
  for (const pc of w.pcs) { const names = await pieces(pc); assert.equal(names.length, 5); for (const n of names) { assert.match(n, /^[0-9a-f]{32}$/); const raw = await readFile(join(pc.folder, n)); assert.ok(!raw.includes("trip.mov") && !raw.includes(data.subarray(1000, 1016))); } } // 4 pieces and the locked list
  await w.end();
});
test("sizes that land right on and around a piece, and an empty file", async () => {
  const w = await world();
  for (const size of [0, 1, PIECE - 1, PIECE, PIECE + 1, PIECE * 2]) { const { at, data } = await w.file(`s${size}.zip`, size); await w.vault.add([at], { out: true }); assert.ok((await all(w.vault, w.vault.find(`s${size}.zip`))).equals(data), String(size)); assert.ok(!existsSync(at)); }
  const { at, data } = await w.file("range.zip", PIECE * 3 + 7); await w.vault.add([at]); const f = w.vault.find("range.zip");
  for (const [a, b] of [[0, 0], [PIECE - 1, PIECE], [5, PIECE * 2 + 9], [PIECE * 3, PIECE * 3 + 6]]) assert.ok((await all(w.vault, f, a, b)).equals(data.subarray(a, b + 1)), `${a}-${b}`);
  await w.end();
});
test("a program that reads in tiny bites gets each piece from a friend only once", async () => {
  const w = await world(), drive = await serveDrive({ vault: w.vault, root: w.mine }), files = []; let asked = 0;
  for (const name of ["one.zip", "two.zip", "never.zip"]) { const { at, data } = await w.file(name, PIECE * 3 + 7); await w.vault.add([at]); files.push({ id: w.vault.find(name).id, data }); }
  for (const friend of w.friends) { const get = friend.get.bind(friend); friend.get = (...x) => { asked++; return get(...x); }; }
  const bite = async ({ id, data }, from) => { const r = await fetch(drive.byId + id, { headers: { Range: `bytes=${from}-${Math.min(from + 4096, data.length) - 1}` } }); return { status: r.status, body: Buffer.from(await r.arrayBuffer()) }; }, starts = Array.from({ length: 49 }, (_, i) => i * 4096), [one, two, never] = files;
  const slowly = []; for (const s of starts) slowly.push((await bite(one, s)).body);
  assert.ok(Buffer.concat(slowly).equals(one.data)); assert.equal(asked, 4);
  asked = 0; assert.ok(Buffer.concat((await Promise.all(starts.map((s) => bite(two, s)))).map((b) => b.body)).equals(two.data)); assert.equal(asked, 4); // all at the same time
  for (const pc of w.pcs) await pc.off(); assert.equal((await bite(never, 0)).status, 503);
  for (const pc of w.pcs) await pc.on(); const back = await bite(never, 4096); assert.equal(back.status, 206); assert.ok(back.body.equals(never.data.subarray(4096, 8192))); // a no isn't remembered
  await drive.stop(); await w.end();
});
test("opens with either friend off, and says why when both are", async () => {
  const w = await world(), { at, data } = await w.file("a.zip"); await w.vault.add([at], { out: true }); const f = w.vault.find("a.zip");
  await w.pcs[0].off(); assert.ok((await all(w.vault, f)).equals(data));
  await w.pcs[0].on(); await w.pcs[1].off(); assert.ok((await all(w.vault, f)).equals(data));
  await w.pcs[0].off(); await assert.rejects(all(w.vault, f), /until .* is back on/);
  await w.end();
});
test("a damaged copy is noticed: the original stays, and reading uses the good one", async () => {
  const w = await world(), { at, data } = await w.file("a.zip"); await w.vault.add([at]); const f = w.vault.find("a.zip"), bad = w.pcs[0];
  for (const n of await pieces(bad)) { const p = join(bad.folder, n), raw = await readFile(p); raw[raw.length >> 1] ^= 1; await writeFile(p, raw); }
  assert.match((await w.vault.letGo("a.zip")).no, /doesn't match/); assert.ok(existsSync(at)); assert.ok((await all(w.vault, f)).equals(data));
  await w.end();
});
test("the original stays if it changed, is open, or a friend can't check", async () => {
  let open = new Set(); const w = await world({ busy: async () => open }), { at } = await w.file("a.zip"); await w.vault.add([at]);
  open = new Set([at]); assert.match((await w.vault.letGo("a.zip")).no, /open right now/); open = new Set();
  const { at: b } = await w.file("b.zip"); await w.vault.add([b]); open = new Set([b]); setTimeout(() => { open = new Set(); }, 900); assert.ok((await w.vault.letGo("b.zip")).ok); assert.ok(!existsSync(b)); // only open for a moment
  await w.pcs[1].off(); assert.match((await w.vault.letGo("a.zip")).no, /off, so the original stays/); await w.pcs[1].on();
  await appendFile(at, "x"); assert.match((await w.vault.letGo("a.zip")).no, /changed/); assert.ok(existsSync(at));
  await w.end();
});
test("a file that changes while it's being saved is left alone, with nothing left behind", async () => {
  const w = await world({ speed: 2 * MB }), { at } = await w.file("a.zip", 600000), done = w.vault.add([at], { out: true });
  await nap(200); await appendFile(at, "more"); await done;
  assert.ok(existsSync(at)); assert.match(w.kept[0].why, /changed/); assert.equal(w.vault.files.length, 0);
  for (const pc of w.pcs) assert.ok((await pieces(pc)).length <= 1);
  await w.end();
});
test("waits when a friend's PC shuts off halfway, then finishes", async () => {
  const w = await world({ speed: 2 * MB }), { at, data } = await w.file("a.zip", 600000), done = w.vault.add([at], { out: true });
  await nap(150); const first = w.pcs.find((_, i) => w.friends[i].id === w.vault.now.both[0]); await first.off(); await nap(700); assert.ok(existsSync(at)); assert.equal(w.vault.now?.name, "a.zip");
  await first.on(); await done; assert.ok(!existsSync(at)); assert.ok((await all(w.vault, w.vault.find("a.zip"))).equals(data));
  await w.end();
});
test("nobody goes over their limit, and one friend isn't enough", async () => {
  const w = await world({ limits: [3 * MB, 3 * MB] });
  for (const n of [1, 2, 3, 4]) { const { at } = await w.file(`${n}.zip`, 900000); await w.vault.add([at], { out: true }); }
  assert.ok(w.kept.length > 0 && w.kept.every((k) => /enough room/.test(k.why))); assert.ok(existsSync(join(w.mine, "4.zip"))); for (const pc of w.pcs) assert.ok(pc.used() <= 3 * MB);
  await w.end(); const lone = await world({ limits: [50 * MB] }), { at } = await lone.file("a.zip"); await lone.vault.add([at], { out: true }); assert.ok(existsSync(at)); await lone.end();
});
test("brings a file back where it was, with its date, without writing over anything", async () => {
  const w = await world(), { at, data } = await w.file("Movies/a.mov"); await w.vault.add([at], { out: true });
  await rm(join(w.mine, "Movies"), { recursive: true }); assert.deepEqual(await w.vault.bringBack("a.mov"), { ok: true });
  assert.ok((await readFile(at)).equals(data)); assert.equal((await stat(at)).mtime.toISOString(), "2024-05-01T10:00:00.000Z");
  assert.deepEqual(await w.vault.letGo("a.mov"), { ok: true }); await writeFile(at, "something else"); await w.vault.bringBack("a.mov");
  assert.equal((await readFile(at)).toString(), "something else"); assert.ok((await readFile(join(w.mine, "Movies/a (2).mov"))).equals(data)); assert.deepEqual((await readdir(join(w.mine, "Movies"))).sort(), ["a (2).mov", "a.mov"]);
  await w.end();
});
test("remembers everything after a restart, and a new computer gets it back with the code", async () => {
  const w = await world(), { at, data } = await w.file("a.zip"); await w.vault.add([at], { out: true });
  const again = await Vault.open({ home: join(w.top, "home"), friends: w.friends, piece: PIECE }); assert.ok((await all(again, again.find("a.zip"))).equals(data));
  const fresh = await Vault.restore({ home: join(w.top, "new"), friends: w.friends, code: w.vault.code }); assert.ok((await all(fresh, fresh.find("a.zip"))).equals(data));
  await assert.rejects(Vault.restore({ home: join(w.top, "x"), friends: w.friends, code: randomBytes(32).toString("hex") }), /No friend/); await assert.rejects(Vault.restore({ home: join(w.top, "x"), friends: w.friends, code: "abc" }), /complete/);
  await w.end();
});
test("a copy on a test PC never counts for deleting an original", async () => {
  const w = await world(), { at } = await w.file("a.zip"); w.vault.friends.get("maya").pretend = true; await w.vault.add([at], { out: true });
  assert.ok(existsSync(at)); assert.match(w.kept[0].why, /maya is only a test PC/); await w.end();
});
test("a friend who stops answering doesn't hold everything up", async () => {
  const w = await world({ limits: [50 * MB, 50 * MB] }), { at, data } = await w.file("a.zip"); await w.vault.add([at], { out: true }); const f = w.vault.find("a.zip"), [one] = f.with.map((id) => w.vault.friends.get(id));
  const real = one.send; one.send = () => new Promise(() => {}); // like a PC that lost power: no answer at all
  let t = Date.now(); assert.ok((await all(w.vault, f, 0, 100)).equals(data.subarray(0, 101))); assert.ok(Date.now() - t < 5000);
  t = Date.now(); await w.vault.write(); assert.ok(Date.now() - t < 4000); one.send = real; await w.end();
});
test("moves files to someone else when a friend wants their space back", async () => {
  const w = await world({ limits: [50 * MB, 50 * MB, 40 * MB] }), { at, data } = await w.file("a.zip", 300000); await w.vault.add([at], { out: true }); const f = w.vault.find("a.zip"); assert.deepEqual(f.with, ["sam", "maya"]);
  const leo = w.vault.friends.get("leo"); w.vault.friends.delete("leo"); assert.equal(await w.vault.leave("sam"), 1); assert.deepEqual(f.with, ["sam", "maya"]); // nowhere to go, so nothing moves
  w.vault.friends.set("leo", leo); await w.pcs[1].off(); assert.equal(await w.vault.leave("sam"), 0); assert.deepEqual(f.with, ["maya", "leo"]); assert.equal((await pieces(w.pcs[0])).length, 0);
  assert.ok((await all(w.vault, f)).equals(data)); await w.end();
});
test("clears out half a copy after the app was closed in the middle", async () => {
  const w = await world({ speed: 2 * MB }), { at } = await w.file("a.zip", 600000); w.vault.add([at], { out: true }).catch(() => {});
  await nap(150); w.vault.paused = true; await nap(100); const left = async () => (await Promise.all(w.pcs.map(pieces))).flat().length; assert.ok((await left()) > 0); // stuck here, like a closed app
  const again = await Vault.open({ home: join(w.top, "home"), friends: w.friends, piece: PIECE, busy: async () => new Set() }); assert.equal(await left(), 0); assert.ok(existsSync(at)); assert.equal(again.files.length, 0);
  await again.add([at], { out: true }); assert.ok(!existsSync(at)); assert.ok(again.find("a.zip")); await w.end();
});
test("strangers can't get into a friend's folder", async () => {
  const w = await world(), { at } = await w.file("a.zip"); await w.vault.add([at]); const url = w.friends[0].url, name = (await pieces(w.pcs[0]))[0];
  assert.equal((await fetch(`${url}/piece/${name}`)).status, 403); assert.equal((await fetch(`${url}/piece/${name}`, { method: "DELETE", headers: { "x-when": String(Date.now()), "x-sign": "0".repeat(64) } })).status, 403);
  const wrong = new Friend({ id: "x", name: "x", url, key: randomBytes(32) }); await assert.rejects(wrong.room(), /403/); await assert.rejects(w.friends[0].get("../../home/key"), /doesn't have it|403/); await assert.rejects(w.friends[0].get("..%2f..%2fhome%2fkey"), /doesn't have it/);
  await w.end();
});
test("shows up as a real drive, in the folders they came from", { skip: process.platform === "win32" || (process.platform === "linux" && !process.env.DBUS_SESSION_BUS_ADDRESS) }, async () => { // Windows has its own test

  const w = await world(), one = await w.file("Movies/Été & <lake>.mov", 300000), two = await w.file("50% off #1.pdf"); await w.vault.add([one.at, two.at], { out: true });
  const drive = await serveDrive({ vault: w.vault, root: w.mine }), at = join(w.top, "drive"), shown = await mount(drive, at); assert.equal(shown.at, at, shown.no);
  const sh = (command, ...args) => new Promise((done) => execFile(command, args, { encoding: "buffer", maxBuffer: 1e8, timeout: 15000 }, (fail, out, err) => done({ fail: fail && err.toString(), out }))); // from outside, the way Finder would: this process can't wait on its own drive
  try {
    assert.deepEqual((await sh("ls", at)).out.toString().trim().split("\n"), ["50% off #1.pdf", "Movies"]); assert.equal((await sh("ls", join(at, "Movies"))).out.toString().trim().normalize("NFC"), "Été & <lake>.mov");
    assert.ok((await sh("cat", join(at, "Movies/Été & <lake>.mov"))).out.equals(one.data)); await w.pcs[0].off(); assert.ok((await sh("cat", join(at, "50% off #1.pdf"))).out.equals(two.data));
    await sh("touch", join(at, "new.txt")); assert.ok(!(await sh("ls", at)).out.toString().includes("new.txt")); // some versions of touch don't say when it didn't work
    assert.match((await sh("rm", "-f", join(at, "50% off #1.pdf"))).fail, NO);
    const three = await w.file("later.zip"); await w.pcs[0].on(); await w.vault.add([three.at], { out: true }); let seen = 0; const start = Date.now(); while (Date.now() - start < 20000 && !(seen = (await sh("ls", at)).out.toString().includes("later.zip"))) await nap(250); console.log(`a new file showed up in the drive after ${Date.now() - start} ms`); assert.ok(seen);
  } finally { await shown.stop(); }
  const bare = drive.url.replace(/\/[0-9a-f]{32}\//, "/0/"); assert.equal((await fetch(bare)).status, 404);
  const some = await fetch(`${drive.url}${encodeURIComponent("50% off #1.pdf")}`, { headers: { Range: "bytes=10-19" } }); assert.equal(some.status, 206); assert.ok(Buffer.from(await some.arrayBuffer()).equals(two.data.subarray(10, 20)));
  await drive.stop(); await w.end();
});
