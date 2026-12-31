// Finds big files you haven't touched in a while and that nothing on your computer needs.
// It only looks at names, sizes and dates. It never opens, moves or changes a file.
// When it isn't sure about something, it leaves it alone.
import { lstat, readFile, readdir, readlink } from "node:fs/promises";
import { basename, dirname, extname, join, resolve, sep } from "node:path";
import { execFile } from "node:child_process";
import { homedir } from "node:os";

const words = (text) => new Set(text.trim().split(/\s+/));
export const DAY = 86400000;

// The only files it will ever pick: ones you open yourself, that no app needs to run.
const KINDS = {
  Video: words("mp4 mov m4v mkv avi webm wmv mpg mpeg"),
  Photo: words("jpg jpeg png heic heif tif tiff bmp gif raw dng cr2 cr3 nef arw"),
  Music: words("mp3 wav m4a flac aac aiff aif ogg"),
  Document: words("pdf docx doc pptx ppt xlsx epub"),
  Zip: words("zip rar 7z tar gz tgz"),
  Installer: words("dmg pkg msi iso"),
};
const kindOf = (name) => Object.keys(KINDS).find((kind) => KINDS[kind].has(extname(name).slice(1).toLowerCase()));

// Whole folders it never goes into.
const SYSTEM = words("Library Applications AppData ProgramData Windows WinSxS node_modules steamapps SteamLibrary Adobe Cache Caches Temp snap $Recycle.Bin Backups.backupdb").add("User Data").add("Application Support").add("Program Files").add("Program Files (x86)").add("System Volume Information");
const PACKAGES = words("app framework bundle plugin appex kext photoslibrary musiclibrary tvlibrary imovielibrary fcpbundle logicx band xcodeproj xcworkspace xcarchive playground pkg rtfd pages key numbers sparsebundle utm vmwarevm pvm"); // folders that act like one file
const PROJECT = words(".git .hg .svn package.json Cargo.toml go.mod pyproject.toml requirements.txt setup.py Pipfile Gemfile pom.xml build.gradle CMakeLists.txt Makefile Dockerfile compose.yml docker-compose.yml default.project.json ProjectSettings pyvenv.cfg .env"); // code
const AGENT = words("CLAUDE.md AGENTS.md GEMINI.md .claude .cursor .codex .mcp.json"); // your AI agents work in here
const SOFTWARE = words("exe dll so dylib asar pak"); // a program or game lives here
const EDITS = words("prproj aep drp blend rbxl rbxlx flp als ptx veg kdenlive c4d ma mb max psd ai indd sln csproj uproject unity"); // open projects, which use the files around them
const EVERYDAY = words("Desktop Documents Downloads Movies Videos Music Pictures Public"); // too general for one stray file to protect all of it

const within = (path, folder) => path === folder || path.startsWith(folder.endsWith(sep) ? folder : folder + sep);
const run = (command, args) => new Promise((done) => execFile(command, args, { maxBuffer: 1 << 28, timeout: 60000 }, (_, out) => done(out ?? "")));

