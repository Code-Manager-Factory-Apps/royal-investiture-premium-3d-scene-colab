import * as THREE from 'three';
import { createMaterials, setShadingMode } from './materials.js';
import { createViewer, CAMERA_PRESETS } from './viewerCore.js';
import { buildFigureA } from './figureA.js';
import { buildFigureB } from './figureB.js';
import { buildPalaceRoom } from './palaceRoom.js';
import { buildPalaceProps } from './palaceProps.js';

const PRESET_ORDER = ['photo', 'threeQuarter', 'side', 'rear', 'closeup', 'topdown'];

function showError(message) {
  const banner = document.getElementById('error-banner');
  const msgEl = document.getElementById('error-message');
  const overlay = document.getElementById('loading-overlay');
  if (overlay) overlay.classList.add('is-hidden');
  if (msgEl) msgEl.textContent = message;
  if (banner) banner.hidden = false;
}

function hideLoading() {
  const overlay = document.getElementById('loading-overlay');
  if (overlay) overlay.classList.add('is-hidden');
}

function initApp() {
  const canvas = document.getElementById('scene-canvas');
  if (!canvas) {
    showError('Scene canvas element (#scene-canvas) is missing.');
    return;
  }

  const errorDismiss = document.getElementById('error-dismiss');
  const errorBanner = document.getElementById('error-banner');
  if (errorDismiss && errorBanner) {
    errorDismiss.addEventListener('click', () => {
      errorBanner.hidden = true;
    });
  }

  const sceneRoot = new THREE.Group();
  sceneRoot.name = 'RoyalInvestitureScene';

  const mats = createMaterials();
  sceneRoot.add(buildPalaceRoom(mats));
  sceneRoot.add(buildPalaceProps(mats));
  sceneRoot.add(buildFigureA(mats));
  sceneRoot.add(buildFigureB(mats));

  const viewer = createViewer(canvas, sceneRoot);

  const presetButtons = Array.from(document.querySelectorAll('[data-preset]'));
  const shadingButtons = Array.from(document.querySelectorAll('[data-shading]'));
  const autoRotateBtn = document.getElementById('btn-autorotate');
  const downloadBtn = document.getElementById('btn-download-glb');
  const infoToggleBtn = document.getElementById('btn-info-toggle');
  const infoCards = document.getElementById('info-cards');
  const refThumb = document.getElementById('ref-thumb');
  const refThumbBtn = document.getElementById('ref-thumb-btn');
  const refModal = document.getElementById('ref-modal');
  const refModalClose = document.getElementById('ref-modal-close');

  // Collapse info cards by default on narrow viewports so the 3D scene stays unobstructed
  if (window.innerWidth <= 640 && infoCards && infoToggleBtn) {
    infoCards.classList.add('is-collapsed');
    infoToggleBtn.setAttribute('aria-expanded', 'false');
  }

  function selectPreset(id, instant = false) {
    if (!CAMERA_PRESETS || !CAMERA_PRESETS[id]) return;
    viewer.goToPreset(id, instant);
    for (const btn of presetButtons) {
      const active = btn.dataset.preset === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function selectShading(mode) {
    setShadingMode(sceneRoot, mode);
    for (const btn of shadingButtons) {
      const active = btn.dataset.shading === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function toggleAutoRotate(force) {
    const next = typeof force === 'boolean' ? force : !viewer.getAutoRotate();
    viewer.setAutoRotate(next);
    if (autoRotateBtn) {
      autoRotateBtn.classList.toggle('is-active', next);
      autoRotateBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
    }
  }

  function triggerExport(filename = 'royal-investiture.glb') {
    const labelEl = downloadBtn ? downloadBtn.querySelector('span') : null;
    const prevLabel = labelEl ? labelEl.textContent : 'Download .GLB';
    viewer.exportGLB(
      filename,
      () => {
        if (downloadBtn) downloadBtn.disabled = true;
        if (labelEl) labelEl.textContent = 'Exporting…';
      },
      () => {
        if (downloadBtn) downloadBtn.disabled = false;
        if (labelEl) labelEl.textContent = prevLabel;
      }
    );
  }

  function toggleInfoCards() {
    if (!infoCards || !infoToggleBtn) return;
    const collapsed = infoCards.classList.toggle('is-collapsed');
    infoToggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }

  function openRefModal() {
    if (!refModal) return;
    refModal.hidden = false;
  }

  function closeRefModal() {
    if (!refModal) return;
    refModal.hidden = true;
  }

  for (const btn of presetButtons) {
    btn.addEventListener('click', () => selectPreset(btn.dataset.preset, false));
  }

  for (const btn of shadingButtons) {
    btn.addEventListener('click', () => selectShading(btn.dataset.shading));
  }

  if (autoRotateBtn) {
    autoRotateBtn.addEventListener('click', () => toggleAutoRotate());
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => triggerExport('royal-investiture.glb'));
  }

  if (infoToggleBtn) {
    infoToggleBtn.addEventListener('click', toggleInfoCards);
  }

  if (refThumbBtn) {
    refThumbBtn.addEventListener('click', openRefModal);
  } else if (refThumb) {
    refThumb.addEventListener('click', openRefModal);
  }

  if (refModalClose) {
    refModalClose.addEventListener('click', closeRefModal);
  }

  if (refModal) {
    refModal.addEventListener('click', (event) => {
      if (event.target instanceof HTMLElement && event.target.hasAttribute('data-close-modal')) {
        closeRefModal();
      }
    });
  }

  window.addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
      return;
    }

    if (event.key === 'Escape' && refModal && !refModal.hidden) {
      closeRefModal();
      return;
    }

    if (event.key >= '1' && event.key <= '6') {
      const idx = Number(event.key) - 1;
      const presetId = PRESET_ORDER[idx];
      if (presetId) selectPreset(presetId, false);
      return;
    }

    switch (event.key.toLowerCase()) {
      case 'r':
        toggleAutoRotate();
        break;
      case 'c':
        selectShading('color');
        break;
      case 'm':
        selectShading('clay');
        break;
      case 'w':
        selectShading('wireframe');
        break;
      case 'i':
        toggleInfoCards();
        break;
      case '0':
      case ' ':
        event.preventDefault();
        viewer.resetView();
        selectPreset('photo', false);
        break;
      default:
        break;
    }
  });

  // Start immediately on the Photo Angle matching the reference photograph
  selectPreset('photo', true);
  hideLoading();

  window.__ROYAL_VIEWER__ = {
    viewer,
    sceneRoot,
    goToPreset: (id, instant = false) => selectPreset(id, instant),
    setShadingMode: (mode) => selectShading(mode),
    exportGLB: (filename = 'royal-investiture.glb') => triggerExport(filename),
    ready: true,
  };
}

try {
  initApp();
} catch (err) {
  console.error('Failed to initialize Royal Investiture 3D scene:', err);
  showError(`Viewer initialization failed: ${err?.message || err}`);
}
