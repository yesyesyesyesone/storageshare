// Everything that stays put: the painted ground, the backdrop, the tower, the scanner, the carousel and the hangar walls.
import * as THREE from "three";
import { INK, GROUP, Parts, Path, Belt, print, fit, round, FONT, toy, calm, near, Spring, seeded } from "./kit.js";

export const PLAN = {
  gates: { left: 0.75, pitch: 3.86, nose: -2.7 }, line: 2.15, spur: 1.25, // the planes, the belt that runs past them, how wide the small belts are
  desk: { x: -1.95, z: 13.0 }, join: { x: 0.05 }, // where a file gets stamped, and the belt next to it
  loop: { x: -8.42, z: 10.7, half: 2.95, r: 2.7, wide: 1.9, y: 0.95 }, // the carousel
  hangar: { x: 1.65, z: 6.9, w: 12.1, d: 5.6 }, bench: { x: -13.0, z: 2.5 },
  scales: [{ x: -13.6, z: -3.9, w: 5.6 }, { x: -6.1, z: -3.9, w: 4.4 }],
};

const blob = (points) => { const c = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, -z, 0)), true, "centripetal"), s = new THREE.Shape(); c.getPoints(90).forEach((p, i) => (i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y))); return s; };
const rect = (x, z, w, d, r = 0.012) => { const s = new THREE.Shape(), y = -z - d; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d); s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };

