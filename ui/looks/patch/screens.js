// The round pixel screens: how full a friend is, drawn as a living pattern, with a little face that eats files.
import * as THREE from "three";
import { canvas, tex, write, Spring, clamp, CREAM, DISPLAY } from "./kit.js";

const frag = `
varying vec2 vUv; uniform float uT,uLevel,uPow,uFlick,uBlink,uMouth,uHappy,uMix,uKind,uSlosh,uBoost,uFace; uniform vec2 uLook,uFood; uniform vec3 uColor; uniform sampler2D uText;
const float N=34.;
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
float box(vec2 p, vec2 c, vec2 h){ vec2 d=abs(p-c)-h; return step(max(d.x,d.y),0.); }
void main(){
  vec2 p=vUv*2.-1.; float off=1.-uPow;
  float sy=mix(.014,1.,smoothstep(.5,1.,uPow)), sx=mix(.03,1.,smoothstep(.16,.52,uPow));
  vec2 q=p/vec2(sx,sy); vec3 dark=mix(vec3(.030,.014,.055),uColor,.035);
  float r=length(p), inside=step(length(vec2(q.x,q.y)),1.02);
  vec2 g=(q*.5+.5)*N, cell=floor(g), f=fract(g)-.5, c=(cell+.5)/N*2.-1.;
  float px=fwidth(g.x)*.75, m=smoothstep(.44+px,.44-px,max(abs(f.x),abs(f.y))); m=mix(1.,m,smoothstep(.75,1.,uPow)*.8);
  float top=uLevel*2.-1., wave=.045*sin(c.x*5.+uT*2.2)+.03*sin(c.x*9.-uT*3.3+1.)+uSlosh*sin(c.x*3.2+uT*9.)*.35;
  float y=c.y-(top+wave), in_=step(y,0.), b;
  if(uKind<.5) b=.5+.5*sin(c.y*11.-uT*1.8+sin(c.x*4.+uT)*1.5);
  else if(uKind<1.5) b=.5+.5*sin(length(c-vec2(.0,-.25))*17.-uT*3.2);
  else if(uKind<2.5) b=step(.5,fract((c.x+c.y)*2.2-uT*.28))*.8+.1;
  else { float col=floor(cell.x/3.); float h=.35+.65*(.5+.5*sin(uT*(1.6+hash(vec2(col,2.))*2.)+col*1.9)); b=step((c.y+1.)/max(.05,top+1.),h)*.8+.12; b*=step(.5,mod(cell.x,3.)+.0)*.4+.6; }
  b=mix(.42,1.,floor(b*4.+.5)/4.);
  vec3 col=dark*1.3;
  col+=uColor*.09*step(.985,hash(cell+floor(uT*1.5+hash(cell)*9.)));
  col=mix(col,uColor*b,in_); col=mix(col,mix(uColor,vec3(1.,.95,.8),.62)*1.12,in_*step(-.075,y));
  // face
  vec2 e=cell-floor(vec2(N*.5))-floor(uLook+.5); vec2 a=vec2(abs(e.x+.5)-.5,e.y); float eye=0., mouth=0., hole=0.;
  float tall=mix(3.,0.,uBlink);
  if(uHappy>.5) eye=max(box(a,vec2(4.,5.),vec2(.5,.6)),max(box(a,vec2(5.,6.),vec2(1.1,.6)),box(a,vec2(7.,5.),vec2(.5,.6))));
  else { eye=box(a,vec2(5.5,5.),vec2(1.6,tall+.4)); eye*=1.-step(2.6,tall)*box(a,vec2(4.,5.+tall),vec2(.5,.5)); eye*=1.-step(2.6,tall)*box(a,vec2(7.,5.+tall),vec2(.5,.5)); eye*=1.-step(2.6,tall)*box(a,vec2(4.,5.-tall),vec2(.5,.5)); eye*=1.-step(2.6,tall)*box(a,vec2(7.,5.-tall),vec2(.5,.5)); }
  if(uMouth<.12) mouth=max(box(a,vec2(0.,-3.),vec2(2.6+uHappy,.6)),box(a,vec2(3.+uHappy,-2.),vec2(.6)));
  else { vec2 k=vec2(e.x+.5,e.y+4.)/vec2(2.4+2.6*uMouth,1.4+4.6*uMouth); float l=length(k); mouth=step(l,1.); hole=step(length(vec2(e.x+.5,e.y+4.)/vec2(1.3+2.6*uMouth,.3+4.6*uMouth)),1.); }
  float face=max(eye,mouth)*uFace;
  float rim=0.; { vec2 a2=a; }
  col=mix(col,vec3(1.,.95,.82)*1.15,face); col=mix(col,vec3(.16,.02,.08),hole*uFace);
  // bites of file on their way to the mouth
  for(int i=0;i<2;i++){ float t=i==0?uFood.x:uFood.y; if(t>0.&&t<1.){ float s=t; vec2 at=mix(mix(vec2(-13.,-17.),vec2(-9.,3.),s),mix(vec2(-9.,3.),vec2(-.5,-4.),s),s); float bite=box(cell-floor(vec2(N*.5)),floor(at),vec2(1.6)); col=mix(col,vec3(1.,.86,.36)*1.2,bite); } }
  float words=texture2D(uText,vUv).a*uMix; col=mix(col,col*.2+dark*.6,uMix*.86); 
  col*=mix(.2,1.,m);
  col=mix(col,vec3(1.,.96,.86),words);
  col*=(1.+off*2.6)*uFlick*uBoost; col=mix(dark*.55,col,inside*smoothstep(.0,.16,uPow));
  col+=vec3(1.,.95,.9)*step(.001,off)*step(uPow,.52)*smoothstep(.0,.12,uPow)*exp(-dot(p/vec2(sx+.02,.03),p/vec2(sx+.02,.03)))*.9;
  col*=1.-.55*smoothstep(.72,1.,r);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;

export class Screen {
  constructor(radius, color, kind, scale) {
    this.scale = scale; this.kind = kind;
    this.words = canvas(256, 256); this.text = tex(this.words); 
    this.u = { uT: { value: 0 }, uLevel: { value: 0 }, uPow: { value: 1 }, uFlick: { value: 1 }, uBlink: { value: 0 }, uMouth: { value: 0 }, uHappy: { value: 0 }, uMix: { value: 0 }, uKind: { value: kind }, uSlosh: { value: 0 }, uBoost: { value: 1 }, uFace: { value: 1 }, uLook: { value: new THREE.Vector2() }, uFood: { value: new THREE.Vector2() }, uColor: { value: new THREE.Color(color) }, uText: { value: this.text } };
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: frag }));
    this.level = new Spring(0, 55, 7); this.slosh = new Spring(0, 40, 4); this.mouth = new Spring(0, 520, 26); this.pow = 1; this.powTo = 1; this.reading = 0; this.happy = 0; this.food = [0, 0]; this.nextBlink = 1 + Math.random() * 4; this.blink = 0; this.boot = 0;
  }
  say(big, small, min) { // two lines you can read when you point at it
    const s = 256 / (this.scale.width); // canvas pixels per design pixel
    this.words.width = 256; const g = this.words.getContext("2d");
    write(g, big, 128, 106, { size: 30 * s, weight: 700, font: DISPLAY, color: CREAM, width: 226 }); write(g, small, 128, 106 + 33 * s, { size: Math.max(17, min) * s, color: CREAM, width: 220 });
    this.text.needsUpdate = true;
  }
  eat() { const i = this.food[0] > 0 ? 1 : 0; this.food[i] = 0.001; }
  tick(dt, t, look) {
    const u = this.u;
    if (this.powTo) this.boot += dt; if (this.powTo > this.pow) { this.pow = Math.min(1, this.pow + dt * 2.4); } else if (this.powTo < this.pow) this.pow = Math.max(0, this.pow - dt * 1.75);
    const booting = this.powTo === 1 && this.boot < 0.75; if (this.powTo === 0) this.boot = 0;
    u.uPow.value = this.pow; u.uFlick.value = booting ? (Math.sin(t * 63) + Math.sin(t * 41) > -0.5 ? 1.15 : 0.35) : 0.97 + 0.03 * Math.sin(t * 50);
    u.uT.value = t; u.uLevel.value = this.level.tick(dt); u.uSlosh.value = Math.abs(this.slosh.tick(dt)) * 0.4;
    for (const i of [0, 1]) if (this.food[i] > 0) { this.food[i] += dt / 0.42; if (this.food[i] >= 1) { this.food[i] = 0; this.mouth.to = 0; this.mouth.v = -14; this.slosh.v += 2.4; } else if (this.food[i] > 0.12) this.mouth.to = 1; }
    if (!this.food[0] && !this.food[1]) this.mouth.to = 0;
    u.uFood.value.set(...this.food); u.uMouth.value = clamp(this.mouth.tick(dt), 0, 1.15);
    this.happy = Math.max(0, this.happy - dt); u.uHappy.value = this.happy > 0 ? 1 : 0;
    this.nextBlink -= dt; if (this.nextBlink < 0) { this.blink = 0.16; this.nextBlink = 1.6 + Math.random() * 4.5; } this.blink = Math.max(0, this.blink - dt); u.uBlink.value = this.blink > 0 || this.boot < 0.5 && this.pow < 1 ? 1 : 0;
    u.uLook.value.lerp(look, Math.min(1, dt * 9)); u.uMix.value += (this.reading - u.uMix.value) * Math.min(1, dt * 16); u.uFace.value = 1 - clamp(u.uMix.value * 1.6);
  }
}
