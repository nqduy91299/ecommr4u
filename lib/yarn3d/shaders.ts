/*
 * Ba chương trình vẽ: sợi (mũi móc, dây thêu, cuộn len, sợi đang móc), xơ len và khối đặc.
 * Màu nằm trong uniform uPal: đổi màu len chỉ tốn một lần gọi uniform3fv, không nạp lại buffer.
 */

const INSTANCE = /* glsl */ `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec3 aUv;   // u dọc sợi, v quanh sợi, bóng tự thân
layout(location=3) in vec3 iPos;
layout(location=4) in vec4 iQuat;
layout(location=5) in vec2 iSize;
layout(location=6) in vec4 iMeta; // màu, ngẫu nhiên, bóng tiếp xúc
layout(location=7) in float iDepth;
uniform float uCount;             // số mũi đang hiện, để mũi mới "nảy" ra
uniform mat4 uM;
vec3 rot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
float born(){ return smoothstep(0.0, 1.0, (uCount - float(gl_InstanceID)) / 7.0); }
`;

export const YARN_VS = /* glsl */ `#version 300 es
precision highp float;
${INSTANCE}
uniform mat4 uVP; uniform mat4 uL;
uniform vec3 uEye;
uniform vec4 uTailA; uniform vec4 uTailB; uniform vec4 uTailC; uniform vec4 uTailD; // w của A = bán kính, 0 = tắt
out vec3 vN; out vec3 vT; out vec3 vW; out vec4 vS; out vec2 vUv; out vec2 vAo; flat out int vSlot; flat out float vR;
void main(){
  vec3 wp, n, t; vSlot = int(iMeta.x*255.0 + .5); vR = iMeta.y;
  if (uTailA.w > 0.0) {
    // Sợi nối cuộn len với mũi đang móc: Bezier tính ngay trong shader.
    float k = aPos.x + .5, m = 1.0-k;
    vec3 c = m*m*m*uTailA.xyz + 3.0*m*m*k*uTailB.xyz + 3.0*m*k*k*uTailC.xyz + k*k*k*uTailD.xyz;
    t = normalize(3.0*m*m*(uTailB.xyz-uTailA.xyz) + 6.0*m*k*(uTailC.xyz-uTailB.xyz) + 3.0*k*k*(uTailD.xyz-uTailC.xyz) + 1e-5);
    vec3 a = normalize(cross(abs(t.y) > .95 ? vec3(1,0,0) : vec3(0,1,0), t)), b = cross(t, a);
    n = a*aNor.y + b*aNor.z;
    wp = c + n*uTailA.w; vUv = vec2(k*uTailB.w, aUv.y); vAo = vec2(1.0);
    vSlot = int(uTailC.w);
  } else {
    float s = born();
    vec3 sz = vec3(iSize, iDepth) * mix(.55, 1.0, s) * step(.001, s);
    // Mũi mềm: lệch nhẹ mỗi mũi một chút để không ra lưới máy.
    vec3 j = vec3(iMeta.y-.5, fract(iMeta.y*7.13)-.5, fract(iMeta.y*3.7)-.5);
    vec3 lp = aPos*sz*(1.0 + j*.12) + vec3(0,0,j.z*.05);
    wp = (uM*vec4(iPos + rot(iQuat, lp), 1.0)).xyz;
    n = mat3(uM)*rot(iQuat, aNor/ sz * sz.x);
    t = mat3(uM)*rot(iQuat, vec3(0.0,1.0,0.0));
    vUv = vec2(aUv.x + iMeta.y*9.0, aUv.y);
    vAo = vec2(aUv.z, iMeta.z);
  }
  vN = n; vT = t; vW = wp; vS = uL*vec4(wp + normalize(n)*.12, 1.0);
  gl_Position = uVP*vec4(wp, 1.0);
}`;

