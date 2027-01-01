// The Storage Share drive in Finder and File Explorer. Your files show up in the folders they came from,
// and opening one gets it from a friend and unlocks it on the way. You can only read from it, so nothing in it can get messed up.
// On a Mac it speaks WebDAV, which macOS can show as a drive on its own. So can Linux. Windows gets them through windows.mjs.
import http from "node:http";
import { randomBytes } from "node:crypto";
import { mkdir, readdir, readlink, realpath, symlink, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, relative, sep } from "node:path";
import { execFile, spawn } from "node:child_process";
import { mountWindows } from "./windows.mjs";

export const TITLE = "Storage Share";
const run = (command, args) => new Promise((done) => execFile(command, args, { timeout: 20000 }, (fail, out, more) => done({ ok: !fail, text: `${out}${more}`.trim() })));
const xml = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const TYPES = { mov: "video/quicktime", mp4: "video/mp4", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", pdf: "application/pdf", wav: "audio/wav", mp3: "audio/mpeg", zip: "application/zip" };

// Every folder and file in the drive, by path. "root" is the folder on this computer that the top of the drive stands for.
// Files you dropped on the page are in "inbox".
export function tree(files, root, inbox) {
  const all = new Map([["", { kids: new Set(), time: 0 }]]);
  for (const file of files) {
    let path = relative(root, file.path).split(sep).join("/");
    if (path.startsWith("..") || /^[A-Za-z]:/.test(path) || path.startsWith("/")) path = `Other/${basename(file.path)}`;
    if (inbox && dirname(file.path) === inbox) path = `Dropped in/${basename(file.path)}`;
    path = path.normalize("NFC");
    for (let n = 2, first = path; all.has(path); n++) path = first.replace(/(\.[^./]*)?$/, ` (${n})$1`);
    const parts = path.split("/");
    for (let i = 0; i < parts.length; i++) {
      const at = parts.slice(0, i).join("/");
      if (!all.has(at)) all.set(at, { kids: new Set(), time: 0 });
      all.get(at).kids.add(parts.slice(0, i + 1).join("/")); all.get(at).time = Math.max(all.get(at).time, file.time);
    }
    all.set(path, { file, time: file.time });
  }
  return all;
}

// Friends send whole pieces, but programs often read a few KB at a time. So the last pieces stay in memory for a minute, and each one only has to come once.
// Only for opening files. The vault's own checks always go to the friends.
const PIECE = 4 * 1024 * 1024, KEEP = 8;
function remember(vault) {
  const recent = new Map();
  const get = async (file, from, to) => { const parts = []; for await (const part of vault.read(file, from, to)) parts.push(part); return parts.length === 1 ? parts[0] : Buffer.concat(parts); };
  const piece = (file, i, size) => {
    const name = `${file.id} ${i}`, one = recent.get(name) ?? { data: get(file, i * size, Math.min((i + 1) * size, file.size) - 1) }, drop = () => { if (recent.get(name) === one) recent.delete(name); };
    one.data.catch(drop); // so the next try asks again
    clearTimeout(one.timer); one.timer = setTimeout(drop, 60000); one.timer.unref();
    recent.delete(name); recent.set(name, one); // the newest is last
    if (recent.size > KEEP) recent.delete(recent.keys().next().value);
    return one.data;
  };
  return async function* (file, from, to) {
    const size = file.piece ?? PIECE;
    for (let i = Math.floor(from / size); i * size <= to; i++) { const data = await piece(file, i, size); yield data.subarray(Math.max(0, from - i * size), to - i * size + 1); }
  };
}

export async function serveDrive({ vault, root, inbox, port = 0 }) {
  const secret = randomBytes(16).toString("hex"), start = `/${secret}/${encodeURIComponent(TITLE)}`; // so other programs and web pages can't guess the address
  let all = tree(vault.files, root, inbox);
  const watching = new Set(), read = remember(vault);
  vault.on("change", () => { all = tree(vault.files, root, inbox); for (const fn of watching) fn(); });
  const row = (path, one) => `<D:response><D:href>${xml(`${start}/${path.split("/").map(encodeURIComponent).join("/")}${one.kids && path ? "/" : ""}`)}</D:href><D:propstat><D:prop><D:displayname>${xml(path.split("/").pop() || TITLE)}</D:displayname><D:resourcetype>${one.kids ? "<D:collection/>" : ""}</D:resourcetype>${one.file ? `<D:getcontentlength>${one.file.size}</D:getcontentlength><D:getetag>"${one.file.id}"</D:getetag>` : ""}<D:getlastmodified>${new Date(one.time || Date.now()).toUTCString()}</D:getlastmodified><D:creationdate>${new Date(one.time || Date.now()).toISOString()}</D:creationdate></D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>`;

  async function answer(q, r) {
    q.resume();
    const no = (code) => { r.writeHead(code); r.end(); };
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(q.headers.host ?? "") || !q.url.startsWith(`/${secret}`)) return no(404);
    if (q.method === "OPTIONS") { r.writeHead(200, { DAV: "1", "MS-Author-Via": "DAV", Allow: "OPTIONS, GET, HEAD, PROPFIND" }); return r.end(); }
    let path;
    try { path = decodeURIComponent(q.url.split("?")[0]).normalize("NFC").slice(secret.length + 2); } catch { return no(400); }
    const known = path.startsWith("by/") && vault.files.find((f) => f.id === path.slice(3)); // how Windows asks for one
    if (!known && path !== TITLE && !path.startsWith(`${TITLE}/`)) return no(404);
    path = path.slice(TITLE.length + 1).replace(/\/$/, "");
    const one = known ? { file: known, time: known.time } : path === ".metadata_never_index" ? { file: { size: 0, id: "none" }, time: 1 } : all.get(path); // tells Spotlight not to pull every file back to index it
    if (!one) return no(404);
    if (q.method === "PROPFIND") {
      r.writeHead(207, { "Content-Type": "application/xml; charset=utf-8" });
      return r.end(`<?xml version="1.0" encoding="utf-8"?><D:multistatus xmlns:D="DAV:">${row(path, one)}${one.kids && q.headers.depth !== "0" ? [...one.kids].map((kid) => row(kid, all.get(kid))).join("") : ""}</D:multistatus>`);
    }
    if (q.method !== "GET" && q.method !== "HEAD") return no(403); // read only
    if (!one.file) return no(405);
    const { file } = one, [, a, b] = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range ?? "") ?? [], part = Boolean(a || b);
    const from = a ? Number(a) : b ? Math.max(0, file.size - Number(b)) : 0, to = a && b ? Math.min(Number(b), file.size - 1) : file.size - 1;
    if (part && (from > to || from >= file.size)) { r.writeHead(416, { "Content-Range": `bytes */${file.size}` }); return r.end(); }
    // macOS asks for whole blocks while the rest is still coming, and if the last block is short it adds empty bytes to the end of the file. Saying no makes it wait for the real ending.
    if (part && b && Number(b) >= file.size && /WebDAVFS/.test(q.headers["user-agent"])) { r.writeHead(416, { "Content-Range": `bytes */${file.size}` }); return r.end(); }
    const head = { "Content-Type": TYPES[file.name?.split(".").pop().toLowerCase()] ?? "application/octet-stream", "Content-Length": to - from + 1, "Accept-Ranges": "bytes", ETag: `"${file.id}"`, "Last-Modified": new Date(one.time).toUTCString(), "X-Content-Type-Options": "nosniff", ...(part && { "Content-Range": `bytes ${from}-${to}/${file.size}` }) };
    if (q.method === "HEAD" || !file.size) { r.writeHead(part ? 206 : 200, head); return r.end(); }
    const pieces = read(file, from, to), first = await pieces.next().catch(() => null); // makes sure a friend is on before promising anything
    if (!first) return no(503);
    r.writeHead(part ? 206 : 200, head);
    for (let now = first; !now.done && !r.destroyed; now = await pieces.next()) if (!r.write(now.value)) await room(r);
    r.end();
  }
  const server = http.createServer((q, r) => answer(q, r).catch(() => { if (r.headersSent) r.destroy(); else { r.writeHead(500); r.end(); } }));
  await new Promise((done, fail) => server.once("error", fail).listen(port, "127.0.0.1", done));
  return { url: `http://127.0.0.1:${server.address().port}${start}/`, byId: `http://127.0.0.1:${server.address().port}/${secret}/by/`, list: () => all, onChange(fn) { watching.add(fn); return () => watching.delete(fn); }, stop: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }) };
}

