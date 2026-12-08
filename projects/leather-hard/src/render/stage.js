import * as THREE from 'three';

// The stage: one renderer, one scene with a studio light, and the camera the room view frames.
// No tone mapping and no post-processing, so the palette is the palette in docs/design.md.
export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor('#3a2c25', 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#3a2c25');
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 300);

  const hemi = new THREE.HemisphereLight('#fff1de', '#4a3428', 2.0);
  const key = new THREE.DirectionalLight('#ffe7c8', 2.2);
  key.position.set(-6, 12, 3);
  key.target.position.set(5.5, 0, 4.5);
  const fill = new THREE.DirectionalLight('#cfe6dd', 0.45);
  fill.position.set(9, 7, 12);
  fill.target.position.set(5.5, 0, 4.5);
  scene.add(hemi, key, key.target, fill, fill.target);

  let size = { w: 1, h: 1 };

  function resize(width, height) {
    size = { w: width, h: height };
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  // The render scale, in device pixels per CSS pixel. The graphics setting and the governor change it.
  function setScale(next) {
    if (next === renderer.getPixelRatio()) return;
    renderer.setPixelRatio(next);
    renderer.setSize(size.w, size.h, false);
  }

  return { renderer, scene, camera, resize, setScale };
}
