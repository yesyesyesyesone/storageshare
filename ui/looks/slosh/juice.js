// The flavors. deep = thick and in shade, mid = the juice itself, glow = where sun pours through, ink = readable on white.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const j = (deep, mid, glow, ink) => ({ deep: hex(deep), mid: hex(mid), glow: hex(glow), css: { deep, mid, glow, ink } });
export const JUICE = {
  cherry: j("#7d001f", "#dc0a30", "#ff4338", "#b30a2a"),
  tangerine: j("#d94300", "#ff7a0a", "#ffbe4a", "#b23c00"),
  lime: j("#4b9400", "#8fd10c", "#dcf968", "#3d7400"),
  blueberry: j("#2b1fa3", "#4a4cf0", "#8fb0ff", "#3b36c9"),
  mango: j("#ef8200", "#ffb00f", "#ffe05c", "#8f5200"),
  lemon: j("#edb500", "#ffdc2e", "#fff69a", "#7a6000"),
  raspberry: j("#ae0062", "#f62f8d", "#ff9ec6", "#b8005f"),
  grape: j("#5c149f", "#9b3fe6", "#d9a4ff", "#7a26c0"),
  aqua: j("#007f93", "#0fc3cf", "#a0f7ec", "#00707f"),
  kiwi: j("#0a7a3c", "#1fc264", "#a5f59c", "#08702f"),
  melon: j("#cf2b2b", "#ff5f4d", "#ffb394", "#b82a1e"),
  water: j("#a9d6ea", "#cdebf7", "#f1fcff", "#3b6b82"),
};
export const GROUP = { orange: "tangerine", green: "lime", blue: "blueberry", pink: "raspberry", gold: "mango" };
export const FLAVORS = ["aqua", "kiwi", "raspberry", "mango", "grape", "melon", "blueberry", "raspberry", "aqua", "grape", "lime", "melon", "blueberry", "kiwi"];
