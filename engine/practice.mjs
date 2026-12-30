// The real thing, on made-up files: node engine/practice.mjs
// Everything lives in practice/: a pretend computer, and four pretend friends whose "PCs" are separate programs with their own folders.
// The locking, copying, checking, deleting and the drive in Finder are all real. Your own files are never touched.
import { fork } from "node:child_process";
import { crc32, deflateSync } from "node:zlib";
import { randomBytes } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { startApp } from "./app.mjs";
import { DAY } from "./check.mjs";
import { mount, serveDrive } from "./drive.mjs";
import { Friend } from "./friend.mjs";
import { Vault } from "./vault.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), TOP = process.env.PRACTICE ?? join(HERE, "..", "practice"), MARK = join(TOP, ".storage-share-practice");
const MINE = join(TOP, "My computer"), MB = 1e6, SIZE = 500 * MB, SPEED = 14 * MB;
const PEOPLE = [["sam", "Sam", 200, true], ["maya", "Maya", 200, true], ["leo", "Leo", 100, false], ["dad", "Dad", 100, true]];

/* ---- made-up files that really open */

function png(mb, [r, g, b]) { // rolling hills, with nothing squeezed so it's as big as we want
  const w = Math.round(Math.sqrt((mb * MB) / 3)), h = w, raw = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0, i = 0; y < h; y++) { i++; for (let x = 0; x < w; x++) { const hill = [0.45, 0.6, 0.78].filter((at, n) => y / h > at + Math.sin((x / w) * (5 + n * 2) + n * 2) * 0.07).length, light = hill ? 1 - hill * 0.24 : 0.75 + (y / h) * 0.5; raw[i++] = Math.min(255, r * light + (hill ? 0 : 60)); raw[i++] = Math.min(255, g * light + (hill ? 0 : 40)); raw[i++] = Math.min(255, b * light); } }
  const part = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), part("IHDR", head), part("IDAT", deflateSync(raw, { level: 0 })), part("IEND", Buffer.alloc(0))]);
}
function wav(mb) { // a little tune
  const n = Math.floor((mb * MB) / 2), out = Buffer.alloc(44 + n * 2), notes = [262, 330, 392, 523, 392, 330, 294, 349, 440, 587, 440, 349];
  out.write("RIFF"); out.writeUInt32LE(36 + n * 2, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(44100, 24); out.writeUInt32LE(88200, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const t = i / 44100, beat = t % 0.4; out.writeInt16LE(Math.sin(t * notes[Math.floor(t / 0.4) % notes.length] * 6.2832) * Math.exp(-beat * 6) * 9000, 44 + i * 2); }
  return out;
}
function pdf(mb, title) {
  const pad = randomBytes((mb * MB) / 2).toString("hex"), text = `BT /F1 40 Tf 72 420 Td (${title}) Tj ET`;
  const parts = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 612] /Contents 4 0 R /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> >> >> >>", `<< /Length ${text.length} >>\nstream\n${text}\nendstream`, `<< /Length ${pad.length} >>\nstream\n${pad}\nendstream`];
  let out = "%PDF-1.4\n"; const at = parts.map((p, i) => { const start = out.length; out += `${i + 1} 0 obj\n${p}\nendobj\n`; return start; }), end = out.length;
  return Buffer.from(`${out}xref\n0 6\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${end}\n%%EOF\n`);
}
function zip(files) {
  const body = [], list = []; let at = 0;
  for (const [name, data] of files) {
    const info = Buffer.alloc(26); info.writeUInt16LE(20, 0); info.writeUInt32LE(0x58210000, 6); info.writeUInt32LE(crc32(data), 10); info.writeUInt32LE(data.length, 14); info.writeUInt32LE(data.length, 18); info.writeUInt16LE(name.length, 22);
    body.push(Buffer.from("PK\x03\x04"), info, Buffer.from(name), data);
    const more = Buffer.alloc(14); more.writeUInt32LE(at, 10); list.push(Buffer.from("PK\x01\x02"), Buffer.from([20, 0]), info, more, Buffer.from(name)); at += 30 + name.length + data.length;
  }
  const dir = Buffer.concat(list), end = Buffer.alloc(18); end.writeUInt16LE(files.length, 4); end.writeUInt16LE(files.length, 6); end.writeUInt32LE(dir.length, 8); end.writeUInt32LE(at, 12);
  return Buffer.concat([...body, dir, Buffer.from("PK\x05\x06"), end]);
}

