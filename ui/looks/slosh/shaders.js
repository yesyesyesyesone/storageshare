const HEAD = `#version 300 es
precision highp float; precision highp int;
`;
const NOISE = `
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
`;
export const FULL_VS = HEAD + `
in vec2 aP; out vec2 vUv; out vec2 vS; uniform vec2 uView;
void main(){ vUv=aP*.5+.5; vS=vec2(vUv.x,1.-vUv.y)*uView; gl_Position=vec4(aP,0,1); }`;
export const COPY_FS = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uScene; void main(){ o=vec4(texture(uScene,vUv).rgb,1); }`;

/* The lab wall: glazed tiles, baked once per window size. */
export const WALL_FS = HEAD + NOISE + `
in vec2 vS; out vec4 o; uniform float uU,uPx; uniform vec2 uView;
void main(){
  vec2 q=vS/uU; float size=92.; vec2 g=q/size; float row=floor(g.y); vec2 id=floor(g),f=fract(g);
  vec2 e=min(f,1.-f)*size; float edge=min(e.x,e.y);
  float r=h2(id+3.7), s=h2(id*1.7+9.1);
  vec3 tile=mix(vec3(.925,.965,.988),vec3(.985,.995,1.),r);
  if(s>.86) tile=mix(vec3(.80,.915,.975),vec3(.86,.945,.985),r);
  float wob=vn(q*.021+id*7.)-.5; tile+=wob*.018;
  tile+=(.5-f.y)*.022;                                   // glaze pools a little at the bottom of each tile
  float bev=smoothstep(6.5,1.5,edge); vec2 side=(f-.5)*2.;
  float lit=(e.x<e.y? -sign(side.x)*.6 : -sign(side.y));
  tile+=bev*lit*.055;
  float px=1./(uU*uPx);
  float grout=1.-smoothstep(1.35-px,1.35+px,edge);
  vec3 c=mix(tile,vec3(.755,.855,.915),grout*.85);
  o=vec4(c,1);
}`;

/* Wall + sun + shelves + table. */
export const ROOM_FS = HEAD + NOISE + `
in vec2 vS; out vec4 o;
uniform sampler2D uWall,uGobo; uniform vec2 uView,uPar; uniform float uTime,uU,uSun,uTable,uPx;
uniform vec4 uShelf[6]; uniform vec3 uBand[6]; uniform int uShelves; uniform float uFront[6];
float sm(float d){ return clamp(d*uPx+.5,0.,1.); }
float pane(vec2 q,vec2 a,vec2 b,float s){ vec2 l=smoothstep(a-s,a+s,q)*(1.-smoothstep(b-s,b+s,q)); return l.x*l.y; }
void main(){
  vec2 p=vS, q=p/uU;
  vec2 wu=(p+uPar+24.)/(uView+48.); vec3 c=texture(uWall,vec2(wu.x,1.-wu.y)).rgb;
  // sun through a tall window, thrown across the tiles
  vec2 w=vec2(q.x+q.y*.42-uPar.x*2.,q.y-q.x*.05);
  float sun=0.; if(p.y<uTable) { float X0=430.*uView.x/uU/1440.;
  for(int i=0;i<4;i++){ float x=X0+float(i)*178.+(i>1?70.:0.); for(int k=0;k<3;k++){ float y=-130.+float(k)*236.; sun=max(sun,pane(w,vec2(x,y),vec2(x+160.,y+218.),7.+float(k)*5.)); } } }
  vec2 sway=vec2(sin(uTime*.5)*.006+sin(uTime*.83+1.)*.004,sin(uTime*.41)*.005);
  float leaf=texture(uGobo,q/vec2(1500.,960.)+sway*(.3+q.y/600.)).r;
  sun*=mix(.22,1.,leaf)*uSun;
  vec3 shade=mix(vec3(.80,.905,.965),vec3(.90,.965,.99),clamp(q.x/1500.+q.y/1600.,0.,1.));
  c*=mix(shade,vec3(1.03,1.012,.965),sun);
  // shelves
  for(int i=0;i<uShelves;i++){
    vec4 s=uShelf[i]; float fr=uFront[i]; // x0,x1,back edge,front edge
    float in_x=min(p.x-s.x,s.y-p.x);
    float under=p.y-(s.w+fr);                              // soft shadow it throws on the tiles
    float sx=smoothstep(-26.*uU,30.*uU,in_x+under*.0+min(0.,p.x-s.x)*.0);
    if(under>0.) c*=1.-vec3(.30,.20,.11)*sx*exp(-under/(30.*uU));
    float bx=min(p.x-s.x-8.*uU,s.y+20.*uU-p.x);
    if(under>0.) c*=1.-vec3(.16,.10,.05)*smoothstep(0.,26.*uU,bx)*smoothstep(80.*uU,20.*uU,under);
    float rad=7.*uU; vec2 hs=vec2((s.y-s.x)*.5,(s.w+fr-s.z)*.5), d2=abs(p-vec2((s.x+s.y)*.5,(s.z+s.w+fr)*.5))-hs+rad;
    float d=length(max(d2,0.))+min(max(d2.x,d2.y),0.)-rad;
    float a=sm(-d); if(a<=0.) continue;
    float t=clamp((p.y-s.z)/(s.w-s.z),0.,1.);
    vec3 top=mix(vec3(.90,.95,.975),vec3(.985,.995,1.),t); top*=mix(1.,1.015,sun);
    float ff=clamp((p.y-s.w)/fr,0.,1.);
    vec3 face=mix(vec3(.975,.99,1.),vec3(.865,.925,.96),ff*ff*.9);
    float ed=p.y-s.w;
    vec3 col=mix(top,face,sm(ed));
    col=mix(col,vec3(1.),exp(-abs(ed-1.)/(1.6*uU))*.95);
    col-=vec3(.10,.06,.03)*exp(-abs(ed-5.*uU)/(2.2*uU))*step(0.,ed);
    float band=sm(p.y-(s.w+fr-6.*uU)); col=mix(col,uBand[i]*mix(.86,1.12,smoothstep(0.,1.,1.-(p.y-(s.w+fr-6.*uU))/(6.*uU))),band*step(.01,uBand[i].r+uBand[i].g+uBand[i].b));
    c=mix(c,col,a);
  }
  // the table
  float ty=p.y-uTable; float ta=sm(ty);
  if(ty<0.) c*=1.-vec3(.13,.08,.045)*exp(ty/(26.*uU));
  float t=clamp(ty/(uView.y-uTable),0.,1.);
  vec3 tb=mix(vec3(.875,.94,.972),vec3(.985,.995,1.),smoothstep(0.,.55,t));
  float ts=smoothstep(.0,.25,sin(q.x*.0062+t*1.5+1.8)*.5+.32); tb=mix(tb*vec3(.955,.975,.99),vec3(1.,.998,.985),ts*.75*uSun);
  tb+=(vn(vec2(q.x*.008,q.y*.09))-.5)*.014;
  tb=mix(tb,vec3(1.),exp(-abs(ty-1.)/1.4)*.9);
  c=mix(c,tb,ta);
  c+=(h2(p+fract(uTime))-.5)/255.;
  o=vec4(c,1);
}`;

/* Colored light a vessel throws in front of itself. */
export const LIGHT_VS = HEAD + `
in vec2 aP; uniform vec2 uView,uAt; uniform vec4 uBox; out vec2 vP;
void main(){ vP=mix(uBox.xy,uBox.zw,aP*.5+.5); vec2 s=uAt+vP; gl_Position=vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,0,1); }`;
export const LIGHT_FS = HEAD + NOISE + `
in vec2 vP; out vec4 o;
uniform sampler2D uProf; uniform float uRow,uLevel,uTime,uSeed,uClip,uSoft,uGain,uU; uniform vec2 uSize,uLay; uniform vec3 uMid[3],uGlow[3]; uniform float uWallOn;
float web(vec2 p,float t){ p=mod(p,6.2831853)-250.; vec2 i=p; float c=0.; for(int n=0;n<4;n++){ float k=t*(1.-3.5/float(n+1)); i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x)); c+=1./length(vec2(p.x/(sin(i.x+k)/.006),p.y/(cos(i.y+k)/.006))); } c/=4.; c=1.17-pow(c,1.4); return clamp(pow(abs(c),8.),0.,1.); }
void main(){
  float R=uSize.x,H=uSize.y; vec2 p=vP;
  if(uWallOn>.5){ // the same glass, thrown on the tiles behind it
    float h=-p.y, t=clamp(h/H,0.,1.), r=texture(uProf,vec2(t*.996+.002,uRow)).r*R, w=p.x/max(r,1.), px=max(r,1.);
    float m=(1.-smoothstep(-13.*uU,9.*uU,abs(p.x)-r))*smoothstep(-10.*uU,14.*uU,h)*(1.-smoothstep(H-10.*uU,H+8.*uU,h))*(1.-smoothstep(uClip-1.,uClip+1.,p.y));
    float wet=1.-smoothstep(uLevel-9.*uU,uLevel+9.*uU,h);
    float k1=smoothstep(uLay.x-8.,uLay.x+8.,h),k2=smoothstep(uLay.y-8.,uLay.y+8.,h); vec3 M=mix(mix(uMid[0],uMid[1],k1),uMid[2],k2),G=mix(mix(uGlow[0],uGlow[1],k1),uGlow[2],k2);
    float net=web(p/(52.*uU)+uSeed*3.,uTime*.5+uSeed); float f=exp(-pow((w-.1)*1.9,2.));
    vec3 col=mix(vec3(.56,.72,.84),mix(M,G,clamp(f*.35+net*.55,0.,1.)),wet); col=mix(col,vec3(1.),net*.28*wet);
    float a=m*mix(.20,.50,wet)*uGain; o=vec4(col*a,a); return; }
  float drop=.36, lean=.62;
  float h=p.y/drop; float cx=p.x-max(h,0.)*lean;
  float t=clamp(h/H,0.,1.);
  float r=texture(uProf,vec2(t*.996+.002,uRow)).r*R*mix(1.,.86,t);
  // the foot of the glass, touching down
  float e=length(vec2(p.x/(R*.9),p.y/(R*.17+1.)));
  float touch=exp(-pow(max(e-.72,0.)*3.6,2.))*(1.-uSoft);
  float soft=(.05+.34*t+uSoft*.5);
  float w=cx/max(r,1.);
  float in_w=1.-smoothstep(1.-soft,1.+soft*.9,abs(w));
  float along=smoothstep(-3.-uSoft*20.,5.+uSoft*18.,p.y)*(1.-smoothstep(.62,1.04,t));
  float m=in_w*along;
  float wet=1.-smoothstep(uLevel-10.*uU-uSoft*20.,uLevel+10.*uU+uSoft*20.,h);
  float k1=smoothstep(uLay.x-8.,uLay.x+8.,h),k2=smoothstep(uLay.y-8.,uLay.y+8.,h);
  vec3 M=mix(mix(uMid[0],uMid[1],k1),uMid[2],k2),G=mix(mix(uGlow[0],uGlow[1],k1),uGlow[2],k2);
  float focus=exp(-pow((w+.06)*2.5,2.));
  float net=web(vec2(cx,p.y*2.3)/(46.*uU)+uSeed*3.,uTime*.55+uSeed);
  vec3 wetc=mix(M,G,clamp(focus*.45+net*.75,0.,1.)); wetc=mix(wetc,vec3(1.),clamp(net*.55*(.4+focus)+pow(focus,6.)*.25,0.,.85));
  float wa=(.80+.16*focus)*(1.-t*.30);
  vec3 dry=mix(vec3(.66,.78,.87),vec3(1.),clamp(focus*1.1+net*.4,0.,1.)); float da=.42*(1.-t*.5);
  vec3 col=mix(dry,wetc,wet); float a=m*mix(da,wa,wet)*uGain;
  a*=1.-smoothstep(uClip-1.,uClip+1.,p.y)*.0;
  if(p.y>uClip) a*=.42*exp(-(p.y-uClip)/(22.*uU));
  float sh=touch*.55*(1.-m*.6)*clamp(uGain,0.,1.);
  vec3 sc=mix(vec3(.42,.56,.70),uMid[0]*.62,.55*wet);
  // a faint upside-down glass in the shiny white top
  float rh=p.y-R*.10, rr=texture(uProf,vec2(clamp(rh/H,0.,1.)*.996+.002,uRow)).r*R; float ra=(1.-uSoft)*step(0.,rh)*(1.-smoothstep(uClip-2.,uClip,p.y))*(1.-smoothstep(rr-3.*uU,rr+2.*uU,abs(p.x)))*exp(-rh/(24.*uU))*.34*uGain; vec3 rc=mix(vec3(.72,.84,.92),uMid[0],step(rh,uLevel)*.85);
  col=mix(col,rc,ra*(1.-a)/max(ra*(1.-a)+a,1e-4)); a=a+ra*(1.-a);
  float A=1.-(1.-a)*(1.-sh);
  o=vec4((col*a+sc*sh*(1.-a)),A);
}`;

/* Glass pipe, with anything racing through it. */
export const PIPE_VS = HEAD + `
in vec2 aP; in vec2 aN; in vec3 aS; // s along, radius, -1..1 across
uniform vec2 uView,uAt,uRot; uniform vec4 uSwell,uGulp; out vec2 vS,vN; out vec3 vL;
void main(){ float fat=1.; for(int i=0;i<4;i++) fat+=.42*exp(-pow((aS.x-uSwell[i])/(aS.y*2.3),2.)); if(uGulp.w>.5&&aS.x>uGulp.x&&aS.x<uGulp.y) fat+=.09*pow(.5+.5*sin((aS.x-uGulp.z)/(aS.y*3.6)),3.); vec2 l=aP+aN*aS.z*(aS.y*fat+1.); vec2 n=aN; vec2 r=vec2(uRot.x*l.x-uRot.y*l.y,uRot.y*l.x+uRot.x*l.y); vN=vec2(uRot.x*n.x-uRot.y*n.y,uRot.y*n.x+uRot.x*n.y); vS=uAt+r; vL=vec3(aS.x,aS.y*fat,aS.z*(aS.y*fat+1.)/(aS.y*fat)); gl_Position=vec4(vS.x/uView.x*2.-1.,1.-vS.y/uView.y*2.,0,1); }`;
export const PIPE_FS = HEAD + NOISE + `
in vec2 vS,vN; in vec3 vL; out vec4 o;
uniform sampler2D uScene; uniform vec2 uView; uniform float uPx,uTime,uGlass,uIce;
uniform vec4 uSlug[4]; uniform vec4 uMeta[4]; uniform vec3 uDeep[4],uMid[4],uGlow[4]; uniform int uSlugs; uniform vec3 uPaint; uniform float uPaintOn;
vec3 sc(vec2 s){ return texture(uScene,vec2(s.x,uView.y-s.y)/uView).rgb; }
void main(){
  float r=vL.y, v=vL.z, a=clamp((1.-abs(v))*r*uPx+.5,0.,1.); if(a<=0.) discard;
  v=clamp(v,-1.,1.); float z=sqrt(max(0.,1.-v*v)); vec2 n=vN*v; vec3 N=vec3(n,z);
  float edge=smoothstep(.5,1.,abs(v));
  vec3 bg=sc(vS-n*edge*r*.9);
  vec3 L=normalize(vec3(-.55,-.66,.52));
  float dl=dot(N,L);
  vec3 c=bg*mix(vec3(.972,.99,.998),vec3(.60,.755,.85),pow(edge,1.7)*.95);
  c=mix(c,vec3(1.),.10*z);
  float iv=v/.76; 
  if(abs(iv)<1.08){
    float iz=sqrt(max(0.,1.-iv*iv));
    for(int i=0;i<uSlugs;i++){
      vec4 g=uSlug[i]; vec4 m=uMeta[i]; // a,b interval, speed offset, alpha | capA, capB, dir, gurgle
      float s=vL.x, wob=(vn(vec2(s*.05+g.z*.05,uTime*7.))-.5)*r*1.5*m.w;
      float da=(s-g.x)+(m.x>.5?(iz-1.)*r*.95+wob:0.), db=(g.y-s)+(m.y>.5?(iz-1.)*r*.95+wob:0.);
      float in_s=clamp(min(da,db)*uPx+.5,0.,1.)*clamp((1.-abs(iv))*r*.76*uPx+.5,0.,1.)*g.w;
      if(in_s<=0.) continue;
      // air pockets riding along
      float u=(s-g.z)/(r*3.1); float id=floor(u); float rn=h1(id+7.); float bub=0.,rim=0.;
      if(rn<.30+.35*m.w){ vec2 bp=vec2((fract(u)-.5)*3.1,iv-(rn-.2)*1.1); float br=.24+.34*h1(id+2.3); float d=length(bp*vec2(.62,1.))-br; bub=smoothstep(.06,-.04,d); rim=smoothstep(.14,.02,abs(d)); }
      vec3 jc=mix(uMid[i],uDeep[i],smoothstep(.1,.95,dl*.7+.15)*.42);
      float back=max(0.,dot(vec3(n/.76,iz),normalize(vec3(.6,.62,.5)))); jc=mix(jc,uGlow[i],pow(back,2.6)*.85);
      jc=mix(jc,uGlow[i],.35*vn(vec2((s-g.z)*.035,iv*1.2+3.)));
      float front=min(m.x>.5?da:999.,m.y>.5?db:999.); jc=mix(jc,mix(uGlow[i],vec3(1.),.45),exp(-front/(r*.5))*.8);
      jc=mix(jc,mix(uGlow[i],bg,.4),bub*.72); jc=mix(jc,vec3(1.),rim*.35);
      jc=mix(jc,jc*bg*1.06,.35);
      c=mix(c,jc,in_s);
    }
  }
  c=mix(c,uPaint*(.72+.5*dl),uPaintOn);
  float spec=smoothstep(.90,.965,dl); c=mix(c,vec3(1.),spec*.85*uGlass);
  float s2=smoothstep(.9,.97,dot(N,normalize(vec3(.66,.56,.42)))); c=mix(c,vec3(1.),s2*.34*uGlass);
  float line=smoothstep(1.6/r,.0,1.-abs(v)); c*=1.-line*vec3(.34,.23,.15)*uGlass;
  if(uIce>.01){ float f=fbm(vS*.09)+.35*vn(vS*.5); c=mix(c,vec3(.93,.975,1.),uIce*smoothstep(.35,.75,f)*.8); }
  o=vec4(c,a);
}`;

/* Falling juice. */
export const STREAM_VS = HEAD + `
in vec2 aP; uniform vec2 uView; uniform vec4 uLine; uniform float uWide; out vec2 vP; out float vY;
void main(){ float t=aP.y*.5+.5; vec2 s=vec2(mix(uLine.x,uLine.z,t)+aP.x*uWide*1.8,mix(uLine.y,uLine.w,t)); vP=vec2(aP.x*1.8,t); vY=s.y; gl_Position=vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,0,1); }`;
export const STREAM_FS = HEAD + NOISE + `
in vec2 vP; in float vY; out vec4 o; uniform float uTime,uPx,uWide,uSeed; uniform vec4 uLine; uniform vec3 uDeep,uMid,uGlow; uniform vec2 uEnds;
void main(){
  float y=vY-uLine.y, len=uLine.w-uLine.y;
  float sway=(sin(y*.045-uTime*19.+uSeed)*.16+sin(y*.11-uTime*31.)*.08)*smoothstep(0.,40.,y);
  float w=1.-.30*smoothstep(0.,120.,y)+(vn(vec2(y*.06-uTime*16.,uSeed))-.5)*.42*smoothstep(4.,50.,y);
  float yy=(y)/uWide; float hd=(len-y)/uWide; // round ends when the stream is broken
  if(uEnds.x>.5&&yy<1.) w*=sqrt(max(0.,1.-(1.-yy)*(1.-yy)));
  if(uEnds.y>.5&&hd<1.4) w*=1.25*sqrt(max(0.,1.-pow(1.-hd/1.4,2.)));
  float v=(vP.x-sway)/max(w,.001); float a=clamp((1.-abs(v))*uWide*w*uPx+.5,0.,1.); if(a<=0.) discard;
  v=clamp(v,-1.,1.);
  vec3 c=mix(uMid,uDeep,smoothstep(.1,-1.,v)*.55); c=mix(c,uGlow,smoothstep(.0,.8,v)*.8);
  c=mix(c,vec3(1.),smoothstep(.16,.06,abs(v+.42+.1*sin(y*.08-uTime*22.)))*.8);
  c=mix(c,uGlow,smoothstep(.55,.8,vn(vec2(y*.05-uTime*14.,v*2.)))*.5);
  o=vec4(c,a);
}`;

/* Drops and splashes. */
export const DROP_VS = HEAD + `
in vec2 aP; in vec4 aA; in vec4 aB; in vec4 aC; // x,y,r,alpha | cos,sin,stretch,kind | rgb,glow
uniform vec2 uView; out vec2 vP; out vec4 vC; out vec4 vK; out vec2 vS;
void main(){ vec2 l=aP*aA.z*1.25; vP=aP*1.25; l.x*=aB.z; l.y/=sqrt(aB.z); vec2 s=aA.xy+vec2(aB.x*l.x-aB.y*l.y,aB.y*l.x+aB.x*l.y); vS=s; vC=aC; vK=vec4(aA.z,aA.w,aB.x,aB.y); vK.w=aB.w; vK.z=aB.x; gl_Position=vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,0,1); }`;
export const DROP_FS = HEAD + `
in vec2 vP; in vec4 vC; in vec4 vK; in vec2 vS; out vec4 o; uniform sampler2D uScene; uniform vec2 uView; uniform float uPx;
void main(){
  vec2 p=vP; float kind=vK.w;
  if(kind<.5) p.y*=1.+.35*smoothstep(-.1,-1.,p.x); // teardrop tail behind
  float d=length(p); float a=clamp((1.-d)*vK.x*uPx+.5,0.,1.)*vK.y; if(a<=0.) discard;
  float z=sqrt(max(0.,1.-d*d));
  vec3 M=vC.rgb; vec3 G=mix(M,vec3(1.),.5); vec3 D=M*vec3(.62,.55,.66);
  vec3 c;
  if(kind>2.5){ c=mix(vec3(1.),M,.12); float ring=smoothstep(.62,.95,d); o=vec4(c,a*(.12+.75*ring)); return; }
  if(kind>1.5){ c=mix(M,G,.3+.3*p.y); a*=.55; }
  else { c=mix(M,D,smoothstep(.9,-.2,z)*.6); c=mix(c,G,smoothstep(.1,.9,dot(p,vec2(.5,.7)))*.75); c=mix(c,vec3(1.),smoothstep(.30,.12,length(p-vec2(-.32,-.36)))*.95); }
  o=vec4(c,a);
}`;

/* Corks, taps, clamps, floats: small solid things. */
export const SOLID_VS = HEAD + `
in vec2 aP; in vec4 aA; in vec4 aB; in vec4 aC; // x,y,hw,hh | cos,sin,radius,material | rgb,alpha
uniform vec2 uView; out vec2 vP; out vec4 vA,vB,vC;
void main(){ vec2 l=aP*(aA.zw+2.); vP=l; vA=aA; vB=aB; vC=aC; vec2 s=aA.xy+vec2(aB.x*l.x-aB.y*l.y,aB.y*l.x+aB.x*l.y); gl_Position=vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,0,1); }`;
export const SOLID_FS = HEAD + NOISE + `
in vec2 vP; in vec4 vA,vB,vC; out vec4 o; uniform float uPx;
float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){
  vec2 b=vA.zw; float r=vB.z; float d=box(vP,b,r); float a=clamp(-d*uPx+.5,0.,1.); if(a<=0.) discard;
  vec2 e=vec2(.6,0.); vec2 g=vec2(box(vP+e.xy,b,r)-box(vP-e.xy,b,r),box(vP+e.yx,b,r)-box(vP-e.yx,b,r)); g/=max(length(g),1e-4);
  float bev=min(b.x,b.y)*.95; float t=clamp(1.+d/bev,0.,1.); vec3 N=normalize(vec3(g*t*t*1.05,1.05-t*t*.8));
  N.xy=vec2(vB.x*N.x-vB.y*N.y,vB.y*N.x+vB.x*N.y);
  vec3 L=normalize(vec3(-.5,-.72,.55)); float df=dot(N,L); vec3 H=normalize(L+vec3(0,0,1)); float sp=pow(max(dot(N,H),0.),60.);
  vec3 c=vC.rgb; float m=vB.w;
  if(m>.5&&m<1.5){ float n=vn(vP*.55)+.6*vn(vP*1.3+9.); c*=.80+.26*n; c=mix(c,vec3(.42,.25,.13),smoothstep(.78,.9,vn(vP*.8+31.))*.6); c*=.72+.46*max(df,0.); }
  else { c*=.70+.44*clamp(df,0.,1.)+.08*N.y*0.; c+=vec3(.05,.07,.09)*max(0.,dot(N,normalize(vec3(.5,.7,.3)))); c=mix(c,vec3(1.),sp*(m>1.5?.95:.8)); }
  o=vec4(c,a*vC.a);
}`;

/* The star: a glass vessel full of juice. It's a spun shape seen from slightly above, so every pixel knows its front wall, its back wall and how much juice is between them. */
export const VESSEL_VS = HEAD + `
in vec2 aP; uniform vec2 uView,uAt,uRot; uniform vec4 uBox; out vec2 vP,vS;
void main(){ vP=mix(uBox.xy,uBox.zw,aP*.5+.5); vec2 w=vec2(uRot.x*vP.x+uRot.y*vP.y,-uRot.y*vP.x+uRot.x*vP.y); vS=uAt+vec2(w.x,-w.y); gl_Position=vec4(vS.x/uView.x*2.-1.,1.-vS.y/uView.y*2.,0,1); }`;
export const VESSEL_FS = HEAD + NOISE + `
in vec2 vP,vS; out vec4 o;
uniform sampler2D uScene,uProf,uWave; uniform vec2 uView,uRot,uLay; uniform float uPx,uRow,uWRow,uTime,uSeed,uFizz,uFrost,uOff,uRip,uTicks,uU,uOpen,uPulp,uAlpha;
uniform vec4 uGeo; uniform vec3 uPl; uniform vec3 uDeep[3],uMid[3],uGlow[3]; uniform vec4 uBlob,uTint,uHit; uniform vec3 uBD,uBM,uBG; uniform vec2 uFoc;
const float S=.17;
float R,H,T,B;
vec3 sc(vec2 s){ return texture(uScene,vec2(s.x,uView.y-s.y)/uView).rgb; }
float sm(float d){ return clamp(d*uPx+.5,0.,1.); }
vec2 pr(float y){ vec2 a=texture(uProf,vec2(clamp(y/H,0.,1.)*.996+.002,uRow)).rg; return vec2(a.r*R,a.g*R/H); }
float rin(float y){ float q=(y-B)/min(R*.5,H*.12); if(q<=0.) return 0.; float r=pr(y).x-T; return q<1.?r*sqrt(1.-(1.-q)*(1.-q)):r; }
float lev(float X,float z){
  float u=(X-uPl.y)/uPl.z;
  float h=texture(uWave,vec2(clamp(u,-1.,1.)*.46875+.5,uWRow)).r;
  float a=uTime+uSeed*9.; vec2 p=vec2(X,z)/uU;
  h+=uRip*uU*(sin(p.x*.071+p.y*.10+a*2.6)*.55+sin(-p.x*.052+p.y*.13-a*3.1+1.7)*.45+sin(p.x*.12-p.y*.05+a*4.3)*.22);
  float d=length(vec2(X-uHit.x,z*1.1)); h+=uHit.y*cos(d/uU*.30-uHit.z)*exp(-d/uHit.w);
  return uPl.x+h;
}
vec3 mix3(vec3 a[3],float k1,float k2){ return mix(mix(a[0],a[1],k1),a[2],k2); }
float bubbles(vec2 p,float size,float speed,float dens,out float hi){ // rising fizz
  float col=floor(p.x/size); float sp=speed*(.6+.8*h1(col*3.1+uSeed)); vec2 q=vec2(p.x,p.y-uTime*sp+h1(col+uSeed)*size*9.)/size; vec2 id=floor(q),f=fract(q)-.5;
  float r=h2(id+uSeed*3.); hi=0.; if(r>dens) return 0.; float rr=(.10+.26*h2(id+5.)); vec2 c=f-(vec2(h2(id+1.3),h2(id+2.7))-.5)*(1.-2.*rr)*.8+vec2(sin(uTime*3.+r*40.)*.05,0.);
  float d=length(c); hi=smoothstep(rr*.42,rr*.2,length(c-vec2(-rr*.35,rr*.35)))+smoothstep(rr*.30,0.,abs(d-rr*.86))*.55; return smoothstep(rr,rr*.8,d);
}
float net(vec2 p,float t){ p=mod(p,6.2831853)-250.; vec2 i=p; float c=0.; for(int n=0;n<3;n++){ float k=t*(1.-3.5/float(n+1)); i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x)); c+=1./length(vec2(p.x/(sin(i.x+k)/.006),p.y/(cos(i.y+k)/.006))); } c/=3.; c=1.17-pow(c,1.4); return clamp(pow(abs(c),7.),0.,1.); }
void main(){
  R=uGeo.x;H=uGeo.y;T=uGeo.z;B=uGeo.w;
  float x=vP.x,ys=vP.y,ax=abs(x);
  // front and back outer walls
  float r0=pr(ys).x,zf=0.,rf=r0,Yf=ys,zb=0.,rb=r0,Yb=ys;
  for(int i=0;i<4;i++){ rf=pr(Yf).x; zf=sqrt(max(rf*rf-x*x,0.)); Yf=ys+zf*S; rb=pr(Yb).x; zb=sqrt(max(rb*rb-x*x,0.)); Yb=ys-zb*S; }
  vec2 pf=pr(Yf); rf=pf.x;
  float slope=pf.y, dS=(max(rf,pr(Yb).x)-ax)/sqrt(1.+slope*slope);
  float W=dot(vec2(-uRot.y,uRot.x),vP), Xw=dot(vec2(uRot.x,uRot.y),vP); // height and side, level with the ground
  // top of the juice, as an ellipse with waves on it
  float hw=uPl.z, ux=(Xw-uPl.y)/hw, zl=hw*sqrt(max(0.,1.-ux*ux));
  float front=lev(Xw,zl)-zl*S, backl=lev(Xw,-zl)+zl*S;
  float up=dot(uRot,vec2(1.,0.)); // 1 when upright
  float dl=front-W, db=backl-W;
  float glassA=sm(dS)*sm(Yf)*sm(H-Yb);
  // juice wobbling over the lip has no glass around it
  float over=step(H,Yb)*step(.6,up);
  float overR=pr(H).x-T*.4; float bul=max(0.,W-(H-overR*S*0.)); 
  float dOver=overR-ax-bul*bul*.02;
  // inner wall
  float zi=0.,Yi=ys; for(int i=0;i<3;i++){ float r=rin(Yi); zi=sqrt(max(r*r-x*x,0.)); Yi=ys+zi*S; }
  float ri=rin(Yi); float dI=ri-ax; if(ri<=0.) dI=-9.;
  dI=min(dI,(Yi-B)*1.);
  float inW=clamp(dI/max(fwidth(dI),.02)+.5,0.,1.)*step(-8.,dI), body=inW*sm(dl);
  float surf=(1.-sm(dl))*sm(db)*sm(hw*(1.-abs(ux))+.5)*sm(max(dI,ys>H-overR*S-2.?1.:-1.));
  float spill=over*sm(dOver)*max(sm(dl),sm(db))*sm(ys-(H-overR*S*1.2)); 
  float cover=max(glassA,spill); if(cover<=0.) discard;
  if(spill>0.&&glassA<.5){ body=max(body,sm(dl)*sm(dOver)); surf=max(surf,(1.-sm(dl))*sm(db)*sm(dOver)); inW=1.; }

  vec3 n=normalize(vec3(x/max(rf,1.),-slope,zf/max(rf,1.)+.001)); vec2 nw=vec2(uRot.x*n.x+uRot.y*n.y,-(-uRot.y*n.x+uRot.x*n.y)); // on screen
  float hx=asin(clamp(x/max(rf,1.),-1.,1.))/1.5708, ty=Yf/H, k=1.-zf/max(rf,1.);
  float edge=smoothstep(T*2.2+3.*uU,0.,dS);
  float fr=uFrost;
  vec2 jitter=fr>.01?(vec2(vn(vS*.7),vn(vS*.7+40.))-.5)*7.*uU*fr:vec2(0.);

  // looking through dry glass
  vec3 bg=sc(vS+vec2(-nw.x,-nw.y)*(k*k*10.*uU+edge*T*2.2)+jitter);
  vec3 tint=mix(vec3(1.),uTint.rgb,uTint.a*(.55+.45*k));
  vec3 c=bg*mix(vec3(.975,.99,.997),vec3(.70,.83,.905),edge*.8+k*k*.12)*tint;
  // inside of the back wall catches light above the juice
  c=mix(c,vec3(1.),.16*smoothstep(.2,.9,abs(hx))*inW*(1.-edge));
  c=mix(c,vec3(1.),.30*smoothstep(.10,.0,abs(hx-.52))*inW*(1.-uTint.a*.5));

  float seedx=uSeed*17.;
  float nz=fbm(vec2(hx*1.7+seedx,W/max(R,1.)*1.25-uTime*.05)+vec2(fbm(vec2(hx*1.3-uTime*.07,W/R*.8+seedx)),0.)*1.4);
  float lw=5.*uU, wig=(nz-.45)*14.*uU;
  float k1=smoothstep(-lw,lw,W-uLay.x+wig), k2=smoothstep(-lw,lw,W-uLay.y+wig);

  if(surf>0.){
    float z=(uPl.x-W)/S; z=clamp(z,-zl,zl); for(int i=0;i<2;i++) z=clamp((lev(Xw,z)-W)/S,-zl,zl);
    float e=2.*uU, l0=lev(Xw,z), gx=(lev(Xw+e,z)-l0)/e, gz=(lev(Xw,z+e)-l0)/e;
    float rho=length(vec2(ux,z/hw)); vec3 M=mix3(uMid,k1,k2),G=mix3(uGlow,k1,k2),D=mix3(uDeep,k1,k2);
    float tz=z/hw; // -1 far side, 1 near side
    vec3 s=mix(M,G,.42+.3*tz+.25*ux); s=mix(s,D,smoothstep(.5,-1.,tz)*.18);
    s=mix(s,D,clamp(-gz*2.4-gx*1.2,0.,.55)); s=mix(s,G,clamp(gz*2.6+gx*1.6,0.,.8));
    vec2 wp=vec2(ux+gx*.9+.34,tz+gz*1.3+.12); float pane=smoothstep(.19,.15,abs(wp.x))*smoothstep(.42,.34,abs(wp.y))*smoothstep(.0,.03,abs(wp.x+.01)-.008)*smoothstep(.02,.06,abs(wp.y));
    s=mix(s,vec3(1.),pane*.72);
    float sk=smoothstep(.05,.40,gz-gx*.6)*.42; s=mix(s,mix(G,vec3(1.),.6),sk); s=mix(s,mix(G,vec3(.93,.98,1.),.55),smoothstep(.1,-1.,tz)*.34);
    float foamw=clamp((rho-.86)/.14,0.,1.); vec2 fp=vec2(atan(tz,ux)*hw*.32,rho*hw*.34)/(3.2*uU); vec2 fi=floor(fp),ff=fract(fp)-.5; float fb=smoothstep(.5,.3,length(ff+(vec2(h2(fi),h2(fi+3.))-.5)*.3));
    s=mix(s,mix(G,vec3(1.),.55),foamw*(.25+.65*fb*step(.35,h2(fi+8.)))*(.45+.55*uFizz));
    s=mix(s,mix(G,vec3(1.),.6),smoothstep(1.6*uU,0.,abs(db))*.7);
    s=mix(s,sc(vS+vec2(gx,gz)*30.*uU)*mix(G,vec3(1.),.4),.14);
    c=mix(c,s,surf);
  }
  if(body>0.){
    float X=x/max(ri,1.), q=clamp(zi/max(R,1.),0.,1.), ly=clamp(W/max(uPl.x,1.),0.,1.);
    float k1b=k1,k2b=k2; vec3 M=mix3(uMid,k1b,k2b),G=mix3(uGlow,k1b,k2b),D=mix3(uDeep,k1b,k2b);
    if(uBlob.w>.003){ vec2 bd=(vec2(x,W)-uBlob.xy)/uBlob.z; float bz=length(bd*vec2(1.,.92))+(nz-.47)*1.5+(vn(vP/(20.*uU)-uTime*.4)-.5)*.35; float bm=smoothstep(1.08,.72,bz)*uBlob.w; M=mix(M,uBM,bm);G=mix(G,uBG,bm);D=mix(D,uBD,bm); }
    vec3 s=mix(M,D,smoothstep(.15,1.,q)*.30+.16*(1.-ly));
    s=mix(s,D,smoothstep(.25,-1.,X)*.62*(1.-.30*ly));
    float foc=exp(-(pow((X-uFoc.x)/.40,2.)+pow((ly-uFoc.y)/.36,2.))); s=mix(s,G,foc*.86);             // sun gathers low on the far side
    float foc2=exp(-(pow((X-uFoc.x)/.16,2.)+pow((ly-uFoc.y+.10)/.16,2.))); s=mix(s,mix(G,vec3(1.),.5),foc2*.55);
    float nt=clamp(net(vec2(X*2.1,W/max(R,1.)*2.6)*1.25+uSeed*2.,uTime*.55+uSeed)*(1.-uOff),0.,1.); s=mix(s,mix(G,vec3(1.),.25),smoothstep(.12,.75,nt)*(foc*.85+.20)*smoothstep(1.,.75,abs(X)));
    s=mix(s,G,exp(-max(dl,0.)/(R*.20))*.42*(1.-.5*abs(X)));                                     // light soaking in from the top
    s=mix(s,G,smoothstep(.74,.97,X)*.55); s=mix(s,G,smoothstep(.80,.98,-X)*.38);
    s=mix(s,mix(D,M,.4),smoothstep(.93,1.,abs(X))*.55);
    s=mix(s,mix(s,G,.55),clamp((nz-.46)*2.2,0.,1.)*uPulp); s=mix(s,D,clamp((.42-nz)*2.,0.,1.)*uPulp*.55);
    // the room, upside down and tinted, the way a full glass shows it
    vec2 flip=vec2(-x*1.45+nw.x*6.,-(n.y*30.)*uU); vec3 thru=sc(vS+flip*vec2(1.,1.)+jitter); float lum=dot(thru,vec3(.3,.5,.2));
    s*=mix(1.,clamp(lum*1.12,.55,1.12),.50); s*=mix(vec3(1.),thru/max(lum,.2),.22);
    float hi,hi2; vec2 bpv=vec2(hx*R*1.25,W); float b1=bubbles(bpv,15.*uU,26.*uU,.03+.42*uFizz,hi), b2=bubbles(bpv+71.,25.*uU,44.*uU,.03+.34*uFizz,hi2); float bmask=smoothstep(2.,9.*uU,dl)*(1.-fr)*smoothstep(1.,.8,abs(X));
    s=mix(s,mix(G,vec3(1.),.35),b1*.30*bmask); s=mix(s,vec3(1.),hi*.62*b1*bmask); s=mix(s,mix(G,vec3(1.),.35),b2*.30*bmask); s=mix(s,vec3(1.),hi2*.68*b2*bmask);
    s=max(mix(vec3(dot(s,vec3(.33,.45,.22))),s,1.24-.24*uOff),0.);
    // bright line where the juice climbs the glass, foam under it
    s=mix(s,mix(G,vec3(1.),.55),smoothstep(2.2*uU,.4*uU,dl)*.85);
    vec2 fp=vec2(hx*R*1.2,dl)/(4.2*uU); vec2 fi=floor(fp),ff=fract(fp)-.5; float fb=smoothstep(.48,.3,length(ff))*step(.42,h2(fi+uSeed+floor(uTime*.7+h2(fi)*3.))); s=mix(s,mix(G,vec3(1.),.6),fb*smoothstep(11.*uU*(.4+uFizz),1.,dl)*.75);
    c=mix(c,s,body);
  }
  // thick glass foot, glowing with whatever is above it
  float cc=min(R*.5,H*.12); float foot=(1.-inW)*smoothstep(B+cc*1.1,B*.2,Yf)*(1.-step(B+cc*1.2,Yf));
  if(foot>0.){ vec3 G=uGlow[0],M=uMid[0]; float wetf=step(B+1.,uPl.x)*(1.-uTint.a*.25); float u=Yf/max(B,1.);
    vec3 look=sc(vS+vec2(-nw.x*22.,-14.)*uU+jitter); vec3 f=look*vec3(.84,.92,.96);
    float pick=exp(-pow((hx-.18)/.62,2.)); f=mix(f,mix(M,G,.35+.5*pick),wetf*(.62+.25*pick)*smoothstep(1.7,.35,u));
    f=mix(f,vec3(1.),.70*smoothstep(.16,.0,abs(u-.62-.10*sin(hx*7.+uSeed)))*smoothstep(-1.,.5,hx)*smoothstep(1.,.8,abs(hx)));
    f=mix(f,mix(M*.55,vec3(.45,.6,.72),1.-wetf),.45*smoothstep(.24,.02,u)); f=mix(f,mix(G,vec3(1.),.5),.55*smoothstep(.10,.0,abs(u-.30))*pick);
    f*=1.-.20*smoothstep(.7,1.,abs(hx)); c=mix(c,f*tint,clamp(foot*1.25,0.,1.)*glassA*.95); }

  // lab marks, white enamel
  if(uTicks>0.){ float tv=(Yf-B)/(H-B)*uTicks; float nr=floor(tv+.5); float td=abs(tv-nr)/uTicks*(H-B); float big=mod(nr,5.)<.5?1.:0.; float tl=mix(.10,.17,big); if(nr>.5&&nr<uTicks-.5) c=mix(c,vec3(1.),sm(1.05*uU-td)*smoothstep(.0,.012,hx-.46)*smoothstep(.0,.012,.46+tl-hx)*.88*(body>.5?1.:.55)); }

  // front glass: soft window, thin back light, dark crisp outline
  float yy=ty+.02*sin(hx*5.);
  float wx=smoothstep(.0,.018,hx+.74)*smoothstep(.0,.018,-.475-hx); float mull=smoothstep(.006,.016,abs(hx+.60)-.004);
  float wy=smoothstep(.0,.03,yy-.30)*smoothstep(.0,.03,.80-yy); float mv=smoothstep(.006,.014,abs(yy-.545));
  float shine=wx*wy*mull*mv; shine*=mix(.46,.86,smoothstep(.3,.8,yy))*uAlpha;
  c=mix(c,vec3(1.),shine*(1.-fr*.6));
  float st=smoothstep(.0,.02,hx-.80)*smoothstep(.0,.02,.865-hx)*smoothstep(.12,.24,ty)*smoothstep(.86,.7,ty); c=mix(c,vec3(1.),st*.50*(1.-fr*.6));
  float ls=smoothstep(.0,.012,hx+.90)*smoothstep(.0,.012,-.865-hx)*smoothstep(.10,.2,ty)*smoothstep(.9,.76,ty); c=mix(c,vec3(1.),ls*.45);
  c*=1.-vec3(.42,.28,.17)*smoothstep(2.1*uU,.3*uU,dS)*mix(.75,.55,body);
  c=mix(c,vec3(1.),smoothstep(1.3*uU,.2*uU,abs(dS-T*.85))*.30*(1.-foot));

  // lip
  float lr=pr(H).x-1.2*uU; vec2 ep=vec2(x/lr,(ys-H)/(lr*S)); float el=length(ep); float ed=(el-1.)*el/max(length(vec2(x/(lr*lr),(ys-H)/(lr*lr*S*S))),1e-4);
  float lipw=max(1.5*uU,T*.42); float lip=sm(lipw-abs(ed)); vec3 lc=mix(bg*vec3(.80,.90,.95),vec3(1.),.55+.45*sin(atan(ep.y,ep.x)*2.+.9)); lc=mix(lc,vec3(.62,.76,.85),smoothstep(-.1,lipw,ed)*.5*step(ys,H)); lc*=mix(vec3(1.),uTint.rgb,uTint.a*.6);
  float lipA=lip*mix(.95,.70,step(H,ys));
  c=mix(c,lc,lipA*(ys>H?1.-spill*.6:1.)); cover=max(cover,lip);

  if(fr>.01){ // ice creeping over the glass, thick at the edges, clearer in the middle
    float edgeN=fbm(vP/(24.*uU)+seedx), reach=fr*1.3-(ty*.8+.26*edgeN), grow=smoothstep(0.,.18,reach);
    float dens=.10+.62*smoothstep(.12,.85,k)+.42*smoothstep(.42,.0,ty)+.30*smoothstep(.72,1.,ty)+.34*(edgeN-.45);
    vec2 q=vP/(11.*uU); q+=vec2(vn(q*1.4),vn(q*1.4+9.))*1.1; float ridge=0.,amp=1.; for(int i=0;i<3;i++){ float a=float(i)*1.05+.5; vec2 d=vec2(cos(a),sin(a)); float l=1.-abs(sin(dot(q,d)*2.2+vn(q*1.9+float(i)*5.)*5.)); ridge=max(ridge,pow(l,7.)*amp*step(.35,vn(q*.8+float(i)*13.))); q*=1.35; amp*=.85; }
    float powder=.5+.5*vn(vS*1.1); float ice=clamp(dens*(.62+.38*powder)+ridge*dens*.75,0.,.93)*grow;
    c=mix(c,vec3(.94,.978,1.),ice);
    vec2 gc=floor(vP/(15.*uU)), gf=fract(vP/(15.*uU))-.5; float gr=h2(gc+3.); vec2 gd=gf-(vec2(h2(gc+1.),h2(gc+2.))-.5)*.5; float tw=pow(max(0.,sin(uTime*1.3+gr*40.)),6.); float star=smoothstep(.030,.0,abs(gd.x*gd.y)*9.)*smoothstep(.20,.0,length(gd)); c=mix(c,vec3(1.),star*tw*step(.72,gr)*grow);
    c=mix(c,vec3(1.),smoothstep(.06,.0,abs(reach-.03))*step(fr,.97)*.85);
  }
  o=vec4(c,cover*uOpen);
}`;
