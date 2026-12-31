import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { homedir, tmpdir } from "node:os";
import { serveDrive } from "./drive.mjs";
import { build, mountWindows, nameFor } from "./windows.mjs";

const { PSModulePath, ...env } = process.env, WINDOWS = process.platform === "win32", nap = (ms) => new Promise((r) => setTimeout(r, ms)), hash = (b) => createHash("sha256").update(b).digest("hex");
// A vault with only the parts the drive uses.
function pretend(files) {
  const v = Object.assign(new EventEmitter(), { files: [], data: new Map(), off: false, slow: 0, asked: 0, add(path, data) { const f = { id: randomBytes(16).toString("hex"), name: path.split(/[\\/]/).pop(), path, size: data.length, time: Date.parse("2024-05-01T10:00:00Z") }; v.data.set(f.id, data); v.files.push(f); return f; },
    async *read(file, from, to) { v.asked++; await nap(v.slow); if (v.off) throw new Error("off"); for (let i = from; i <= to; i += 1e6) yield v.data.get(file.id).subarray(i, Math.min(to + 1, i + 1e6)); } });
  for (const [path, data] of files) v.add(path, data);
  return v;
}

test("names that Windows doesn't allow", () => {
  assert.equal(nameFor("Movies/what? <1:2>.mov"), "Movies/what_ _1_2_.mov"); assert.equal(nameFor("con/aux.txt/Contract. "), "con_/aux_.txt/Contract__"); assert.equal(nameFor("Été/a.b.zip"), "Été/a.b.zip");
});

test("tells the helper about every file, and gives it the parts it asks for", async () => {
  const top = await mkdtemp(join(tmpdir(), "drive-")), v = pretend([["/home/me/Movies/Été.mov", randomBytes(9000)], ["/home/me/A.pdf", randomBytes(50)], ["/home/me/a.pdf", randomBytes(60)]]), drive = await serveDrive({ vault: v, root: "/home/me" });
  // A stand-in for Drive.exe that writes down what it hears.
  await writeFile(join(top, "helper.mjs"), `import { writeFileSync } from "node:fs"; import { createInterface } from "node:readline"; const [folder, address] = process.argv.slice(2); let list = []; console.log("ready");
    for await (const line of createInterface({ input: process.stdin })) { const p = line.split("\\t"); if (p[0] === "list") list = []; else if (p[0] === "file") { const r = await fetch(address + p[1], { headers: { Range: "bytes=10-19" } }); list.push([p[4], Number(p[2]), r.status, Buffer.from(await r.arrayBuffer()).toString("hex")]); } else if (p[0] === "end") { writeFileSync(folder, JSON.stringify(list)); console.log("listed"); } } writeFileSync(folder + ".bye", "");`);
  const at = join(top, "heard.json"), shown = await mountWindows(drive, at, top, [process.execPath, join(top, "helper.mjs")]), heard = async () => JSON.parse(await readFile(at, "utf8"));
  assert.deepEqual(await heard(), v.files.map((f, i) => [["Movies/Été.mov", "A.pdf", "a (2).pdf"][i], f.size, 206, v.data.get(f.id).subarray(10, 20).toString("hex")]));
  v.files.shift(); v.emit("change"); for (let i = 0; i < 40 && (await heard()).length !== 2; i++) await nap(50); assert.equal((await heard()).length, 2);
  assert.equal((await fetch(drive.byId + "nope")).status, 404); assert.equal((await fetch(drive.byId.replace(/[0-9a-f]{32}/, "0") + v.files[0].id)).status, 404);
  await shown.stop(); assert.ok(existsSync(`${at}.bye`)); await drive.stop(); await rm(top, { recursive: true });
  assert.match((await mountWindows({ byId: "" }, at, top, [process.execPath, "-e", "console.log('no it broke')"])).no, /it broke/);
});