const PRESAVED = [["Pictures/Family photo.png", 500, () => png(9, [120, 190, 90])], ["Documents/Homework 2024.pdf", 420, () => pdf(5, "Homework 2024")], ["Downloads/Minecraft world.zip", 610, () => zip([["level.dat", randomBytes(12 * MB)], ["readme.txt", Buffer.from("My first world")]])]];
const STUFF = [
  // old, and nothing needs them
  ["Pictures/Lake trip/Sunset.png", 430, () => png(17, [250, 130, 90])], ["Pictures/Lake trip/Mountains.png", 430, () => png(15, [110, 140, 220])], ["Pictures/Halloween.png", 790, () => png(12, [240, 140, 40])],
  ["Downloads/Old mods.zip", 380, () => zip([["mods.bin", randomBytes(19 * MB)], ["readme.txt", Buffer.from("Old mods")]])], ["Music/Band practice.wav", 300, () => wav(14)], ["Documents/Science fair.pdf", 640, () => pdf(9, "Science fair")],
  // these have to stay: new, a project, something an AI agent uses, and a clip in an open edit
  ["Pictures/New wallpaper.png", 3, () => png(10, [180, 120, 230])], ["My game/package.json", 400, () => Buffer.from('{ "name": "my-game" }')], ["My game/art/title.png", 400, () => png(8, [90, 200, 190])],
  ["Documents/Robot helper/CLAUDE.md", 400, () => Buffer.from("Read voice.wav first.")], ["Documents/Robot helper/voice.wav", 400, () => wav(6)], ["Movies/Short film/film.blend", 400, () => Buffer.from("BLENDER")], ["Movies/Short film/clips/scene.png", 400, () => png(6, [200, 200, 120])],
];
async function make(list) { for (const [path, days, data] of list) { const at = join(MINE, path), when = new Date(Date.now() - days * DAY); await mkdir(dirname(at), { recursive: true }); await writeFile(at, data()); await utimes(at, when, when); } }
async function total(folder) { let sum = 0; for (const f of await readdir(folder, { recursive: true, withFileTypes: true }).catch(() => [])) if (f.isFile()) sum += (await stat(join(f.parentPath, f.name)).catch(() => ({ size: 0 }))).size; return sum; }

/* ---- the pretend friends */

const pcs = new Map();
function turnOn(friend, limit, speed) {
  return new Promise((done, fail) => {
    const pc = fork(join(HERE, "friend.mjs"), ["keep"]);
    pc.once("message", ({ port }) => { friend.url = `http://127.0.0.1:${port}`; friend.on = true; done(); }).once("error", fail);
    pc.send({ folder: join(TOP, `${friend.name}'s PC`), limit, key: friend.key.toString("hex"), speed });
    pcs.set(friend.id, pc);
  });
}
const turnOff = (friend) => new Promise((done) => { const pc = pcs.get(friend.id); pcs.delete(friend.id); friend.on = false; if (!pc) return done(); pc.once("exit", done); pc.kill(); });

async function build({ fresh = false } = {}) {
  const real = await stat(MARK).then(() => true, () => false);
  if (fresh && real) await rm(TOP, { recursive: true, force: true }); // only ever a folder this file made
  else if (!real && (await readdir(TOP).catch(() => [])).length) throw new Error(`${TOP} has something else in it`);
  const first = fresh || !real, app = join(TOP, "app"), limits = Object.fromEntries(PEOPLE.map(([id, , mb]) => [id, mb * MB]));
  await mkdir(app, { recursive: true }); await writeFile(MARK, "Made by engine/practice.mjs. Safe to delete.\n");
  const saved = JSON.parse(await readFile(join(app, "practice.json"), "utf8").catch(() => "null")) ?? { keys: Object.fromEntries(PEOPLE.map(([id]) => [id, randomBytes(32).toString("hex")])), base: 0, settings: { days: 180, auto: false, leave: [] } };
  const save = () => writeFile(join(app, "practice.json"), JSON.stringify(saved));
  const friends = PEOPLE.map(([id, name]) => new Friend({ id, name, url: "http://127.0.0.1:1", key: Buffer.from(saved.keys[id], "hex") }));
  for (const f of friends) f.on = false;
  if (first) for (const f of friends) await turnOn(f, limits[f.id], 0);
  const vault = await Vault.open({ home: app, friends, piece: 512 * 1024 });
  vault.on("kept", ({ name, why }) => console.log(`${name} stayed: ${why}`));
  if (first) { // some files that were moved out a while ago
    await make(PRESAVED); await vault.add(PRESAVED.map(([p]) => join(MINE, p)), { out: true });
    await make(STUFF); saved.base = SIZE - 45 * MB - (await total(MINE)); await save(); // the rest of the pretend disk: apps and things
    for (const f of friends) await turnOff(f);
  }
  for (const [id, , , on] of PEOPLE) if (on) await turnOn(friends.find((f) => f.id === id), limits[id], SPEED);
  await vault.tidy(); // now that they're on, clear out anything a force quit left with them
  const at = join(TOP, "Storage Share"), drive = await serveDrive({ vault, root: MINE }), shown = process.env.NO_DRIVE ? { no: "off" } : await mount(drive, at, join(TOP, "drive helper"));
  if (shown.no) console.log(`No drive in Finder: ${shown.no}`);
  const guard = shown.at && process.platform === "darwin" ? fork(join(HERE, "drive.mjs"), ["guard", at]) : null;
  return {
    vault, friends, roots: [MINE], root: MINE, drive: shown.at, size: SIZE, min: 2 * MB, unit: { name: "MB", bytes: MB }, look: { device: "Practice Mac", practice: true }, settings: saved.settings, saveSettings: save,
    dates: async (files) => new Map(files.map((f) => [f.path, Math.max(f.info.mtimeMs, f.info.birthtimeMs)])), // Spotlight knows these were really made today
    left: async () => SIZE - saved.base - (await total(MINE)),
    turn: (id, on) => { const f = friends.find((x) => x.id === id); return on ? turnOn(f, limits[id], SPEED) : turnOff(f); },
    async stop() { await shown.stop?.(); if (guard) { guard.removeAllListeners(); guard.disconnect(); } await drive.stop(); for (const f of friends) await turnOff(f); },
  };
}

let world = await build({ fresh: process.argv.includes("--fresh") });
const { port } = await startApp({ port: Number(process.env.PORT ?? 4790), world, restart: async () => { await world.stop(); return (world = await build({ fresh: true })); } });
console.log(`Storage Share practice is at http://localhost:${port}`);
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => world.stop().finally(() => process.exit()));
