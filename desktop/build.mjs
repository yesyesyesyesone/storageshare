// Makes the app you double-click, for the kind of computer this runs on: npm run app
//   Mac      dist/Storage Share.app
//   Windows  dist/Storage Share/Storage Share.exe
//   Linux    dist/storage-share.deb
import { execFileSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { chmod, copyFile, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compiler } from "../engine/windows.mjs";

const TOP = join(dirname(fileURLToPath(import.meta.url)), ".."), DIST = join(TOP, "dist"), { version } = JSON.parse(await readFile(join(TOP, "package.json"), "utf8"));
const run = (command, ...args) => execFileSync(command, args, { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });

// The engine, the page and what they need.
async function code(to) {
  await rm(to, { recursive: true, force: true }); await mkdir(to, { recursive: true });
  await cp(join(TOP, "engine"), join(to, "engine"), { recursive: true, filter: (path) => !/\.test\.mjs$|practice\.mjs$/.test(path) });
  for (const part of ["ui", "node_modules/@number0", "package.json"]) await cp(join(TOP, part), join(to, part), { recursive: true });
}
// Node from nodejs.org is one file that works anywhere, so it can go inside the app. Homebrew's needs the rest of Homebrew.
function whole() {
  if (process.platform === "win32") return true;
  const needs = process.platform === "darwin" ? run("/usr/bin/otool", "-L", process.execPath) : run("ldd", process.execPath);
  return !/@rpath|\/opt\/|\/usr\/local\/|libnode/.test(needs.split("\n").slice(1).join("\n"));
}

export async function windows(to = join(DIST, "Storage Share")) {
  await rm(to, { recursive: true, force: true }); await mkdir(to, { recursive: true });
  await code(join(to, "app")); await copyFile(process.execPath, join(to, "node.exe"));
  const tool = compiler(); if (!tool) throw new Error("This Windows doesn't have .NET Framework 4");
  run(tool, "/nologo", "/optimize", "/target:winexe", "/platform:anycpu", `/win32icon:${join(TOP, "icon", "windows.ico")}`, "/r:System.Windows.Forms.dll", "/r:System.Drawing.dll", `/out:${join(to, "Storage Share.exe")}`, join(TOP, "desktop", "windows", "App.cs"));
  return { to, own: true };
}

// One file you double-click to install. It works on Ubuntu, Debian, Mint and the like.
export async function linux(to = join(DIST, "storage-share.deb")) {
  if (!whole()) throw new Error("Build this one with Node from nodejs.org");
  const all = join(DIST, "deb"), from = join(TOP, "desktop", "linux"), put = async (path, file, mode = 0o644) => { const at = join(all, path); await mkdir(dirname(at), { recursive: true }); await copyFile(file, at); await chmod(at, mode); };
  await rm(all, { recursive: true, force: true }); await code(join(all, "opt/storage-share/app"));
  await put("opt/storage-share/node", process.execPath, 0o755); await put("usr/bin/storage-share", join(from, "storage-share"), 0o755); await put("usr/share/applications/storage-share.desktop", join(from, "storage-share.desktop"));
  await put("usr/share/icons/hicolor/scalable/apps/storage-share.svg", join(TOP, "icon", "icon.svg"));
  await mkdir(join(all, "DEBIAN")); await writeFile(join(all, "DEBIAN/control"), `Package: storage-share\nVersion: ${version}\nArchitecture: ${{ x64: "amd64", arm64: "arm64" }[process.arch]}\nMaintainer: Storage Share <nobody@localhost>\nDepends: libc6, libstdc++6, libatomic1, xdg-utils\nRecommends: gvfs-backends, gvfs-fuse\nSection: utils\nPriority: optional\nDescription: Your friends' empty space, as a drive on your computer\n`);
  run("dpkg-deb", "--build", "--root-owner-group", all, to); await rm(all, { recursive: true });
  return { to, own: true };
}
const nodeHere = () => process.env.PATH.split(delimiter).map((folder) => join(folder, "node")).find((path) => existsSync(path) && realpathSync(path) === realpathSync(process.execPath)) ?? process.execPath;

export async function mac(to = join(DIST, "Storage Share.app"), extra = []) {
  const inside = join(to, "Contents"), stuff = join(inside, "Resources"), own = whole();
  await rm(to, { recursive: true, force: true }); await mkdir(join(inside, "MacOS"), { recursive: true });
  await code(join(stuff, "app")); await copyFile(join(TOP, "icon", "mac.icns"), join(stuff, "Beaker.icns"));
  if (own) { await copyFile(process.execPath, join(stuff, "node")); await chmod(join(stuff, "node"), 0o755); }
  const why = "Storage Share looks for old files you could move out. It only looks at names, sizes and dates.", keys = {
    CFBundleName: "Storage Share", CFBundleDisplayName: "Storage Share", CFBundleIdentifier: "app.storage-share", CFBundleExecutable: "Storage Share", CFBundleIconFile: "Beaker", CFBundlePackageType: "APPL",
    CFBundleShortVersionString: version, CFBundleVersion: version, LSMinimumSystemVersion: "14.0", LSApplicationCategoryType: "public.app-category.utilities", ...(!own && { NodeOnThisMac: nodeHere() }),
    NSDesktopFolderUsageDescription: why, NSDocumentsFolderUsageDescription: why, NSDownloadsFolderUsageDescription: why, NSRemovableVolumesUsageDescription: "So you can give friends space on this drive.", NSLocalNetworkUsageDescription: "So friends on the same Wi-Fi connect straight to you, which is faster.",
  }, safe = (text) => text.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
  await writeFile(join(inside, "Info.plist"), `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict>\n${Object.entries(keys).map(([k, v]) => `<key>${k}</key><string>${safe(v)}</string>`).join("\n")}\n<key>NSHighResolutionCapable</key><true/>\n<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>\n</dict></plist>\n`);
  run("/usr/bin/xcrun", "swiftc", "-O", "-swift-version", "5", "-parse-as-library", "-target", `${process.arch === "arm64" ? "arm64" : "x86_64"}-apple-macos14.0`, "-o", join(inside, "MacOS", "Storage Share"), join(TOP, "desktop", "mac", "App.swift"), ...extra);
  run("/usr/bin/codesign", "--force", "--sign", "-", to);
  return { to, own };
}

if (import.meta.main) {
  const { to, own } = await { darwin: mac, win32: windows, linux }[process.platform]();
  console.log(`Made ${to}${own ? "" : "\nIt uses the Node.js on this computer, so it won't run on one that doesn't have it. For one you can give away, build it with Node from nodejs.org."}`);
}
