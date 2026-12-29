// Words and buttons, pinned to spots in the world so they turn with it.
import * as THREE from "three";
export function startUI(w) {
  const { core, project, worldOf, calm } = w, root = document.getElementById("ui"), say = document.getElementById("say"), pins = [], gb = core.gb;
  { const h = document.createElement("h1"); h.className = "sr"; h.textContent = "Storage Share"; root.append(h); }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const pin = (cls, where) => { const e = el("div", `pin ${cls}`); root.append(e); const p = { e, where, was: "", gone() { e.remove(); pins.splice(pins.indexOf(p), 1); } }; pins.push(p); return p; };
  const key = (text, go, cls = "") => { const b = el("button", `key ${cls}`, text); b.type = "button"; b.dataset.solid = ""; b.onclick = go; return b; };
  const set = (e, text) => { if (e.textContent !== text) e.textContent = text; };
  const flip = (e, cls, is) => e.classList.toggle(cls, Boolean(is));
  let told; const tell = (text) => { clearTimeout(told); say.replaceChildren(el("span", "", text)); told = setTimeout(() => say.replaceChildren(), 2900); };
  const it = (group, x, y, z) => () => project(worldOf(group, x, y, z));
  const hot = (p, target, on, off) => { target.addEventListener("pointerenter", () => { p.e.classList.add("hot"); on?.(); }); target.addEventListener("pointerleave", () => { if (document.activeElement !== target || !target.matches(":focus-visible")) { p.e.classList.remove("hot"); off?.(); } }); target.addEventListener("focus", () => { if (target.matches(":focus-visible")) { p.e.classList.add("hot"); on?.(); } }); target.addEventListener("blur", () => { p.e.classList.remove("hot"); off?.(); }); };
  const touch = (p, wide, tall, dx, dy, label) => { const b = el("button", "touch"); b.type = "button"; if (label) b.setAttribute("aria-label", label); b.size = () => { const u = w.unit(); b.style.width = `${wide * u}px`; b.style.height = `${tall * u}px`; b.style.left = `${dx * u}px`; b.style.top = `${dy * u}px`; }; b.size(); p.e.prepend(b); sizes.push(b.size); return b; }, sizes = [];
  addEventListener("resize", () => sizes.forEach((s) => s()));

  /* your computer */
  const { TOWER, YARD, screen } = w, drives = [], askKey = key("Request storage", () => core.ask(100));
  { const p = pin("", it(w.comp, screen.x + 13.6, screen.y - 0.6, screen.z - 4.4)), s = el("div", "sign"); p.name = el("span", "name", core.computer().name); s.append(p.name); p.e.append(s); }
  core.computer().disks.slice(0, 2).forEach((d, i) => {
    const p = pin("", i ? it(w.comp, YARD.x + 9.2, 0.4, YARD.z + YARD.d + 2.9) : it(w.comp, TOWER.x + 4.4, -0.6, TOWER.z + TOWER.d + 2.4)), s = el("div", "sign"), name = el("span", "name", d.name), how = el("span", "more warn"), size = el("span", "more hide"); s.append(name, how, size); { const u = el("div", "under"); u.append(s); if (!i) u.append(askKey); p.e.append(u); }
    const b = i ? touch(p, 17, 15, -1, -9.5) : touch(p, 10, 23, 0, -14); b.dataset.turn = ""; b.onclick = w.poke; hot(p, b); drives.push({ p, name, how, size, b });
  });

  /* a balloon with your code */
  const reqPin = pin("", () => { const b = w.ballooon; return b.state === "up" ? project(b.pos.clone().add(new THREE.Vector3(0, -8.7, 0))) : null; }), reqBoard = el("div", "board hung"), reqCode = el("strong", "code"), reqCopy = key("Copy", () => copy(core.request()?.code, reqCopy), "small");
  reqBoard.dataset.solid = ""; reqBoard.append(el("span", "name", "Send this code to a friend"), reqCode); { const r = el("div", "row"); r.append(reqCopy, key("Never mind", () => core.cancelRequest(), "small plain")); reqBoard.append(r); } reqPin.e.append(reqBoard);
  async function copy(text, b) { try { await navigator.clipboard.writeText(text); set(b, "Copied"); } catch { set(b, "Select it to copy"); } setTimeout(() => set(b, "Copy"), 1600); }

  /* friends and their groups */
  const friends = core.friends().map((f) => {
    const h = w.homes.get(f.id), p = pin("", it(h, 5.4, -2.2, 6.6)), s = el("div", "sign"), name = el("span", "name", f.name), off = el("span", "more"), size = el("span", "more hide"); s.append(name, off, size); p.e.append(s);
    const b = touch(p, 22, 16, -0.6, -6.6); b.onclick = () => w.pet(f.id); hot(p, b); return { id: f.id, p, off, size, b };
  });
  const flags = new Map();
  function drawFlags() {
    for (const g of core.groups()) { if (!g.friends.length) continue; let q = flags.get(g.id); if (!q) { const first = w.homes.get(g.friends[0].id), r = first.roof, p = pin("", it(first, -9.6, -1.4, 6.4)), b = el("button", "sign flag"), dot = el("i"), name = el("span", "name", g.name); b.type = "button"; b.dataset.solid = ""; b.append(dot, name); p.e.append(b); b.onclick = () => { const now = core.groups().find((x) => x.id === g.id).color, taken = core.groups().map((x) => x.color); let n = core.COLORS.indexOf(now); do n = (n + 1) % core.COLORS.length; while (taken.includes(core.COLORS[n]) && core.COLORS[n] !== now); core.recolor(g.id, core.COLORS[n]); }; q = { b, dot, name }; flags.set(g.id, q); }
      q.b.style.setProperty("--c", w.GROUP[g.color]); q.b.setAttribute("aria-label", `${g.name}. Change color`); }
  }

  /* your files */
  const files = new Map(); let room = 12.9; const fitRoom = () => root.style.setProperty("--room", `${Math.round(room * w.unit() - 9)}px`); sizes.push(fitRoom);
  function drawFiles() {
    const list = core.files(), s = core.sending(); if (s) list.push({ name: s.name, size: s.size, with: s.both, sending: true });
    for (const f of list) {
      let q = files.get(f.name);
      if (!q) { const st = () => w.stands.get(f.name), p = pin("file", () => { const a = st(); return a && !a.from && a.wait <= 0 ? project(worldOf(w.dockIt, a.pos.x + 2.4, a.pos.y - 0.6, a.pos.z + 2.4)) : null; }), sign = el("div", "sign"), name = el("span", "name", f.name), more = el("span", "more hide"), extra = el("div", "extra"), pile = el("div", "under"); sign.append(name, more); pile.append(sign, extra); p.e.append(pile);
        const b = touch(p, 11.5, 10.5, 0, -3); hot(p, b, () => w.point(f.name), () => w.point(null)); b.onclick = () => { const r = core.open(f.name); if (r.no) tell(r.no); }; q = { p, more, b, extra, sign }; files.set(f.name, q); }
      const who = core.names(f.with.map((id) => core.friend(id).name)); q.more.classList.toggle("hide", !(calm && f.sending)); set(q.more, f.sending ? `Sending to ${core.friend(core.sending().to).name}` : `${gb(f.size)}, with ${who}`); q.b.setAttribute("aria-label", `${f.name}, ${gb(f.size)}. ${f.sending ? "Sending to" : "Saved with"} ${who}`); q.b.disabled = Boolean(f.sending); if (f.sending) q.b.disabled = false;
      if (f.original && !q.del) { q.del = key("Delete original", () => { core.deleteOriginal(f.name); tell(`${gb(f.size)} back on this computer`); }, "small"); q.extra.append(q.del); } if (!f.original && q.del) { q.del.remove(); q.del = null; }
    }
    const n = Math.max(8, list.length + 1); root.classList.toggle("crowded", n > 8); room = n <= 8 ? 12.9 : n <= 10 ? 10.4 : 8.8; fitRoom();
  }
  const addPin = pin("", () => { const a = w.spareStand(); return project(worldOf(w.dockIt, a.x + 2.4, a.y - 1, a.z + 2.4)); }), addKey = key("Add a file", () => { const r = core.send(); if (r.no) tell(r.no); }); addPin.e.append(addKey); { const b = touch(addPin, 9, 8, 0, -4); b.tabIndex = -1; b.setAttribute("aria-hidden", "true"); b.onclick = () => addKey.click(); for (const q of [b, addKey]) { q.addEventListener("pointerenter", () => { w.plus.hot = true; }); q.addEventListener("pointerleave", () => { w.plus.hot = false; }); } }
  addEventListener("dragover", (e) => e.preventDefault()); addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (!f) return; const r = core.send(f.name.replace(/\.[^.]+$/, ""), Math.max(1, Math.round(f.size / 1e9))); if (r.no) tell(r.no); });

  /* the airship's tag */
  const tags = w.ships.map((s) => { const p = pin("", () => (s.job && !calm ? project(s.g.position.clone().add(new THREE.Vector3(0, 5.6, 0))) : null)), sign = el("div", "sign tag"); p.keep = true; p.e.style.zIndex = 6; const text = el("span", "name"), stop = key("Pause", () => core.pause(), "small"); sign.append(text, stop); p.e.append(sign); return { s, text, stop }; });

  /* the space you give */
  const strips = w.strips.map((st) => {
    const f = core.friend(st.id);
    const p = pin("", () => { const a = worldOf(w.lend, st.x + 0.2, 4.6, st.z); return project(a); }), r = el("input", "pull"), s = el("div", "sign"), size = el("span", "name"), why = el("span", "more warn"); s.style.position = "absolute"; s.style.left = "0"; s.style.top = "-40px"; s.append(size, why);
    r.type = "range"; r.min = 0; r.max = core.MOST; r.step = core.STEP; r.dataset.solid = ""; r.setAttribute("aria-label", `Space for ${f.name}`); p.e.append(r, s); r.style.transform = "translate(-50%, -50%)";
    r.addEventListener("pointerdown", (e) => { e.preventDefault(); r.setPointerCapture(e.pointerId); r.focus({ focusVisible: false }); w.fence.start(st.id, e); }); r.addEventListener("input", () => core.give(st.id, Number(r.value)));
    r.addEventListener("pointerenter", () => { st.over = true; p.e.classList.add("hot"); }); r.addEventListener("pointerleave", () => { st.over = false; p.e.classList.remove("hot"); });
    return { st, r, size, why, s, p };
  });
  const sparePin = pin("", () => project(worldOf(w.lend, -7.5, 4.2 + Math.ceil(core.giving().spare / 30) * 1.62, -4))), spareSign = el("div", "sign"), spareText = el("span", "name"); spareSign.append(spareText); sparePin.e.append(spareSign);
  const makePin = pin("", it(w.lend, -10.5, -5.2, 13)), makeKey = key("Make a code", () => openMake()); makePin.e.append(makeKey);
  const giftPins = new Map(); let openCode = null;
  function drawGifts() {
    for (const [code, q] of giftPins) if (!w.gifts.has(code)) { q.p.gone(); giftPins.delete(code); if (openCode === code) openCode = null; }
    for (const c of core.codes()) {
      let q = giftPins.get(c.code); const g = w.gifts.get(c.code); if (!g) continue;
      if (!q) { const p = pin("", () => (w.gifts.get(c.code)?.wait > 0 ? null : project(worldOf(w.lend, g.x, 2.4, g.z)))), b = touch(p, 6, 6, 0, 0, `Code for ${gb(c.size)}`), s = el("div", "sign"), size = el("span", "name", `${gb(c.size)} waiting`), board = el("div", "board"), r = el("div", "row"), cp = key("Copy", () => copy(c.code, cp), "small"); s.style.position = "absolute"; s.style.top = "34px"; s.classList.add("onhot"); board.style.position = "absolute"; board.style.bottom = "0"; board.dataset.solid = ""; board.style.transform = "translate(-50%, -34px)";
        r.append(cp, key("Take it back", () => { const undo = core.cancelCode(c.code); void undo; tell(`${gb(c.size)} is yours again`); }, "small plain")); board.append(el("span", "name", `${gb(c.size)} for whoever gets this`), el("strong", "code", c.code), r); p.e.append(s, board); s.append(size); board.hidden = true; hot(p, b); b.dataset.solid = ""; b.onclick = () => { openCode = openCode === c.code ? null : c.code; drawGifts(); }; q = { p, board, s }; giftPins.set(c.code, q); }
      q.board.hidden = openCode !== c.code; q.p.e.style.zIndex = openCode === c.code ? 12 : "";
    }
  }

  /* boards that open over the mailbox and the turf pile */
  const makeBoard = pin("", it(w.lend, -10, 9, 8)); makeBoard.e.style.zIndex = 12; makeBoard.e.hidden = true;
  function openMake() {
    if (!makeBoard.e.hidden) { makeBoard.e.hidden = true; return; } const left = core.giving().spare, sizes = [10, 20, 50, 100].filter((n) => n <= left).slice(-3); if (!sizes.length) { tell("You don't have any space to spare"); return; }
    const b = el("div", "board"), r = el("div", "row"); b.dataset.solid = ""; r.style.marginTop = "13px"; for (const n of sizes) r.append(key(gb(n), () => { makeBoard.e.hidden = true; const c = core.giveCode(n); if (c.no) tell(c.no); else { openCode = c.code; drawGifts(); } }, "small")); b.append(el("span", "name", "How much do you want to give?"), r); makeBoard.e.replaceChildren(b); makeBoard.e.hidden = false; r.firstChild.focus({ preventScroll: true });
  }
  const mailPin = pin("", it(w.mail, 1.2, -3.6, 1.2)), mailKey = key("Enter a code", () => openMail()); mailPin.e.append(mailKey);
  const mailBoard = pin("", it(w.mail, 0, 13, 0)), form = el("form", "board"), input = el("input"), msg = el("p", "no"); mailBoard.e.style.zIndex = 12; mailBoard.e.hidden = true; form.dataset.solid = ""; input.type = "text"; input.placeholder = "ABCD-1234"; input.maxLength = 12; input.autocomplete = "off"; input.spellcheck = false; input.setAttribute("aria-label", "Code from a friend"); msg.hidden = true;
  { const r = el("div", "row"), use = key("Use code", null, "small"); use.type = "submit"; r.append(use, key("Close", () => { mailBoard.e.hidden = true; mailKey.focus(); }, "small plain")); form.append(el("span", "name", "Got a code from a friend?"), input, msg, r); mailBoard.e.append(form); }
  form.onsubmit = (e) => { e.preventDefault(); const r = core.redeem(input.value); if (r.no) { msg.textContent = r.no; msg.hidden = false; input.focus(); } else { mailBoard.e.hidden = true; msg.hidden = true; input.value = ""; tell(r.ok); } };
  function openMail() { mailBoard.e.hidden = !mailBoard.e.hidden; if (!mailBoard.e.hidden) { msg.hidden = true; input.focus(); } }
  addEventListener("keydown", (e) => { if (e.key === "Escape") { makeBoard.e.hidden = mailBoard.e.hidden = true; openCode = null; drawGifts(); } });
  addEventListener("pointerdown", (e) => { if (!e.target.closest(".board, .key, .touch")) { makeBoard.e.hidden = true; if (openCode) { openCode = null; drawGifts(); } } });

  /* the words */
  function words() {
    core.computer().disks.slice(0, 2).forEach((d, i) => { const q = drives[i]; set(q.name, d.name); set(q.how, d.full ? "Almost full" : ""); q.how.hidden = !d.full; set(q.size, `${gb(d.size - d.left).replace(" GB", "")} of ${gb(d.size)}`); q.b.setAttribute("aria-label", `${d.name}, ${gb(d.size - d.left)} of ${gb(d.size)} used`); });
    askKey.hidden = Boolean(core.request()); const r = core.request(); reqPin.e.hidden = !r; if (r) set(reqCode, r.code);
    for (const q of friends) { const f = core.friend(q.id); flip(q.p.e, "off", !f.on); set(q.off, f.on ? "" : "PC is off"); q.off.hidden = f.on; set(q.size, `${f.used} of ${gb(f.gives)}`); q.b.setAttribute("aria-label", `${f.name}, PC is ${f.on ? "on" : "off"}. You've used ${f.used} of ${gb(f.gives)}`); }
    for (const q of strips) { const f = core.friend(q.st.id); set(q.size, `${f.name} ${gb(f.gets)}`); if (Number(q.r.value) !== f.gets) q.r.value = f.gets; q.r.setAttribute("aria-valuetext", gb(f.gets)); }
    const left = core.giving().spare; set(spareText, left ? `${gb(left)} to spare` : "Nothing to spare"); makeKey.hidden = left < 10;
    drawFlags(); drawFiles(); drawGifts(); busy();
  }
  function busy() { const s = core.sending(); for (const t of tags) if (t.s.job) { set(t.text, `${t.s.job.name} to ${core.friend(t.s.job.to).name}`); set(t.stop, s?.paused ? "Resume" : "Pause"); } }
  core.on("change", words); core.on("progress", busy);
  let whyTimer; core.on("give", ({ id, why }) => { const q = strips.find((x) => x.st.id === id); set(q.why, why ? why.split(". ")[0].replace(/\.$/, "") : ""); q.why.hidden = !why; clearTimeout(whyTimer); whyTimer = setTimeout(() => strips.forEach((x) => { x.why.hidden = true; }), 2200); });
  strips.forEach((x) => { x.why.hidden = true; });
  core.on("off", ({ name }) => tell(`${name}'s PC shut off`)); core.on("on", ({ name }) => tell(`${name}'s PC is back on`)); core.on("gift", ({ name, size }) => tell(`${name} gave you ${gb(size)}`)); core.on("sent", ({ name }) => tell(`${name} is saved with 2 friends`));
  words();

  return { track() {
    if (!root.classList.contains("ready") && w.clock() > (calm ? 0 : 1.75)) root.classList.add("ready");
    for (const p of pins) { if (p.e.hidden) continue; const a = p.where(); if (a && p.keep) { const h = p.e.firstChild.offsetWidth / 2 + 10; a.x = Math.min(innerWidth - h, Math.max(h, a.x)); a.y = Math.max(28, a.y); } if (!a) { if (p.was !== "off") { p.e.style.visibility = "hidden"; p.was = "off"; } continue; } const to = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px)`; if (to !== p.was) { if (p.was === "off") p.e.style.visibility = ""; p.e.style.transform = to; p.was = to; } }
  } };
}
