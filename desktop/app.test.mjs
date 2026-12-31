// Builds the app for this kind of computer and opens it for real, in a made-up home folder.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { linux, mac, windows } from "./build.mjs";

const { PSModulePath, ...plain } = process.env, ON = process.platform, nap = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (what, ms = 30000) => { for (const end = Date.now() + ms; Date.now() < end; await nap(200)) if (await what()) return true; return false; };
const sh = (command, ...args) => new Promise((done) => execFile(command, args, { env: plain, timeout: 60000, windowsHide: true }, (fail, out, err) => done(fail ? `failed: ${err}` : out.trim())));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

test("the app opens, shows the page and the drive, and closes without leaving anything behind", async (t) => {
  const top = await realpath(await mkdtemp(join(ON === "win32" ? homedir() : tmpdir(), "storage-share-app-"))), home = join(top, "home"); await mkdir(join(home, "Documents"), { recursive: true });
  const env = { ...plain, HOME: home, USERPROFILE: home, LOCALAPPDATA: join(home, "AppData", "Local"), CFFIXED_USER_HOME: home, QUIET: "1" }; delete env.PORT; await mkdir(env.LOCALAPPDATA, { recursive: true });
  const own = { darwin: join(home, "Library", "Application Support", "Storage Share"), win32: join(env.LOCALAPPDATA, "Storage Share") }[ON] ?? join(home, ".local", "share", "storage-share"), note = join(own, "running.json");
  let start, engine;
  if (ON === "darwin") { const { to } = await mac(join(top, "Test Storage Share.app")); start = [join(to, "Contents", "MacOS", "Storage Share")]; engine = join(to, "Contents", "Resources", "app", "engine", "start.mjs"); }
  if (ON === "win32") { const { to } = await windows(join(top, "Test Storage Share")); start = [join(to, "Storage Share.exe")]; engine = join(to, "app", "engine", "start.mjs"); }
  if (ON === "linux") { const { to } = await linux(join(top, "test.deb")); assert.doesNotMatch(await sh("dpkg-deb", "-x", to, join(top, "x")), /^failed/); const at = join(top, "x", "opt", "storage-share"); engine = join(at, "app", "engine", "start.mjs"); start = [join(at, "node"), engine, "--open"]; }
  const words = [], open = () => { const app = spawn(start[0], start.slice(1), { env, stdio: ["ignore", "pipe", "pipe"] }); for (const s of [app.stdout, app.stderr]) s.on("data", (d) => words.push(String(d))); return Object.assign(app, { gone: new Promise((done) => app.once("exit", done)) }); };
  const running = async () => { try { const n = JSON.parse(await readFile(note, "utf8")); return alive(n.pid) && (await fetch(`http://localhost:${n.port}/`)).ok ? n : null; } catch { return null; } };
  const quit = () => new Promise((done) => execFile(process.execPath, [engine, "--quit"], { env, timeout: 20000 }, (_, out) => done(out.trim())));
  let app = open();
  try {
    assert.ok(await until(running), `it never opened: ${words.join("")}`); let now = await running();
    const page = await (await fetch(`http://localhost:${now.port}/sample.js`)).text(), state = JSON.parse(page.split("SAMPLE.live = ")[1].replace(/;\s*$/, "")); assert.equal(state.friends.length, 0); assert.ok(state.disks[0].size > 0);
    await t.test("shows the drive", { skip: ON === "linux" && !process.env.DBUS_SESSION_BUS_ADDRESS }, () => assert.equal(state.drive, true, words.join("")));
    if (ON === "win32") await t.test("opens its own window", async () => assert.ok(await until(async () => Number(await sh("powershell", "-NoProfile", "-Command", `@(Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*--app=http://localhost:${now.port}*' }).Count`)) > 0)));
    await t.test("a second one doesn't start another engine", async () => { const second = open(); await Promise.race([second.gone, nap(4000)]); assert.equal((await running()).pid, now.pid); if (ON === "darwin") second.kill("SIGTERM"); await nap(500); assert.equal((await running())?.pid, now.pid); });
    await t.test("quits", async () => { assert.equal(await quit(), "Closed"); if (ON !== "linux") assert.equal(await Promise.race([app.gone, nap(15000).then(() => "still open")]), 0); assert.ok(!existsSync(note)); assert.equal(await quit(), "Storage Share isn't open"); });
    if (ON === "darwin") assert.ok(!(await sh("/sbin/mount")).includes(home));
    if (ON !== "linux") await t.test("the engine stops when the app crashes", async () => { app = open(); assert.ok(await until(running), words.join("")); now = await running(); app.kill("SIGKILL"); assert.ok(await until(() => !alive(now.pid), 15000)); assert.ok(!existsSync(note)); });
  } finally {
    app.kill("SIGKILL"); await quit(); if (ON === "win32") await sh("powershell", "-NoProfile", "-Command", `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*storage-share-app-*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }`);
    if (ON === "win32") { const helper = join(own, (await sh("cmd", "/c", "dir", "/b", join(own, "Drive-*.exe"))).split(/\r?\n/)[0]); if (existsSync(helper)) await sh(helper, "remove", join(home, "Storage Share")); }
    await nap(500); await rm(top, { recursive: true, force: true }).catch(() => {});
  }
});
