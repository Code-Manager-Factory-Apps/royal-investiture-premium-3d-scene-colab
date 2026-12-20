import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { setShadingMode, getShadingMode } from './materials.js';

export const CAMERA_PRESETS = {
  photo: {
    id: 'photo',
    label: 'Photo Angle',
    pos: [0.02, 1.18, 3.45],
    tgt: [0, 0.96, 0],
    fov: 38,
    portraitPos: [-0.10, 1.32, 4.30],
    portraitTgt: [-0.08, 1.12, -0.25],
    portraitFov: 72,
  },
  threeQuarter: {
    id: 'threeQuarter',
    label: '3/4 View',
    pos: [2.10, 1.48, 2.45],
    tgt: [0, 1.08, 0],
    fov: 38,
    portraitPos: [2.35, 1.52, 2.75],
    portraitTgt: [0, 1.08, 0],
    portraitFov: 58,
  },
  side: {
    id: 'side',
    label: 'Side View',
    pos: [-2.35, 1.34, 1.95],
    tgt: [0, 1.08, 0],
    fov: 38,
    portraitPos: [-2.65, 1.38, 2.20],
    portraitTgt: [0, 1.08, 0],
    portraitFov: 58,
  },
  rear: {
    id: 'rear',
    label: 'Rear View',
    pos: [-0.30, 1.40, -2.85],
    tgt: [0, 1.08, 0],
    fov: 38,
    portraitPos: [-0.35, 1.44, -3.25],
    portraitTgt: [0, 1.08, 0],
    portraitFov: 58,
  },
  closeup: {
    id: 'closeup',
    label: 'Close-Up',
    pos: [0.0, 1.56, 1.68],
    tgt: [0.0, 1.54, 0.03],
    fov: 34,
    portraitPos: [0.0, 1.56, 2.28],
    portraitTgt: [0.0, 1.54, 0.03],
    portraitFov: 60,
  },
  topdown: {
    id: 'topdown',
    label: 'Top-Down',
    pos: [0, 4.45, 0.95],
    tgt: [0, 0.90, 0],
    fov: 44,
    portraitPos: [0, 4.75, 1.05],
    portraitTgt: [0, 0.90, 0],
    portraitFov: 62,
  },
};

