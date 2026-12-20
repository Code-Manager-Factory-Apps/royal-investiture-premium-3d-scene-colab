import * as THREE from 'three';

export const PALETTE = Object.freeze({
  skinA: '#e4b8a1', skinB: '#b88868', navyUniform: '#101824',
  goldBullion: '#d9b14a', suitBlue: '#23466b', wallCream: '#e3d2b5',
  carpetRed: '#8f4034', velvetRed: '#6e0f1a', woodParquet: '#b48554'
});

export const SCENE_ANCHORS = Object.freeze({
  floorY: 0, figAOrigin: [-0.38, 0, 0], figARotY: 1.45,
  figBOrigin: [0.36, 0, 0], figBRotY: -1.43,
  pinWorld: [0.200, 1.355, 0.068], lapelWorld: [0.212, 1.355, 0.070]
});

const color = (hex) => new THREE.Color(hex);
const textureState = new WeakMap();
const shadingModeState = new WeakMap();
const clayColor = color('#b8b2a7');

function canvasTexture(draw, size = 1024, colorMap = true) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = colorMap ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function makeBeltTexture() {
  return canvasTexture((c, s) => {
    c.fillStyle = '#c9a13c'; c.fillRect(0, 0, s, s);
    const band = s * 0.16;
    c.fillStyle = '#741d26'; c.fillRect(0, s * .18, s, band); c.fillRect(0, s * .66, s, band);
    c.fillStyle = 'rgba(255,235,166,.48)';
    for (let x = 0; x < s; x += 22) { c.fillRect(x, 0, 2, s); }
    c.strokeStyle = '#f2d879'; c.lineWidth = 5;
    for (let y = 0; y < s; y += 42) { c.beginPath(); c.moveTo(0, y); c.lineTo(s, y); c.stroke(); }
    c.strokeStyle = '#6e1420'; c.lineWidth = 8; c.strokeRect(12, 12, s - 24, s - 24);
  });
}

function makeTieTexture() {
  return canvasTexture((c, s) => {
    c.fillStyle = '#183a60'; c.fillRect(0, 0, s, s);
    c.save(); c.translate(s / 2, s / 2); c.rotate(-Math.PI / 4); c.translate(-s / 2, -s / 2);
    for (let x = -s; x < s * 2; x += 76) {
      c.fillStyle = 'rgba(219,184,99,.9)'; c.fillRect(x, 0, 12, s);
      c.fillStyle = 'rgba(225,234,240,.42)'; c.fillRect(x + 24, 0, 4, s);
    }
    c.restore();
    c.fillStyle = 'rgba(247,223,157,.9)';
    for (let y = 20; y < s; y += 64) for (let x = 18; x < s; x += 64) {
      c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x + 8, y); c.lineTo(x, y + 10); c.lineTo(x - 8, y); c.closePath(); c.fill();
    }
  });
}

function makeMusicTexture() {
  return canvasTexture((c, s) => {
    c.fillStyle = '#f5f0df'; c.fillRect(0, 0, s, s);
    c.strokeStyle = '#38362e'; c.lineWidth = 3;
    for (let y = 130; y < s; y += 240) {
      for (let line = 0; line < 5; line++) { c.beginPath(); c.moveTo(90, y + line * 15); c.lineTo(s - 90, y + line * 15); c.stroke(); }
      const notes = [[170, 2], [260, 0], [345, 3], [430, 1], [525, 4], [640, 2], [735, 0]];
      for (const [x, line] of notes) {
        const yy = y + line * 15;
        c.save(); c.translate(x, yy); c.rotate(-.35); c.fillStyle = '#24231f'; c.beginPath(); c.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2); c.fill(); c.restore();
        c.fillRect(x + 9, yy - 61, 4, 63);
      }
      c.font = 'bold 68px serif'; c.fillText('𝄞', 98, y + 71);
    }
  });
}

