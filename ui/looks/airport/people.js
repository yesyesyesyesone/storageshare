// A few wooden peg people who work here. They watch your mouse and jump when something good happens.
import * as THREE from "three";
import { INK, Parts, toy, Spring, near, calm, smooth } from "./kit.js";

const SKIN = ["#f2c49b", "#8d5a3b", "#d99a6c", "#5f3b28", "#ffd9b8"];
const CREW = [ // x, z, coat, and how far they stroll
  [-6.9, 2.0, "#2f8f8a", 1.5], [-6.2, 4.3, "#e5432d", 0], [-0.35, 4.75, "#17305c", 0], [4.62, -0.3, "#ffc425", 0], [12.36, -0.3, "#ffc425", 0], [14.55, 9.2, "#e5432d", 0], [-3.1, -5.6, "#3b86dc", 0],
];
export class People {
  constructor(scene) {
    const b = new Parts(), h = new Parts(), n = CREW.length; b.cyl(0.17, 0.33, 0.86, "#ffffff", [0, 0.47, 0], { body: 1 }).cyl(0.335, 0.335, 0.08, INK.night, [0, 0.05, 0]).cyl(0.215, 0.24, 0.07, INK.cream, [0, 0.72, 0]).ball(0.035, INK.brass, [0, 0.56, 0.24]).ball(0.035, INK.brass, [0, 0.4, 0.275]);
    h.ball(0.27, "#ffffff", [0, 0, 0], { body: 1 }).cyl(0.29, 0.25, 0.15, INK.navy, [0, 0.2, -0.01]).cyl(0.2, 0.2, 0.03, INK.night, [0, 0.13, 0.17]).ball(0.045, INK.brass, [0, 0.21, 0.26]); for (const s of [-1, 1]) h.ball(0.032, INK.night, [s * 0.095, 0.0, 0.25]);
    this.body = new THREE.InstancedMesh(b.geo(), toy, n); this.head = new THREE.InstancedMesh(h.geo(), toy, n); const c = new THREE.Color(); for (const m of [this.body, this.head]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
    this.all = CREW.map(([x, z, coat, walk], i) => { this.body.setColorAt(i, c.set(coat)); this.head.setColorAt(i, c.set(SKIN[i % SKIN.length])); return { x, z, walk, i, yaw: 0, hop: new Spring(0, 170, 7), nod: 0, duck: 0 }; }); this.t = 0; this.o = new THREE.Object3D(); this.h = new THREE.Object3D();
  }
  cheer(how = 1) { this.all.forEach((p) => setTimeout(() => p.hop.kick((4 + Math.random() * 3) * how), Math.random() * 260)); }
  startle(x, how = 1) { for (const p of this.all) if (Math.abs(p.x - x) < 5) p.hop.kick(4 * how); }
  step(dt, look, intro) { // look: the spot on the ground under the mouse
    this.t += dt; const { o, h } = this;
    this.all.forEach((p) => {
      const cyc = calm ? 0 : (this.t * 0.13 + p.i * 0.3) % 1, go = p.walk && !calm ? (cyc < 0.35 ? smooth(cyc, 0, 0.35) : cyc < 0.5 ? 1 : cyc < 0.85 ? 1 - smooth(cyc, 0.5, 0.85) : 0) : 0, moving = p.walk && !calm && (cyc < 0.35 || (cyc > 0.5 && cyc < 0.85)), x = p.x + go * p.walk; let want = Math.atan2(look.x - x, look.z - p.z); want = Math.max(-1.1, Math.min(1.1, want)); if (moving) want = cyc < 0.4 ? 1.35 : -1.35;
      p.yaw = near(p.yaw, want, 5, dt); const y = Math.max(0, p.hop.step(dt)) * 0.55, sway = moving ? Math.sin(this.t * 13) * 0.13 : calm ? 0 : Math.sin(this.t * 1.6 + p.i) * 0.02, squash = 1 + Math.max(-0.18, Math.min(0.12, p.hop.v * 0.018)), k = calm ? 1 : smooth(intro, 1.1 + p.i * 0.06, 1.35 + p.i * 0.06);
      o.position.set(x, y + (1 - k) * 4, p.z); o.rotation.set(0, p.yaw * 0.55, sway); o.scale.set(1.12, 1.12 * squash * (k || 0.001), 1.12); o.updateMatrix(); this.body.setMatrixAt(p.i, o.matrix);
      h.position.set(x - Math.sin(sway) * 1.1, y + (1 - k) * 4 + 1.2 * squash, p.z); h.rotation.set(-0.12, p.yaw, sway * 1.6); h.scale.setScalar(1.12 * (k || 0.001)); h.updateMatrix(); this.head.setMatrixAt(p.i, h.matrix);
    }); this.body.instanceMatrix.needsUpdate = this.head.instanceMatrix.needsUpdate = true;
  }
}