function resolvePresetForAspect(preset, aspect) {
  const safeAspect = Math.max(aspect || 1, 0.25);
  const pos = new THREE.Vector3(...preset.pos);
  const tgt = new THREE.Vector3(...preset.tgt);
  let fov = preset.fov;

  if (safeAspect < 1.0) {
    const p = THREE.MathUtils.clamp((1.0 - safeAspect) / (1.0 - 0.46), 0, 1);
    if (preset.portraitPos) {
      pos.lerp(new THREE.Vector3(...preset.portraitPos), p);
    }
    if (preset.portraitTgt) {
      tgt.lerp(new THREE.Vector3(...preset.portraitTgt), p);
    }
    if (typeof preset.portraitFov === 'number') {
      fov = THREE.MathUtils.lerp(preset.fov, preset.portraitFov, p);
    } else {
      const baseHalfRad = THREE.MathUtils.degToRad(preset.fov * 0.5);
      const adaptedRad = 2 * Math.atan(Math.tan(baseHalfRad) / safeAspect);
      fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(adaptedRad), preset.fov, 72);
    }
  }

  pos.clamp(ROOM_BOUNDS.camMin, ROOM_BOUNDS.camMax);
  tgt.clamp(ROOM_BOUNDS.tgtMin, ROOM_BOUNDS.tgtMax);
  return { pos, tgt, fov };
}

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
  chandelierLight.position.set(-1.80, 2.50, -2.65);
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
  controls.maxDistance = 5.2;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = 1.54;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.45;
  controls.enablePan = true;

  let activePresetId = 'photo';
  let exporting = false;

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

  function handleUserControlStart() {
    cancelTransition();
    activePresetId = null;
  }
  controls.addEventListener('start', handleUserControlStart);

  function goToPreset(id, instant = false) {
    const preset = CAMERA_PRESETS[id] || CAMERA_PRESETS.photo;
    activePresetId = preset.id;
    const resolved = resolvePresetForAspect(preset, camera.aspect);

    if (instant) {
      cancelTransition();
      camera.position.copy(resolved.pos);
      controls.target.copy(resolved.tgt);
      camera.fov = resolved.fov;
      camera.updateProjectionMatrix();
      controls.update();
      return;
    }

    transition.startPos.copy(camera.position);
    transition.endPos.copy(resolved.pos);
    transition.startTgt.copy(controls.target);
    transition.endTgt.copy(resolved.tgt);
    transition.startFov = camera.fov;
    transition.endFov = resolved.fov;
    transition.elapsed = 0;
    transition.active = true;
  }

  const sphericalOffset = new THREE.Vector3();
  const spherical = new THREE.Spherical();

  function orbitBy(deltaAzimuth = 0, deltaPolar = 0) {
    cancelTransition();
    activePresetId = null;
    sphericalOffset.copy(camera.position).sub(controls.target);
    spherical.setFromVector3(sphericalOffset);
    spherical.theta += deltaAzimuth;
    spherical.phi = THREE.MathUtils.clamp(
      spherical.phi + deltaPolar,
      controls.minPolarAngle,
      controls.maxPolarAngle
    );
    spherical.radius = THREE.MathUtils.clamp(
      spherical.radius,
      controls.minDistance,
      controls.maxDistance
    );
    sphericalOffset.setFromSpherical(spherical);
    camera.position.copy(controls.target).add(sphericalOffset);
    camera.position.clamp(ROOM_BOUNDS.camMin, ROOM_BOUNDS.camMax);
    controls.update();
  }

  function zoomBy(scaleFactor = 1) {
    cancelTransition();
    activePresetId = null;
    sphericalOffset.copy(camera.position).sub(controls.target);
    spherical.setFromVector3(sphericalOffset);
    spherical.radius = THREE.MathUtils.clamp(
      spherical.radius * scaleFactor,
      controls.minDistance,
      controls.maxDistance
    );
    sphericalOffset.setFromSpherical(spherical);
    camera.position.copy(controls.target).add(sphericalOffset);
    camera.position.clamp(ROOM_BOUNDS.camMin, ROOM_BOUNDS.camMax);
    controls.update();
  }

  function setAutoRotate(enabled) {
    controls.autoRotate = Boolean(enabled);
  }

  function getAutoRotate() {
    return Boolean(controls.autoRotate);
  }

  function isExporting() {
    return exporting;
  }

  function resetView() {
    goToPreset('photo', false);
  }

  function exportGLB(filename = 'royal-investiture-scene.glb', onBefore, onAfter) {
    if (exporting) {
      return Promise.reject(new Error('A GLB export is already in progress.'));
    }

    const targetRoot = sceneRoot || scene;
    const outName = filename || 'royal-investiture-scene.glb';
    const prevShading = getShadingMode(targetRoot);
    exporting = true;

    let finalized = false;
    const finishExport = () => {
      if (finalized) return;
      finalized = true;
      try {
        setShadingMode(targetRoot, prevShading);
      } finally {
        exporting = false;
        if (typeof onAfter === 'function') {
          onAfter();
        }
      }
    };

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
            } catch (err) {
              reject(err);
            } finally {
              finishExport();
            }
          },
          (err) => {
            finishExport();
            reject(err instanceof Error ? err : new Error(String(err || 'GLB export failed')));
          },
          { binary: true, onlyVisible: true }
        );
      } catch (err) {
        finishExport();
        reject(err instanceof Error ? err : new Error(String(err || 'GLB export failed')));
      }
    });
  }

  function handleResize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    if (activePresetId && CAMERA_PRESETS[activePresetId]) {
      const resolved = resolvePresetForAspect(CAMERA_PRESETS[activePresetId], camera.aspect);
      if (transition.active) {
        transition.endPos.copy(resolved.pos);
        transition.endTgt.copy(resolved.tgt);
        transition.endFov = resolved.fov;
      } else {
        camera.position.copy(resolved.pos);
        controls.target.copy(resolved.tgt);
        camera.fov = resolved.fov;
        controls.update();
      }
    }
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
    controls.removeEventListener('start', handleUserControlStart);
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
    orbitBy,
    zoomBy,
    setAutoRotate,
    getAutoRotate,
    isExporting,
    resetView,
    exportGLB,
    dispose,
  };
}