// Folders your AI agents are told about in their own instructions.
export async function agentFolders(home = homedir()) {
  const found = new Set();
  for (const file of [".claude/CLAUDE.md", ".codex/AGENTS.md", ".gemini/GEMINI.md"]) {
    const text = await readFile(join(home, file), "utf8").catch(() => "");
    for (const [, quoted, plain] of text.matchAll(/[`"'(]((?:~|\/)\/?[^`"')\n]+)|(?:^|\s)((?:~|\/Users|\/home)\/[^\s`"')]+)/gm)) {
      let path = resolve((quoted ?? plain).split(/[<*{$]/)[0].replace(/^~/, home));
      const info = await lstat(path).catch(() => null);
      if (info && !info.isDirectory()) path = dirname(path);
      if (info && path !== home && within(path, home) && !(dirname(path) === home && EVERYDAY.has(basename(path)))) found.add(path);
    }
  }
  return [...found];
}

// When you last used each file. Takes the newest date there is, so it can only be too careful.
const fileDate = (info) => Math.max(info.atimeMs, info.mtimeMs, info.birthtimeMs);
export async function lastUsed(files) {
  const dates = new Map(files.map((f) => [f.path, fileDate(f.info)]));
  if (process.platform !== "darwin") return dates;
  for (let i = 0; i < files.length; i += 200) { // Spotlight also knows when you opened something and when it landed on this Mac
    const some = files.slice(i, i + 200), out = (await run("mdls", ["-raw", "-nullMarker", "-", "-name", "kMDItemLastUsedDate", "-name", "kMDItemDateAdded", ...some.map((f) => f.path)])).split("\0");
    if (out.length < some.length * 2) continue;
    some.forEach((f, n) => { for (const text of out.slice(n * 2, n * 2 + 2)) { const when = Date.parse(text.replace(" +0000", "Z").replace(" ", "T")); if (when > dates.get(f.path)) dates.set(f.path, when); } });
  }
  return dates;
}

// Files that are open right now, and disk images that are mounted.
export async function inUse(paths) {
  if (process.platform === "win32" || (paths && !paths.length)) return new Set(); // Windows won't let an open file be deleted anyway
  if (process.platform === "linux") { // it keeps a list itself, so nothing extra is needed
    const open = new Set(), add = (path) => { if (path.startsWith("/")) open.add(path); };
    for (const pid of (await readdir("/proc")).filter((n) => /^\d+$/.test(n))) {
      for (const n of await readdir(`/proc/${pid}/fd`).catch(() => [])) add(await readlink(`/proc/${pid}/fd/${n}`).catch(() => ""));
      for (const [, path] of (await readFile(`/proc/${pid}/maps`, "utf8").catch(() => "")).matchAll(/ (\/.+)$/gm)) add(path);
    }
    return open;
  }
  const [open, images] = await Promise.all([run("lsof", ["-w", "-n", "-P", "-Fn", ...(paths ? ["--", ...paths] : ["-u", String(process.getuid())])]), process.platform === "darwin" ? run("hdiutil", ["info"]) : ""]);
  return new Set([...open.matchAll(/^n(\/.*)$/gm), ...images.matchAll(/^image-path\s*: (.*)$/gm)].map((m) => m[1]));
}

// → { old: [{ path, name, kind, size, last }], alone: { folders: [{ path, why }], recent, small, unsure, cloud, busy, closed } }
export async function check({ roots, days = 180, min = 10e6, now = Date.now(), leave = [], dates = lastUsed, busy = inUse }) {
  const maybe = [], alone = { folders: [], recent: 0, small: 0, unsure: 0, cloud: 0, busy: 0, closed: 0 }, shields = new Set(leave.map((p) => resolve(p)));
  const queue = roots.map((r) => ({ path: resolve(r), top: true })), tops = new Set(queue.map((q) => q.path));

  async function folder({ path, top }) {
    const items = await readdir(path, { withFileTypes: true }).catch(() => { alone.closed++; return []; }); // not allowed in there
    const everyday = top || (tops.has(dirname(path)) && EVERYDAY.has(basename(path)));
    const has = (test) => items.some((item) => test(item.name));
    const why = has((n) => n === ".git") && !top ? "project" : everyday ? "" : has((n) => PROJECT.has(n)) ? "project" : has((n) => AGENT.has(n)) ? "agents" : has((n) => SOFTWARE.has(extname(n).slice(1).toLowerCase())) ? "app" : "";
    if (why) return void alone.folders.push({ path, why });
    for (const item of items) {
      const at = join(path, item.name), end = extname(item.name).slice(1).toLowerCase();
      if (EDITS.has(end)) { // the clips and pictures around an open project belong to it, one folder up too
        for (const near of [path, dirname(path)]) if (!tops.has(near) && !(tops.has(dirname(near)) && EVERYDAY.has(basename(near))) && [...tops].some((t) => within(near, t))) { shields.add(near); }
      }
      if (item.name.startsWith(".") || item.isSymbolicLink()) continue;
      if (item.isDirectory()) { if (SYSTEM.has(item.name) || PACKAGES.has(end)) alone.folders.push({ path: at, why: "app" }); else queue.push({ path: at }); continue; }
      if (!item.isFile()) continue;
      const kind = kindOf(item.name), info = await lstat(at).catch(() => null);
      if (!info) continue;
      if (!kind || info.nlink > 1) alone.unsure++;
      else if (info.size < min) alone.small++;
      else if (info.blocks === 0) alone.cloud++; // already only in iCloud or OneDrive
      else maybe.push({ path: at, name: item.name, kind, size: info.size, info });
    }
  }
  await new Promise((done, fail) => { // a few folders at a time
    let going = 0;
    const next = () => { while (going < 24 && queue.length) { going++; folder(queue.pop()).then(() => { going--; next(); }, fail); } if (!going && !queue.length) done(); };
    next();
  });

  const free = maybe.filter((f) => ![...shields].some((s) => within(f.path, s)));
  let [when, open] = await Promise.all([dates(free), busy()]); const old = [];
  if (free.some((f) => open.has(f.path))) { await new Promise((r) => setTimeout(r, 1500)); open = await busy(); } // the computer opens files for a moment itself, to index them
  for (const f of free) {
    const last = when.get(f.path);
    if (now - last < days * DAY) alone.recent++;
    else if (open.has(f.path)) alone.busy++;
    else old.push({ path: f.path, name: f.name, kind: f.kind, size: f.size, last });
  }
  for (const path of shields) alone.folders.push({ path, why: "in use" });
  return { old: old.sort((a, b) => b.size - a.size), alone };
}

// Just look, from the terminal: node engine/check.mjs [days]
if (import.meta.main) {
  const home = homedir(), days = Number(process.argv[2]) || 180, start = Date.now();
  const { old, alone } = await check({ roots: [home], days, leave: await agentFolders(home) });
  const gb = (n) => `${(n / 1e9).toFixed(1)} GB`, total = (list) => gb(list.reduce((sum, f) => sum + f.size, 0));
  console.log(`${total(old)} in ${old.length} files you haven't touched in ${days} days (took ${((Date.now() - start) / 1000).toFixed(1)}s, nothing was changed)`);
  for (const [kind, list] of Object.entries(Object.groupBy(old, (f) => f.kind))) console.log(`  ${kind}: ${total(list)} in ${list.length}`);
  for (const f of old.slice(0, 15)) console.log(`  ${gb(f.size).padStart(8)}  ${new Date(f.last).toISOString().slice(0, 7)}  ${f.path.replace(home, "~")}`);
  const count = Object.groupBy(alone.folders, (f) => f.why);
  console.log(`Left alone: ${Object.entries(count).map(([why, list]) => `${list.length} ${why} folders`).join(", ")}, ${alone.recent} used lately, ${alone.small} small, ${alone.unsure} not sure, ${alone.cloud} already in the cloud, ${alone.busy} open now, ${alone.closed} folders it isn't allowed into`);
}
