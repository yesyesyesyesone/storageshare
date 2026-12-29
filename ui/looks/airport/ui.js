// Real buttons and sliders that sit on top of the toys, plus the paper tags and passes you fill in.
const { gb } = core, $ = (tag, about = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(about)) if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "class") e.className = v; else if (k in e && k !== "list") e[k] = v; else e.setAttribute(k, v); e.append(...kids.filter((x) => x !== null && x !== undefined)); return e; };
const line = (...kids) => $("p", {}, ...kids), names = (ids) => core.names(ids.map((id) => core.friend(id).name));

export function buildUi(x) {
  const root = document.querySelector("#ui"), pins = [], p = {}, clampX = (v, a, b) => Math.min(b, Math.max(a, v));
  const pin = (el, where, { ax = 0.5, ay = 0.5, edge = 10 } = {}) => { root.append(el); const one = { el, where, ax, ay, edge, px: -1, py: -1 }; pins.push(one); return one; }; // keeps an element stuck to a point in the scene
  const place = (one) => { if (one.el.hidden) return; const w = one.where(); if (!w) return; if (!one.w || one.stale) { one.w = one.el.offsetWidth; one.h = one.el.offsetHeight; one.stale = false; } const px = Math.round(clampX(w.x - one.w * one.ax, one.edge, x.W() - one.w - one.edge)), py = Math.round(clampX(w.y - one.h * one.ay, one.edge, x.H() - one.h - one.edge)); if (px !== one.px || py !== one.py) { one.px = px; one.py = py; one.el.style.transform = `translate(${px}px, ${py}px)`; } };
  addEventListener("resize", () => pins.forEach((one) => { one.stale = true; }));
  const btn = (text, tone, onclick) => $("button", { class: `key ${tone}`, type: "button", onclick }, $("span", { textContent: text }));
  const copy = (button, code) => { navigator.clipboard?.writeText(code).catch(() => {}); const s = button.firstChild, was = s.textContent; s.textContent = "Copied"; setTimeout(() => { s.textContent = was; }, 1400); };

  /* ---- one paper tag that tells you about whatever you point at */
  const tag = $("div", { class: "tag", hidden: true }), tagPin = pin(tag, () => tag.at?.(), { ax: 0.5, ay: 1, edge: 12 }); let tagFor = null, stuck = false, bye = 0, from = null;
  tag.addEventListener("pointerenter", () => clearTimeout(bye)); tag.addEventListener("pointerleave", () => leave()); tag.addEventListener("focusout", (e) => { if (!tag.contains(e.relatedTarget)) leave(); });
  function open(key, at, fill, pinIt = false) { clearTimeout(bye); if (tagFor === key && !pinIt) return; stuck = pinIt; tagFor = key; tag.at = at; tag.refill = () => { const had = tag.contains(document.activeElement); tag.replaceChildren(...fill().filter(Boolean)); tagPin.stale = true; if (had) tag.querySelector("button")?.focus(); }; tag.refill(); tag.hidden = false; tag.classList.remove("in"); void tag.offsetWidth; tag.classList.add("in"); place(tagPin); }
  function shut() { clearTimeout(bye); if (!tagFor) return; if (tag.contains(document.activeElement)) from?.focus(); tagFor = null; stuck = false; tag.hidden = true; x.look(null); x.ring.hold = false; for (const b of x.hangar.bays.values()) b.lit = false; }
  const leave = (soon = 260) => { clearTimeout(bye); if (!stuck) bye = setTimeout(shut, soon); };
  addEventListener("keydown", (e) => { if (e.key === "Escape") shut(); }); addEventListener("pointerdown", (e) => { if (stuck && !tag.contains(e.target) && !e.target.closest?.(".hit")) shut(); });
  const hit = (label, on, press) => $("button", { class: "hit", type: "button", "aria-label": label, onpointerenter: () => on(false), onpointerleave: () => leave(), onfocus: (e) => { if (e.target.matches(":focus-visible")) on(false); }, onblur: (e) => { if (!tag.contains(e.relatedTarget)) leave(60); }, onclick: (e) => { (press ?? on)(true); from = e.currentTarget; if (e.detail === 0) tag.querySelector("button")?.focus(); } }); // with the keyboard, go straight to the tag's buttons

  /* ---- your files */
  const fileHits = new Map();
  function fileTag(name) { const f = core.files().find((one) => one.name === name); if (!f) return []; const off = f.with.filter((id) => !core.friend(id).on), why = $("p", { class: "why", role: "status" });
    return [$("h2", { textContent: gb(f.size) }), ...f.with.map((id) => { const one = core.friend(id); return $("p", { class: "who" }, $("i", { class: one.on ? "lamp on" : "lamp" }), `${one.name}${one.on ? "" : ", PC is off"}`); }), f.original || f.here ? line("Also on this computer") : off.length === 1 ? line(`${names(f.with.filter((id) => core.friend(id).on))} can still send it`) : null,
      $("div", { class: "row" }, btn("Open", "yellow", () => { const r = core.open(name); why.textContent = r.no ?? ""; tagPin.stale = true; }), f.original ? btn("Delete Original", "red", () => { core.deleteOriginal(name); tag.refill(); }) : btn(f.here ? "Remove Copy Here" : "Keep a Copy Here", "plain", () => { core.keep(name, !f.here); tag.refill(); })), why]; }
  function lookAt(name, item, pinIt) { x.ring.hold = true; x.look(name); open(`file:${name}`, () => { const b = item.bag.position, s = x.spot(b.x, b.y + item.bag.look.h * x.ring.size + 0.35, b.z, {}); return s; }, () => fileTag(name), pinIt); }
  function syncFiles() {
    for (const item of x.ring.items) if (!fileHits.has(item.name)) { const b = hit("", (pinIt) => lookAt(item.name, item, pinIt)); const one = pin(b, () => null); fileHits.set(item.name, { b, item, one }); }
    for (const f of core.files()) { const h = fileHits.get(f.name); if (h) h.b.setAttribute("aria-label", `${f.name}, ${gb(f.size)}, saved with ${names(f.with)}`); }
  }

  /* ---- drives, on the scales */
  const diskHits = x.scales.all.map((s, i) => { const b = hit("", (pinIt) => { x.scales.poke(i, pinIt ? 1 : 0.35); open(`disk:${i}`, () => x.spot(s.x, 5.0, s.z - 1), () => { const d = core.computer().disks[i]; return [$("h2", { textContent: `${gb(d.size - d.left)} of ${gb(d.size)}` }), line(d.full ? "Almost full" : `${gb(d.left)} left`), d.sharing && d.friends ? line(`Friends can use ${gb(d.friends)} of it`) : null, d.sharing ? null : $("div", { class: "row" }, btn("Share From This Drive", "plain", (e) => { const r = core.shareFrom(i); if (r.no) { tag.querySelector(".why").textContent = r.no; tagPin.stale = true; } else tag.refill(); })), $("p", { class: "why", role: "status" })]; }, pinIt); }); pin(b, () => null); return { b, s, i }; });

  /* ---- friends, at their planes */
  const gateHits = x.gates.map((g, i) => { const b = hit("", (pinIt) => { x.planes[i].on && x.planes[i].hop(); open(`gate:${g.id}`, () => x.spot(g.x, 1.0, 2.2), () => { const f = core.friend(g.id); return [$("h2", { textContent: `${f.name}'s ${f.pc}` }), $("p", { class: "who" }, $("i", { class: f.on ? "lamp on" : "lamp" }), f.on ? "On" : "Off"), line(`${gb(f.free)} of ${gb(f.gives)} free for you`), line(f.files.length === 1 ? "Has 1 of your files" : `Has ${f.files.length} of your files`)]; }, pinIt); }); pin(b, () => null); return { b, g, i }; });

  /* ---- buttons */
  const ask = btn("Request Storage", "red", () => core.ask(100)); pin(ask, () => x.spot(x.askMachine.position.x, 0.62, x.askMachine.position.z + 0.6));
  const send = btn("Send a File", "yellow", () => { const r = core.send(); if (r.no) say(r.no); }), hold = btn("Pause", "plain", () => core.pause()); pin(send, () => x.spot(x.plan.desk.x - 0.4, 0, x.plan.desk.z + 1.9)); pin(hold, () => x.spot(x.plan.desk.x - 0.4, 0, x.plan.desk.z + 1.9));
  const make = btn("Make a Code", "yellow", () => giveForm()), enter = btn("Enter a Code", "plain", () => enterForm()); const bottom = $("div", { class: "pair" }, make, enter); const bottomPin = pin(bottom, () => x.spot(x.plan.hangar.x + x.plan.hangar.w / 2, 0, x.front + 1.55));
  const del = btn("Delete Original", "red", () => x.bench.last && core.deleteOriginal(x.bench.last)); pin(del, () => { const i = x.bench.items.get(x.bench.last); return i && x.spot(i.x.x, 0.36, x.plan.bench.z + 0.85); });
  // under each pass
  const askRow = $("div", { class: "pair", hidden: true }, btn("Copy Code", "yellow", (e) => copy(e.currentTarget, core.request()?.code)), btn("Cancel", "plain", () => core.cancelRequest())); pin(askRow, () => { const m = x.askPass.mesh.position; return x.spot(m.x, m.y - 1.25, m.z + 1.0); });
  const giveRow = $("div", { class: "pair", hidden: true }, btn("Copy Code", "yellow", (e) => copy(e.currentTarget, x.codePass.code)), btn("Done", "plain", () => x.codePass.drop())); pin(giveRow, () => { const m = x.codePass.mesh.position; return x.spot(m.x, m.y - 1.25, m.z + 1.0); });
  const note = $("div", { class: "tag note", hidden: true }), notePin = pin(note, () => x.spot(x.plan.desk.x - 0.4, 1, x.plan.desk.z + 0.5), { ay: 1 }); let noteBye = 0; function say(text, extra, at) { note.replaceChildren(line(text), ...(extra ? [extra] : [])); notePin.where = at ?? (() => x.spot(x.plan.desk.x - 0.4, 1, x.plan.desk.z + 0.5)); notePin.stale = true; note.hidden = false; note.classList.remove("in"); void note.offsetWidth; note.classList.add("in"); clearTimeout(noteBye); noteBye = setTimeout(() => { note.hidden = true; }, 5000); }

  /* ---- the space you give: drag the cones, or use the arrow keys */
  const grips = new Map(), bubble = $("div", { class: "bubble", hidden: true, role: "status" }); let bubbleKey = null, bubbleBye = 0; pin(bubble, () => { const b = x.hangar.bays.get(bubbleKey); return b && x.spot(b.right.x, 1.75, x.front - 1.42); }, { ay: 1 });
  function tell(key, text) { bubbleKey = key; bubble.textContent = text; pins.find((o) => o.el === bubble).stale = true; bubble.hidden = false; clearTimeout(bubbleBye); bubbleBye = setTimeout(() => { bubble.hidden = true; }, 2600); }
  function grip(bay) {
    const id = bay.key, range = $("input", { type: "range", step: core.STEP, class: "unseen", oninput: () => { const r = core.give(id, Number(range.value)); range.value = r.size; tell(id, r.why || `${bay.f.name} gets ${gb(r.size)}`); }, onfocus: () => { el.classList.toggle("focus", range.matches(":focus-visible")); bay.lit = true; }, onblur: () => { el.classList.remove("focus"); bay.lit = false; } }), el = $("div", { class: "grip" }, range); let from = null;
    el.addEventListener("pointerenter", () => { bay.lit = true; }); el.addEventListener("pointerleave", () => { if (!from) bay.lit = false; });
    el.addEventListener("pointerdown", (e) => { if (from || e.button) return; e.preventDefault(); el.setPointerCapture(e.pointerId); shut(); const g = x.ground(e.clientX, e.clientY); from = { off: g.x - bay.right.x, id: e.pointerId }; x.hangar.drag = { key: id, x: bay.right.x }; el.classList.add("held"); });
    el.addEventListener("pointermove", (e) => { if (!from || e.pointerId !== from.id) return; const at = x.ground(e.clientX, e.clientY).x - from.off, want = (at - bay.left.to) / x.hangar.unit, was = core.friend(id).gets, r = core.give(id, want), over = want - r.size, slack = Math.abs(over) <= core.STEP / 2 + 0.01 ? over : Math.sign(over) * (core.STEP / 2 + Math.min(9, (Math.abs(over) - core.STEP / 2) * 0.16)); x.hangar.drag.x = bay.left.to + (r.size + slack) * x.hangar.unit; if (r.size !== was) x.hangar.bump(id); if (r.why && !from.told) { from.told = true; x.hangar.bump(id); } if (!r.why) from.told = false; range.value = r.size; tell(id, r.why || gb(r.size)); });
    const up = (e) => { if (!from || e.pointerId !== from.id) return; from = null; x.hangar.drag = null; el.classList.remove("held"); bay.lit = el.matches(":hover"); bay.nudge.kick(6); }; el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); pin(el, () => null); return { el, range, bay };
  }
  const bayHits = new Map();
  function bayTag(key) { const b = x.hangar.bays.get(key); if (!b) return [];
    if (b.kind === "friend") { const f = core.friend(key); return [$("h2", { textContent: `${f.name} gets ${gb(f.gets)}` }), line(f.using ? `Using ${gb(f.using)} of it` : "Hasn't used any yet"), f.leaving ? line("Moving out. This can take a while.") : $("div", { class: "row" }, btn("Take It Back", "red", () => { core.takeBack(key); if (core.friend(key).gets) tag.refill(); else shut(); }))]; }
    return [$("h2", { class: "code", textContent: b.code.code }), line(`${gb(b.code.size)}, ${b.code.left}`), $("div", { class: "row" }, btn("Copy Code", "yellow", (e) => copy(e.currentTarget, b.code.code)), btn("Cancel Code", "red", () => { const undo = core.cancelCode(key), at = x.spot(x.plan.hangar.x + x.plan.hangar.w / 2, 0.5, x.front - 1, {}); shut(); say("Code canceled", btn("Undo", "yellow", () => { api.quiet = true; undo(); api.quiet = false; note.hidden = true; }), () => at); }))]; }
  function syncBays() {
    for (const [key, one] of [...bayHits]) if (!x.hangar.bays.has(key)) { one.b.remove(); one.g?.el.remove(); for (const el of [one.b, one.g?.el]) { const i = pins.findIndex((o) => o.el === el); if (i >= 0) pins.splice(i, 1); } bayHits.delete(key); }
    for (const [key, bay] of x.hangar.bays) { if (bay.kind === "spare") continue; if (!bayHits.has(key)) { const b = hit("", (pinIt) => { for (const o of x.hangar.bays.values()) o.lit = false; bay.lit = true; open(`bay:${key}`, () => x.spot((bay.left.x + bay.right.x) / 2, 1.0, x.plan.hangar.z + 0.6), () => bayTag(key), pinIt); }); pin(b, () => null); const g = bay.kind === "friend" ? grip(bay) : null; bayHits.set(key, { b, g, bay }); }
      const { b, g } = bayHits.get(key); if (g) { const f = core.friend(key), spare = core.giving().spare; b.setAttribute("aria-label", `${f.name}, ${gb(f.gets)}, using ${gb(f.using)}`); Object.assign(g.range, { min: 0, max: Math.max(f.gets, Math.min(core.MOST, f.gets + spare)) }); g.range.value = f.gets; g.range.setAttribute("aria-label", `Space for ${f.name}`); g.range.setAttribute("aria-valuetext", gb(f.gets)); } else b.setAttribute("aria-label", `Code for ${gb(bay.code.size)} that nobody has used yet`); }
  }

  /* ---- passes you fill in */
  const sheet = $("dialog", { class: "pass", onclick: (e) => { if (e.target === sheet) sheet.close(); } }); document.body.append(sheet);
  const fill = (title, tone, ...kids) => { sheet.dataset.tone = tone; sheet.replaceChildren($("div", { class: "paper" }, $("header", {}, $("h2", { textContent: title })), $("div", { class: "main" }, ...kids), $("div", { class: "stub", "aria-hidden": "true" }))); shut(); sheet.showModal(); };
  function enterForm() {
    const field = $("input", { class: "code-in", id: "code-in", autocomplete: "off", spellcheck: false, maxLength: 12, placeholder: "XXXX-XXXX", "aria-describedby": "code-why" }), why = $("p", { class: "why", id: "code-why", role: "alert" });
    field.addEventListener("input", () => { const t = field.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8); field.value = t.length > 4 ? `${t.slice(0, 4)}-${t.slice(4)}` : t; why.textContent = ""; });
    fill("Enter a code", "sky", $("form", { onsubmit: (e) => { e.preventDefault(); const r = core.redeem(field.value); if (r.no) { why.textContent = r.no; field.focus(); sheet.classList.remove("shake"); void sheet.offsetWidth; sheet.classList.add("shake"); } else { sheet.close(); say(r.ok, null, () => x.spot(x.plan.hangar.x + x.plan.hangar.w / 2, 0.5, x.front - 1)); } } }, $("label", { htmlFor: "code-in", textContent: "The code your friend sent you" }), field, why, $("div", { class: "row" }, $("button", { class: "key yellow", type: "submit" }, $("span", { textContent: "Use Code" })), btn("Cancel", "plain", () => sheet.close())))); field.focus();
  }
  function giveForm() {
    const spare = core.giving().spare; if (spare < 10) { say("You don't have any space to spare. Give a friend less first.", null, () => x.spot(x.plan.hangar.x + x.plan.hangar.w / 2, 0.5, x.front - 1)); return; }
    const size = Math.min(spare, 20), show = $("output", { class: "big", textContent: gb(size) }), range = $("input", { type: "range", min: 10, max: spare, step: core.STEP, value: size, id: "give-size", oninput: () => { show.textContent = gb(range.value); range.style.setProperty("--k", (range.value - 10) / Math.max(1, spare - 10)); } }); range.style.setProperty("--k", (size - 10) / Math.max(1, spare - 10));
    fill("Make a code", "yellow", $("form", { onsubmit: (e) => { e.preventDefault(); sheet.close(); const r = core.giveCode(Number(range.value)); if (r.no) say(r.no); } }, $("label", { htmlFor: "give-size", textContent: "How much space can they use?" }), show, range, $("div", { class: "row" }, $("button", { class: "key yellow", type: "submit" }, $("span", { textContent: "Print Code" })), btn("Cancel", "plain", () => sheet.close())))); range.focus();
  }

  /* ---- dropping a real file on the window */
  addEventListener("dragover", (e) => e.preventDefault()); addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (!f) return; const r = core.send(f.name.replace(/\.[^.]+$/, ""), Math.max(1, Math.round(f.size / 1e9))); if (r.no) say(r.no); });

  const box = (b, x0, y0, x1, y1) => { const w = Math.max(24, Math.round(x1 - x0)), h = Math.max(24, Math.round(y1 - y0)); if (b.w0 !== w || b.h0 !== h) { b.w0 = w; b.h0 = h; b.style.width = `${w}px`; b.style.height = `${h}px`; } const t = `translate(${Math.round(x0)}px, ${Math.round(y0)}px)`; if (b.t0 !== t) b.style.transform = b.t0 = t; }, q = {}, q2 = {};
  const api = {
    quiet: false,
    sync() {
      syncFiles(); syncBays(); if (tagFor && !tag.hidden && !tag.contains(document.activeElement)) tag.refill?.(); const s = core.sending(); send.hidden = Boolean(s); hold.hidden = !s; if (s) hold.firstChild.textContent = s.paused ? "Resume" : "Pause"; ask.hidden = Boolean(core.request()); if (!core.request()) askRow.hidden = true;  if (core.giving().spare < 10) make.setAttribute("aria-disabled", "true"); else make.removeAttribute("aria-disabled"); pins.forEach((o) => { o.stale = true; });
      core.computer().disks.forEach((d, i) => diskHits[i]?.b.setAttribute("aria-label", `${d.name}, ${gb(d.left)} left of ${gb(d.size)}${d.full ? ", almost full" : ""}`)); core.friends().forEach((f) => gateHits.find((o) => o.g.id === f.id)?.b.setAttribute("aria-label", `${f.name}'s ${f.pc}, ${f.on ? "on" : "off"}, using ${f.used} of ${gb(f.gives)}`));
    },
    step(dt, intro) {
      root.classList.toggle("in", intro > 1.7); askRow.hidden = !(x.askPass.stage === "rest" && core.request()); giveRow.hidden = x.codePass.stage !== "rest"; del.hidden = !x.bench.last || x.askPass.stage !== "none"; pins.forEach(place);
      for (const { b, item } of fileHits.values()) { const o = item.bag.position, l = item.bag.look, k = x.ring.size; x.spot(o.x, o.y, o.z + l.d / 2, q); const w = l.w * k * q.k, h = (l.h * 0.84 + 0.3) * k * q.k; box(b, q.x - w / 2, q.y - h, q.x + w / 2, q.y + 4); b.style.zIndex = Math.round(o.z); }
      for (const { b, s } of diskHits) { x.spot(s.x - s.w / 2, 0, s.z + 2.1, q); x.spot(s.x + s.w / 2, s.big ? 7 : 5.6, s.z - 2, q2); box(b, q.x, q2.y, q2.x, q.y); }
      for (const { b, g, i } of gateHits) { const k = x.planes[i].full; x.spot(g.x - 1.85 * k, 0.4, x.plan.gates.nose, q); x.spot(g.x + 1.85 * k, 3.6 * k, x.plan.gates.nose - 0.4, q2); box(b, q.x, q2.y, q2.x, q.y); }
      for (const { b, g, bay } of bayHits.values()) { x.spot(bay.left.x + 0.25, 0.6, x.plan.hangar.z, q); x.spot(bay.right.x - 0.3, 0, x.front + 0.1, q2); box(b, q.x, q.y, q2.x, q2.y); if (g) { x.spot(bay.right.x, 0.9, x.front - 1.42, q); x.spot(bay.right.x, 0.5, x.plan.hangar.z + 0.3, q2); box(g.el, q.x - 20, q2.y, q.x + 20, q.y + 44); } }
    },
  };
  return api;
}
