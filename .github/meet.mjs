// A Mac and a Windows PC that have never met connect with a code over the internet, and swap 4 MB both ways.
//   node .github/meet.mjs host <number>     and on the other one     node .github/meet.mjs join <number>
import { createHash } from "node:crypto";
import { Link, tidyCode } from "../engine/link.mjs";

const [what, number] = process.argv.slice(2), hash = (text) => createHash("sha256").update(text).digest(), letters = "ABCDEFGHJKLMNPQRTUVWXYZ2346789";
const code = tidyCode([...hash(`storage share test ${number}`).subarray(0, 12)].map((n) => letters[n % letters.length]).join("")); // both sides work out the same one-time test code
const data = (who) => Buffer.concat(Array.from({ length: 131072 }, (_, i) => hash(`${who} ${number} ${i}`))), other = what === "host" ? "join" : "host", nap = (ms) => new Promise((r) => setTimeout(r, ms));
let friend = null, given = false;
const link = await Link.start({ secret: hash(`${what} ${number} ${process.env.GITHUB_RUN_ATTEMPT ?? 1}`), friend: (id) => id === friend, answer: async () => { given = true; return { about: { from: process.platform }, body: data(what) }; } });
const end = setTimeout(() => { console.error("They never found each other"); process.exit(1); }, 9 * 60000);
if (what === "host") await link.host(code, (id) => { friend = id; link.keep(id); return { id: link.id }; });
else while (!friend) { const r = await link.join(code, {}); if (r?.id) { friend = r.id; link.keep(friend); } else await nap(3000); }
while (!friend || !link.isOn(friend)) await nap(200);
console.log("connected", JSON.stringify(link.how(friend)));
const start = Date.now(); let got; while (!(got = await link.ask(friend, { what: "data" }))) await nap(1000);
if (!Buffer.from(got.body).equals(data(other))) { console.error("The data isn't the same"); process.exit(1); }
console.log(`${process.platform} got 4 MB from ${got.about.from} in ${((Date.now() - start) / 1000).toFixed(1)}s, and it's the same. ${JSON.stringify(link.how(friend))}`);
while (!given) await nap(200);
await nap(5000); clearTimeout(end); await link.close(); process.exit();
