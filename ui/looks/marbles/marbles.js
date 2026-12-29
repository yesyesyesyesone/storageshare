// Every marble on the wall. Piles are real physics (Rapier). Marbles on the track follow it by hand, so none get lost.
import * as THREE from "three";
import RAPIER from "rapier";
import { R } from "./layout.js";
import { marbleMaterial } from "./stage.js";

const MOST = 3400, G = 30;
const base = new THREE.Quaternion(), turn = new THREE.Quaternion(), axis = new THREE.Vector3(), tint = new THREE.Color();
export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

export async function makeMarbles(scene) {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -G, z: 0 });
  world.numSolverIterations = 4;
  const skin = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(R, 3), marbleMaterial(), MOST);
  skin.receiveShadow = true; skin.frustumCulled = false; skin.count = 0;
  skin.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const looks = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3); looks.setUsage(THREE.DynamicDrawUsage);
  skin.geometry.setAttribute("aLook", looks);
  skin.setColorAt(0, tint.set("#fff"));
  // rougher balls that only get drawn into the shadows
  const shade = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(R * 1.04, 1), new THREE.MeshBasicMaterial(), MOST);
  shade.instanceMatrix = skin.instanceMatrix; shade.castShadow = true; shade.frustumCulled = false; shade.onBeforeShadow = () => { shade.count = skin.count; }; shade.onBeforeRender = () => { shade.count = 0; };
  scene.add(skin, shade);
  const all = new Set(), empty = Array.from({ length: MOST }, (_, i) => MOST - 1 - i), spots = skin.instanceMatrix.array;

  function draw(m) {
    const o = m.i * 16, s = m.s, { qx: x, qy: y, qz: z, qw: w } = m, xx = x * x, yy = y * y, zz = z * z;
    spots[o] = (1 - 2 * (yy + zz)) * s; spots[o + 1] = 2 * (x * y + w * z) * s; spots[o + 2] = 2 * (x * z - w * y) * s;
    spots[o + 4] = 2 * (x * y - w * z) * s; spots[o + 5] = (1 - 2 * (xx + zz)) * s; spots[o + 6] = 2 * (y * z + w * x) * s;
    spots[o + 8] = 2 * (x * z + w * y) * s; spots[o + 9] = 2 * (y * z - w * x) * s; spots[o + 10] = (1 - 2 * (xx + yy)) * s;
    spots[o + 12] = m.x; spots[o + 13] = m.y; spots[o + 14] = m.z; spots[o + 15] = 1;
  }
  function paint(m) {
    skin.setColorAt(m.i, tint.set(m.color)); skin.instanceColor.needsUpdate = true;
  }
  function look(m) { looks.array[m.i * 3] = m.bright; looks.array[m.i * 3 + 1] = m.glow; looks.array[m.i * 3 + 2] = m.pearl ? 1 : 0; looks.needsUpdate = true; }

  function make({ key = "", color = "#fff", pearl = false, x = 0, y = 0, z = 0, home = null, s = 1 }) {
    const i = empty.pop(); if (i === undefined) return null;
    axis.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); base.setFromAxisAngle(axis, rnd(0, 6.28));
    const m = { i, key, color, pearl, x, y, z, qx: base.x, qy: base.y, qz: base.z, qw: base.w, s, bright: 1, glow: 0, brightTo: 1, glowTo: 0, home, body: null, act: null, lost: 0 };
    all.add(m); skin.count = Math.max(skin.count, i + 1); paint(m); look(m); draw(m); home?.marbles.add(m);
    return m;
  }
  function still(m) { if (m.body) { world.removeRigidBody(m.body); m.body = null; } }
  function kill(m) { if (m.gone) return; api.gone?.(m); still(m); m.act = null; m.home?.marbles.delete(m); all.delete(m); m.s = 0; draw(m); empty.push(m.i); m.gone = true; }
  function move(m, home) { m.home?.marbles.delete(m); m.home = home; home?.marbles.add(m); }
  function loose(m, vx = 0, vy = 0, vz = 0, asleep = false) { // let physics have it
    still(m); m.act = null; m.s = 1;
    m.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(m.x, m.y, m.z).setRotation({ x: m.qx, y: m.qy, z: m.qz, w: m.qw }).setLinvel(vx, vy, vz).setLinearDamping(0.12).setAngularDamping(0.5).setSleeping(asleep).setCcdEnabled(Math.hypot(vx, vy, vz) > 10));
    world.createCollider(RAPIER.ColliderDesc.ball(R).setFriction(0.18).setRestitution(0.36).setDensity(1), m.body);
    draw(m);
  }
  function roll(m, by) { const h = by / 2, c = Math.cos(h), s = Math.sin(h), { qx, qy, qz, qw } = m; m.qx = c * qx - s * qy; m.qy = c * qy + s * qx; m.qz = c * qz + s * qw; m.qw = c * qw - s * qz; }

  // Drop from above onto one exact spot, with a little bounce.
  function fall(m, to, { wait = 0, high = 4, then } = {}) {
    let t = -wait, g = 46; const T = Math.sqrt((2 * high) / g), up = Math.sqrt(2 * g * high) * rnd(0.12, 0.26), spin = rnd(-9, 9);
    m.x = to[0]; m.y = to[1] + high; m.z = to[2]; m.s = 0; draw(m);
    m.act = (dt) => {
      t += dt; if (t < 0) return;
      m.s = Math.min(1, t * 14);
      if (t < T) { m.y = to[1] + high - 0.5 * g * t * t; roll(m, spin * dt); }
      else { const b = t - T, y = up * b - 0.5 * g * b * b; m.y = to[1] + Math.max(0, y); if (y < 0) { m.act = null; m.y = to[1]; draw(m); then?.(m); return; } }
      draw(m);
    };
  }

  const fixed = (desc) => world.createCollider(desc);
  const box = (x, y, z, hx, hy, hz, rz = 0, ry = 0) => RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(ry ? { x: 0, y: Math.sin(ry / 2), z: 0, w: Math.cos(ry / 2) } : { x: 0, y: 0, z: Math.sin(rz / 2), w: Math.cos(rz / 2) }).setFriction(0.15).setRestitution(0.25);
  fixed(box(0, 0, -0.5, 40, 30, 0.5)); fixed(box(0, 0, 4.1, 40, 30, 0.5));

  const p = { x: 0, y: 0, z: 0 }, homes = new Set();
  function update(dt) {
    world.timestep = Math.min(1 / 45, Math.max(1 / 240, dt));
    world.step();
    let awake = 0; homes.clear();
    for (const m of all) {
      if (m.act) m.act(dt);
      else if (m.body && !m.body.isSleeping()) {
        awake++;
        const t = m.body.translation(), q = m.body.rotation();
        const h = m.home; if (h) { const far = Math.abs(t.x - m.x) + Math.abs(t.y - m.y) + Math.abs(t.z - m.z); h.stir = Math.max(h.stir ?? 0, far / dt); homes.add(h); }
        m.x = t.x; m.y = t.y; m.z = t.z; m.qx = q.x; m.qy = q.y; m.qz = q.z; m.qw = q.w;
        if (m.home?.holds && !m.held) { if (m.home.holds(m)) m.lost = 0; else if ((m.lost += dt) > (m.y < -10 ? 0 : 1.6)) { m.lost = 0; m.home.back(m); } }
        else if (m.y < -11 && !m.home) { kill(m); continue; }
        draw(m);
      }
      if (m.bright !== m.brightTo || m.glow !== m.glowTo) {
        const k = 1 - Math.exp(-dt * 11); m.bright += (m.brightTo - m.bright) * k; m.glow += (m.glowTo - m.glow) * k;
        if (Math.abs(m.bright - m.brightTo) < 0.004 && Math.abs(m.glow - m.glowTo) < 0.004) { m.bright = m.brightTo; m.glow = m.glowTo; }
        look(m);
      }
    }
    for (const h of homes) { h.calm = h.stir < 0.55 ? (h.calm ?? 0) + dt : 0; h.stir = 0; if (h.calm > 0.35) { h.calm = 0; for (const m of h.marbles) m.body?.sleep(); } } // once a pile has settled, let it rest
    skin.instanceMatrix.needsUpdate = true;
    return awake;
  }
  const shove = (m, x, y, z) => { if (!m.body) return; m.body.wakeUp(); const v = m.body.linvel(); p.x = v.x + x; p.y = v.y + y; p.z = v.z + z; m.body.setLinvel(p, true); };
  const api = { RAPIER, world, all, skin, make, kill, move, loose, still, fall, roll, draw, paint, look, fixed, box, update, shove, G };
  return api;
}