const LIGHT = /* glsl */ `
uniform highp sampler2DShadow uShadow;
uniform vec3 uEye; uniform vec3 uSun; uniform vec3 uBounce;
float shade(vec4 s){
  vec3 p = s.xyz*.5+.5; p.z -= .0035;
  if (any(lessThan(p.xy, vec2(0.0))) || any(greaterThan(p.xy, vec2(1.0)))) return 1.0;
  float a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453)*6.2832, o = 0.0;
  for (int i=0;i<6;i++){ float f=float(i); vec2 d = vec2(cos(a+f*2.4), sin(a+f*2.4))*sqrt((f+.5)/6.0)*uSoft; o += texture(uShadow, vec3(p.xy+d, p.z)); }
  return o/6.0;
}
vec3 encode(vec3 c){
  c = c/(1.0 + max(max(c.r,c.g),c.b)*.10);
  c = clamp(c, 0.0, 1.0);
  return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-.055, step(.0031308, c));
}`;

export const YARN_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vN; in vec3 vT; in vec3 vW; in vec4 vS; in vec2 vUv; in vec2 vAo; flat in int vSlot; flat in float vR;
uniform vec3 uPal[12]; uniform int uGlow;
const float uSoft = .0042;
${LIGHT}
out vec4 o;
float h2(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec3 n = normalize(vN), v = normalize(uEye - vW);
  // Sợi 4 chẽ xoắn: rãnh chạy chéo quanh thân sợi, bẻ pháp tuyến theo rãnh.
  float a = vUv.y*6.2832;
  float tw = a*2.0 + vUv.x*5.2;
  float ply = sin(tw), groove = 1.0 - abs(cos(tw*.5));
  vec3 b = normalize(cross(n, vT) + 1e-4);
  float fib = vn(vec2(tw*3.2, vUv.x*7.0 - a*1.4)) - .5;
  n = normalize(n + b*(ply*.34 + fib*.55) );
  float ndl = dot(n, uSun), ndv = clamp(dot(n, v), 0.0, 1.0);
  float sh = shade(vS);
  float ao = vAo.x * vAo.y * (1.0 - .34*groove*groove);
  vec3 c = uPal[vSlot]; c *= .93 + .14*vR + fib*.22;
  if (vSlot == uGlow) c = mix(c, vec3(1.0), .16);
  // Len không bóng: khuếch tán ôm (wrap), sáng xuyên nhẹ, viền xơ bắt sáng.
  float dif = clamp((ndl + .28)/1.28, 0.0, 1.0); dif *= dif*.35+.65;
  vec3 sun = vec3(1.0,.965,.90)*2.35, sky = vec3(.86,.92,1.0)*.62;
  vec3 lit = c*sun*dif*mix(.10, 1.0, sh);
  lit += c*sky*(.55+.45*n.y)*ao;
  lit += c*uBounce*(.5-.5*n.y)*.55*ao;
  lit += c*c*sun*clamp(-ndl*.5+.18,0.0,1.0)*.16*sh;
  float rim = pow(1.0-ndv, 2.6);
  lit += (c*.75+.10)*rim*(.34+.5*sh*clamp(ndl+.5,0.0,1.0))*ao;
  lit *= mix(.42, 1.0, vAo.x) * mix(.55, 1.0, vAo.y);
  o = vec4(encode(lit), 1.0);
}`;

/** Lượt vẽ chọn chi tiết: ghi thẳng số màu ra điểm ảnh. */
export const PICK_FS = /* glsl */ `#version 300 es
precision mediump float;
flat in int vSlot; out vec4 o;
void main(){ o = vec4(float(vSlot+1)/255.0, 0.0, 0.0, 1.0); }`;

export const DEPTH_FS = /* glsl */ `#version 300 es
precision mediump float; void main(){}`;

export const FUZZ_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vN; in vec3 vT; in vec3 vW; in vec4 vS; in vec2 vUv; in vec2 vAo; flat in int vSlot; flat in float vR;
uniform vec3 uPal[12]; uniform float uFuzz;
const float uSoft = .004;
${LIGHT}
out vec4 o;
void main(){
  vec3 n = normalize(vN);
  float ndl = clamp(dot(n, uSun)*.6+.45, 0.0, 1.0);
  vec3 c = mix(uPal[vSlot], vec3(1.0), .14);
  vec3 lit = c*(vec3(1.0,.965,.90)*1.9*ndl*mix(.25,1.0,shade(vS)) + vec3(.5))*mix(.5,1.0,vAo.y);
  float k = (1.0-vAo.x)*uFuzz;
  o = vec4(encode(lit)*k, k);
}`;