// Waits until there's room to send more, or nobody's listening anymore.
const room = (r) => new Promise((go) => { const on = () => { r.off("drain", on); r.off("close", on); go(); }; r.on("drain", on); r.on("close", on); });

/* ---- putting it in Finder or File Explorer */

// home: where the app keeps its own things. → { at, stop } or { no }
export async function mount(drive, at, home) {
  if (process.platform === "darwin") {
    await unmount(at); // left over from last time
    await mkdir(at, { recursive: true });
    const { ok, text } = await run("/sbin/mount_webdav", ["-S", "-v", TITLE, drive.url, at]);
    return ok ? { at, stop: () => unmount(at) } : { no: text || "macOS couldn't show the drive" };
  }
  if (process.platform === "win32") return mountWindows(drive, at, home);
  if (process.platform === "linux") return mountLinux(drive.url, at);
  return { no: "This computer can't show the drive" };
}
// Linux desktops can open WebDAV by themselves (gvfs, part of GNOME, Cinnamon, Xfce and more), and it shows up in their files app.
// They keep it in an odd place, so there's a link to it in the usual one.
async function mountLinux(url, at) {
  const old = await readlink(at).catch(() => ""); if (/gvfs\/dav:/.test(old)) await unlink(at); // left over from last time
  const address = url.replace("http:", "dav:"), { ok, text } = await run("gio", ["mount", address]);
  if (!ok) return { no: text || "Install gvfs-backends to see the drive" };
  const places = [join(process.env.XDG_RUNTIME_DIR ?? `/run/user/${process.getuid()}`, "gvfs"), join(homedir(), ".gvfs")], port = new URL(url).port, stop = async () => { if (/gvfs\/dav:/.test(await readlink(at).catch(() => ""))) await unlink(at); await run("gio", ["mount", "-u", address]); };
  let found;
  for (let i = 0; i < 100 && !found; i++) { // it can take a few seconds the first time
    for (const place of places) { const name = (await readdir(place).catch(() => [])).find((n) => n.startsWith("dav:") && n.includes(`port=${port}`)); if (name) found ??= join(place, name); }
    if (!found) await new Promise((r) => setTimeout(r, 100));
  }
  if (!found) { await stop(); return { no: "Install gvfs-fuse to see the drive" }; }
  try { await symlink(found, at); } catch { await stop(); return { no: `There's something else called ${basename(at)} in your home folder` }; }
  return { at, stop };
}
export async function unmount(at) { // for a Mac. On Windows the folder stops by itself.
  if (process.platform !== "darwin") return;
  const real = join(await realpath(dirname(at)).catch(() => dirname(at)), basename(at)); // the list shows /private/var where we'd say /var
  if ((await run("/sbin/mount", [])).text.includes(` on ${real} (`)) await run("/sbin/umount", ["-f", real]);
}
export const show = (path) => process.env.QUIET ? console.log(`would open ${path}`) : run({ darwin: "/usr/bin/open", win32: "explorer" }[process.platform] ?? "xdg-open", [path]);

// The app in its own window. A Mac and Windows have their own app for that (see desktop/), so this is mostly for Linux.
export async function openWindow(url) {
  if (process.platform === "linux" && !process.env.QUIET) for (const browser of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "brave-browser"]) {
    if (!(await run("sh", ["-c", `command -v ${browser}`])).ok) continue;
    spawn(browser, [`--app=${url}`, "--class=storage-share", "--window-size=1180,820"], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
    return;
  }
  await show(url); // any other browser shows it in a tab
}

// Takes the drive away if the app gets killed, so Finder isn't left holding a dead one.
if (process.send && process.argv[2] === "guard") process.on("disconnect", () => unmount(process.argv[3]).then(() => process.exit()));
