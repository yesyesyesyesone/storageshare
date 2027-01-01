// The motion: the live background, words that pour in, and a scene that leans with your mouse.
"use strict";
(() => {
  const root = document.documentElement, scene = document.getElementById("scene"), disk = Disk(document.getElementById("disk"));
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), phone = matchMedia("(max-width: 760px), (max-aspect-ratio: 1)");
  const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  let fall = 0, press = 0, time = 20, last = 0, before = scrollY, rush = 0, mx = 0, my = 0, x = 0, y = 0, busy = 0;

  const rgb = (name) => getComputedStyle(root).getPropertyValue(name).trim().match(/\w\w/g).map((part) => parseInt(part, 16) / 255);
  let colors = {};
  const paint = () => { const dark = root.dataset.look === "dark"; colors = { paper: rgb(dark ? "--black" : "--white"), ink: rgb(dark ? "--white" : "--black"), juice: rgb("--juice") }; };
  const draw = () => {
    const p = window.pour || 0;
    disk?.draw({ time, fall, press, ...colors, mouse: [x + 0.5, y + 0.5], cup: phone.matches ? [0.5, 0.66] : [0.635, 0.5], tall: phone.matches, land: ease((p - 0.57) / 0.05) * (1 - 0.75 * ease((p - 0.84) / 0.12)), full: ease((p - 0.6) / 0.26), eye: ease((p - 0.33) / 0.07) * (1 - ease((p - 0.57) / 0.05)), open: 1 - ease((p - 0.465) / 0.055) });
  };
  const fit = () => { disk?.fit(); paint(); draw(); };
  addEventListener("resize", fit); addEventListener("look", fit); fit();

  // Which words are showing. Beside the cups they scroll past; on a phone they stay on top and swap, so they never cross the cup.
  const parts = [...document.querySelectorAll("section")].map((el) => ({ el, at: +el.style.getPropertyValue("--at") })), top = document.getElementById("top");
  const words = () => {
    const long = top.offsetHeight - innerHeight, p = Math.min(1, scrollY / long), near = parts.reduce((a, b) => (Math.abs(b.at - p) < Math.abs(a.at - p) ? b : a));
    for (const one of parts) one.el.classList.toggle("on", one === near && Math.abs(one.at - p) * long < innerHeight * (phone.matches ? 0.75 : 0.42));
  };
  root.classList.add("swap"); addEventListener("scroll", words, { passive: true }); addEventListener("resize", words); requestAnimationFrame(words);
  calm.addEventListener("change", () => location.reload()); // turned on or off mid-visit: start over the right way
  if (calm.matches) { addEventListener("poured", draw); return; } // one calm picture, redrawn only when the cup changes
  root.classList.add("alive");

  for (const title of document.querySelectorAll("h1, h2")) {
    const words = title.textContent.trim().split(/[ \n]+/);
    title.setAttribute("aria-label", title.textContent.trim());
    title.replaceChildren(...words.flatMap((word, n) => {
      const out = document.createElement("span"), up = document.createElement("i");
      out.className = "word"; out.setAttribute("aria-hidden", "true"); up.textContent = word; up.style.setProperty("--n", n); out.append(up);
      return [out, " "];
    }));
  }
  const once = new IntersectionObserver((all) => all.forEach((one) => { if (one.isIntersecting) { one.target.classList.add("on"); once.unobserve(one.target); } }), { rootMargin: "0px 0px -18% 0px" });
  document.querySelectorAll(".rise").forEach((one) => once.observe(one));

  addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; press = 1; }, { passive: true });
  root.addEventListener("pointerleave", () => { mx = my = 0; });
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; busy = requestAnimationFrame(frame);
    rush += ((scrollY - before) / innerHeight - rush) * Math.min(1, dt * 10); before = scrollY;
    if (window.covered) return; // under the juice, nobody can see it
    x += (mx - x) * Math.min(1, dt * 4); y += (my - y) * Math.min(1, dt * 4); time += dt; press *= Math.exp(-dt * 0.9); fall += rush * 0.55;
    scene.style.transform = `translate(${(-x * 26).toFixed(2)}px, ${(-y * 16).toFixed(2)}px) scale(1.035)`;
    draw();
  }
  const go = () => { cancelAnimationFrame(busy); if (!document.hidden) { last = performance.now(); before = scrollY; busy = requestAnimationFrame(frame); } };
  document.addEventListener("visibilitychange", go); go();
})();
