// Every shader in Fathom. There is no post-processing and no float render target: tone, grade and glow live in the
// materials and the output is clamped and NaN-guarded (lessons § "Rendering"). The look is one idea: the world is
// only as visible as the light Plink carries, plus the glow of the things that live in it.
import * as THREE from 'three';

export const COMMON = /* glsl */`
#ifndef FBM_OCT
#define FBM_OCT 2
#endif
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<FBM_OCT;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=0.5; } return s; }
vec3 finish(vec3 c){
  if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
  c = clamp(c, 0.0, 12.0);
  c = c / (1.0 + c*0.22) * 1.22;          // soft shoulder: bright glows bloom toward white instead of clipping
  return pow(clamp(c, 0.0, 1.0), vec3(1.0/2.2));
}
vec3 toLin(vec3 c){ return c*c*(c*0.305306011+0.682171111)+0.012522878; } // authored colours are sRGB hex; lighting happens in linear
vec3 glowOut(vec3 c){ if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0); c = clamp(c, 0.0, 12.0); return c / (1.0 + c*0.3); }`;

const DEF = (q) => ({ FBM_OCT: q.fbm });

export function groundMaterial(q) {
  return new THREE.ShaderMaterial({
    defines: DEF(q),
    uniforms: {
      uTime: { value: 0 }, uPlayer: { value: new THREE.Vector2() }, uPoolR: { value: 6 }, uArena: { value: 14 },
      uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uBg: { value: new THREE.Color() },
      uAmb: { value: 0.5 }, uCaustic: { value: 0 }, uPool: { value: new THREE.Vector3(1, 0.88, 0.76) },
      uEmber: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] },
      uFlash: { value: 0 },
    },
    vertexShader: /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`${COMMON}
      uniform float uTime, uPoolR, uArena, uAmb, uCaustic, uFlash; uniform vec2 uPlayer; uniform vec3 uA, uB, uBg, uPool; uniform vec4 uEmber[3];
      varying vec3 vW;
      void main(){
        vec2 p = vW.xz;
        float n = fbm(p*0.33 + 3.1);
        float rip = sin(p.x*1.6 + n*7.0)*0.5 + 0.5;
        vec3 sand = toLin(mix(uB, uA, clamp(n*1.25 + rip*0.14 + vnoise(p*7.0)*0.07, 0.0, 1.0)));
        float d = distance(p, uPlayer);
        float pool = smoothstep(uPoolR, uPoolR*0.1, d);
        pool *= pool*0.6 + 0.4;
        vec3 col = sand * (uAmb*1.05 + pool*0.85) + uPool*pool*0.03;
        #if FBM_OCT > 2
        if (uCaustic > 0.0) { vec2 q = p*0.85; float t = uTime*0.33;
          float a = vnoise(q + vec2(t, t*0.7)), b = vnoise(q*1.7 - vec2(t*0.8, t));
          col += pow(clamp(1.0 - abs(a-b)*2.4, 0.0, 1.0), 7.0) * uCaustic * (0.03 + uAmb*0.1) * vec3(0.55, 0.95, 0.85); }
        #endif
        for (int i = 0; i < 3; i++) { float e = uEmber[i].w; if (e > 0.0) { float de = distance(p, uEmber[i].xy);
          col += vec3(1.0, 0.46, 0.16) * e * smoothstep(5.0, 0.2, de) * (0.85 + 0.15*sin(uTime*3.0 + float(i)*2.0)); } }
        float r = length(p);
        col *= mix(1.0, 0.3, smoothstep(uArena - 0.5, uArena + 2.5, r));
        col = mix(col, toLin(uBg)*0.5, smoothstep(uArena + 0.5, uArena + 9.0, r));
        col += uFlash*vec3(0.5, 0.08, 0.1);
        gl_FragColor = vec4(finish(col), 1.0);
      }`,
  });
}

