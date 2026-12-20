import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { setShadingMode } from './materials.js';

export const CAMERA_PRESETS = {
  photo: {
    id: 'photo',
    label: 'Photo Angle',
    pos: [0.02, 1.22, 3.15],
    tgt: [0, 1.02, 0],
    fov: 36,
  },
  threeQuarter: {
    id: 'threeQuarter',
    label: '3/4 View',
    pos: [2.15, 1.48, 2.45],
    tgt: [0, 1.08, 0],
    fov: 38,
  },
  side: {
    id: 'side',
    label: 'Side View',
    pos: [3.25, 1.28, 0.15],
    tgt: [0, 1.08, 0],
    fov: 38,
  },
  rear: {
    id: 'rear',
    label: 'Rear View',
    pos: [-0.25, 1.38, -2.95],
    tgt: [0, 1.08, 0],
    fov: 38,
  },
  closeup: {
    id: 'closeup',
    label: 'Close-Up',
    pos: [-0.02, 1.49, 1.18],
    tgt: [0.04, 1.45, 0.04],
    fov: 32,
  },
  topdown: {
    id: 'topdown',
    label: 'Top-Down',
    pos: [0, 4.55, 0.85],
    tgt: [0, 0.90, 0],
    fov: 44,
  },
};

const ROOM_BOUNDS = {
  camMin: new THREE.Vector3(-5.15, 0.25, -4.25),
  camMax: new THREE.Vector3(5.15, 5.10, 4.45),
  tgtMin: new THREE.Vector3(-2.60, 0.30, -2.60),
  tgtMax: new THREE.Vector3(2.60, 2.40, 2.60),
};

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function buildLightingRig(scene) {
  const lightGroup = new THREE.Group();
  lightGroup.name = 'PalaceLightingRig';

  // Warm palace ceiling-to-carpet hemisphere bounce
  const hemi = new THREE.HemisphereLight(0xfff1da, 0x6b402c, 0.65);
  hemi.position.set(0, 5.2, 0);
  lightGroup.add(hemi);

  // Warm key light from upper front-left (chandelier / palace window side)
  const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.15);
  keyLight.position.set(-2.4, 4.1, 2.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 14;
  keyLight.shadow.camera.left = -3.4;
  keyLight.shadow.camera.right = 3.4;
  keyLight.shadow.camera.top = 3.4;
  keyLight.shadow.camera.bottom = -3.4;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  lightGroup.add(keyLight);

  // Soft front-right fill light for blue suit texture and facial detail
  const fillLight = new THREE.DirectionalLight(0xffe7cb, 0.85);
  fillLight.position.set(3.2, 2.6, 2.6);
  lightGroup.add(fillLight);

  // Warm golden rim light from rear-upper to separate silhouettes from rear wall
  const rimLight = new THREE.DirectionalLight(0xffd9a0, 0.95);
  rimLight.position.set(0.4, 3.6, -3.4);
  lightGroup.add(rimLight);

  // Hero chandelier warm glow on left orchestra and rear-left wall
  const chandelierLight = new THREE.PointLight(0xffc978, 3.2, 9.5, 2.0);
  chandelierLight.position.set(-2.55, 2.55, -2.25);
  lightGroup.add(chandelierLight);

  // Gentle ceremonial catchlight near the pinning gesture and faces
  const focusLight = new THREE.PointLight(0xffe9c8, 0.75, 4.5, 2.0);
  focusLight.position.set(0.15, 2.05, 1.35);
  lightGroup.add(focusLight);

  scene.add(lightGroup);
  return lightGroup;
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Creates and manages the Three.js WebGL viewer, lighting rig, OrbitControls,
 * camera preset transitions, and binary GLB export.
 */
export function createViewer(canvasEl, sceneRoot) {
  if (!canvasEl) {
    throw new Error('createViewer requires a valid canvas element.');
  }

  const container = canvasEl.parentElement || canvasEl;
  const initWidth = container.clientWidth || window.innerWidth || 1280;
  const initHeight = container.clientHeight || window.innerHeight || 720;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x16110e);

  const camera = new THREE.PerspectiveCamera(
    CAMERA_PRESETS.photo.fov,
    initWidth / initHeight,
    0.05,
    45
  );

  const renderer = new THREE.WebGLRenderer({
    canvas: canvasEl,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(initWidth, initHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // PMREM environment reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.42;
  roomEnv.dispose();

  buildLightingRig(scene);

  if (sceneRoot) {
    scene.add(sceneRoot);
  }

  const controls = new OrbitControls(camera, canvasEl);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 0.75;
  controls.maxDistance = 4.15;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = 1.54;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.45;
  controls.enablePan = true;

  const transition = {
    active: false,
    elapsed: 0,
    duration: 0.85,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTgt: new THREE.Vector3(),
    endTgt: new THREE.Vector3(),
    startFov: CAMERA_PRESETS.photo.fov,
    endFov: CAMERA_PRESETS.photo.fov,
  };

  function cancelTransition() {
    transition.active = false;
  }
  controls.addEventListener('start', cancelTransition);

  function goToPreset(id, instant = false) {
    const preset = CAMERA_PRESETS[id] || CAMERA_PRESETS.photo;
    if (instant) {
      cancelTransition();
      camera.position.set(preset.pos[0], preset.pos[1], preset.pos[2]);
      controls.target.set(preset.tgt[0], preset.tgt[1], preset.tgt[2]);
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
      controls.update();
      return;
    }

    transition.startPos.copy(camera.position);
    transition.endPos.set(preset.pos[0], preset.pos[1], preset.pos[2]);
    transition.startTgt.copy(controls.target);
    transition.endTgt.set(preset.tgt[0], preset.tgt[1], preset.tgt[2]);
    transition.startFov = camera.fov;
    transition.endFov = preset.fov;
    transition.elapsed = 0;
    transition.active = true;
  }

  function setAutoRotate(enabled) {
    controls.autoRotate = Boolean(enabled);
  }

  function getAutoRotate() {
    return Boolean(controls.autoRotate);
  }

  function resetView() {
    goToPreset('photo', false);
  }

  function exportGLB(filename = 'royal-investiture-scene.glb', onBefore, onAfter) {
    const targetRoot = sceneRoot || scene;
    const outName = filename || 'royal-investiture-scene.glb';

    return new Promise((resolve, reject) => {
      try {
        if (typeof onBefore === 'function') {
          onBefore();
        }
        setShadingMode(targetRoot, 'color');
        targetRoot.updateMatrixWorld(true);

        const exporter = new GLTFExporter();
        exporter.parse(
          targetRoot,
          (result) => {
            try {
              if (result instanceof ArrayBuffer) {
                const blob = new Blob([result], { type: 'model/gltf-binary' });
                triggerBlobDownload(blob, outName);
                resolve(blob);
              } else {
                const json = JSON.stringify(result);
                const blob = new Blob([json], { type: 'model/gltf+json' });
                triggerBlobDownload(blob, outName);
                resolve(blob);
              }
            } finally {
              if (typeof onAfter === 'function') {
                onAfter();
              }
            }
          },
          (err) => {
            if (typeof onAfter === 'function') {
              onAfter();
            }
            reject(err);
          },
          { binary: true, onlyVisible: true }
        );
      } catch (err) {
        if (typeof onAfter === 'function') {
          onAfter();
        }
        reject(err);
      }
    });
  }

  function handleResize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
  }
  window.addEventListener('resize', handleResize);

  // Initialize at the reference Photo Angle
  goToPreset('photo', true);

  let rafId = 0;
  let lastTime = performance.now();
  let disposed = false;

  function animate(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    if (transition.active) {
      transition.elapsed += dt;
      const t = Math.min(transition.elapsed / transition.duration, 1);
      const ease = easeInOutCubic(t);

      camera.position.lerpVectors(transition.startPos, transition.endPos, ease);
      controls.target.lerpVectors(transition.startTgt, transition.endTgt, ease);
      camera.fov = THREE.MathUtils.lerp(transition.startFov, transition.endFov, ease);
      camera.updateProjectionMatrix();

      if (t >= 1) {
        transition.active = false;
      }
    }

    controls.update();

    // Keep camera and orbit target inside the closed palace ballroom
    controls.target.clamp(ROOM_BOUNDS.tgtMin, ROOM_BOUNDS.tgtMax);
    camera.position.clamp(ROOM_BOUNDS.camMin, ROOM_BOUNDS.camMax);

    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(animate);

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(rafId);
    controls.removeEventListener('start', cancelTransition);
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    window.removeEventListener('resize', handleResize);
    controls.dispose();
    envRT.dispose();
    pmremGenerator.dispose();
    renderer.dispose();
  }

  return {
    scene,
    camera,
    renderer,
    controls,
    goToPreset,
    setAutoRotate,
    getAutoRotate,
    resetView,
    exportGLB,
    dispose,
  };
}
