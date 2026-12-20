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
    if (viewer.isExporting && viewer.isExporting()) return;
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

  function setShadingButtonsDisabled(disabled) {
    for (const btn of shadingButtons) {
      btn.disabled = disabled;
    }
  }

  function triggerExport(filename = 'royal-investiture.glb') {
    const labelEl = downloadBtn ? downloadBtn.querySelector('span') : null;
    const prevLabel = labelEl ? labelEl.textContent : 'Download .GLB';
    return viewer
      .exportGLB(
        filename,
        () => {
          if (downloadBtn) downloadBtn.disabled = true;
          setShadingButtonsDisabled(true);
          if (labelEl) labelEl.textContent = 'Exporting…';
        },
        () => {
          if (downloadBtn) downloadBtn.disabled = false;
          setShadingButtonsDisabled(false);
          if (labelEl) labelEl.textContent = prevLabel;
        }
      )
      .catch((err) => {
        console.error('GLB export failed:', err);
        showError(`GLB export failed: ${err?.message || 'Unable to generate 3D file.'}`);
      });
  }

  function toggleInfoCards() {
    if (!infoCards || !infoToggleBtn) return;
    const collapsed = infoCards.classList.toggle('is-collapsed');
    infoToggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }

  let lastFocusedBeforeModal = null;

  function getModalFocusables() {
    if (!refModal) return [];
    return Array.from(
      refModal.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el instanceof HTMLElement && el.offsetParent !== null);
  }

  function openRefModal() {
    if (!refModal) return;
    lastFocusedBeforeModal = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    refModal.hidden = false;
    const target = refModalClose || refModal.querySelector('.ref-modal-dialog');
    if (target instanceof HTMLElement) {
      target.focus();
    }
  }

  function closeRefModal() {
    if (!refModal || refModal.hidden) return;
    refModal.hidden = true;
    const returnTarget =
      lastFocusedBeforeModal && document.contains(lastFocusedBeforeModal)
        ? lastFocusedBeforeModal
        : refThumbBtn;
    lastFocusedBeforeModal = null;
    if (returnTarget instanceof HTMLElement) {
      returnTarget.focus();
    }
  }

  document.addEventListener('focusin', (event) => {
    if (!refModal || refModal.hidden) return;
    if (event.target instanceof Node && !refModal.contains(event.target)) {
      const target = refModalClose || refModal.querySelector('.ref-modal-dialog');
      if (target instanceof HTMLElement) {
        target.focus();
      }
    }
  });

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

  function isInteractiveTarget(target) {
    return (
      target instanceof HTMLElement &&
      Boolean(target.closest('button, a, input, textarea, select, [role="button"], [contenteditable="true"]'))
    );
  }

  window.addEventListener('keydown', (event) => {
    if (refModal && !refModal.hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRefModal();
        return;
      }
      if (event.key === 'Tab') {
        const focusables = getModalFocusables();
        if (focusables.length === 0) {
          event.preventDefault();
          const dialog = refModal.querySelector('.ref-modal-dialog');
          if (dialog instanceof HTMLElement) dialog.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && (document.activeElement === first || !refModal.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !refModal.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }

    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement ||
      (event.target instanceof HTMLElement && event.target.isContentEditable)
    ) {
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    if (event.key === ' ' && isInteractiveTarget(event.target)) {
      return;
    }

    if (event.key >= '1' && event.key <= '6') {
      const idx = Number(event.key) - 1;
      const presetId = PRESET_ORDER[idx];
      if (presetId) selectPreset(presetId, false);
      return;
    }

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        viewer.orbitBy(0.11, 0);
        return;
      case 'ArrowRight':
        event.preventDefault();
        viewer.orbitBy(-0.11, 0);
        return;
      case 'ArrowUp':
        event.preventDefault();
        viewer.orbitBy(0, -0.08);
        return;
      case 'ArrowDown':
        event.preventDefault();
        viewer.orbitBy(0, 0.08);
        return;
      case '+':
      case '=':
        event.preventDefault();
        viewer.zoomBy(0.88);
        return;
      case '-':
      case '_':
        event.preventDefault();
        viewer.zoomBy(1.14);
        return;
      default:
        break;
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