// Only a real Windows can say if this part works.
test("shows up in File Explorer, takes no space, and opens", { skip: !WINDOWS }, async (t) => {
  const top = await mkdtemp(join(homedir(), "storage-share-test-")), at = join(top, "Storage Share"), home = join(top, "app"), root = "C:\\Users\\me";
  const big = randomBytes(9e6 + 123), v = pretend([[`${root}\\Movies\\Été & more.mov`, big], [`${root}\\small.pdf`, randomBytes(700)], [`${root}\\empty.txt`, Buffer.alloc(0)], [`${root}\\Movies\\second.zip`, randomBytes(3e6)]]), drive = await serveDrive({ vault: v, root });
  const sh = (command) => new Promise((done) => execFile("powershell", ["-NoProfile", "-Command", command], { env, timeout: 60000 }, (fail, out, err) => done({ fail: fail && `${err}`, out: out.trim() }))); // from another program, like opening it for real
  const sum = (path) => sh(`(Get-FileHash -Algorithm SHA256 -LiteralPath '${path}').Hash.ToLower()`), onDisk = async (path) => (await stat(path)).blocks * 512;
  const made = await build(home); assert.equal(made.no, undefined, made.no);
  let shown = await mountWindows(drive, at, home); assert.equal(shown.no, undefined, shown.no);
  const movie = join(at, "Movies", "Été & more.mov"), second = join(at, "Movies", "second.zip"), small = join(at, "small.pdf");
  try {
    await t.test("lists every file with its size and date, with nothing on the disk", async () => {
      assert.deepEqual((await readdir(at, { recursive: true })).sort(), ["Movies", join("Movies", "second.zip"), join("Movies", "Été & more.mov"), "empty.txt", "small.pdf"].sort());
      const s = await stat(movie); assert.equal(s.size, big.length); assert.equal(s.mtimeMs, v.files[0].time); assert.equal(await onDisk(movie), 0); assert.equal(v.asked, 0);
    });
    await t.test("opens, and it's the same file", async () => { const r = await sum(movie); assert.equal(r.out, hash(big), r.fail); assert.equal((await sum(small)).out, hash(v.data.get(v.files[1].id))); assert.equal((await sum(join(at, "empty.txt"))).out, hash("")); t.diagnostic(`the 9 MB file takes ${await onDisk(movie)} bytes after opening it`); });
    await t.test("gets only the part a program asks for", async () => { const r = await sh(`$f=[IO.File]::OpenRead('${second}'); $f.Position=2000000; $b=New-Object byte[] 16; [void]$f.Read($b,0,16); $f.Close(); [BitConverter]::ToString($b).Replace('-','').ToLower()`); assert.equal(r.out, v.data.get(v.files[3].id).subarray(2000000, 2000016).toString("hex"), r.fail); });
    await t.test("gives the space back", async () => { await shown.freeUp(); assert.equal(await onDisk(movie), 0); assert.ok((await stat(movie)).size === big.length); });
    await t.test("can't be changed by accident", async () => { assert.ok((await sh(`Add-Content -LiteralPath '${small}' -Value x -ErrorAction Stop`)).fail); });
    await t.test("says no quickly when no friend is on, and works again after", async () => { v.off = true; const start = Date.now(); assert.ok((await sum(movie)).fail); assert.ok(Date.now() - start < 30000); v.off = false; assert.equal((await sum(movie)).out, hash(big)); });
    await t.test("waits more than a minute for a slow friend", async () => { await shown.freeUp(); v.slow = 70000; const r = await new Promise((done) => execFile("powershell", ["-NoProfile", "-Command", `(Get-FileHash -LiteralPath '${small}').Hash.ToLower()`], { env, timeout: 170000 }, (_, out) => done(out.trim()))); v.slow = 0; assert.equal(r, hash(v.data.get(v.files[1].id))); });
    await t.test("adds and takes away files, and never touches yours", async () => {
      await writeFile(join(at, "mine.txt"), "mine"); v.files.splice(3, 1); v.add(`${root}\\New\\later.zip`, randomBytes(5000)); v.emit("change");
      for (let i = 0; i < 60 && (existsSync(second) || !existsSync(join(at, "New", "later.zip"))); i++) await nap(100);
      assert.ok(!existsSync(second)); assert.ok(existsSync(movie)); assert.equal((await stat(join(at, "New", "later.zip"))).size, 5000); assert.equal(await readFile(join(at, "mine.txt"), "utf8"), "mine");
    });
    await t.test("still there after closing and opening the app", async () => { await shown.stop(); const start = Date.now(); assert.ok((await stat(movie)).size === big.length); shown = await mountWindows(drive, at, home); assert.equal(shown.no, undefined, shown.no); assert.equal((await sum(movie)).out, hash(big)); t.diagnostic(`opened again in ${Date.now() - start} ms`); });
  } finally {
    await shown.stop?.();
    const bye = await new Promise((done) => execFile(made.exe, ["remove", at], (fail, out) => done(out.trim()))); assert.equal(bye, "removed"); assert.ok(!existsSync(movie)); assert.ok(existsSync(join(at, "mine.txt")));
    await drive.stop(); await rm(top, { recursive: true, force: true }).catch(() => {});
  }
});
