// Real buttons and labels laid over the creatures, so mouse, keyboard and screen readers all get the same app.
import * as THREE from "three";
const el = (tag, cls, text, more = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; for (const [k, v] of Object.entries(more)) k.startsWith("on") ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v); return e; };
const $ = (id) => document.getElementById(id);
const DABS = { orange: "#ff7a2f", green: "#3cc673", blue: "#3f96f2", pink: "#f75fa0", gold: "#f2b52a" };

export function hud(X) {
  const { core, camera, you, plugs, pals, minis, seats, food, eggs, tray, board, state, V } = X, { gb } = core, pins = [], v = V(), w = V(); let W = innerWidth, H = innerHeight;
  const pin = (parent, e, at, o = {}) => { parent.append(e); const p = { e, at, ax: o.ax ?? 0.5, ay: o.ay ?? 0.5, dx: o.dx ?? 0, dy: o.dy ?? 0, box: o.box, keep: o.keep, last: "" }; pins.push(p); return p; };
  const drop = (p) => { p.e.remove(); pins.splice(pins.indexOf(p), 1); };
  const px = (p) => { v.copy(p).project(camera); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]; };
  const around = (c, k = 1) => () => { const s = c.size, p = c.group.getWorldPosition(w), h = c.c.H * s, a = px(V(p.x, p.y, p.z)), b = px(V(p.x, p.y + h, p.z)), r = px(V(p.x + c.c.span * 0.74 * s * k, p.y, p.z)); return [a[0], (a[1] + b[1]) / 2, (r[0] - a[0]) * 2, a[1] - b[1] + 14]; };

  /* ---- the talk bubble */
  const tip = el("div"); tip.id = "tip"; document.body.append(tip); let tipAt = null, pinned = false, leaving = 0;
  function say(target, title, lines = [], actions = [], stay = false) {
    clearTimeout(leaving); tip.replaceChildren(el("h2", "", title), ...lines.filter(Boolean).map((t) => (typeof t === "string" ? el("p", "", t) : t))); if (actions.length) { const r = el("div", "row"); r.append(...actions.map(([t, fn, cls = "mint"]) => (t instanceof Node ? t : el("button", `gum small ${cls}`, t, { onclick: fn })))); tip.append(r); }
    tipAt = target; pinned = stay; tip.classList.add("on"); put(); if (stay && document.activeElement?.matches("button:focus-visible, .ghost:focus-visible")) tip.querySelector("button, input")?.focus({ preventScroll: true });
  }
  function put() { if (!tipAt) return; const r = tipAt.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, x = Math.min(W - w - 12, Math.max(12, r.left + r.width / 2 - w / 2)); let y = r.top - h - 10, under = false; if (y < 10) { if (r.bottom + h + 20 < H) { y = r.bottom + 20; under = true; } else y = 10; } tip.classList.toggle("under", under); tip.style.setProperty("--tail", `${Math.min(w - 26, Math.max(26, r.left + r.width / 2 - x))}px`); tip.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; }
  const hush = (now) => { clearTimeout(leaving); leaving = setTimeout(() => { tip.classList.remove("on"); tipAt = null; pinned = false; X.point(null); }, now ? 0 : 160); };
  tip.addEventListener("pointerenter", () => clearTimeout(leaving)); tip.addEventListener("pointerleave", () => { if (!pinned) hush(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && tipAt) { const back = tipAt; hush(true); (back.querySelector?.("button,input") ?? back).focus?.(); } });
  addEventListener("pointerdown", (e) => { if (pinned && !tip.contains(e.target) && !tipAt?.contains(e.target)) hush(true); });
  const hint = (e, show, leave) => { e.addEventListener("pointerenter", () => { if (!pinned && !state.drag) show(); }); e.addEventListener("focus", () => { if (!pinned && e.matches(":focus-visible")) show(); }); e.addEventListener("pointerleave", () => { if (!pinned) hush(); leave?.(); }); e.addEventListener("blur", () => { if (!pinned) hush(); }); };
  let quiet; const shout = (t) => { const s = $("say"); s.textContent = t; s.classList.add("on"); clearTimeout(quiet); quiet = setTimeout(() => s.classList.remove("on"), 3200); };

  /* ---- you */
  const home = $("you"), disks = () => core.computer().disks;
  const bodies = [you, ...plugs].map((c, i) => {
    const b = el("button", "hit"), label = el("p", i ? "name" : "name big"); pin(home, b, around(c), { box: true }); pin(home, label, () => px(c.group.getWorldPosition(w).add(V(0, 0, (i ? 1.0 : 1.35) * c.size))), { ay: 0, dy: i ? 4 : 6 });
    b.addEventListener("click", (e) => c.poke(e.detail ? X.pokeAt(c, e) : null)); hint(b, () => { const d = disks()[i]; say(b, d.name, [`${Math.round(d.size - d.left).toLocaleString()} of ${gb(d.size)} full`, d.friends + d.codes ? `${gb(d.friends + d.codes)} of it is for friends` : ""], !i || d.sharing ? [] : [["Share From Here", () => { const r = core.shareFrom(i); if (r.no) shout(r.no); }]]); }); return { b, label };
  });
  const ask = el("button", "gum", "Request Storage", { onclick: () => say(ask, "How much do you need?", [], [50, 100, 200].map((n, i) => [gb(n), () => { hush(true); core.ask(n); }, ["butter", "", "mint"][i]]), true) });
  const askPin = pin(home, ask, () => px(you.group.getWorldPosition(w).add(V(0, 0, 1.35 * you.size))), { ay: 0, dy: 58 });
  const copy = el("button", "gum small mint", "Copy", { onclick: async () => { try { await navigator.clipboard.writeText(core.request().code); shout("Copied. Send it to a friend."); } catch { shout(core.request().code); } } }), never = el("button", "gum small cream", "Never Mind", { onclick: () => core.cancelRequest() }), onSign = el("div", "row"); onSign.style.cssText = "display:flex;gap:10px"; onSign.append(copy, never);
  pin(home, onSign, () => px(board.group.localToWorld(w.set(0, -0.52, 0.1))));

  /* ---- groups */
  const gang = $("pals"), names = {};
  for (const g of core.groups()) {
    const s = seats.find((x) => x.id === g.id), b = el("button", "name big", g.name); b.style.pointerEvents = "auto"; pin(gang, b, () => px(s.group.localToWorld(w.set(0, 0.42, 1.02))));
    b.addEventListener("click", () => { const now = core.groups().find((x) => x.id === g.id).color, row = core.COLORS.map((c) => [Object.assign(el("button", "dab", null, { "aria-label": c, "aria-pressed": c === now, style: `--c:${DABS[c]}`, onclick: () => { core.recolor(g.id, c); hush(true); } }))]); say(b, `Pick a color for ${g.name}`, [], row, true); });
    for (const f of g.friends) {
      const c = pals[f.id], h = el("button", "hit"), n = el("p", "name", f.name); pin(gang, h, around(c), { box: true }); pin(gang, n, () => px(c.sofa.group.localToWorld(w.set(c.pad.position.x, 0.98, 1.0))));
      h.addEventListener("click", (e) => { c.poke(e.detail ? X.pokeAt(c, e) : null); });
      hint(h, () => { const q = core.friend(f.id); say(h, q.name, [`${Math.round(c.used)} of ${gb(q.gives)} is your files`, `${q.pc} is ${q.on ? "on" : "off"}`]); }); names[f.id] = h;
    }
  }

  /* ---- files */
  const table = $("food"), plates = new Map();
  const about = (name) => { const f = core.files().find((x) => x.name === name), s = core.sending(); if (!f && s?.name === name) return say(plates.get(name).b, name, [`${gb(s.size)}, copy ${s.copy} of 2 is on its way to ${core.friend(s.to).name}`], [[s.paused ? "Keep Going" : "Pause", () => { core.pause(); about(name); }, "butter"]], pinned); if (!f) return; X.point(name);
    say(plates.get(name).b, f.name, [`${gb(f.size)}, with ${core.names(f.with.map((id) => core.friend(id).name))}`, f.original ? "The original is still on this computer" : f.here ? "Also kept on this computer" : f.stuck ? "Both friends are off right now" : ""], f.original && !pinned ? [["Delete Original", () => { core.deleteOriginal(name); hush(true); }, ""]] : pinned ? [["Open", () => { const r = core.open(name); r.no ? shout(r.no) : shout(`Opening ${name}`); hush(true); }], f.original ? ["Delete Original", () => { core.deleteOriginal(name); hush(true); }, ""] : f.here ? ["Take Off This Computer", () => { core.keep(name, false); hush(true); }, "butter"] : ["Keep a Copy Here", () => { core.keep(name, true); hush(true); }, "butter"]] : [], pinned); };
  function plate(one) {
    const b = el("button", "hit"), n = el("p", "flag", one.name), o = { b, n }; plates.set(one.name, o); b.setAttribute("aria-label", one.name);
    o.p = [pin(table, b, () => { const a = px(V(one.at.x, one.at.y + one.r * one.big * 0.95, one.at.z)), r = px(V(one.at.x + one.r * one.big * 1.5, one.at.y + one.r * one.big * 0.95, one.at.z)); const d = Math.max(one.big < 1 ? 60 : 74, (r[0] - a[0]) * 2); return [a[0], a[1], d, d]; }, { box: true }), pin(table, n, () => px(V(one.at.x, 0, one.at.z + (one.big < 1 ? 0.4 : 0.62))), { ay: 0, dy: 2, keep: true })];
    hint(b, () => about(one.name)); b.addEventListener("click", () => { pinned = true; about(one.name); one.sq.u -= 3; });
  }

  /* ---- the space you give */
  const lend = $("lend"), knobs = {};
  for (const f of core.friends()) {
    const m = minis[f.id], h = el("div", "hit pull"), r = el("input", "ghost", null, { type: "range", min: 0, max: core.MOST, step: core.STEP, "aria-label": `Space for ${f.name}` }), n = el("p", "flag"); h.style.pointerEvents = "auto"; h.append(r); pin(lend, h, around(m, 1.15), { box: true }); pin(lend, n, () => px(m.group.localToWorld(w.set(0, -0.36, 1.15))), { ay: 0, dy: 0 });
    const more = (why) => { const q = core.friend(f.id); say(h, `${q.name} gets ${gb(q.gets)}`, [why || (q.using ? `Using ${gb(q.using)} of it` : "Nothing in it yet"), why ? "" : "Pull the belly to change it"], why && q.using && !q.leaving && /Take/.test(why) ? [["Take Space Back", () => { core.takeBack(f.id); shout(`${q.name} is moving their files out`); hush(true); }, ""]] : [], Boolean(why && /Take/.test(why) && !state.drag)); };
    h.addEventListener("pointerdown", (e) => { h.setPointerCapture(e.pointerId); X.pull(f.id, e, true); hush(true); e.preventDefault(); }); h.addEventListener("pointermove", (e) => { if (state.drag?.id === f.id) X.pull(f.id, e); }); const up = () => { const d = state.drag; if (d?.id !== f.id) return; X.letGo(); if (Math.abs(d.over ?? 0) > 6 && d.why) more(d.why); }; h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
    r.addEventListener("input", () => { const got = core.give(f.id, Number(r.value)); r.value = got.size; more(got.why); }); hint(h, () => more()); r.addEventListener("focus", () => { if (r.matches(":focus-visible")) more(); }); r.addEventListener("blur", () => hush()); knobs[f.id] = { r, n };
  }
  const lay = el("button", "gum mint", "Make a Code", { onclick: () => { const most = core.giving().spare; if (most < 10) return shout("You don't have any space to spare"); const r = el("input", "range", null, { type: "range", min: 10, max: most, step: 5, value: Math.min(20, most), "aria-label": "Size of the code" }), t = () => { tip.querySelector("h2").textContent = `An egg with ${gb(r.value)} in it`; }; r.addEventListener("input", t); say(lay, "", [r], [["Make It", () => { const c = core.giveCode(Number(r.value)); hush(true); shout(c.no ?? `${c.code} is good for ${gb(c.size)}`); }]], true); t(); r.focus({ preventScroll: true }); } });
  pin(lend, lay, () => [Math.min(W * 0.655, px(tray.group.getWorldPosition(w).add(V(-1.5, 0, 0)))[0] - 80), H - 24], { ay: 1 }); const shells = new Map();
  function shell(e) { const b = el("button", "hit"), o = { p: pin(lend, b, () => { const p = e.mesh.position, a = px(p), r = px(V(p.x + 0.4, p.y, p.z)); return [a[0], a[1], (r[0] - a[0]) * 2, (r[0] - a[0]) * 2.5]; }, { box: true }) }; b.setAttribute("aria-label", `Code ${e.c.code}`); const show = (stay) => say(b, e.c.code, [`${gb(e.c.size)} for whoever types it in`, e.c.left], stay ? [["Copy", async () => { try { await navigator.clipboard.writeText(e.c.code); } catch {} shout("Copied"); hush(true); }], ["Cancel It", () => { core.cancelCode(e.c.code); hush(true); }, "cream"]] : [], stay); hint(b, () => show(false)); b.addEventListener("click", () => { e.sq.u -= 3; show(true); }); o.f = pin(lend, el("p", "flag code", e.c.code), () => px(tray.group.localToWorld(w.set(Math.max(-0.62, (e.i - 1) * 0.74), 0.2, 0.55)))); shells.set(e.c.code, o); }

  /* ---- a friend's code */
  const enter = el("button", "gum butter", "Enter a Code", { onclick: () => { const i = el("input", "", null, { type: "text", maxlength: 9, placeholder: "K7QM-4RZP", "aria-label": "Code from a friend", autocomplete: "off", spellcheck: "false" }), no = el("p"), go = () => { const r = core.redeem(i.value); if (r.no) { no.textContent = r.no; put(); i.focus(); } else { hush(true); shout(r.ok); } }; i.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); }); i.addEventListener("input", () => { no.textContent = ""; }); say(enter, "Type your friend's code", [i, no], [["Use It", go]], true); i.focus({ preventScroll: true }); } });
  pin(lend, enter, () => [W * 0.531, H - 24], { ay: 1 });
  const add = el("button", "gum", "Add a File", { onclick: () => { const r = core.send(); if (r.no) shout(r.no); } }); pin(table, add, () => [W * 0.417, H - 24], { ay: 1 });
  // drop a real file on the window and everyone opens wide
  const bye = () => { state.hungry = false; }; addEventListener("dragover", (e) => { e.preventDefault(); state.hungry = true; clearTimeout(bye.t); bye.t = setTimeout(bye, 250); });
  addEventListener("drop", (e) => { e.preventDefault(); bye(); const f = e.dataTransfer.files[0]; if (!f) return; const r = core.send(f.name.replace(/\.[^.]+$/, "").slice(0, 28), Math.max(1, Math.round(f.size / 1e9))); if (r.no) shout(r.no); });

  function words() {
    disks().forEach((d, i) => { const b = bodies[i]; if (!b) return; b.label.replaceChildren(d.name, el("small", "", d.full ? `Almost full, ${gb(d.left)} left` : `${gb(d.left)} left`)); b.b.setAttribute("aria-label", `${d.name}, ${gb(d.left)} left of ${gb(d.size)}${d.full ? ", almost full" : ""}`); });
    const r = core.request(); ask.hidden = Boolean(r) || !disks().some((d) => d.full); onSign.style.visibility = r ? "visible" : "hidden";
    for (const f of core.friends()) { names[f.id].setAttribute("aria-label", `${f.name}, ${f.used} of ${gb(f.gives)} used, PC is ${f.on ? "on" : "off"}`); const k = knobs[f.id]; k.r.value = f.gets; k.r.setAttribute("aria-valuetext", gb(f.gets)); k.n.replaceChildren(el("b", "", f.name), el("small", "", f.leaving ? "Moving out" : gb(f.gets))); }
    for (const [name, o] of plates) if (!food.has(name)) { o.p.forEach(drop); plates.delete(name); } for (const one of food.values()) { if (!plates.has(one.name)) plate(one); const n = plates.get(one.name).n, now = core.sending(), t = one.f.coming && now ? (now.paused ? "Paused" : `Sending ${now.copy} of 2`) : ""; plates.get(one.name).p[1].w = plates.get(one.name).p[1].h = 0; n.replaceChildren(one.name, ...(t ? [el("small", "", t)] : [])); }
    for (const [code, o] of shells) if (!eggs.has(code)) { drop(o.p); drop(o.f); shells.delete(code); } for (const e of eggs.values()) if (!shells.has(e.c.code)) shell(e); const last = [...eggs.keys()].at(-1); for (const [code, o] of shells) o.f.e.hidden = code !== last;
  }
  function place() {
    for (const p of pins) { let [x, y, bw, bh] = p.at(); if (p.keep) { const w = (p.w ||= p.e.offsetWidth), h = (p.h ||= p.e.offsetHeight); x = Math.max(w / 2 + 6, x); y = Math.min(H - h - 9, y); } if (p.box) { const k = `${Math.round(bw)}x${Math.round(bh)}`; if (k !== p.size) { p.size = k; p.e.style.width = `${Math.round(bw)}px`; p.e.style.height = `${Math.round(bh)}px`; } } const t = `translate(${(x + p.dx).toFixed(1)}px,${(y + p.dy).toFixed(1)}px) translate(${-p.ax * 100}%,${-p.ay * 100}%)`; if (t !== p.last) { p.last = t; p.e.style.transform = t; } }
    if (tipAt) put();
  }
  return { words, place, say, shout, resize() { W = innerWidth; H = innerHeight; for (const p of pins) p.w = p.h = 0; } };
}
