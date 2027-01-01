// The controls: light and dark, the glass tabs, the Copy button, and what the juice does to the page as it rises past.
"use strict";
(() => {
  const root = document.documentElement, juice = document.getElementById("juice"), tabs = [...document.querySelectorAll("[data-tab]")], panels = tabs.map((t) => document.getElementById(t.dataset.tab));
  // Without this script every part is simply listed, one after another. With it, they become tabs.
  juice.querySelector(".tabs").setAttribute("role", "tablist");
  const pick = (n, focus) => {
    tabs.forEach((tab, i) => { tab.setAttribute("aria-selected", i === n); tab.tabIndex = i === n ? 0 : -1; panels[i].classList.toggle("on", i === n); });
    if (focus) tabs[n].focus();
  };
  tabs.forEach((tab, i) => {
    tab.setAttribute("role", "tab"); tab.setAttribute("aria-controls", panels[i].id); panels[i].setAttribute("role", "tabpanel"); panels[i].setAttribute("aria-labelledby", tab.id);
    tab.addEventListener("click", () => pick(i));
    tab.addEventListener("keydown", (e) => { const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); pick((to + tabs.length) % tabs.length, true); } });
  });
  root.classList.add("tabbed"); pick(0);

  // Light and dark. It follows your computer until you pick one.
  const lights = document.getElementById("lights"), night = matchMedia("(prefers-color-scheme: dark)");
  const show = () => {
    const look = root.dataset.theme || (night.matches ? "dark" : "light"), other = look === "dark" ? "Light" : "Dark";
    lights.querySelector("span").textContent = other; lights.setAttribute("aria-label", `${other} mode`);
    if (root.dataset.look !== look) { root.dataset.look = look; dispatchEvent(new Event("look")); }
  };
  lights.hidden = false; night.addEventListener("change", show); show();
  lights.addEventListener("click", () => {
    const change = () => { root.dataset.theme = root.dataset.look === "dark" ? "light" : "dark"; try { localStorage.theme = root.dataset.theme; } catch {} show(); };
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(change); else change();
  });

  const copy = document.getElementById("copy"), command = document.getElementById("command"), said = document.getElementById("said"), line = copy.parentElement; let back;
  copy.hidden = false;
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(command.textContent.replace(/\n/g, " ")); copy.textContent = "Copied"; line.classList.add("poured"); said.textContent = "Copied"; }
    catch { getSelection().selectAllChildren(command); copy.textContent = "Now press ⌘C"; }
    clearTimeout(back); back = setTimeout(() => { copy.textContent = "Copy"; line.classList.remove("poured"); said.textContent = ""; }, 2200);
  });

  // The bar on top takes the color of whatever is under it, and the cups are gone once the juice has covered them.
  const look = () => {
    const { top, bottom } = juice.getBoundingClientRect(), bar = 40;
    root.classList.toggle("wet", top < bar && bottom > bar); root.classList.toggle("past", top <= 0);
    window.covered = top <= 0 && bottom >= innerHeight;
  };
  addEventListener("scroll", look, { passive: true }); addEventListener("resize", look); look();
})();
