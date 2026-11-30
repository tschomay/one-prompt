// A small, hand-rolled post stack (ADR 0001): scene (HDR, optional MSAA) → half-res blur (tilt-shift)
// → quarter-res bright-pass blur (bloom) → one composite pass doing tone mapping, split-tone grading,
// vignette, grain, fades and the iris transition. Each stage can be dropped by the quality governor.
import * as THREE from 'three';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const COPY_DOWN = /* glsl */ `
  uniform sampler2D tInput; uniform vec2 uTexel; varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tInput, vUv + uTexel * vec2(-0.5, -0.5)).rgb;
    c += texture2D(tInput, vUv + uTexel * vec2(0.5, -0.5)).rgb;
    c += texture2D(tInput, vUv + uTexel * vec2(-0.5, 0.5)).rgb;
    c += texture2D(tInput, vUv + uTexel * vec2(0.5, 0.5)).rgb;
    gl_FragColor = vec4(c * 0.25, 1.0);
  }
`;

const BLUR = /* glsl */ `
  uniform sampler2D tInput; uniform vec2 uDir; varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tInput, vUv).rgb * 0.227027;
    c += texture2D(tInput, vUv + uDir * 1.3846).rgb * 0.3162162;
    c += texture2D(tInput, vUv - uDir * 1.3846).rgb * 0.3162162;
    c += texture2D(tInput, vUv + uDir * 3.2308).rgb * 0.0702703;
    c += texture2D(tInput, vUv - uDir * 3.2308).rgb * 0.0702703;
    gl_FragColor = vec4(c, 1.0);
  }
`;

const BRIGHT = /* glsl */ `
  uniform sampler2D tInput; uniform float uThreshold; varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tInput, vUv).rgb;
    float l = max(c.r, max(c.g, c.b));
    float k = smoothstep(uThreshold, uThreshold + 0.6, l);
    gl_FragColor = vec4(c * k, 1.0);
  }
`;

const COMPOSITE = /* glsl */ `
  uniform sampler2D tScene; uniform sampler2D tBlur; uniform sampler2D tBloom;
  uniform float uUseBlur; uniform float uUseBloom;
  uniform float uBloom; uniform float uTilt; uniform float uFocusY; uniform float uFocusW;
  uniform float uExposure; uniform float uSat; uniform float uContrast;
  uniform vec3 uShadowTint; uniform vec3 uHighTint;
  uniform float uVignette; uniform float uGrain; uniform float uTime; uniform vec2 uRes;
  uniform float uFade; uniform vec3 uFadeColor;
  uniform float uIris; uniform vec2 uIrisC; uniform float uAspect;
  varying vec2 vUv;

  vec3 aces(vec3 x) {
    const float a = 2.51; const float b = 0.03; const float c = 2.43; const float d = 0.59; const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  vec3 toSRGB(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }

  void main() {
    vec3 c = texture2D(tScene, vUv).rgb;
    if (uUseBlur > 0.5) {
      float d = abs(vUv.y - uFocusY);
      float m = smoothstep(uFocusW, uFocusW + 0.28, d) * uTilt;
      c = mix(c, texture2D(tBlur, vUv).rgb, m);
    }
    if (uUseBloom > 0.5) c += texture2D(tBloom, vUv).rgb * uBloom;
    c = aces(c * uExposure);
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(c, c * uShadowTint, (1.0 - smoothstep(0.0, 0.55, l)) * 0.5);
    c = mix(c, c * uHighTint, smoothstep(0.45, 1.0, l) * 0.35);
    c = mix(vec3(l), c, uSat);
    c = (c - 0.5) * uContrast + 0.5;
    vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
    c *= 1.0 - uVignette * smoothstep(0.25, 0.95, length(q) * 1.15);
    c = clamp(c, 0.0, 1.0);
    c = toSRGB(c);
    c += (hash(vUv * uRes + fract(uTime) * 91.7) - 0.5) * uGrain;
    c = mix(c, uFadeColor, uFade);
    if (uIris < 1.49) {
      vec2 p = (vUv - uIrisC) * vec2(uAspect, 1.0);
      float r = uIris * 1.25;
      float edge = smoothstep(r, r + 0.004, length(p));
      c = mix(c, vec3(0.105, 0.078, 0.19), edge);
    }
    gl_FragColor = vec4(c, 1.0);
  }
`;

