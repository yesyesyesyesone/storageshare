// The water far below: about ten thousand cubes that the graphics card moves by itself.
import * as THREE from "three";
import { shared, SEA, hash } from "./vox.js";

export const SKY = new THREE.Color("#c4f3ef");
export function sea(build) {
  const CELL = 2.5, spots = [], R2 = Math.SQRT1_2;
  for (let i = -72; i <= 72; i++) for (let j = -72; j <= 72; j++) { const x = i * CELL, z = j * CELL, u = (x - z) * R2, w = (x + z) * R2 + 36; if (Math.abs(u) < 122 && w > -124 && w < 108) spots.push(x, z, hash(i, j)); }
  const box = new THREE.BoxGeometry(CELL, 5, CELL).toNonIndexed(), pos = box.attributes.position, nor = box.attributes.normal, P = [], N = [];
  for (let i = 0; i < pos.count; i += 3) if (nor.getY(i) > 0.5 || nor.getX(i) > 0.5 || nor.getZ(i) > 0.5) for (let q = 0; q < 3; q++) { P.push(pos.getX(i + q), pos.getY(i + q), pos.getZ(i + q)); N.push(nor.getX(i + q), nor.getY(i + q), nor.getZ(i + q)); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("at", new THREE.InstancedBufferAttribute(new Float32Array(spots), 3)); g.instanceCount = spots.length / 3;
  const uRes = { value: new THREE.Vector2(1, 1) }, uFoam = { value: Array.from({ length: 3 }, () => new THREE.Vector3(0, -99, 0)) }, uTouch = { value: new THREE.Vector4() }, uDrop = { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 9)) }; let next = 0;
  const m = new THREE.MeshLambertMaterial({ color: "#ffffff" });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: shared.uTime, uBuild: build, uRes, uSky: { value: SKY }, uFoam, uTouch, uDrop });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
      attribute vec3 at; uniform float uTime, uBuild; uniform vec4 uTouch, uDrop[6]; varying float vH, vSeed, vTop; varying vec3 vAt; varying vec3 vL;
      float wave(vec2 p) { return sin(p.x * .085 + uTime * .62) * 1.05 + sin(p.y * .11 - uTime * .5 + p.x * .045) * .95 + sin((p.x + p.y) * .27 + uTime * 1.15) * .38 + sin((p.x - p.y) * .4 - uTime * .9) * .22; }`)
      .replace("#include <begin_vertex>", `float h = wave(at.xy); { vec2 to = at.xy - uTouch.xz; h += uTouch.w * exp(-dot(to, to) / 34.) * 2.1; for (int i = 0; i < 6; i++) { float t = uDrop[i].w; if (t < 2.4) { float d = length(at.xy - uDrop[i].xz), w = d - t * 19.; h += uDrop[i].y * exp(-t * 1.5 - w * w / 14.) * 3.; } } } float far = length(at.xy + 25.) / 150.; float b = clamp(uBuild * 1.8 - far * .8 - at.z * .15, 0., 1.); b = 1. - pow(1. - b, 3.);
      vec3 transformed = position * smoothstep(0., .5, b) + vec3(at.x, ${(SEA - 2.5).toFixed(1)} + h - (1. - b) * 46., at.y); vH = h; vSeed = at.z; vTop = normal.y; vAt = vec3(at.x, 0., at.y); vL = position / vec3(${CELL.toFixed(1)}, 5., ${CELL.toFixed(1)});`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vH, vSeed, vTop; varying vec3 vAt, vL; uniform float uTime; uniform vec2 uRes; uniform vec3 uSky; uniform vec3 uFoam[3];")
      .replace("#include <color_fragment>", `
        float k = smoothstep(-2.1, 2.3, vH); vec3 c = mix(vec3(.010, .335, .47), vec3(.045, .60, .66), k); c = mix(c, vec3(.30, .86, .82), smoothstep(1.35, 2.5, vH) * .75);
        c *= .955 + vSeed * .09; if (vTop < .5) c *= mix(.78, .95, smoothstep(-.5, .5, vL.y));
        for (int i = 0; i < 3; i++) { float d = length(vAt.xz - uFoam[i].xz), r = uFoam[i].y; float ring = smoothstep(r + 3.5, r, d + sin(uTime * 3. + vSeed * 30.) * 1.6); c = mix(c, vec3(.92, 1., .99), ring * step(-50., r) * (.55 + .45 * step(.4, fract(vSeed * 7. + uTime * .8)))); }
        float edge = max(abs(vL.x), abs(vL.z)); if (vTop > .5) c *= 1. + .10 * smoothstep(.40, .5, edge);
        diffuseColor.rgb = c;`)
      .replace("#include <opaque_fragment>", `
        float wink = step(.988, fract(vSeed * 19.7 + floor(uTime * .9 + vSeed * 9.) * .137)) * vTop * (.5 + .5 * sin(uTime * 5.6 + vSeed * 60.)); outgoingLight += vec3(.75, .8, .7) * wink * smoothstep(-.6, 1., vH);
        vec2 q = gl_FragCoord.xy / uRes; float haze = smoothstep(.37, 1.05, q.y); outgoingLight = mix(outgoingLight, uSky, haze * .88);
        #include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true;
  return { mesh, uRes, foam: uFoam.value, touch: uTouch.value, tick(dt) { for (const d of uDrop.value) d.w += dt; }, drop(x, z, power = 1) { uDrop.value[next++ % 6].set(x, power, z, 0); } };
}
