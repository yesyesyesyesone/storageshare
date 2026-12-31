import { test } from "node:test";
import assert from "node:assert/strict";
import { link, mkdir, mkdtemp, open, rm, symlink, utimes, writeFile } from "node:fs/promises";
import { dirname, join, sep } from "node:path";
import { tmpdir } from "node:os";
import { agentFolders, check, DAY } from "./check.mjs";

const OLD = 400, dates = async (files) => new Map(files.map((f) => [f.path, Math.max(f.info.atimeMs, f.info.mtimeMs)])); // Spotlight would say these were all added today
async function home(files) {
  const root = await mkdtemp(join(tmpdir(), "check-"));
  for (const [path, days = OLD, size = 50000] of files) {
    const at = join(root, path), when = new Date(Date.now() - days * DAY);
    await mkdir(dirname(at), { recursive: true }); await writeFile(at, Buffer.alloc(size, 1)); await utimes(at, when, when);
  }
  return root;
}
const look = async (root, more) => (await check({ roots: [root], min: 1000, dates, ...more })).old.map((f) => f.path.slice(root.length + 1).split(sep).join("/")).sort();

test("picks old files you only open", async () => {
  const root = await home([["Movies/trip.mov"], ["Downloads/game.dmg"], ["Pictures/2023/lake.png"], ["Documents/slides.pdf"], ["Music/song.wav"], ["Desktop/stuff.ZIP"]]);
  assert.deepEqual(await look(root), ["Desktop/stuff.ZIP", "Documents/slides.pdf", "Downloads/game.dmg", "Movies/trip.mov", "Music/song.wav", "Pictures/2023/lake.png"]);
  await rm(root, { recursive: true });
});
test("leaves new, small and unknown files", async () => {
  const root = await home([["Movies/new.mov", 3], ["Movies/almost.mov", 179], ["Movies/just.mov", 181], ["Movies/tiny.mov", OLD, 10], ["Documents/save.dat"], ["Documents/data.sqlite"], ["Documents/no-ending"], ["Documents/run.sh"]]);
  assert.deepEqual(await look(root), ["Movies/just.mov"]);
  assert.deepEqual(await look(root, { days: 30 }), ["Movies/almost.mov", "Movies/just.mov"]);
  await rm(root, { recursive: true });
});
test("a file you opened lately stays, even if it never changed", async () => {
  const root = await home([["Movies/seen.mov"]]);
  await utimes(join(root, "Movies/seen.mov"), new Date(), new Date(Date.now() - OLD * DAY));
  assert.deepEqual(await look(root), []);
  await rm(root, { recursive: true });
});
test("never goes into apps, system folders or hidden ones", async () => {
  const root = await home([["Library/Caches/a.mov"], ["Applications/Game.app/Contents/intro.mp4"], ["Downloads/Tool.app/Contents/help.pdf"], [".hidden/a.mov"], ["Pictures/Photos Library.photoslibrary/originals/a.heic"], ["Games/Racer/racer.exe"], ["Games/Racer/movies/intro.mp4"], ["AppData/Local/a.zip"], ["Movies/.secret.mov"], ["Movies/CapCut/User Data/Cache/a.mov"], ["Documents/Adobe/Premiere/b.mov"]]);
  assert.deepEqual(await look(root), []);
  await rm(root, { recursive: true });
});
test("leaves everything in a project, all the way down", async () => {
  const root = await home([["code/site/package.json"], ["code/site/public/video/hero.mp4"], ["Documents/repo/.git/HEAD"], ["Documents/repo/media/a.png"], ["py/requirements.txt"], ["py/data/set.zip"]]);
  assert.deepEqual(await look(root), []);
  await rm(root, { recursive: true });
});
test("leaves what your AI agents work with", async () => {
  const root = await home([["Videos stuff/CLAUDE.md"], ["Videos stuff/clips/a.mp4"], ["bot/.claude/settings.json"], ["bot/voice.wav"], ["Documents/My Show/finished/1/a.mp4"], ["Documents/other.mp4"], [".claude/CLAUDE.md"]]);
  await writeFile(join(root, ".claude/CLAUDE.md"), "- **Folder:** `~/Documents/My Show/`\n  - videos: `~/Documents/My Show/finished/<id>/`\nsave to ~/Documents/ please, and ~ is home, see ~/nowhere/x");
  const leave = await agentFolders(root);
  assert.deepEqual(leave.map((p) => p.slice(root.length + 1).split(sep).join("/")).sort(), ["Documents/My Show", "Documents/My Show/finished"]);
  assert.deepEqual(await look(root, { leave }), ["Documents/other.mp4"]);
  await rm(root, { recursive: true });
});
test("leaves clips an open edit uses, but one stray project doesn't freeze all of Documents", async () => {
  const root = await home([["Movies/Film/edit/cut.prproj"], ["Movies/Film/footage/a.mov"], ["Movies/Film/b.mov"], ["Movies/other/c.mov"], ["Documents/thing.blend"], ["Documents/old/d.pdf"], ["Downloads/package.json"], ["Downloads/e.zip"], ["Downloads/setup.exe"]]);
  assert.deepEqual(await look(root), ["Documents/old/d.pdf", "Downloads/e.zip", "Movies/other/c.mov"]);
  await rm(root, { recursive: true });
});
test("leaves links, and files that are open or a mounted disk", async () => {
  const root = await home([["Movies/a.mov"], ["Movies/twin.mov"], ["Movies/open.mov"], ["Downloads/disk.dmg"]]);
  await symlink(join(root, "Movies/a.mov"), join(root, "Movies/link.mov")); await link(join(root, "Movies/twin.mov"), join(root, "Movies/twin2.mov"));
  assert.deepEqual(await look(root, { busy: async () => new Set([join(root, "Movies/open.mov"), join(root, "Downloads/disk.dmg")]) }), ["Movies/a.mov"]);
  await rm(root, { recursive: true });
});
test("sees for itself that a file is open", { skip: process.platform === "win32" }, async () => {
  const { realpath } = await import("node:fs/promises"), root = await realpath(await home([["Movies/a.mov"], ["Movies/open.mov"]])), hold = await open(join(root, "Movies/open.mov"));
  assert.deepEqual(await look(root), ["Movies/a.mov"]);
  await hold.close(); await rm(root, { recursive: true });
});