export const SOLID_VS = /* glsl */ `#version 300 es
precision highp float;
${INSTANCE}
uniform mat4 uVP; uniform mat4 uL;
out vec3 vN; out vec3 vW; out vec4 vS; out float vG; flat out int vSlot;
void main(){
  vec3 sz = vec3(iSize, iDepth) * born();
  vec3 wp = (uM*vec4(iPos + rot(iQuat, aPos*sz), 1.0)).xyz;
  vN = mat3(uM)*rot(iQuat, aNor/max(sz, vec3(1e-4))*sz.x); vW = wp; vG = iMeta.z; vSlot = int(iMeta.x*255.0+.5);
  vS = uL*vec4(wp + normalize(vN)*.05, 1.0);
  gl_Position = uVP*vec4(wp, 1.0);
}`;

export const SOLID_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vN; in vec3 vW; in vec4 vS; in float vG; flat in int vSlot;
uniform vec3 uPal[12];
const float uSoft = .003;
${LIGHT}
out vec4 o;
void main(){
  vec3 n = normalize(vN), v = normalize(uEye-vW), h = normalize(uSun+v), r = reflect(-v, n);
  float ndl = clamp(dot(n,uSun), 0.0, 1.0), sh = shade(vS);
  vec3 c = uPal[vSlot];
  if (vG < .01) { o = vec4(encode(c*(.10+.16*ndl*sh)), 1.0); return; } // lõi bông
  vec3 lit = c*(vec3(1.0,.965,.9)*2.1*ndl*sh + vec3(.55,.6,.68)*(.6+.4*n.y));
  float f = .04 + .96*pow(1.0-clamp(dot(n,v),0.0,1.0), 5.0);
  // Phản chiếu giả một khung cửa sổ, đủ để mắt nhựa trông "sống".
  float win = smoothstep(.55,.62,r.y)*smoothstep(-.75,-.6,r.x)*(1.0-smoothstep(.05,.2,r.x));
  lit += vG*(pow(clamp(dot(n,h),0.0,1.0), 90.0)*2.2*sh + win*.55 + f*.35);
  o = vec4(encode(lit), 1.0);
}`;

export const GROUND_VS = /* glsl */ `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uVP; uniform mat4 uL; uniform float uSize;
out vec4 vS; out vec3 vW;
void main(){ vW = vec3(aPos.x*uSize, 0.0, aPos.y*uSize); vS = uL*vec4(vW,1.0); gl_Position = uVP*vec4(vW,1.0); }`;

export const GROUND_FS = /* glsl */ `#version 300 es
precision highp float;
in vec4 vS; in vec3 vW;
uniform vec4 uBlob[2]; uniform vec3 uInk; uniform float uSize;
const float uSoft = .016;
${LIGHT}
out vec4 o;
void main(){
  float s = 1.0-shade(vS), a = 0.0;
  for (int i=0;i<2;i++) if (uBlob[i].w > 0.0) {
    float d = length(vW.xz-uBlob[i].xy)/uBlob[i].z; a = max(a, uBlob[i].w*exp(-d*d*2.2));
  }
  float fade = 1.0-smoothstep(.55, 1.0, length(vW.xz)/uSize);
  float k = clamp(s*.30 + a*.42, 0.0, .62)*fade;
  o = vec4(uInk*k, k);
}`;