export function buildWorld(scene, gates) { // gates: [{ x, color }]
  const { line, loop, hangar } = PLAN, live = {};

  /* belts first, because everything else follows them */
  const lineEnd = 21, main = live.main = new Path([[PLAN.join.x, 21, 0], [PLAN.join.x, 7.6, 1.5], [-3.7, 6.1, 1.5], [-3.7, line, 1.7], [lineEnd, line, 0]]);
  live.mainBelt = new Belt(main, 1.35); scene.add(live.mainBelt.mesh);
  live.junction = gates.map((g) => { let best = 0, gap = Infinity; const p = {}; for (let s = main.len * 0.3; s < main.len; s += 0.05) { main.at(s, p); const d = Math.abs(p.x - g.x) + Math.abs(p.z - line) * 9; if (d < gap) { gap = d; best = s; } } return best; });
  const nose = PLAN.gates.nose, tray = nose + 1.55;
  live.spurs = gates.map((g) => { const path = new Path([[g.x, line - 0.6], [g.x, tray + 0.55]]), belt = new Belt(path, PLAN.spur, 1.6); scene.add(belt.mesh); return { path, belt }; });
  live.startAt = (() => { let best = 0, gap = 99; const p = {}; for (let s = 0; s < 12; s += 0.05) { main.at(s, p); if (Math.abs(p.z - PLAN.desk.z) < gap) { gap = Math.abs(p.z - PLAN.desk.z); best = s; } } return best; })();
  live.routes = gates.map((g) => new Path([[PLAN.join.x, PLAN.desk.z], [PLAN.join.x, 7.6, 1.5], [-3.7, 6.1, 1.5], [-3.7, line, 1.7], [g.x, line, 0.75], [g.x, tray + 0.05]]));
  live.loop = new Path([[loop.x - loop.half - loop.r, loop.z - loop.r, loop.r, loop.y], [loop.x + loop.half + loop.r, loop.z - loop.r, loop.r, loop.y], [loop.x + loop.half + loop.r, loop.z + loop.r, loop.r, loop.y], [loop.x - loop.half - loop.r, loop.z + loop.r, loop.r, loop.y]], { closed: true });
  live.loopBelt = new Belt(live.loop, loop.wide, 2.2); scene.add(live.loopBelt.mesh);

  /* paint on the ground */
  const g = new Parts(); let y = 0; const coat = (shape, color) => g.flat(shape, color, y += 0.004);
  coat(rect(-60, -13, 120, 60), INK.apron);
  coat(rect(-60, -13, 120, 3.6), INK.grass);
  coat(blob([[-40, -9], [-5, -9.4], [-1.6, -7.6], [-0.9, -3], [-0.7, 0.2], [1.0, 3.4], [1.05, 9], [0.95, 18], [-2, 30], [-40, 30]]), INK.floor);
  for (let i = -16; i < 2; i += 1) for (let k = -6; k < 12; k++) if ((i + k) % 2 === 0) { const x = i * 1.8 + 0.5, z = k * 1.8; if (x < -1.6 && z > -9 && x + 1.8 < (z < 2 ? -1.3 : 0.9)) coatTile(x, z); }
  function coatTile(x, z) { g.flat(rect(x, z, 1.8, 1.8), "#c4e3e6", 0.0165); } y = 0.02;
  coat(blob([[-32, -9], [-12, -9.2], [-4.2, -8.6], [-3.1, -5], [-4.0, -1.4], [-9, -0.4], [-14, 0.6], [-32, 1.4]]), INK.yellow);
  coat(blob([[-18, 5.6], [-9, 5.4], [-3.4, 6.6], [-1.1, 9.4], [-1.4, 13.6], [-5, 16.4], [-10, 16.6], [-18, 16]]), "#f0705a");
  // the apron: a colored bay for each gate, taxi lines
  gates.forEach((gate) => { const c = new THREE.Color(GROUP[gate.color] ?? GROUP.orange).lerp(new THREE.Color(INK.apron), 0.5).getStyle(); coat(rect(gate.x - 1.75, -8.4, 3.5, 9.4, 0.5), c); y -= 0.004; }); y += 0.006;
  gates.forEach((gate) => { coat(rect(gate.x - 0.05, -9.4, 0.1, 10), INK.cream); y -= 0.004; }); y += 0.006;
  coat(rect(0.7, 3.62, 40, 0.12), INK.cream); for (let x = 1.2; x < 24; x += 1.3) g.flat(rect(x, 4.4, 0.75, 0.13), INK.yellow, y);
  coat(rect(hangar.x - 0.9, hangar.z - 0.6, hangar.w + 1.8, hangar.d + 1.4, 0.4), "#3f8fb5");
  coat(rect(hangar.x, hangar.z, hangar.w, hangar.d + 0.4), "#9fd0de");
  const ground = g.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, envMapIntensity: 0.35 }), { cast: false }); scene.add(ground);

  const s = new Parts();
  Belt.frame(s, main, 1.35, INK.yellow); live.spurs.forEach((p) => Belt.frame(s, p.path, PLAN.spur, INK.tomato)); Belt.frame(s, live.loop, loop.wide, INK.cream, false);
  // carousel skirt and island
  s.add(live.loop.sweep([[loop.wide / 2 + 0.13, -0.2], [loop.wide / 2 + 0.05, -loop.y]]), INK.navy); s.add(live.loop.sweep([[loop.wide / 2 + 0.2, -0.24], [loop.wide / 2 + 0.2, -0.36], [loop.wide / 2 + 0.05, -0.36]].reverse()), INK.yellow);
  const isle = new Path([[loop.x - loop.half - loop.r, loop.z - loop.r, loop.r], [loop.x + loop.half + loop.r, loop.z - loop.r, loop.r], [loop.x + loop.half + loop.r, loop.z + loop.r, loop.r], [loop.x - loop.half - loop.r, loop.z + loop.r, loop.r]], { closed: true }), top = new THREE.Shape(), q = {}, inner = loop.wide / 2 + 0.1;
  for (let i = 0; i <= isle.count; i++) { isle.at(i * isle.step, q); const x = q.x + (-q.tz) * inner, z = q.z + q.tx * inner; const cx = q.x + q.tz * -inner; if (i) top.lineTo(cx, -z); else top.moveTo(cx, -z); }
  s.slab(top, loop.y + 0.25, INK.navy, [0, 0, 0], { turn: [-Math.PI / 2, 0, 0], bevel: 0.05 });

  /* the desk where files get stamped */
  const d = PLAN.desk; s.box(2.2, 0.8, 1.7, INK.navy, [d.x, 0.4, d.z], { r: 0.1 }).box(2.35, 0.16, 1.85, INK.cream, [d.x, 0.86, d.z], { r: 0.07 });
  s.box(0.3, 4.6, 0.3, INK.tomato, [d.x + 0.98, 2.3, d.z - 1.35], { r: 0.08 }).box(0.46, 0.5, 0.46, INK.yellow, [d.x + 0.98, 4.6, d.z - 1.35], { r: 0.12 });

  /* scanner: the bag slides through it from left to right */
  const sx = -1.35; live.scan = { x: sx, w: 3.1 };
  s.box(3.1, 0.34, 2.5, INK.cream, [sx, 3.33, line], { r: 0.14 }).box(3.1, 2.6, 0.3, INK.cream, [sx, 2.05, line - 1.1], { r: 0.1 }).box(3.1, 0.95, 0.3, INK.cream, [sx, 0.48, line + 1.1], { r: 0.1 });
  for (const x of [-1, 1]) s.box(0.3, 2.5, 0.32, INK.cream, [sx + x * 1.4, 2.05, line + 1.1], { r: 0.1 });
  s.box(3.14, 0.16, 2.54, INK.tomato, [sx, 3.13, line], { r: 0.06 }).box(0.9, 0.3, 0.9, INK.navy, [sx + 0.8, 3.6, line], { r: 0.08 });

  /* control tower */
  const tx = -1.75, tz = -7.4; s.cyl(0.62, 0.95, 5.0, INK.cream, [tx, 2.5, tz]).cyl(0.7, 0.7, 0.22, INK.tomato, [tx, 3.3, tz]).cyl(0.76, 0.76, 0.22, INK.tomato, [tx, 2.2, tz]).cyl(1.35, 0.7, 0.6, INK.cream, [tx, 5.2, tz]).cyl(1.5, 1.2, 0.95, "#2b5a92", [tx, 5.95, tz], { seg: 10 }).cyl(1.62, 1.62, 0.2, INK.cream, [tx, 6.5, tz]).cyl(0.4, 1.3, 0.4, INK.tomato, [tx, 6.8, tz]);
  for (let i = 0; i < 10; i++) { const a = (i + 0.5) * Math.PI / 5; s.box(0.09, 1.0, 0.09, INK.cream, [tx + Math.sin(a) * 1.36, 5.95, tz + Math.cos(a) * 1.36], { turn: [0.3, a, 0], r: 0.02 }); }

  /* low cut walls, like a doll's house with the roof off */
  const wall = new Path([[-3.2, -8.8], [-0.35, -8.0, 1.6], [0.0, -2.6, 2], [-0.55, 0.35]]); s.add(wall.sweep([[-0.2, -0.9], [-0.2, 0.5], [0.2, 0.5], [0.2, -0.9]]), INK.cream); s.add(wall.sweep([[-0.22, 0.5], [-0.22, 0.62], [0.22, 0.62], [0.22, 0.5]]), INK.tomato);

  /* the hangar: back wall with a curved top, two sides, roof ribs */
  const { x: hx, z: hz, w: hw, d: hd } = hangar, back = new THREE.Shape(); back.moveTo(-0.35, 0); back.lineTo(hw + 0.35, 0); back.lineTo(hw + 0.35, 1.15); back.quadraticCurveTo(hw / 2, 3.1, -0.35, 1.15);
  s.slab(back, 0.26, INK.cream, [hx, 0, hz - 0.36]); const arc = new THREE.QuadraticBezierCurve3(new THREE.Vector3(hx - 0.42, 1.2, hz - 0.2), new THREE.Vector3(hx + hw / 2, 3.2, hz - 0.2), new THREE.Vector3(hx + hw + 0.42, 1.2, hz - 0.2)); s.add(new THREE.TubeGeometry(arc, 40, 0.16, 10), INK.tomato);
  for (const k of [0, 1]) { const x = hx + (k ? hw + 0.2 : -0.2); s.box(0.34, 0.9, hd + 0.5, INK.cream, [x, 0.45, hz + hd / 2], { r: 0.06 }).box(0.38, 0.14, hd + 0.54, INK.tomato, [x, 0.92, hz + hd / 2], { r: 0.05 }); }

  /* check-in counter for the bags that are still on this computer too */
  const b = PLAN.bench; s.box(6.4, 0.7, 1.5, INK.sky2, [b.x, 0.35, b.z], { r: 0.1 }).box(6.6, 0.14, 1.7, INK.cream, [b.x, 0.75, b.z], { r: 0.06 });

  /* backdrop hills, cut from painted plywood */
  const hill = (points, z, color, deep = 0.22) => { const sh = new THREE.Shape(); sh.moveTo(-34, -1); const c = new THREE.SplineCurve(points.map(([x, h]) => new THREE.Vector2(x, h))); c.getPoints(120).forEach((p) => sh.lineTo(p.x, p.y)); sh.lineTo(34, -1); s.slab(sh, deep, color, [0, 0, z], { bevel: 0.02 }); };
  const peak = new THREE.Shape(); [[-34, 0], [-22, 3.4], [-19.4, 2.2], [-15.6, 5.0], [-12.6, 2.9], [-10.4, 3.9], [-6.4, 1.6], [-3.6, 4.4], [-1.2, 2.5], [1.6, 5.4], [5, 2.6], [8, 4.6], [12, 2.4], [16.8, 5.2], [22, 2.4], [34, 0]].forEach(([x, h], i) => (i ? peak.lineTo(x, h) : peak.moveTo(x, h))); s.slab(peak, 0.2, "#5d8fc0", [0, 0, -13.2], { bevel: 0.02 });
  for (const [x, h, w] of [[-15.6, 5.0, 1.5], [-3.6, 4.4, 1.05], [1.6, 5.4, 1.5], [16.8, 5.2, 1.5]]) { const cap = new THREE.Shape(); cap.moveTo(x, h); cap.lineTo(x + w * 0.9, h - w * 0.82); cap.lineTo(x + w * 0.4, h - w * 0.6); cap.lineTo(x + w * 0.06, h - w * 0.95); cap.lineTo(x - w * 0.4, h - w * 0.58); cap.lineTo(x - w * 1.0, h - w * 0.62); s.slab(cap, 0.03, INK.cream, [0, 0, -12.95], { bevel: 0 }); }
  hill([[-34, 2.2], [-24, 2.6], [-17, 1.4], [-9, 2.5], [-2, 1.3], [5, 2.4], [13, 1.3], [21, 2.5], [34, 1.8]], -12.2, "#3f9d78"); hill([[-34, 1.2], [-26, 0.9], [-18, 1.7], [-9, 0.8], [-1, 1.5], [8, 0.8], [17, 1.6], [26, 0.9], [34, 1.3]], -11.2, "#6cba5e");
  // little round trees
  const rand = seeded(41); for (let i = 0; i < 30; i++) { const x = -21 + i * 1.45 + rand() * 0.8, z = -10.2 - rand() * 0.6, r = 0.34 + rand() * 0.22; s.cyl(0.06, 0.07, 0.6, INK.wood, [x, 0.3, z], { seg: 8 }); if (i % 3) s.ball(r, rand() < 0.5 ? INK.leaf : "#3f9d62", [x, 0.55 + r, z]); else s.cyl(0, r, r * 3.4, INK.leaf, [x, 0.5 + r * 1.5, z], { seg: 14 }); }
  scene.add(s.mesh());

  /* the painted sky, with sun rays like an old travel poster */
  const sky = live.sky = new THREE.Mesh(new THREE.PlaneGeometry(150, 60), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { t: { value: 0 }, a: { value: new THREE.Color(INK.sky) }, b: { value: new THREE.Color("#bfe8f3") }, c: { value: new THREE.Color("#fff0c4") }, d: { value: new THREE.Color("#ffd257") } },
    vertexShader: "varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t; uniform vec3 a, b, c, d; varying vec2 p; void main(){ vec2 q = p - vec2(-3.4, -21.6); float r = length(q), w = atan(q.y, q.x) * 11.459 + t; float ray = smoothstep(-0.04, 0.04, sin(w)); vec3 k = mix(a, b, ray * (0.35 + 0.65 * exp(-r * 0.05))); k = mix(k, c, exp(-r * 0.16) * (0.35 + 0.4 * ray)); k = mix(d, k, smoothstep(2.25, 2.3, r)); gl_FragColor = vec4(k, 1.0);
      #include <colorspace_fragment>
    }` })); sky.position.set(0, 24, -16); sky.renderOrder = -5; scene.add(sky);

  /* clouds on strings */
  const cloud = (k) => { const p = new Parts(); for (const [x, yy, r] of [[-0.9, 0, 0.5], [-0.25, 0.28, 0.72], [0.55, 0.15, 0.6], [1.15, -0.05, 0.42]]) p.cyl(r, r, 0.18, "#fffaf0", [x, yy, 0], { turn: [Math.PI / 2, 0, 0], seg: 32 }); p.box(2.6, 0.5, 0.18, "#fffaf0", [0.1, -0.25, 0], { r: 0.09 }).cyl(0.012, 0.012, 9, INK.steel, [0, 5, 0], { seg: 6 }); const m = p.mesh(); m.scale.setScalar(k); scene.add(m); return m; };
  live.clouds = [[-17.5, 6.5, -9.8, 1.05], [-9.9, 7.5, -11, 0.8], [-4.6, 7.0, -10.3, 0.7], [0.4, 8.6, -11.8, 0.72], [19.5, 6.6, -10, 1.1]].map(([x, yy, z, k], i) => { const m = cloud(k); m.position.set(x, yy, z); return { m, x, y: yy, i }; });

  /* the moving bits */
  const dish = new Parts(); dish.cyl(0.05, 0.05, 0.7, INK.steel, [0, 0.35, 0]).box(1.5, 0.5, 0.1, INK.yellow, [0, 0.8, 0.12], { r: 0.04 }).box(0.08, 0.08, 0.5, INK.tomato, [0, 0.8, 0.35], { r: 0.03 }); live.dish = dish.mesh(); live.dish.position.set(tx, 7.0, tz); scene.add(live.dish);
  // scanner lamp and picture
  live.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 12), new THREE.MeshBasicMaterial({ color: "#7a3a1c" })); live.lamp.position.set(sx - 0.9, 3.62, line + 0.6); scene.add(live.lamp);
  live.window = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.1), new THREE.MeshBasicMaterial({ color: "#0f3c63", transparent: true, opacity: 0.18, depthWrite: false })); live.window.position.set(sx, 2.02, line + 1.02); scene.add(live.window);
  const strips = new Parts(); for (const x of [-1.42, 1.42]) for (let i = 0; i < 5; i++) strips.box(0.05, 1.75, 0.28, INK.navy, [sx + x, 2.2, line - 0.64 + i * 0.32], { r: 0.02 }); live.strips = strips.mesh(); scene.add(live.strips);
  // the stamp arm over the desk
  const arm = new Parts(); arm.box(0.28, 0.28, 1.9, INK.yellow, [0, 0, 0.75], { r: 0.08 }).cyl(0.12, 0.12, 0.8, INK.steel, [0, -0.4, 1.6]).cyl(0.2, 0.46, 0.46, INK.tomato, [0, -0.93, 1.6]).cyl(0.48, 0.48, 0.12, INK.navy, [0, -1.18, 1.6]); live.stamp = arm.mesh(); live.stamp.position.set(d.x + 0.98, 4.3, d.z - 1.35); live.stamp.rotation.y = -0.64; live.stamp.y = new Spring(0, 200, 15); scene.add(live.stamp);

  live.signs = {
    drive: print(5.9, 1.16, (p, w, h, a, b) => { p.fillStyle = INK.cream; round(p, 0, 0, w, h, 0.2); p.fill(); p.fillStyle = INK.navy; p.textAlign = "center"; p.textBaseline = "middle"; fit(p, a, 0.5, w - 0.3); p.fillText(a, w / 2, 0.36); fit(p, b, 0.42, w - 0.2, 500); p.fillText(b, w / 2, 0.82); }, { dpi: 120, clear: true, cast: true }),
    give: print(7.4, 0.72, (p, w, h, a) => { p.fillStyle = INK.navy; p.textAlign = "center"; p.textBaseline = "middle"; fit(p, a, 0.58, w - 0.2); p.fillText(a, w / 2, h / 2); }, { dpi: 120, clear: true }),
  };
  live.signs.drive.position.set(loop.x, 1.95, loop.z - 0.15); live.signs.drive.rotation.x = -0.35; live.signs.give.position.set(hx + hw / 2, 1.5, hz - 0.06); live.signs.give.position.y = 1.42; scene.add(live.signs.drive, live.signs.give); live.signs.drive.material.side = THREE.DoubleSide;

  let t = 0; live.scanning = 0;
  live.step = (dt) => {
    t += dt; if (!calm) { live.dish.rotation.y += dt * 1.1; sky.material.uniforms.t.value = t * 0.05; for (const c of live.clouds) { c.m.position.x = c.x + Math.sin(t * 0.16 + c.i * 2) * 0.5; c.m.rotation.y = Math.sin(t * 0.5 + c.i) * 0.16; c.m.position.y = c.y + Math.sin(t * 0.7 + c.i * 1.7) * 0.07; } }
    live.lamp.material.color.set("#7a3a1c").lerp(new THREE.Color("#ffd23c"), live.scanning * (calm ? 1 : 0.5 + 0.5 * Math.sin(t * 22)));
    live.window.material.color.set("#0f3c63").lerp(new THREE.Color("#5ff0ff"), live.scanning * 0.6); live.window.material.opacity = 0.16 + live.scanning * 0.34;
    live.stamp.position.y = 4.3 - live.stamp.y.step(dt);
  };
  return live;
}