/** Instanced scenery (kelp, coral, crystals, vents, bones): lit only by Plink's pool + its own glowing tips. */
export function sceneryMaterial(q) {
  return new THREE.ShaderMaterial({
    defines: DEF(q),
    uniforms: {
      uTime: { value: 0 }, uPlayer: { value: new THREE.Vector2() }, uPoolR: { value: 6 }, uAmb: { value: 0.4 }, uSway: { value: 1 },
      uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uBg: { value: new THREE.Color() }, uGlow: { value: 0.5 },
    },
    vertexShader: /* glsl */`
      attribute float aY; attribute vec4 iData; // x phase, y glow, z -, w -
      uniform float uTime, uSway; varying vec3 vW, vN; varying float vY, vGlow, vPh;
      void main(){ vec3 p = position; float h = aY;
        float sw = uSway * sin(uTime*1.25 + iData.x + h*2.2) * h*h * 0.45;
        p.x += sw; p.z += sw*0.55;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vW = w.xyz;
        vN = normalize(mat3(modelMatrix*instanceMatrix) * normal); vY = h; vGlow = iData.y; vPh = iData.x;
        gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`${COMMON}
      uniform float uTime, uPoolR, uAmb, uGlow; uniform vec2 uPlayer; uniform vec3 uA, uB, uBg;
      varying vec3 vW, vN; varying float vY, vGlow, vPh;
      void main(){
        vec3 n = normalize(vN); float d = distance(vW.xz, uPlayer);
        float pool = smoothstep(uPoolR*1.1, uPoolR*0.1, d);
        float diff = 0.4 + 0.6*clamp(n.y*0.55 + 0.45, 0.0, 1.0);
        vec3 base = toLin(mix(uA, uB, smoothstep(0.1, 1.0, vY)));
        vec3 col = base * (uAmb*0.95 + pool*0.8) * diff;
        float tip = smoothstep(0.35, 1.0, vY) * vGlow * uGlow * (0.7 + 0.3*sin(uTime*2.0 + vPh));
        col += base * tip * 1.3 + toLin(uB) * 0.03;
        float r = length(vW.xz);
        col = mix(col, toLin(uBg)*0.4, smoothstep(14.0, 20.0, r)*0.5);
        gl_FragColor = vec4(finish(col), 1.0);
      }`,
  });
}

/** Instanced creatures. kind: 0 bell, 1 squid, 2 lantern, 3 fry, 4 urchin. iData = (phase, calm, flash, aux). */
export function creatureMaterial(q, kind) {
  return new THREE.ShaderMaterial({
    defines: { ...DEF(q), KIND: kind },
    uniforms: { uTime: { value: 0 }, uAmb: { value: 0.4 } },
    vertexShader: /* glsl */`
      attribute float aPart, aT; attribute vec3 iColor; attribute vec4 iData; // phase, calm, flash, aux
      uniform float uTime; varying vec3 vW, vN, vC, vL; varying float vPart, vT, vCalm, vFlash, vAux, vPh;
      void main(){
        vec3 p = position; float ph = iData.x + uTime * (2.4 - iData.y * 1.6);
        if (aPart < 0.5 || aPart > 1.5) {
          #if KIND == 0 || KIND == 2
            float s = sin(ph*1.5); p.xy *= 1.0 + 0.09*s; p.z *= 1.0 - 0.11*s;
          #elif KIND == 3
            p.x += sin(ph*7.0 + p.z*12.0) * 0.03;
          #endif
        } else {
          float k = aT;
          #if KIND != 4
            p.x += sin(ph*1.4 + k*5.0 + p.z*2.0) * 0.14 * k; p.y += cos(ph*1.1 + k*4.0) * 0.05 * k;
          #endif
          #if KIND == 3
            p.x = position.x + sin(ph*9.0) * 0.05 * k;
          #endif
        }
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vW = w.xyz; vL = position;
        vN = normalize(mat3(modelMatrix*instanceMatrix) * normal);
        vC = iColor; vPart = aPart; vT = aT; vCalm = iData.y; vFlash = iData.z; vAux = iData.w; vPh = iData.x;
        gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`${COMMON}
      uniform float uTime, uAmb; varying vec3 vW, vN, vC, vL; varying float vPart, vT, vCalm, vFlash, vAux, vPh;
      void main(){
        vec3 V = normalize(cameraPosition - vW); vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        float fr = pow(1.0 - abs(dot(n, V)), 2.2);
        vec3 base = toLin(mix(vC, vec3(0.62, 0.9, 1.0), clamp(vCalm, 0.0, 1.0) * 0.75));
        float body = vPart > 1.5 ? 2.0 : (vPart > 0.5 ? 0.0 : 1.0);
        float lit = 0.5 + 0.5*clamp(n.y*0.7 + 0.3, 0.0, 1.0);
        vec3 col;
        if (vPart > 1.5) { col = mix(base, vec3(1.0), 0.55) * (1.3 + 0.4*sin(uTime*5.0 + vPh)); }         // the lantern bulb
        else if (vPart > 0.5) { col = base * (0.55 + 0.9*(1.0 - vT)) * (0.75 + 0.3*sin(uTime*3.0 + vT*6.0 + vPh)); } // tentacles glow at the root
        else { col = base * (0.42*lit + 0.5 + fr*1.15) + base*0.25; }
        #if KIND == 4
          col = base * (0.35*lit + 0.2 + fr*0.9); if (vPart > 0.5) col = mix(base, vec3(1.0,0.9,0.8), vT*0.5) * 1.1;
        #endif
        // glass (aux > 0.0 on glasshell: encoded as aux = 1 + cracks)
        if (vAux > 0.5) { float cr = vAux - 1.0;
          vec2 g = vL.xy*6.0 + vL.z*3.0; float grid = smoothstep(0.06, 0.0, abs(fract(g.x)-0.5)-0.42) + smoothstep(0.06, 0.0, abs(fract(g.y+g.x*0.5)-0.5)-0.42);
          col = mix(col, vec3(0.9, 0.98, 1.0)*1.1, clamp(grid*0.55 + fr*0.35, 0.0, 1.0));
          float cn = abs(vnoise(vL.xz*7.0 + vL.y*5.0) - 0.5); col += vec3(1.0)*smoothstep(0.035*cr, 0.0, cn)*cr*1.6; }
        col = mix(col, vec3(1.0, 0.96, 0.9)*2.0, clamp(vFlash, 0.0, 1.0)*0.85);
        col *= mix(1.0, 0.7, clamp(vCalm, 0.0, 1.0)*0.4);
        gl_FragColor = vec4(finish(col), 1.0);
      }`,
  });
}

/** Plink and Dennis: toon-ish, vertex-coloured, top lit, with a rim and a pulsing lure. */
export function toyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uHurt: { value: 0 }, uGlow: { value: 1 }, uWag: { value: 1 }, uSpeed: { value: 0 } },
    vertexShader: /* glsl */`
      attribute vec3 aCol; attribute vec2 aMat; uniform float uTime, uWag, uSpeed; varying vec3 vC, vN, vW; varying float vE;
      void main(){ vec3 p = position;
        float wag = aMat.x; p.x += sin(uTime*(7.0 + uSpeed*5.0) + position.z*4.0) * wag*wag * (0.12 + 0.1*uSpeed) * uWag;
        vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vC = aCol; vE = aMat.y;
        gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`${COMMON}
      uniform float uTime, uHurt, uGlow; varying vec3 vC, vN, vW; varying float vE;
      void main(){ vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW);
        float lit = 0.55 + 0.45*clamp(n.y*0.8 + 0.25, 0.0, 1.0);
        float rim = pow(1.0 - abs(dot(n, V)), 2.5);
        vec3 lc = toLin(vC); vec3 col = lc * lit * 1.25 + vec3(1.0, 0.8, 0.6)*rim*0.4 + lc*vE*(1.4 + 0.5*sin(uTime*4.0));
        col += vec3(1.0, 0.25, 0.2)*uHurt*0.8; col *= 0.6 + 0.4*uGlow;
        gl_FragColor = vec4(finish(col), 1.0); }`,
  });
}

/** Inverted-hull outline for Plink: a slightly fattened back-face shell in deep ink, so the hero reads on any floor. */
export function outlineMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { uW: { value: 0.05 }, uHurt: { value: 0 }, uTime: { value: 0 }, uSpeed: { value: 0 }, uWag: { value: 1 } },
    vertexShader: /* glsl */`attribute vec2 aMat; uniform float uW, uTime, uSpeed, uWag;
      void main(){ vec3 p = position; float wag = aMat.x; p.x += sin(uTime*(7.0 + uSpeed*5.0) + position.z*4.0) * wag*wag * (0.12 + 0.1*uSpeed) * uWag;
        p += normalize(position - vec3(0.0, 0.0, -0.1))*uW; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.0); }`,
    fragmentShader: /* glsl */`${COMMON} uniform float uHurt; void main(){ gl_FragColor = vec4(finish(mix(vec3(0.015, 0.02, 0.06), vec3(0.8, 0.05, 0.1), uHurt)), 1.0); }`,
  });
}

/** Billboard layer: camera-facing quads with per-instance position, size, colour and kind. One draw call per layer. */
export function billboardMaterial(additive = true) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */`
      attribute vec4 iPosSize; attribute vec4 iCol; attribute float iKind; varying vec2 vUv; varying vec4 vCol; varying float vKind;
      void main(){ vUv = position.xy; vCol = iCol; vKind = iKind;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 w = iPosSize.xyz + (right*position.x + up*position.y) * iPosSize.w;
        gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.0); }`,
    fragmentShader: /* glsl */`${COMMON}
      uniform float uTime; varying vec2 vUv; varying vec4 vCol; varying float vKind;
      void main(){ float r = length(vUv)*2.0; float a;
        if (vKind < 0.5) a = pow(clamp(1.0 - r, 0.0, 1.0), 2.0);                         // soft glow
        else if (vKind < 1.5) { a = smoothstep(1.0, 0.82, r) ; a *= 0.5 + 0.5*smoothstep(0.7, 0.0, r); } // solid orb with hot core
        else if (vKind < 2.5) { float s = max(0.0, 1.0 - r); float cross = max(smoothstep(0.1, 0.0, abs(vUv.x*2.0)), smoothstep(0.1, 0.0, abs(vUv.y*2.0))); a = s*s*(0.4 + cross*1.2); } // sparkle
        else { a = smoothstep(1.0, 0.9, r) * smoothstep(0.55, 0.85, r); }               // ring outline
        if (a < 0.003) discard;
        vec3 c = vCol.rgb * (1.0 + (vKind < 1.5 && vKind > 0.5 ? (1.0 - r) * 0.8 : 0.0));
        gl_FragColor = vec4(glowOut(c * a * vCol.a * 1.25), 1.0); }`,
  });
}

/** Flat decals lying on the sea floor: pulse rings, charge ring, ember progress, telegraph lines, sweep bands. */
export function decalMaterial(kind) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uA: { value: 0 }, uB: { value: 0 }, uColor: { value: new THREE.Color(1, 1, 1) } },
    defines: { DK: kind },
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */`${COMMON}
      uniform float uTime, uA, uB; uniform vec3 uColor; varying vec2 vUv;
      void main(){ vec2 p = vUv*2.0 - 1.0; float r = length(p); float a = 0.0;
        #if DK == 0   // expanding ring: uA = age 0..1
          a = smoothstep(0.08, 0.0, abs(r - mix(0.15, 1.0, uA))) * (1.0 - uA) + smoothstep(0.9, 0.0, r)*0.12*(1.0-uA);
        #elif DK == 1 // charge ring: uA = fill 0..1, uB = ready flash
          float ang = atan(p.x, -p.y)/6.2831853 + 0.5; float ring = smoothstep(0.09, 0.0, abs(r - 0.82));
          a = ring * (ang <= uA ? 1.0 : 0.16) * (0.7 + 0.3*uB) + ring*uB*0.6;
        #elif DK == 2 // ember progress: uA = fill, uB = lit
          float ang = atan(p.x, -p.y)/6.2831853 + 0.5; float ring = smoothstep(0.1, 0.0, abs(r - 0.86));
          a = ring * (ang <= uA ? 1.0 : 0.22) + smoothstep(0.7, 0.0, r) * (0.1 + 0.55*uB);
        #elif DK == 3 // telegraph line (uv.x along, uv.y across): uA = urgency
          float edge = smoothstep(1.0, 0.55, abs(p.y)); float stripe = 0.55 + 0.45*sin(vUv.x*60.0 - uTime*18.0*uA); a = edge * stripe * (0.35 + 0.5*uA) * (1.0 - vUv.x*0.45);
        #else         // sweep band: uA = 0 warning → 1 active
          float edge = smoothstep(1.0, 0.7, abs(p.y)); float hatch = 0.5 + 0.5*sin((vUv.x*40.0 + p.y*8.0)*1.0 - uTime*6.0*(1.0-uA)); a = edge*(mix(0.16 + 0.12*hatch, 1.0, uA));
        #endif
        if (a < 0.003) discard;
        gl_FragColor = vec4(glowOut(uColor * a * 1.1), 1.0); }`,
  });
}

/** The Hush: a vast dark silhouette that wakes warm as embers light. */
export function hushMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uWarm: { value: 0 } },
    vertexShader: /* glsl */`varying vec3 vN, vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`${COMMON}
      uniform float uTime, uWarm; varying vec3 vN, vW; varying vec2 vUv;
      void main(){ vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW); float rim = pow(1.0 - abs(dot(n, V)), 2.0);
        // a long, ribbed, scaled body: segments along the coil, scales across it, a pale ridge along the back
        float seg = abs(fract(vUv.x*28.0) - 0.5) * 2.0; float scale = vnoise(vec2(vUv.x*90.0, vUv.y*14.0));
        float ridge = smoothstep(0.16, 0.0, abs(vUv.y - 0.25));
        float lit = 0.5 + 0.5*clamp(n.y*0.8 + 0.2, 0.0, 1.0);
        vec3 cold = (vec3(0.07, 0.08, 0.2) * (0.7 + 0.5*smoothstep(0.55, 1.0, seg)) + vec3(0.03, 0.03, 0.08)*scale + vec3(0.12, 0.13, 0.32)*ridge) * lit + vec3(0.2, 0.22, 0.55)*rim*0.45;
        vec3 warm = (vec3(0.5, 0.22, 0.1) * (0.75 + 0.4*smoothstep(0.55, 1.0, seg)) + vec3(0.2, 0.08, 0.02)*scale + vec3(0.5, 0.25, 0.1)*ridge) * lit + vec3(1.0, 0.6, 0.3)*rim*0.6;
        vec3 col = mix(cold, warm, uWarm) * (0.85 + 0.15*sin(uTime*0.6 - vUv.x*20.0)); gl_FragColor = vec4(finish(col), 1.0); }`,
  });
}

/** The three cold embers of the Hearth: dark coals that catch as Plink holds still. uLit 0..1, uProg 0..1. */
export function emberMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uLit: { value: 0 }, uProg: { value: 0 } },
    vertexShader: /* glsl */`attribute float aY; varying vec3 vN, vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`${COMMON}
      uniform float uTime, uLit, uProg; varying vec3 vN, vW;
      void main(){ vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW); float rim = pow(1.0 - abs(dot(n, V)), 2.0);
        float f = 0.5 + 0.5*sin(uTime*2.3 + vW.x*3.0 + vW.z*2.0); float heat = clamp(uLit + uProg*0.55, 0.0, 1.0);
        vec3 cold = vec3(0.1, 0.09, 0.17) + vec3(0.12, 0.1, 0.3)*rim; vec3 hot = vec3(1.0, 0.42 + 0.2*f, 0.12) * (1.4 + 0.5*f) + vec3(1.0, 0.8, 0.5)*rim*0.6;
        gl_FragColor = vec4(finish(mix(cold, hot, heat)), 1.0); }`,
  });
}
