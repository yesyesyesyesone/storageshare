// Storage Share, for real: node engine/start.mjs
// Your real friends over the internet, your real drives, your real old files. It only moves a file when you tell it to.
//
// To try it with one computer, open a second one that pretends to be a friend's PC (it has its own folder and can't see your files):
//   node engine/start.mjs --test Sam
//
// --open   shows it in a window or your browser        --quit   closes the one that's open
// --app    how the double-click app starts it: it stops when the app does
import net from "node:net";
import { fork } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, hostname, userInfo } from "node:os";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startApp } from "./app.mjs";
import { disks, space } from "./disks.mjs";
import { mount, openWindow, serveDrive } from "./drive.mjs";
import { People } from "./people.mjs";
import { Vault } from "./vault.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), GB = 1e9, args = process.argv.slice(2), value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const test = value("--test"), app = args.includes("--app");
let port = Number(value("--port") ?? process.env.PORT ?? (test ? 4791 : 4795));
if (test !== null && !/^[\w ]{1,20}$/.test(test ?? "")) { console.log("Give the test PC a name, like: --test Sam"); process.exit(1); }
const taken = (port) => new Promise((done) => { const s = net.connect(port, "127.0.0.1", () => { s.destroy(); done(true); }).on("error", () => done(false)); });

const TESTS = process.env.STORAGE_SHARE_TESTS ?? join(HERE, "..", "test PCs");
const HOME = test ? join(TESTS, test, "app") : { darwin: join(homedir(), "Library", "Application Support", "Storage Share"), win32: join(process.env.LOCALAPPDATA ?? homedir(), "Storage Share") }[process.platform] ?? join(homedir(), ".local", "share", "storage-share");
const root = test ? join(TESTS, test, "Files") : homedir(), inbox = join(HOME, "Dropped in"), at = test ? join(TESTS, test, "Storage Share") : join(homedir(), "Storage Share");
await mkdir(HOME, { recursive: true, mode: 0o700 }); await mkdir(root, { recursive: true });

// Two copies at once would write over each other's files, so the second one only shows the first.
const NOTE = join(HOME, "running.json"), other = JSON.parse(await readFile(NOTE, "utf8").catch(() => "null"));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (fail) { return fail.code === "EPERM"; } };
const already = other && other.pid !== process.pid && alive(other.pid) && await taken(other.port);
if (args.includes("--quit")) {
  if (!already) { console.log("Storage Share isn't open"); process.exit(); }
  await fetch(`http://localhost:${other.port}/api/do`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ what: "quit" }) }).catch(() => {});
  for (let i = 0; i < 40 && alive(other.pid); i++) await new Promise((r) => setTimeout(r, 250));
  console.log(alive(other.pid) ? "It's still closing" : "Closed"); process.exit();
}
if (already) { const url = `http://localhost:${other.port}`; console.log(`Storage Share is already open at ${url}`); if (args.includes("--open")) await openWindow(url); process.exit(); }
if (!test && !args.includes("--port") && !process.env.PORT) while (await taken(port)) port++;
if (await taken(port)) { console.log(`Something else is using port ${port}. Try: node engine/start.mjs --port ${port + 5}`); process.exit(1); }
await writeFile(NOTE, JSON.stringify({ pid: process.pid, port }));

function computerName() {
  if (test) return `${test}'s test PC`;
  if (process.platform === "darwin") try { return execFileSync("/usr/sbin/scutil", ["--get", "ComputerName"], { encoding: "utf8" }).trim() || "Mac"; } catch {}
  return hostname().replace(/\.local$/, "");
}
const user = (() => { try { return userInfo().username; } catch { return "Me"; } })();

const settings = { days: 180, auto: false, leave: [], disk: null, ...JSON.parse(await readFile(join(HOME, "settings.json"), "utf8").catch(() => "{}")) };
const saveSettings = () => writeFile(join(HOME, "settings.json"), JSON.stringify(settings));

let people;
const own = (d) => (d.main ? HOME : join(d.at, "Storage Share")); // where friends' files go on a drive
// Every drive, how full it is, and how much of that is friends' files.
async function drives() {
  const list = test ? [{ name: "Pretend drive", at: HOME, main: true }] : await disks(), chosen = list.find((d) => d.at === settings.disk) ?? list[0], all = [];
  for (const d of list) {
    const using = d === chosen && people ? people.friends.reduce((sum, f) => sum + people.using(f.id), 0) : 0;
    const room = test ? { size: 500 * GB, free: 300 * GB - using } : await space(d.at).catch(() => null);
    if (room) all.push({ ...d, ...room, using, sharing: d === chosen });
  }
  return all;
}
// What you could still give away: a tenth of the drive always stays free, and space you already promised counts as gone.
async function spare() {
  const d = (await drives()).find((x) => x.sharing);
  if (!d) return 0;
  const promised = people.friends.reduce((sum, f) => sum + Math.max(0, f.gets - people.using(f.id)), 0) + people.codes.filter((c) => c.kind === "give" && !c.by).reduce((sum, c) => sum + c.size, 0);
  return Math.max(0, d.free - promised - d.size * 0.1);
}
people = await People.open({ home: HOME, name: test ?? user[0].toUpperCase() + user.slice(1), pc: computerName(), pretend: Boolean(test), spare, folder: async (id) => join(own((await drives()).find((d) => d.sharing)), "For friends", id.slice(0, 16)) });

const vault = await Vault.open({ home: HOME, friends: [...people.far.values()] });
vault.pretend = Boolean(test);
people.on("friend", (f) => vault.friends.set(f.id, people.far.get(f.id)));
people.on("on", () => { vault.tidy().catch(() => {}); if (vault.files.length) vault.write(); }); // they may have missed the newest list

const drive = await serveDrive({ vault, root, inbox }), shown = test || process.env.NO_DRIVE ? { no: "off" } : await mount(drive, at, HOME);
if (shown.no && shown.no !== "off") console.log(`No drive: ${shown.no}`);
const guard = shown.at && process.platform === "darwin" ? fork(join(HERE, "drive.mjs"), ["guard", at]) : null;

const world = {
  vault, people, drives, settings, saveSettings, root, inbox, roots: [root], unit: { name: "GB", bytes: GB }, min: test ? 1e6 : undefined,
  get friends() { return [...people.far.values()]; }, drive: shown.at, look: { test: Boolean(test) }, quit: () => stop(),
  async shareFrom(which) {
    const all = await drives(), d = all[which];
    if (!d) return { no: "That drive isn't plugged in" };
    if (d.sharing) return {};
    if (all.find((x) => x.sharing)?.using) return { no: "Your friends already have files on the other drive" };
    const promised = people.friends.reduce((sum, f) => sum + f.gets, 0);
    if (d.free - d.size * 0.1 < Math.max(10 * GB, promised)) return { no: `${d.name} is too full` };
    settings.disk = d.at;
    for (const f of people.friends) f.folder = join(own(d), "For friends", f.id.slice(0, 16));
    for (const f of people.friends) await people.ready(f);
    await saveSettings(); await people.save();
    return {};
  },
};
await startApp({ port, world });
console.log(`Storage Share is at http://localhost:${port}`);
if (args.includes("--open")) openWindow(`http://localhost:${port}`);

let stopping = false;
async function stop() { if (stopping) return; stopping = true; await Promise.all([people.close(), shown.stop?.(), rm(NOTE, { force: true })]); if (guard) { guard.removeAllListeners(); guard.disconnect(); } process.exit(); }
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, stop);
if (app) process.stdin.on("end", stop).on("error", stop).resume(); // the app holds on to this, so it ends when the app does, even if the app crashed
