import * as SH from "./shaders.js";
import { profileData, NAMES, N as PROFILE } from "./shapes.js";

export const COLS = 32, ROWS = 48; // the wave on top of each vessel
export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance", stencil: false, depth: false });
  if (!gl) return null;
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
    ["aP", "aN", "aS", "aA", "aB", "aC"].forEach((name, i) => gl.bindAttribLocation(p, i, name));
    gl.linkProgram(p); return p;
  };
  const ready = (p) => { // asked only after all of them are on their way, so they build side by side
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join("\n"));
    const set = {}; gl.useProgram(p);
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const u = gl.getActiveUniform(p, i), name = u.name.replace("[0]", ""), at = gl.getUniformLocation(p, u.name);
      set[name] = { [gl.FLOAT]: (v) => (v.length ? gl.uniform1fv(at, v) : gl.uniform1f(at, v)), [gl.FLOAT_VEC2]: (v) => gl.uniform2fv(at, v), [gl.FLOAT_VEC3]: (v) => gl.uniform3fv(at, v), [gl.FLOAT_VEC4]: (v) => gl.uniform4fv(at, v), [gl.INT]: (v) => gl.uniform1i(at, v), [gl.SAMPLER_2D]: (v) => gl.uniform1i(at, v) }[u.type];
    }
    return { p, use(values) { gl.useProgram(p); this.put(values); return this; }, put(values) { for (const k in values) set[k]?.(values[k]); } };
  };
  const P = { wall: program(SH.FULL_VS, SH.WALL_FS), room: program(SH.FULL_VS, SH.ROOM_FS), copy: program(SH.FULL_VS, SH.COPY_FS), light: program(SH.LIGHT_VS, SH.LIGHT_FS), pipe: program(SH.PIPE_VS, SH.PIPE_FS), stream: program(SH.STREAM_VS, SH.STREAM_FS), drop: program(SH.DROP_VS, SH.DROP_FS), solid: program(SH.SOLID_VS, SH.SOLID_FS), vessel: program(SH.VESSEL_VS, SH.VESSEL_FS) };
  for (const k in P) P[k] = ready(P[k]);

  const quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const spread = (max) => { // lots of little quads in one go
    const vao = gl.createVertexArray(), buf = gl.createBuffer(), data = new Float32Array(max * 12);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(3 + i, 1); }
    return { data, max, draw(count) { if (!count) return; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); } };
  };
  const drops = spread(900), solids = spread(260);

  const texture = (filter = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  gl.activeTexture(gl.TEXTURE7);
  const prof = texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, PROFILE, NAMES.length, 0, gl.RG, gl.FLOAT, profileData());
  const waveData = new Float32Array(COLS * ROWS), wave = texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, COLS, ROWS, 0, gl.RED, gl.FLOAT, waveData);
  const gobo = texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, leaves());
  const target = () => { const t = texture(), f = gl.createFramebuffer(); return { t, f, size(w, h) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); this.w = w; this.h = h; } }; };
  const wall = target(), A = target(), Bt = target();
  const UNIT = { scene: 0, prof: 1, wave: 2, wall: 3, gobo: 4 };
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };

  let W = 1, H = 1, px = 1, U = 1;
  const full = () => { gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  function resize(w, h, ratio, u) {
    W = w; H = h; px = ratio; U = u; canvas.width = Math.round(w * px); canvas.height = Math.round(h * px);
    A.size(canvas.width, canvas.height); Bt.size(canvas.width, canvas.height); wall.size(Math.round((w + 48) * px), Math.round((h + 48) * px));
    gl.bindFramebuffer(gl.FRAMEBUFFER, wall.f); gl.viewport(0, 0, wall.w, wall.h); gl.disable(gl.BLEND);
    P.wall.use({ uView: [w + 48, h + 48], uU: u, uPx: px }); full();
    // the wall was drawn with y up, so flip when it's read: ROOM_FS reads it with y down
  }
  function mesh(path) { // turns a line into a glass pipe
    const vao = gl.createVertexArray(), n = path.length, v = new Float32Array(n * 2 * 7), back = [], front = [];
    path.forEach((p, i) => { for (const side of [0, 1]) v.set([p.x, p.y, p.nx, p.ny, p.s, p.r, side ? 1 : -1], (i * 2 + side) * 7); if (i < n - 1) (p.z < 0 ? back : front).push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); });
    gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 28, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 28, 16);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([...back, ...front]), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { back: back.length, front: front.length, draw(half) { gl.bindVertexArray(vao); if (half !== "front" && back.length) gl.drawElements(gl.TRIANGLES, back.length, gl.UNSIGNED_SHORT, 0); if (half !== "back" && front.length) gl.drawElements(gl.TRIANGLES, front.length, gl.UNSIGNED_SHORT, back.length * 2); }, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(vb); gl.deleteBuffer(ib); } };
  }

  const drawVessel = (v) => { P.vessel.put(v); full(); };
  function render(f) {
    const view = [W, H], base = { uView: view, uPx: px, uTime: f.time, uU: U };
    bind(UNIT.prof, prof); bind(UNIT.wave, wave); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLS, ROWS, gl.RED, gl.FLOAT, waveData);
    bind(UNIT.wall, wall.t); bind(UNIT.gobo, gobo);
    // 1. the room, and colored light on it
    gl.bindFramebuffer(gl.FRAMEBUFFER, A.f); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND);
    P.room.use({ ...base, uWall: UNIT.wall, uGobo: UNIT.gobo, ...f.room }); full();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    P.light.use({ ...base, uProf: UNIT.prof }); for (const l of f.lights) { P.light.put(l); full(); }
    // 2. pipes, falling juice, anything seen through glass
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, A.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, Bt.f); gl.blitFramebuffer(0, 0, A.w, A.h, 0, 0, A.w, A.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, Bt.f); bind(UNIT.scene, A.t);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    drawPipes(f.pipes, base, 0); drawSolids(f.solids, 0); drawStreams(f.streams, base, 0); drawDrops(f.drops, base, 0);
    // 3. to the screen, with every vessel bending what's behind it
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(UNIT.scene, Bt.t); gl.disable(gl.BLEND); P.copy.use({ uScene: 0 }); full(); gl.enable(gl.BLEND);
    P.vessel.use({ ...base, uScene: 0, uProf: UNIT.prof, uWave: UNIT.wave }); for (const v of f.vessels) drawVessel(v);
    drawPipes(f.pipes, base, 1); drawSolids(f.solids, 1); drawStreams(f.streams, base, 1);
    if (f.late.length) { P.vessel.use(base); for (const v of f.late) drawVessel(v); drawSolids(f.solids, 2); drawStreams(f.streams, base, 2); }
    drawDrops(f.drops, base, 1);
  }
  const NO = { uSlugs: 0, uSwell: [-1e4, -1e4, -1e4, -1e4], uGulp: [0, 0, 0, 0] };
  function drawPipes(list, base, layer) { let on = false; for (const p of list) { if (p.layer !== layer) continue; if (!on) { P.pipe.use({ ...base, uScene: 0 }); on = true; } P.pipe.put({ uAt: p.at ?? [0, 0], uRot: p.rot ?? [1, 0], uGlass: p.glass ?? 1, uIce: p.ice ?? 0, uPaint: p.paint ?? [0, 0, 0], uPaintOn: p.paint ? 1 : 0, ...(p.fill ?? NO) }); p.mesh.draw(); } }
  function drawStreams(list, base, layer) { for (const s of list) if (s.layer === layer) { P.stream.use({ ...base, ...s.u }); full(); } }
  function drawSolids(list, layer) { let n = 0; for (const s of list) if (s.layer === layer && n < solids.max) solids.data.set(s.a, 12 * n++); if (n) { P.solid.use({ uView: [W, H], uPx: px }); solids.draw(n); } }
  function drawDrops(list, base, layer) { let n = 0; for (const d of list) if (d.layer === layer && n < drops.max) { const speed = Math.hypot(d.vx, d.vy), k = speed > 30 ? 1 / speed : 0; drops.data.set([d.x, d.y, d.r, d.a ?? 1, k ? d.vx * k : 1, k ? d.vy * k : 0, d.kind ? d.wide ?? 1 : 1 + Math.min(.55, speed / 1300), d.kind ?? 0, ...d.rgb, 0], 12 * n++); } if (n) { P.drop.use({ ...base, uScene: 0 }); drops.draw(n); } }
  return { gl, resize, render, mesh, waveData };
}

/* Shadows of a leafy plant outside the window. Drawn tiny, so it comes out soft. */
function leaves() {
  const c = document.createElement("canvas"); c.width = 150; c.height = 96; const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, 150, 96); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const branch = (x, y, angle, long, count) => { for (let i = 0; i < count; i++) { const t = i / count, px = x + Math.cos(angle) * long * t, py = y + Math.sin(angle) * long * t + t * t * 9; for (const side of [-1, 1]) { g.save(); g.translate(px, py); g.rotate(angle + side * (.75 + rnd() * .35)); g.fillStyle = `rgba(0,0,0,${.5 + rnd() * .35})`; g.beginPath(); const l = (11 + rnd() * 5) * (1 - t * .45), w = l * .24; g.moveTo(0, 0); g.quadraticCurveTo(l * .4, -w * 1.6, l, 0); g.quadraticCurveTo(l * .4, w * 1.6, 0, 0); g.fill(); g.restore(); } } };
  branch(152, -4, 2.62, 74, 11); branch(150, 22, 2.86, 58, 9); branch(118, -6, 2.0, 46, 8); branch(40, -6, 1.2, 40, 8); branch(14, -4, .9, 34, 7); branch(154, 58, 3.05, 40, 7);
  return c;
}