function mat(frag, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
}

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.quality = { msaa: 4, blur: true, bloom: true };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.copyMat = mat(COPY_DOWN, { tInput: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.blurMat = mat(BLUR, { tInput: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.brightMat = mat(BRIGHT, { tInput: { value: null }, uThreshold: { value: 0.85 } });
    this.u = {
      tScene: { value: null }, tBlur: { value: null }, tBloom: { value: null },
      uUseBlur: { value: 1 }, uUseBloom: { value: 1 },
      uBloom: { value: 0.9 }, uTilt: { value: 1 }, uFocusY: { value: 0.47 }, uFocusW: { value: 0.16 },
      uExposure: { value: 1.0 }, uSat: { value: 1.22 }, uContrast: { value: 1.04 },
      uShadowTint: { value: new THREE.Color(0.86, 0.76, 1.2) }, uHighTint: { value: new THREE.Color(1.08, 1.02, 0.92) },
      uVignette: { value: 0.32 }, uGrain: { value: 0.025 }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
      uFade: { value: 0 }, uFadeColor: { value: new THREE.Color(0.105, 0.078, 0.19) },
      uIris: { value: 1.5 }, uIrisC: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1 },
    };
    this.compMat = mat(COMPOSITE, this.u);
    this.targets = null;
    // Some mobile GPUs can't render to half-float targets; fall back to 8-bit (LDR) gracefully.
    const ext = renderer.extensions;
    this.hdr = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float');
    this.rtType = this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    if (!this.hdr) this.brightMat.uniforms.uThreshold.value = 0.72;
  }

  setQuality(q) {
    const msaaChanged = q.msaa !== this.quality.msaa;
    this.quality = { ...this.quality, ...q };
    if (msaaChanged && this.size) this.resize(this.size.w, this.size.h);
  }

  resize(w, h) {
    this.size = { w, h };
    if (this.targets) Object.values(this.targets).forEach((t) => t.dispose());
    const hf = { type: this.rtType, depthBuffer: false };
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
    const qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
    this.targets = {
      scene: new THREE.WebGLRenderTarget(w, h, { type: this.rtType, samples: this.quality.msaa, depthBuffer: true }),
      half: new THREE.WebGLRenderTarget(hw, hh, hf),
      halfB: new THREE.WebGLRenderTarget(hw, hh, hf),
      q: new THREE.WebGLRenderTarget(qw, qh, hf),
      qB: new THREE.WebGLRenderTarget(qw, qh, hf),
    };
    this.u.uRes.value.set(w, h);
    this.u.uAspect.value = w / h;
  }

  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quad, this.cam);
  }

  render(scene, camera, time) {
    const r = this.renderer;
    const T = this.targets;
    r.setRenderTarget(T.scene);
    r.clear();
    r.render(scene, camera);
    if (!this.firstFrame) { this.firstFrame = true; performance.mark('first-frame'); }
    this.stats = { calls: r.info.render.calls, triangles: r.info.render.triangles, textures: r.info.memory.textures, geometries: r.info.memory.geometries };
    const needHalf = this.quality.blur || this.quality.bloom;
    if (needHalf) {
      this.copyMat.uniforms.tInput.value = T.scene.texture;
      this.copyMat.uniforms.uTexel.value.set(1 / T.scene.width, 1 / T.scene.height);
      this.pass(this.copyMat, T.half);
      this.blurMat.uniforms.tInput.value = T.half.texture;
      this.blurMat.uniforms.uDir.value.set(1 / T.half.width, 0);
      this.pass(this.blurMat, T.halfB);
      this.blurMat.uniforms.tInput.value = T.halfB.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1 / T.half.height);
      this.pass(this.blurMat, T.half);
    }
    if (this.quality.bloom) {
      this.brightMat.uniforms.tInput.value = T.half.texture;
      this.pass(this.brightMat, T.q);
      for (let i = 0; i < 2; i++) {
        this.blurMat.uniforms.tInput.value = T.q.texture;
        this.blurMat.uniforms.uDir.value.set((1.5 + i) / T.q.width, 0);
        this.pass(this.blurMat, T.qB);
        this.blurMat.uniforms.tInput.value = T.qB.texture;
        this.blurMat.uniforms.uDir.value.set(0, (1.5 + i) / T.q.height);
        this.pass(this.blurMat, T.q);
      }
    }
    this.u.tScene.value = T.scene.texture;
    this.u.tBlur.value = T.half.texture;
    this.u.tBloom.value = T.q.texture;
    this.u.uUseBlur.value = this.quality.blur ? 1 : 0;
    this.u.uUseBloom.value = this.quality.bloom ? 1 : 0;
    this.u.uTime.value = time;
    this.pass(this.compMat, null);
  }
}