function makeBullionBump() {
  return canvasTexture((c, s) => {
    c.fillStyle = '#777'; c.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 30) for (let x = 0; x < s; x += 44) {
      const xx = x + ((Math.floor(y / 30) % 2) * 22);
      const g = c.createRadialGradient(xx + 9, y + 9, 2, xx + 15, y + 13, 17);
      g.addColorStop(0, '#f5f5f5'); g.addColorStop(.55, '#a7a7a7'); g.addColorStop(1, '#323232');
      c.fillStyle = g; c.beginPath(); c.ellipse(xx + 15, y + 14, 18, 12, -.3, 0, Math.PI * 2); c.fill();
    }
  }, 1024, false);
}

function makeSequinTexture() {
  return canvasTexture((c, s) => {
    c.fillStyle = '#35101c'; c.fillRect(0, 0, s, s);
    const colors = ['#7b2031', '#a33243', '#d07172', '#54182b', '#e3a081'];
    for (let y = 10, row = 0; y < s; y += 42, row++) for (let x = (row % 2) * 21; x < s; x += 42) {
      const r = 11 + ((x * 7 + y * 3) % 5);
      const g = c.createRadialGradient(x - 3, y - 4, 1, x, y, r);
      g.addColorStop(0, '#ffe2c0'); g.addColorStop(.2, colors[(row + Math.floor(x / 42)) % colors.length]); g.addColorStop(1, '#260d18');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
  });
}

function loadTile(path, repeat = [1, 1]) {
  const tex = new THREE.TextureLoader().load(path);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(...repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function standard(hex, roughness = .7, metalness = 0, extra = {}) {
  return new THREE.MeshStandardMaterial({ color: hex, roughness, metalness, ...extra });
}

export function createMaterials() {
  const beltMap = makeBeltTexture();
  const tieMap = makeTieTexture();
  const musicMap = makeMusicTexture();
  const bullionBump = makeBullionBump();
  const sequinMap = makeSequinTexture();
  const suitMap = loadTile('./assets/tex_suit_blue.png', [3, 3]);
  const carpetMap = loadTile('./assets/tex_carpet.png', [4, 4]);
  const woodMap = loadTile('./assets/tex_wood_floor.png', [5, 5]);
  const velvetMap = loadTile('./assets/tex_red_velvet.png', [2, 2]);
  const wallMap = loadTile('./assets/tex_palace_wall.png', [2, 2]);

  const mats = {
    skinA: standard(PALETTE.skinA, .76), skinB: standard(PALETTE.skinB, .76),
    skinGuest: standard('#bd927b', .82), hairGrey: standard('#aaa9a1', .88),
    hairDark: standard('#211d1b', .82), eyeWhite: standard('#f2eee5', .32),
    irisBlueGrey: standard('#657c8a', .32), irisDarkBrown: standard('#3a241c', .35),
    lipA: standard('#956b60', .7), lipB: standard('#805348', .7),
    navyUniform: standard(PALETTE.navyUniform, .54), navyVelvet: standard('#17202d', .88),
    goldBullion: standard(PALETTE.goldBullion, .3, .78, { bumpMap: bullionBump, bumpScale: .025 }),
    goldBright: standard('#f2d278', .24, .82),
    beltGoldRed: standard('#ffffff', .38, .52, { map: beltMap }),
    insigniaSilver: standard('#cbd1d2', .25, .78), insigniaRibbon: standard('#97282b', .4, .24),
    suitBlue: standard(PALETTE.suitBlue, .84, 0, { map: suitMap }),
    suitWaistcoat: standard('#1b3653', .81, 0, { map: suitMap }),
    shirtWhite: standard('#eee9dd', .62),
    tieBluePattern: standard('#ffffff', .46, .06, { map: tieMap }),
    glassesFrame: standard('#242323', .3, .72),
    glassesLens: new THREE.MeshPhysicalMaterial({ color: '#b9c9d0', roughness: .12, metalness: .08, transparent: true, opacity: .2, transmission: .78, thickness: .025, ior: 1.48 }),
    buttonDark: standard('#17202a', .32, .35),
    leatherShoeBlack: standard('#101216', .29, .16), leatherShoeDarkBrown: standard('#261a17', .32, .12),
    wallCream: standard(PALETTE.wallCream, .88, 0, { map: wallMap }),
    wallTrimCream: standard('#f0e2c8', .63), gildedGold: standard('#b88a3d', .3, .72),
    carpetRed: standard(PALETTE.carpetRed, .94, 0, { map: carpetMap }),
    woodParquet: standard(PALETTE.woodParquet, .52, 0, { map: woodMap }),
    velvetRed: standard(PALETTE.velvetRed, .94, 0, { map: velvetMap }),
    chandelierBrass: standard('#bd9142', .27, .78),
    chandelierCrystal: new THREE.MeshPhysicalMaterial({ color: '#dce8e7', roughness: .12, metalness: .1, transmission: .82, thickness: .12, ior: 1.5 }),
    bulbGlow: new THREE.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffb849', emissiveIntensity: 2.2, roughness: .28 }),
    sheetMusic: standard('#ffffff', .9, 0, { map: musicMap }),
    darkMetal: standard('#25272a', .4, .72), violinWood: standard('#75412a', .34, .18),
    guestWineSequin: standard('#ffffff', .36, .34, { map: sequinMap, metalnessMap: sequinMap, metalness: .32 }),
    guestDarkRobe: standard('#322a2b', .9), attendantCrimson: standard('#641b28', .76)
  };
  return mats;
}

function remember(material) {
  if (textureState.has(material)) return textureState.get(material);
  const state = {
    color: material.color?.clone(), map: material.map, normalMap: material.normalMap,
    roughnessMap: material.roughnessMap, metalnessMap: material.metalnessMap,
    roughness: material.roughness, metalness: material.metalness,
    emissive: material.emissive?.clone(), emissiveIntensity: material.emissiveIntensity,
    wireframe: material.wireframe, transparent: material.transparent, opacity: material.opacity,
    transmission: material.transmission
  };
  textureState.set(material, state);
  return state;
}

export function getShadingMode(sceneRoot) {
  return shadingModeState.get(sceneRoot) || 'color';
}

export function setShadingMode(sceneRoot, mode = 'color') {
  if (!['color', 'clay', 'wireframe'].includes(mode)) throw new Error(`Unknown shading mode: ${mode}`);
  shadingModeState.set(sceneRoot, mode);
  sceneRoot.traverse((object) => {
    if (!object.material) return;
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) {
      const saved = remember(material);
      if (mode === 'color') {
        if (saved.color && material.color) material.color.copy(saved.color);
        material.map = saved.map; material.normalMap = saved.normalMap;
        material.roughnessMap = saved.roughnessMap; material.metalnessMap = saved.metalnessMap;
        material.roughness = saved.roughness; material.metalness = saved.metalness;
        if (saved.emissive && material.emissive) material.emissive.copy(saved.emissive);
        material.emissiveIntensity = saved.emissiveIntensity;
        material.transparent = saved.transparent; material.opacity = saved.opacity;
        if (saved.transmission !== undefined) material.transmission = saved.transmission;
        material.wireframe = saved.wireframe;
      } else if (mode === 'clay') {
        if (material.color) material.color.copy(clayColor);
        material.map = null; material.normalMap = null; material.roughnessMap = null; material.metalnessMap = null;
        material.roughness = .92; material.metalness = 0;
        if (material.emissive) material.emissive.set('#000000');
        material.emissiveIntensity = 0; material.wireframe = false;
        material.transparent = false; material.opacity = 1;
        if (material.transmission !== undefined) material.transmission = 0;
      } else {
        if (saved.color && material.color) material.color.copy(saved.color);
        material.map = null; material.normalMap = null; material.roughnessMap = null; material.metalnessMap = null;
        material.roughness = saved.roughness; material.metalness = saved.metalness;
        if (saved.emissive && material.emissive) material.emissive.copy(saved.emissive);
        material.emissiveIntensity = saved.emissiveIntensity;
        material.transparent = saved.transparent; material.opacity = saved.opacity;
        if (saved.transmission !== undefined) material.transmission = saved.transmission;
        material.wireframe = true;
      }
      material.needsUpdate = true;
    }
  });
}
