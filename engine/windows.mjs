// The Storage Share folder in File Explorer. windows/Drive.cs does the Windows part and this keeps it up to date.
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const SOURCE = join(dirname(fileURLToPath(import.meta.url)), "windows", "Drive.cs");
const run = (command, args) => new Promise((done) => execFile(command, args, { timeout: 60000, windowsHide: true }, (fail, out, more) => done({ ok: !fail, text: `${out}${more}`.trim() })));

// Every Windows PC has a C# compiler inside .NET Framework.
export const compiler = () => ["FrameworkArm64", "Framework64"].map((f) => join(process.env.SystemRoot ?? "C:\\Windows", "Microsoft.NET", f, "v4.0.30319", "csc.exe")).find(existsSync);

// So the helper gets made right here from the code you can read.
export async function build(home) {
  const code = await readFile(SOURCE), exe = join(home, `Drive-${createHash("sha256").update(code).digest("hex").slice(0, 12)}.exe`);
  if (existsSync(exe)) return { exe };
  const csc = compiler();
  if (!csc) return { no: "This Windows doesn't have .NET Framework 4, which the drive needs" };
  await mkdir(home, { recursive: true });
  const { ok, text } = await run(csc, ["/nologo", "/optimize", "/warnaserror-", "/target:exe", "/platform:anycpu", `/out:${exe}.new.exe`, SOURCE]);
  if (!ok) return { no: `The drive helper couldn't be made: ${text.slice(0, 1000)}` };
  await rename(`${exe}.new.exe`, exe);
  return { exe };
}

// Windows doesn't allow some names a Mac does.
export const nameFor = (path) => path.split("/").map((part) => part.replace(/[<>:"\\|?*\u0000-\u001f]/g, "_").replace(/[. ]+$/, (end) => "_".repeat(end.length)).replace(/^(con|prn|aux|nul|com\d|lpt\d)(?=\.|$)/i, "$1_")).join("/");

// → { at, stop } or { no }
export async function mountWindows(drive, at, home, command) {
  if (!command) { const made = await build(home); if (made.no) return made; command = [made.exe]; }
  const helper = spawn(command[0], [...command.slice(1), at, drive.byId], { windowsHide: true, stdio: ["pipe", "pipe", "inherit"] }), waiting = [];
  let heard, closed = false; const start = new Promise((done) => { heard = done; }), gone = new Promise((done) => helper.once("close", () => { closed = true; done(); }));
  helper.once("error", (fail) => heard(`no ${fail.message}`)); gone.then(() => { heard("no The drive helper stopped"); for (const w of waiting.splice(0)) w.done(); });
  helper.stdin.on("error", () => {}); // it stopped first
  createInterface({ input: helper.stdout }).on("line", (line) => {
    if (line === "ready" || line.startsWith("no ")) return heard(line);
    const i = waiting.findIndex((w) => w.word === line);
    if (i >= 0) return waiting.splice(i, 1)[0].done();
    if (!line.startsWith("stop ")) console.error("drive:", line);
  });
  const answer = await start;
  if (answer !== "ready") { helper.kill(); return { no: answer.slice(3) }; }
  const say = (text, word) => new Promise((done) => { if (closed) return done(); waiting.push({ word, done }); helper.stdin.write(text); });
  const send = () => {
    const names = new Set(), lines = [];
    for (const [path, { file, time }] of drive.list()) {
      if (!file) continue;
      let name = nameFor(path);
      for (let n = 2, first = name; names.has(name.toLowerCase()); n++) name = first.replace(/(\.[^./]*)?$/, ` (${n})$1`); // Windows can't tell A.pdf from a.pdf
      names.add(name.toLowerCase());
      lines.push(`file\t${file.id}\t${file.size}\t${Math.round(time)}\t${name}\n`);
    }
    return say(`list\n${lines.join("")}end\n`, "listed");
  };
  await send();
  const forget = drive.onChange(send);
  return { at, freeUp: () => say("free\n", "freed"), async stop() { forget(); helper.stdin.end(); const slow = setTimeout(() => helper.kill(), 5000); await gone; clearTimeout(slow); } };
}
