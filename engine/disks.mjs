// The drives in this computer and how much room is left on them.
import { execFile } from "node:child_process";
import { realpath, statfs } from "node:fs/promises";
import { basename, join } from "node:path";
import { homedir } from "node:os";

const run = (command, args) => new Promise((done) => execFile(command, args, { timeout: 15000, windowsHide: true }, (fail, out) => done(fail ? "" : out)));
let list = null, when = 0;

// → [{ name, at, main }], the one with your files on it first
export async function disks() {
  if (list && Date.now() - when < 60000) return list;
  if (process.platform === "win32") {
    const text = await run("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_LogicalDisk | Where-Object { $_.DriveType -in 2,3 -and $_.Size } | Select-Object DeviceID, VolumeName | ConvertTo-Json -Compress"]);
    let found = []; try { found = [JSON.parse(text)].flat(); } catch {}
    const home = homedir().slice(0, 2).toUpperCase();
    if (!found.some((d) => d.DeviceID === home)) found.push({ DeviceID: home });
    list = found.map((d) => ({ name: `${d.DeviceID} drive`, at: `${d.DeviceID}\\`, main: d.DeviceID === home }));
  } else {
    list = [{ name: "Main drive", at: "/", main: true }];
    if (process.platform === "darwin") for (const [, at, how] of (await run("/sbin/mount", [])).matchAll(/ on (\/Volumes\/.+) \((.+)\)$/gm)) if (/\blocal\b/.test(how) && !/read-only|nobrowse/.test(how)) list.push({ name: basename(at), at, main: false });
    if (process.platform === "darwin") for (const name of (await run("/bin/ls", ["/Volumes"])).split("\n")) if (name && (await realpath(join("/Volumes", name)).catch(() => "")) === "/") list[0].name = name;
  }
  list.sort((a, b) => b.main - a.main);
  when = Date.now();
  return list;
}
export async function space(at) { const s = await statfs(at); return { size: s.blocks * s.bsize, free: s.bavail * s.bsize }; }
