import * as THREE from 'three';

/**
 * Palace Props — Chandeliers, wall sconces, 3-piece seated chamber orchestra,
 * dark music stand with open sheet music, standing ceremonial attendant,
 * wine-sequinned evening-gown guest, and two formal dark-robed guests.
 *
 * World coordinates (metres, Y-up, floor y = 0):
 *  - Hero left chandelier:  (-2.55, 2.45, -2.25) with warm PointLight
 *  - Hall balancing chandelier: (+2.55, 2.85, -2.25)
 *  - 3-piece orchestra:     X[-3.4, -2.1], Z[-2.8, -1.9]
 *  - Music stand:           (-1.95, 0, -1.85)
 *  - Ceremonial attendant:  (-0.18, 0, -2.35)
 *  - Wine-sequin guest:     (+2.05, 0, -2.55)
 *  - Dark-robed guests:     (+2.75, 0, -3.15) and (-1.55, 0, -3.30)
 */

function getMat(mats, key, fallbackHex = '#888888', roughness = 0.65, metalness = 0.0) {
  if (mats && mats[key]) return mats[key];
  return new THREE.MeshStandardMaterial({ color: fallbackHex, roughness, metalness });
}

function addMesh(parent, geometry, material, name, castShadow = true, receiveShadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  if (name) mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function orientBetween(obj, pA, pB) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = dir.length();
  obj.position.copy(pA).addScaledVector(dir, 0.5);
  if (len > 1e-5) {
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  }
  return len;
}

function addTaperedSegment(parent, pA, pB, rA, rB, material, name, radialSegments = 12) {
  const len = pA.distanceTo(pB);
  const geo = new THREE.CylinderGeometry(rB, rA, Math.max(len, 0.002), radialSegments);
  const mesh = addMesh(parent, geo, material, name);
  orientBetween(mesh, pA, pB);
  return mesh;
}

function addTube(parent, points, radius, material, name, tubularSegments = 18, radialSegments = 8, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.45);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed);
  return addMesh(parent, geo, material, name);
}

/**
 * Builds a realistic sculpted head with neck, ears, nose, brows, eyes, and hair.
 * Local origin at base of neck (y = 0), facing +Z.
 */
function buildHead(mats, {
  skinKey = 'skinGuest',
  hairKey = 'hairDark',
  updo = false,
  beard = false,
  headTiltX = 0,
  headTurnY = 0,
  namePrefix = 'Person',
} = {}) {
  const headGroup = new THREE.Group();
  headGroup.name = `${namePrefix}_HeadGroup`;
  headGroup.rotation.set(headTiltX, headTurnY, 0);

  const skinMat = getMat(mats, skinKey, '#bd927b', 0.78);
  const hairMat = getMat(mats, hairKey, '#211d1b', 0.84);
  const eyeWhiteMat = getMat(mats, 'eyeWhite', '#f2eee5', 0.32);
  const irisMat = getMat(mats, 'irisDarkBrown', '#3a241c', 0.35);
  const lipMat = getMat(mats, 'lipB', '#805348', 0.7);

  // Neck
  const neck = addMesh(headGroup, new THREE.CylinderGeometry(0.048, 0.056, 0.10, 12), skinMat, `${namePrefix}_Neck`);
  neck.position.set(0, 0.04, 0.005);

  // Cranium + jaw
  const cranium = addMesh(headGroup, new THREE.SphereGeometry(0.098, 18, 14), skinMat, `${namePrefix}_Cranium`);
  cranium.scale.set(0.88, 1.06, 0.98);
  cranium.position.set(0, 0.165, 0.006);

  const jaw = addMesh(headGroup, new THREE.SphereGeometry(0.072, 14, 10), skinMat, `${namePrefix}_Jaw`);
  jaw.scale.set(0.84, 0.86, 0.90);
  jaw.position.set(0, 0.122, 0.024);

  // Nose
  const nose = addMesh(headGroup, new THREE.ConeGeometry(0.015, 0.042, 8), skinMat, `${namePrefix}_Nose`);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.160, 0.098);

  // Ears
  for (const s of [-1, 1]) {
    const ear = addMesh(headGroup, new THREE.SphereGeometry(0.020, 8, 8), skinMat, `${namePrefix}_Ear_${s > 0 ? 'L' : 'R'}`);
    ear.scale.set(0.45, 1.15, 0.72);
    ear.position.set(s * 0.086, 0.162, -0.004);
  }

  // Eyes & brows
  for (const s of [-1, 1]) {
    const sclera = addMesh(headGroup, new THREE.SphereGeometry(0.012, 8, 8), eyeWhiteMat, `${namePrefix}_Eye_${s > 0 ? 'L' : 'R'}`);
    sclera.scale.set(1.0, 0.75, 0.6);
    sclera.position.set(s * 0.030, 0.178, 0.082);

    const iris = addMesh(headGroup, new THREE.SphereGeometry(0.007, 8, 8), irisMat, `${namePrefix}_Iris_${s > 0 ? 'L' : 'R'}`);
    iris.position.set(s * 0.030, 0.178, 0.088);

    const brow = addMesh(headGroup, new THREE.BoxGeometry(0.026, 0.006, 0.010), hairMat, `${namePrefix}_Brow_${s > 0 ? 'L' : 'R'}`);
    brow.position.set(s * 0.030, 0.194, 0.086);
    brow.rotation.z = -s * 0.08;
  }

  // Mouth
  const mouth = addMesh(headGroup, new THREE.SphereGeometry(0.016, 8, 6), lipMat, `${namePrefix}_Mouth`);
  mouth.scale.set(1.25, 0.35, 0.55);
  mouth.position.set(0, 0.125, 0.084);

  // Hair cap
  const hairCap = addMesh(headGroup, new THREE.SphereGeometry(0.103, 16, 12), hairMat, `${namePrefix}_HairCap`);
  hairCap.scale.set(0.91, 1.04, 1.02);
  hairCap.position.set(0, 0.178, -0.006);

  if (updo) {
    const chignon = addMesh(headGroup, new THREE.SphereGeometry(0.056, 12, 10), hairMat, `${namePrefix}_HairUpdo`);
    chignon.scale.set(0.95, 0.90, 1.05);
    chignon.position.set(0, 0.172, -0.102);
  } else {
    const hairBack = addMesh(headGroup, new THREE.SphereGeometry(0.082, 12, 10), hairMat, `${namePrefix}_HairBack`);
    hairBack.scale.set(0.92, 0.95, 0.85);
    hairBack.position.set(0, 0.150, -0.034);
  }

  if (beard) {
    const beardMesh = addMesh(headGroup, new THREE.SphereGeometry(0.074, 14, 10), hairMat, `${namePrefix}_Beard`);
    beardMesh.scale.set(0.88, 0.96, 0.92);
    beardMesh.position.set(0, 0.114, 0.028);
  }

  return headGroup;
}

/**
 * Ornate gilded palace ballroom chair with red velvet seat cushion.
 * Grounded cleanly at y = 0, facing +Z.
 */
function buildGildedChair(mats, name = 'GildedChair') {
  const chair = new THREE.Group();
  chair.name = name;

  const gold = getMat(mats, 'gildedGold', '#b88a3d', 0.30, 0.72);
  const brightGold = getMat(mats, 'goldBright', '#f2d278', 0.24, 0.82);
  const velvet = getMat(mats, 'velvetRed', '#6e0f1a', 0.92);

  const seatY = 0.44;
  const halfW = 0.20;
  const halfD = 0.19;

  // Four fluted tapered legs grounded at y = 0
  const legCorners = [
    [-halfW + 0.02, -halfD + 0.02],
    [halfW - 0.02, -halfD + 0.02],
    [-halfW + 0.02, halfD - 0.02],
    [halfW - 0.02, halfD - 0.02],
  ];
  legCorners.forEach(([lx, lz], idx) => {
    addTaperedSegment(
      chair,
      new THREE.Vector3(lx, 0, lz),
      new THREE.Vector3(lx, seatY - 0.02, lz),
      0.014,
      0.022,
      gold,
      `${name}_Leg_${idx}`
    );
    const foot = addMesh(chair, new THREE.CylinderGeometry(0.017, 0.015, 0.025, 10), brightGold, `${name}_Foot_${idx}`);
    foot.position.set(lx, 0.0125, lz);
  });

  // Apron rails
  const railH = 0.045;
  const frontRail = addMesh(chair, new THREE.BoxGeometry(halfW * 2, railH, 0.025), gold, `${name}_FrontRail`);
  frontRail.position.set(0, seatY - 0.03, halfD - 0.02);
  const backRail = addMesh(chair, new THREE.BoxGeometry(halfW * 2, railH, 0.025), gold, `${name}_BackRail`);
  backRail.position.set(0, seatY - 0.03, -halfD + 0.02);
  for (const s of [-1, 1]) {
    const sideRail = addMesh(chair, new THREE.BoxGeometry(0.025, railH, halfD * 2 - 0.02), gold, `${name}_SideRail_${s > 0 ? 'L' : 'R'}`);
    sideRail.position.set(s * (halfW - 0.02), seatY - 0.03, 0);
  }

  // Velvet seat cushion
  const cushion = addMesh(chair, new THREE.BoxGeometry(halfW * 2.04, 0.065, halfD * 2.04), velvet, `${name}_SeatCushion`);
  cushion.position.set(0, seatY + 0.015, 0);

  // Backrest stiles & oval medallion frame
  const backTopY = 0.94;
  for (const s of [-1, 1]) {
    addTaperedSegment(
      chair,
      new THREE.Vector3(s * (halfW - 0.03), seatY, -halfD + 0.02),
      new THREE.Vector3(s * (halfW - 0.04), backTopY - 0.14, -halfD - 0.01),
      0.020,
      0.016,
      gold,
      `${name}_BackStile_${s > 0 ? 'L' : 'R'}`
    );
  }

  // Oval gilded backrest ring + velvet pad
  const ring = addMesh(chair, new THREE.TorusGeometry(0.165, 0.018, 10, 24), brightGold, `${name}_BackRing`);
  ring.scale.set(1.0, 1.25, 0.8);
  ring.position.set(0, 0.74, -halfD);

  const backPad = addMesh(chair, new THREE.CylinderGeometry(0.145, 0.145, 0.032, 20), velvet, `${name}_BackPad`);
  backPad.rotation.x = Math.PI / 2;
  backPad.scale.set(1.0, 1.0, 1.22);
  backPad.position.set(0, 0.74, -halfD);

  // Crest finial
  const crest = addMesh(chair, new THREE.SphereGeometry(0.028, 10, 8), brightGold, `${name}_BackCrest`);
  crest.scale.set(1.4, 0.85, 0.65);
  crest.position.set(0, 0.96, -halfD);

  return chair;
}

/**
 * Builds a 3D violin or cello with bouts, neck, scroll, bridge, tailpiece, strings, and endpin (for cello).
 * Local origin at center of instrument body; neck points +Y, belly faces +Z.
 */
function buildStringInstrument(mats, type = 'violin') {
  const isCello = type === 'cello';
  const scale = isCello ? 1.0 : 0.46;
  const inst = new THREE.Group();
  inst.name = isCello ? 'Cello_3D' : 'Violin_3D';

  const wood = getMat(mats, 'violinWood', '#75412a', 0.34, 0.18);
  const dark = getMat(mats, 'darkMetal', '#25272a', 0.40, 0.72);
  const brass = getMat(mats, 'chandelierBrass', '#bd9142', 0.27, 0.78);
  const stringMat = getMat(mats, 'insigniaSilver', '#cbd1d2', 0.25, 0.78);

  const depth = isCello ? 0.115 : 0.042;
  // Upper bout
  const upperBout = addMesh(inst, new THREE.CylinderGeometry(0.165 * scale, 0.165 * scale, depth, 20), wood, `${inst.name}_UpperBout`);
  upperBout.rotation.x = Math.PI / 2;
  upperBout.scale.set(1.02, 1.0, 0.88);
  upperBout.position.set(0, 0.14 * scale, 0);

  // Lower bout
  const lowerBout = addMesh(inst, new THREE.CylinderGeometry(0.215 * scale, 0.215 * scale, depth, 22), wood, `${inst.name}_LowerBout`);
  lowerBout.rotation.x = Math.PI / 2;
  lowerBout.scale.set(1.04, 1.0, 0.92);
  lowerBout.position.set(0, -0.15 * scale, 0);

  // Waist
  const waist = addMesh(inst, new THREE.BoxGeometry(0.22 * scale, 0.22 * scale, depth * 0.98), wood, `${inst.name}_Waist`);
  waist.position.set(0, 0.0, 0);

  // Neck + fingerboard
  const neckLen = isCello ? 0.36 : 0.24;
  const neck = addMesh(inst, new THREE.BoxGeometry(0.032 * scale + 0.012, neckLen, 0.024 * scale + 0.01), wood, `${inst.name}_Neck`);
  neck.position.set(0, 0.28 * scale + neckLen * 0.45, -0.005);

  const fingerboard = addMesh(inst, new THREE.BoxGeometry(0.036 * scale + 0.012, neckLen + 0.16 * scale, 0.012), dark, `${inst.name}_Fingerboard`);
  fingerboard.position.set(0, 0.20 * scale + neckLen * 0.45, depth * 0.5 + 0.008);

  // Scroll & pegs
  const scroll = addMesh(inst, new THREE.TorusGeometry(0.022 * scale + 0.008, 0.010 * scale + 0.004, 8, 14), wood, `${inst.name}_Scroll`);
  scroll.rotation.y = Math.PI / 2;
  scroll.position.set(0, 0.28 * scale + neckLen + 0.02, 0);

  // Bridge & tailpiece
  const bridge = addMesh(inst, new THREE.BoxGeometry(0.065 * scale + 0.015, 0.012, 0.028 * scale + 0.01), wood, `${inst.name}_Bridge`);
  bridge.position.set(0, -0.04 * scale, depth * 0.5 + 0.015);

  const tailpiece = addMesh(inst, new THREE.BoxGeometry(0.042 * scale + 0.01, 0.18 * scale, 0.012), dark, `${inst.name}_Tailpiece`);
  tailpiece.position.set(0, -0.21 * scale, depth * 0.5 + 0.008);

  // 4 strings
  for (let i = -1.5; i <= 1.5; i += 1) {
    const sx = i * (0.010 * scale + 0.003);
    addTaperedSegment(
      inst,
      new THREE.Vector3(sx, -0.14 * scale, depth * 0.5 + 0.015),
      new THREE.Vector3(sx * 0.7, 0.28 * scale + neckLen - 0.02, depth * 0.5 + 0.015),
      0.0018,
      0.0018,
      stringMat,
      `${inst.name}_String_${i}`,
      6
    );
  }

  // Endpin for cello
  if (isCello) {
    addTaperedSegment(
      inst,
      new THREE.Vector3(0, -0.34, 0),
      new THREE.Vector3(0, -0.72, 0),
      0.006,
      0.004,
      brass,
      'Cello_Endpin',
      8
    );
  }

  return inst;
}

function buildBow(mats, length = 0.64, name = 'InstrumentBow') {
  const bow = new THREE.Group();
  bow.name = name;
  const wood = getMat(mats, 'violinWood', '#75412a', 0.34, 0.18);
  const hair = getMat(mats, 'shirtWhite', '#eee9dd', 0.62);
  const dark = getMat(mats, 'darkMetal', '#25272a', 0.40, 0.72);

  addTaperedSegment(bow, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, length, 0), 0.0045, 0.003, wood, `${name}_Stick`, 8);
  addTaperedSegment(bow, new THREE.Vector3(0, 0.02, 0.010), new THREE.Vector3(0, length - 0.015, 0.007), 0.0025, 0.0025, hair, `${name}_Hair`, 6);
  const frog = addMesh(bow, new THREE.BoxGeometry(0.010, 0.036, 0.015), dark, `${name}_Frog`);
  frog.position.set(0, 0.025, 0.006);
  return bow;
}

/**
 * Builds a seated orchestra musician on a gilded chair playing violin or cello.
 * Grounded cleanly at y = 0.
 */
function buildMusician(mats, {
  name = 'Musician',
  instrument = 'violin',
  skinKey = 'skinGuest',
  hairKey = 'hairDark',
  pos = [0, 0, 0],
  rotY = 0,
} = {}) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...pos);
  group.rotation.y = rotY;

  const chair = buildGildedChair(mats, `${name}_Chair`);
  group.add(chair);

  const suitMat = getMat(mats, 'navyUniform', '#101824', 0.56);
  const shirtMat = getMat(mats, 'shirtWhite', '#eee9dd', 0.62);
  const shoeMat = getMat(mats, 'leatherShoeBlack', '#101216', 0.29, 0.16);
  const skinMat = getMat(mats, skinKey, '#bd927b', 0.78);
  const isCello = instrument === 'cello';

  // Pelvis seated on cushion (cushion top ~0.48)
  const pelvis = addMesh(group, new THREE.SphereGeometry(0.145, 14, 10), suitMat, `${name}_Pelvis`);
  pelvis.scale.set(1.08, 0.68, 0.92);
  pelvis.position.set(0, 0.52, -0.02);

  // Legs: thighs forward, shins down to shoes flat on floor y=0
  const hipSpread = isCello ? 0.13 : 0.095;
  const kneeSpread = isCello ? 0.21 : 0.105;
  for (const s of [-1, 1]) {
    const hip = new THREE.Vector3(s * hipSpread, 0.52, 0.02);
    const knee = new THREE.Vector3(s * kneeSpread, 0.48, 0.36);
    const ankle = new THREE.Vector3(s * kneeSpread, 0.075, 0.38);

    addTaperedSegment(group, hip, knee, 0.088, 0.068, suitMat, `${name}_Thigh_${s > 0 ? 'L' : 'R'}`);
    const kneeCap = addMesh(group, new THREE.SphereGeometry(0.067, 10, 8), suitMat, `${name}_Knee_${s > 0 ? 'L' : 'R'}`);
    kneeCap.position.copy(knee);
    addTaperedSegment(group, knee, ankle, 0.065, 0.048, suitMat, `${name}_Shin_${s > 0 ? 'L' : 'R'}`);

    // Dress shoe grounded at y = 0
    const shoe = addMesh(group, new THREE.BoxGeometry(0.086, 0.065, 0.21), shoeMat, `${name}_Shoe_${s > 0 ? 'L' : 'R'}`);
    shoe.position.set(s * kneeSpread, 0.0325, 0.43);
  }

  // Torso leaning slightly forward
  const torso = addMesh(group, new THREE.CylinderGeometry(0.162, 0.140, 0.44, 16), suitMat, `${name}_Torso`);
  torso.scale.set(1.06, 1.0, 0.68);
  torso.position.set(0, 0.77, 0.01);
  torso.rotation.x = 0.08;

  // White shirt V & collar
  const shirtV = addMesh(group, new THREE.ConeGeometry(0.068, 0.16, 4), shirtMat, `${name}_ShirtV`);
  shirtV.rotation.x = Math.PI;
  shirtV.rotation.y = Math.PI / 4;
  shirtV.position.set(0, 0.90, 0.105);

  const collar = addMesh(group, new THREE.CylinderGeometry(0.058, 0.064, 0.038, 12), shirtMat, `${name}_Collar`);
  collar.position.set(0, 0.99, 0.035);

  // Head
  const head = buildHead(mats, {
    skinKey,
    hairKey,
    headTiltX: isCello ? 0.18 : 0.16,
    headTurnY: isCello ? 0.08 : 0.24,
    namePrefix: name,
  });
  head.position.set(0, 0.99, 0.035);
  group.add(head);

  // Arms + Instrument
  if (isCello) {
    const cello = buildStringInstrument(mats, 'cello');
    cello.position.set(0.02, 0.72, 0.30);
    cello.rotation.set(-0.34, 0.08, -0.06);
    group.add(cello);

    // Left arm fingering cello neck
    const lShoulder = new THREE.Vector3(0.18, 0.94, 0.02);
    const lElbow = new THREE.Vector3(0.28, 0.88, 0.22);
    const lHandPos = new THREE.Vector3(0.08, 1.04, 0.20);
    addTaperedSegment(group, lShoulder, lElbow, 0.052, 0.042, suitMat, `${name}_LArm_Upper`);
    addTaperedSegment(group, lElbow, lHandPos, 0.042, 0.032, suitMat, `${name}_LArm_Fore`);
    const lHand = addMesh(group, new THREE.SphereGeometry(0.036, 10, 8), skinMat, `${name}_LHand`);
    lHand.position.copy(lHandPos);

    // Right arm holding cello bow
    const rShoulder = new THREE.Vector3(-0.18, 0.94, 0.02);
    const rElbow = new THREE.Vector3(-0.32, 0.74, 0.18);
    const rHandPos = new THREE.Vector3(-0.16, 0.68, 0.36);
    addTaperedSegment(group, rShoulder, rElbow, 0.052, 0.042, suitMat, `${name}_RArm_Upper`);
    addTaperedSegment(group, rElbow, rHandPos, 0.042, 0.032, suitMat, `${name}_RArm_Fore`);
    const rHand = addMesh(group, new THREE.SphereGeometry(0.036, 10, 8), skinMat, `${name}_RHand`);
    rHand.position.copy(rHandPos);

    const bow = buildBow(mats, 0.64, `${name}_CelloBow`);
    bow.position.copy(rHandPos);
    bow.rotation.set(0.10, 0.0, -Math.PI * 0.44);
    group.add(bow);
  } else {
    // Violin tucked under left chin
    const violin = buildStringInstrument(mats, 'violin');
    violin.position.set(0.14, 1.01, 0.23);
    violin.rotation.set(-1.32, 0.35, -0.30);
    group.add(violin);

    // Left arm supporting violin neck
    const lShoulder = new THREE.Vector3(0.18, 0.94, 0.02);
    const lElbow = new THREE.Vector3(0.17, 0.78, 0.24);
    const lHandPos = new THREE.Vector3(0.20, 1.02, 0.38);
    addTaperedSegment(group, lShoulder, lElbow, 0.052, 0.042, suitMat, `${name}_LArm_Upper`);
    addTaperedSegment(group, lElbow, lHandPos, 0.042, 0.032, suitMat, `${name}_LArm_Fore`);
    const lHand = addMesh(group, new THREE.SphereGeometry(0.034, 10, 8), skinMat, `${name}_LHand`);
    lHand.position.copy(lHandPos);

    // Right arm drawing violin bow across strings
    const rShoulder = new THREE.Vector3(-0.18, 0.94, 0.02);
    const rElbow = new THREE.Vector3(-0.27, 0.86, 0.18);
    const rHandPos = new THREE.Vector3(-0.04, 0.96, 0.30);
    addTaperedSegment(group, rShoulder, rElbow, 0.052, 0.042, suitMat, `${name}_RArm_Upper`);
    addTaperedSegment(group, rElbow, rHandPos, 0.042, 0.032, suitMat, `${name}_RArm_Fore`);
    const rHand = addMesh(group, new THREE.SphereGeometry(0.034, 10, 8), skinMat, `${name}_RHand`);
    rHand.position.copy(rHandPos);

    const bow = buildBow(mats, 0.58, `${name}_ViolinBow`);
    bow.position.copy(rHandPos);
    bow.rotation.set(0.18, 0.0, -Math.PI * 0.48);
    group.add(bow);
  }

  return group;
}

/**
 * Prominent dark metal music stand with tripod base and open white sheet music
 * at (-1.95, 0, -1.85).
 */
function buildMusicStand(mats) {
  const stand = new THREE.Group();
  stand.name = 'Orchestra_MusicStand';
  stand.position.set(-1.95, 0, -1.85);
  stand.rotation.y = 0.72;

  const dark = getMat(mats, 'darkMetal', '#25272a', 0.40, 0.72);
  const brass = getMat(mats, 'chandelierBrass', '#bd9142', 0.27, 0.78);
  const musicMat = getMat(mats, 'sheetMusic', '#f5f0df', 0.90);

  // Tripod base grounded at y = 0
  const hubPos = new THREE.Vector3(0, 0.16, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const footPos = new THREE.Vector3(Math.cos(a) * 0.24, 0.012, Math.sin(a) * 0.24);
    addTaperedSegment(stand, footPos, hubPos, 0.010, 0.013, dark, `MusicStand_Leg_${i}`);
    const footPad = addMesh(stand, new THREE.CylinderGeometry(0.015, 0.018, 0.024, 10), dark, `MusicStand_Foot_${i}`);
    footPad.position.set(footPos.x, 0.012, footPos.z);
  }

  // Telescoping vertical shaft
  const lowerPost = addMesh(stand, new THREE.CylinderGeometry(0.014, 0.016, 0.62, 12), dark, 'MusicStand_LowerPost');
  lowerPost.position.set(0, 0.44, 0);

  const collar = addMesh(stand, new THREE.CylinderGeometry(0.021, 0.021, 0.045, 12), brass, 'MusicStand_Collar');
  collar.position.set(0, 0.75, 0);

  const upperPost = addMesh(stand, new THREE.CylinderGeometry(0.010, 0.011, 0.36, 12), dark, 'MusicStand_UpperPost');
  upperPost.position.set(0, 0.92, 0);

  // Tilted desk & open white sheet music
  const deskGroup = new THREE.Group();
  deskGroup.name = 'MusicStand_DeskGroup';
  deskGroup.position.set(0, 1.09, 0.02);
  deskGroup.rotation.x = -0.58;
  stand.add(deskGroup);

  const deskBack = addMesh(deskGroup, new THREE.BoxGeometry(0.48, 0.33, 0.012), dark, 'MusicStand_DeskPlate');
  deskBack.position.set(0, 0, -0.008);

  const deskLip = addMesh(deskGroup, new THREE.BoxGeometry(0.48, 0.014, 0.048), dark, 'MusicStand_DeskLip');
  deskLip.position.set(0, -0.16, 0.016);

  // Open 2-page sheet music with subtle book-fold angle
  for (const s of [-1, 1]) {
    const page = addMesh(deskGroup, new THREE.BoxGeometry(0.21, 0.295, 0.005), musicMat, `MusicStand_SheetPage_${s > 0 ? 'R' : 'L'}`);
    page.position.set(s * 0.107, 0.005, 0.006);
    page.rotation.y = -s * 0.09;
  }

  return stand;
}

/**
 * Tiered gilded brass & crystal chandelier with glowing bulbs and ceiling chain.
 */
function buildChandelier(mats, {
  name = 'Chandelier',
  pos = [-2.55, 2.45, -2.25],
  scale = 1.0,
  ceilingY = 5.26,
  lightIntensity = 2.2,
  lightDistance = 8.5,
} = {}) {
  const chand = new THREE.Group();
  chand.name = name;
  chand.position.set(...pos);

  const brass = getMat(mats, 'chandelierBrass', '#bd9142', 0.27, 0.78);
  const brightGold = getMat(mats, 'goldBright', '#f2d278', 0.24, 0.82);
  const crystal = getMat(mats, 'chandelierCrystal', '#dce8e7', 0.12, 0.10);
  const bulbGlow = getMat(mats, 'bulbGlow', '#ffe2a0', 0.28, 0.0);
  const candleMat = getMat(mats, 'shirtWhite', '#eee9dd', 0.62);

  const body = new THREE.Group();
  body.name = `${name}_Body`;
  body.scale.setScalar(scale);
  chand.add(body);

  // Central turned brass baluster column (local y = -0.12 to +1.05)
  const balusterPts = [
    new THREE.Vector2(0.012, -0.12),
    new THREE.Vector2(0.055, -0.02),
    new THREE.Vector2(0.032, 0.08),
    new THREE.Vector2(0.072, 0.20),
    new THREE.Vector2(0.036, 0.34),
    new THREE.Vector2(0.062, 0.52),
    new THREE.Vector2(0.030, 0.70),
    new THREE.Vector2(0.048, 0.88),
    new THREE.Vector2(0.024, 1.04),
  ];
  addMesh(body, new THREE.LatheGeometry(balusterPts, 18), brass, `${name}_CentralBaluster`);

  // Bottom faceted crystal finial
  const bottomFinial = addMesh(body, new THREE.OctahedronGeometry(0.068, 1), crystal, `${name}_BottomCrystalFinial`);
  bottomFinial.scale.set(0.8, 1.45, 0.8);
  bottomFinial.position.set(0, -0.21, 0);

  // Helper to build a tier of curved brass arms, candles, glowing bulbs & crystal drops
  const buildTier = (tierName, count, radius, yBase, armRise) => {
    const ring = addMesh(body, new THREE.TorusGeometry(radius * 0.42, 0.014, 10, 24), brightGold, `${name}_${tierName}_Ring`);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = yBase + 0.04;

    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      const cos = Math.cos(a);
      const sin = Math.sin(a);

      // S-scroll brass arm
      const armPts = [
        new THREE.Vector3(cos * 0.05, yBase, sin * 0.05),
        new THREE.Vector3(cos * (radius * 0.48), yBase - 0.06, sin * (radius * 0.48)),
        new THREE.Vector3(cos * (radius * 0.88), yBase + armRise * 0.35, sin * (radius * 0.88)),
        new THREE.Vector3(cos * radius, yBase + armRise, sin * radius),
      ];
      addTube(body, armPts, 0.011, brass, `${name}_${tierName}_Arm_${i}`, 14, 7);

      const tipX = cos * radius;
      const tipZ = sin * radius;
      const tipY = yBase + armRise;

      // Bobeche dish
      const bobeche = addMesh(body, new THREE.CylinderGeometry(0.048, 0.022, 0.018, 12), brightGold, `${name}_${tierName}_Bobeche_${i}`);
      bobeche.position.set(tipX, tipY + 0.01, tipZ);

      // Candle sleeve
      const candle = addMesh(body, new THREE.CylinderGeometry(0.014, 0.015, 0.075, 10), candleMat, `${name}_${tierName}_Candle_${i}`);
      candle.position.set(tipX, tipY + 0.055, tipZ);

      // Glowing bulb (no shadow casting to avoid self-shadowing)
      const bulb = addMesh(body, new THREE.SphereGeometry(0.022, 10, 8), bulbGlow, `${name}_${tierName}_Bulb_${i}`, false, false);
      bulb.scale.set(0.85, 1.35, 0.85);
      bulb.position.set(tipX, tipY + 0.112, tipZ);

      // Hanging crystal prism drop beneath each bobeche
      const prism = addMesh(body, new THREE.OctahedronGeometry(0.026, 0), crystal, `${name}_${tierName}_Prism_${i}`);
      prism.scale.set(0.65, 1.8, 0.65);
      prism.position.set(tipX, tipY - 0.055, tipZ);
    }

    // Crystal swag beads draped between adjacent arms
    for (let i = 0; i < count; i++) {
      const a1 = (i * Math.PI * 2) / count;
      const a2 = ((i + 1) * Math.PI * 2) / count;
      for (let b = 1; b <= 3; b++) {
        const t = b / 4;
        const aMid = a1 + (a2 - a1) * t;
        const rSwag = radius * (0.94 - 0.10 * Math.sin(t * Math.PI));
        const ySwag = yBase + armRise - 0.07 * Math.sin(t * Math.PI);
        const bead = addMesh(body, new THREE.SphereGeometry(0.012, 8, 6), crystal, `${name}_${tierName}_Bead_${i}_${b}`);
        bead.position.set(Math.cos(aMid) * rSwag, ySwag, Math.sin(aMid) * rSwag);
      }
    }
  };

  buildTier('LowerTier', 10, 0.56, 0.14, 0.11);
  buildTier('UpperTier', 6, 0.34, 0.52, 0.10);

  // Top crystal crown ring
  const crown = addMesh(body, new THREE.TorusGeometry(0.16, 0.012, 8, 18), brightGold, `${name}_CrownRing`);
  crown.rotation.x = Math.PI / 2;
  crown.position.y = 0.88;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const drop = addMesh(body, new THREE.OctahedronGeometry(0.022, 0), crystal, `${name}_CrownDrop_${i}`);
    drop.scale.set(0.6, 1.6, 0.6);
    drop.position.set(Math.cos(a) * 0.16, 0.83, Math.sin(a) * 0.16);
  }

  // Brass chain & ceiling canopy extending all the way up to ceilingY
  const chainStartLocalY = 1.04 * scale;
  const ceilingLocalY = ceilingY - pos[1];
  if (ceilingLocalY > chainStartLocalY) {
    const rodLen = ceilingLocalY - chainStartLocalY;
    const chainRod = addMesh(chand, new THREE.CylinderGeometry(0.012, 0.012, rodLen, 10), brass, `${name}_SuspensionRod`);
    chainRod.position.set(0, chainStartLocalY + rodLen * 0.5, 0);

    // Chain link rings along the rod
    for (let y = chainStartLocalY + 0.06; y < ceilingLocalY - 0.06; y += 0.11) {
      const link = addMesh(chand, new THREE.TorusGeometry(0.020, 0.005, 6, 10), brass, `${name}_ChainLink`);
      link.position.set(0, y, 0);
      link.rotation.y = Math.round(y * 10) % 2 === 0 ? 0 : Math.PI / 2;
    }

    // Ceiling rose canopy
    const canopy = addMesh(chand, new THREE.CylinderGeometry(0.14, 0.05, 0.08, 16), brightGold, `${name}_CeilingCanopy`);
    canopy.position.set(0, ceilingLocalY - 0.04, 0);
  }

  // Warm PointLight
  if (lightIntensity > 0) {
    const pt = new THREE.PointLight(0xffc978, lightIntensity, lightDistance, 2.0);
    pt.name = `${name}_PointLight`;
    pt.position.set(0, 0.35 * scale, 0);
    chand.add(pt);
  }

  return chand;
}

/**
 * Gilded twin-arm wall sconce with candle sleeves and warm glowing bulbs.
 * Local origin at backplate center; front faces +Z.
 */
function buildWallSconce(mats, name = 'WallSconce') {
  const sconce = new THREE.Group();
  sconce.name = name;

  const brass = getMat(mats, 'chandelierBrass', '#bd9142', 0.27, 0.78);
  const brightGold = getMat(mats, 'goldBright', '#f2d278', 0.24, 0.82);
  const candleMat = getMat(mats, 'shirtWhite', '#eee9dd', 0.62);
  const bulbGlow = getMat(mats, 'bulbGlow', '#ffe2a0', 0.28, 0.0);

  const backplate = addMesh(sconce, new THREE.CylinderGeometry(0.085, 0.085, 0.025, 16), brass, `${name}_Backplate`);
  backplate.rotation.x = Math.PI / 2;
  backplate.scale.set(0.82, 1.0, 1.45);

  for (const s of [-1, 1]) {
    const pts = [
      new THREE.Vector3(0, -0.02, 0.02),
      new THREE.Vector3(s * 0.08, -0.04, 0.11),
      new THREE.Vector3(s * 0.12, 0.04, 0.16),
    ];
    addTube(sconce, pts, 0.009, brass, `${name}_Arm_${s > 0 ? 'L' : 'R'}`, 10, 6);

    const bobeche = addMesh(sconce, new THREE.CylinderGeometry(0.036, 0.018, 0.014, 10), brightGold, `${name}_Bobeche_${s}`);
    bobeche.position.set(s * 0.12, 0.045, 0.16);

    const candle = addMesh(sconce, new THREE.CylinderGeometry(0.012, 0.013, 0.065, 8), candleMat, `${name}_Candle_${s}`);
    candle.position.set(s * 0.12, 0.085, 0.16);

    const bulb = addMesh(sconce, new THREE.SphereGeometry(0.018, 8, 6), bulbGlow, `${name}_Bulb_${s}`, false, false);
    bulb.scale.set(0.85, 1.35, 0.85);
    bulb.position.set(s * 0.12, 0.132, 0.16);
  }

  return sconce;
}

/**
 * Standing ceremonial attendant in dark uniform with crimson sash and trouser stripe
 * at (-0.18, 0, -2.35). Grounded cleanly at y = 0.
 */
function buildAttendant(mats) {
  const att = new THREE.Group();
  att.name = 'Ceremonial_Attendant';
  att.position.set(-0.18, 0, -2.35);
  att.rotation.y = -0.35;

  const uniform = getMat(mats, 'navyUniform', '#101824', 0.56);
  const crimson = getMat(mats, 'attendantCrimson', '#641b28', 0.76);
  const gold = getMat(mats, 'goldBright', '#f2d278', 0.24, 0.82);
  const shirt = getMat(mats, 'shirtWhite', '#eee9dd', 0.62);
  const shoeMat = getMat(mats, 'leatherShoeBlack', '#101216', 0.29, 0.16);
  const skinMat = getMat(mats, 'skinA', '#e4b8a1', 0.76);

  // Legs + crimson outer trouser stripe + black shoes grounded at y = 0
  for (const s of [-1, 1]) {
    const hip = new THREE.Vector3(s * 0.095, 0.88, 0);
    const ankle = new THREE.Vector3(s * 0.10, 0.075, 0);
    addTaperedSegment(att, hip, ankle, 0.088, 0.052, uniform, `Attendant_Leg_${s > 0 ? 'L' : 'R'}`);

    // Crimson trouser stripe along outer seam
    const stripe = addMesh(att, new THREE.BoxGeometry(0.016, 0.78, 0.022), crimson, `Attendant_TrouserStripe_${s > 0 ? 'L' : 'R'}`);
    stripe.position.set(s * 0.162, 0.48, 0);

    const shoe = addMesh(att, new THREE.BoxGeometry(0.090, 0.068, 0.22), shoeMat, `Attendant_Shoe_${s > 0 ? 'L' : 'R'}`);
    shoe.position.set(s * 0.10, 0.034, 0.045);
  }

  // Long ceremonial tunic coat + skirt
  const skirt = addMesh(att, new THREE.CylinderGeometry(0.155, 0.205, 0.44, 16), uniform, 'Attendant_CoatSkirt');
  skirt.scale.set(1.06, 1.0, 0.76);
  skirt.position.set(0, 0.78, 0);

  const torso = addMesh(att, new THREE.CylinderGeometry(0.172, 0.150, 0.46, 16), uniform, 'Attendant_Torso');
  torso.scale.set(1.08, 1.0, 0.72);
  torso.position.set(0, 1.21, 0);

  // Gold button row + high collar
  for (let i = 0; i < 5; i++) {
    const btn = addMesh(att, new THREE.SphereGeometry(0.009, 8, 6), gold, `Attendant_Button_${i}`);
    btn.position.set(0, 1.06 + i * 0.075, 0.125);
  }

  const collar = addMesh(att, new THREE.CylinderGeometry(0.062, 0.068, 0.045, 14), shirt, 'Attendant_Collar');
  collar.position.set(0, 1.46, 0.01);

  // Crimson ceremonial sash across waist/hip with hanging tails
  const waistSash = addMesh(att, new THREE.CylinderGeometry(0.160, 0.162, 0.075, 18), crimson, 'Attendant_WaistSash');
  waistSash.scale.set(1.08, 1.0, 0.75);
  waistSash.position.set(0, 1.01, 0);

  const sashTail = addMesh(att, new THREE.BoxGeometry(0.075, 0.36, 0.028), crimson, 'Attendant_SashTail');
  sashTail.position.set(0.165, 0.84, 0.02);
  sashTail.rotation.z = 0.08;

  // Arms at sides
  for (const s of [-1, 1]) {
    const sh = new THREE.Vector3(s * 0.20, 1.39, 0);
    const el = new THREE.Vector3(s * 0.23, 1.12, -0.02);
    const wr = new THREE.Vector3(s * 0.21, 0.85, 0.03);
    addTaperedSegment(att, sh, el, 0.055, 0.044, uniform, `Attendant_UpperArm_${s}`);
    addTaperedSegment(att, el, wr, 0.044, 0.034, uniform, `Attendant_Forearm_${s}`);
    const hand = addMesh(att, new THREE.SphereGeometry(0.036, 10, 8), skinMat, `Attendant_Hand_${s}`);
    hand.scale.set(0.75, 1.25, 0.65);
    hand.position.copy(wr);
  }

  // Head
  const head = buildHead(mats, {
    skinKey: 'skinA',
    hairKey: 'hairDark',
    headTurnY: -0.15,
    namePrefix: 'Attendant',
  });
  head.position.set(0, 1.46, 0.01);
  att.add(head);

  return att;
}

/**
 * Rear-right guest in sparkling wine-coloured sequinned evening gown at (+2.05, 0, -2.55).
 * Grounded cleanly at y = 0.
 */
function buildWineSequinGuest(mats) {
  const guest = new THREE.Group();
  guest.name = 'Guest_WineSequinGown';
  guest.position.set(2.05, 0, -2.55);
  guest.rotation.y = -0.55;

  const gown = getMat(mats, 'guestWineSequin', '#6e1d2c', 0.36, 0.34);
  const skin = getMat(mats, 'skinGuest', '#bd927b', 0.78);
  const shoeMat = getMat(mats, 'leatherShoeBlack', '#101216', 0.29, 0.16);
  const gold = getMat(mats, 'goldBright', '#f2d278', 0.24, 0.82);

  // Shoes grounded at y = 0
  for (const s of [-1, 1]) {
    const shoe = addMesh(guest, new THREE.BoxGeometry(0.072, 0.048, 0.17), shoeMat, `WineGuest_Shoe_${s}`);
    shoe.position.set(s * 0.075, 0.024, 0.03);
  }

  // Floor-length flared sequinned skirt (y = 0.035 to 0.96)
  const skirt = addMesh(guest, new THREE.CylinderGeometry(0.135, 0.235, 0.925, 22), gown, 'WineGuest_GownSkirt');
  skirt.scale.set(1.04, 1.0, 0.88);
  skirt.position.set(0, 0.497, 0);

  // Fitted bodice (y = 0.95 to 1.38)
  const bodice = addMesh(guest, new THREE.CylinderGeometry(0.148, 0.132, 0.43, 18), gown, 'WineGuest_Bodice');
  bodice.scale.set(1.06, 1.0, 0.74);
  bodice.position.set(0, 1.165, 0);

  // Waistband accent
  const belt = addMesh(guest, new THREE.CylinderGeometry(0.136, 0.136, 0.035, 18), gold, 'WineGuest_WaistAccent');
  belt.scale.set(1.06, 1.0, 0.76);
  belt.position.set(0, 0.97, 0);

  // Arms in sequinned sleeves
  for (const s of [-1, 1]) {
    const sh = new THREE.Vector3(s * 0.168, 1.34, 0);
    const el = new THREE.Vector3(s * 0.195, 1.09, 0.01);
    const wr = new THREE.Vector3(s * 0.170, 0.86, 0.06);
    addTaperedSegment(guest, sh, el, 0.044, 0.035, gown, `WineGuest_UpperArm_${s}`);
    addTaperedSegment(guest, el, wr, 0.035, 0.026, gown, `WineGuest_Forearm_${s}`);
    const hand = addMesh(guest, new THREE.SphereGeometry(0.030, 8, 8), skin, `WineGuest_Hand_${s}`);
    hand.scale.set(0.72, 1.25, 0.62);
    hand.position.copy(wr);
  }

  // Head with dark updo
  const head = buildHead(mats, {
    skinKey: 'skinGuest',
    hairKey: 'hairDark',
    updo: true,
    headTurnY: -0.10,
    namePrefix: 'WineGuest',
  });
  head.position.set(0, 1.38, 0.005);
  guest.add(head);

  return guest;
}

/**
 * Formal dark-robed background guest grounded cleanly at y = 0.
 */
function buildDarkRobedGuest(mats, {
  name = 'DarkRobedGuest',
  pos = [2.75, 0, -3.15],
  rotY = -0.70,
  skinKey = 'skinGuest',
  hairKey = 'hairDark',
  beard = true,
  heightScale = 1.0,
} = {}) {
  const guest = new THREE.Group();
  guest.name = name;
  guest.position.set(...pos);
  guest.rotation.y = rotY;

  const body = new THREE.Group();
  body.scale.setScalar(heightScale);
  guest.add(body);

  const robe = getMat(mats, 'guestDarkRobe', '#322a2b', 0.90);
  const gold = getMat(mats, 'gildedGold', '#b88a3d', 0.30, 0.72);
  const shoeMat = getMat(mats, 'leatherShoeDarkBrown', '#261a17', 0.32, 0.12);
  const skin = getMat(mats, skinKey, '#bd927b', 0.78);

  for (const s of [-1, 1]) {
    const shoe = addMesh(body, new THREE.BoxGeometry(0.085, 0.060, 0.20), shoeMat, `${name}_Shoe_${s}`);
    shoe.position.set(s * 0.095, 0.030, 0.035);
  }

  // Full-length formal dark robe
  const robeLower = addMesh(body, new THREE.CylinderGeometry(0.175, 0.245, 0.98, 18), robe, `${name}_RobeLower`);
  robeLower.scale.set(1.06, 1.0, 0.85);
  robeLower.position.set(0, 0.52, 0);

  const robeUpper = addMesh(body, new THREE.CylinderGeometry(0.175, 0.170, 0.45, 16), robe, `${name}_RobeUpper`);
  robeUpper.scale.set(1.08, 1.0, 0.76);
  robeUpper.position.set(0, 1.22, 0);

  // Subtle gold collar trim
  const trim = addMesh(body, new THREE.TorusGeometry(0.072, 0.010, 8, 16), gold, `${name}_CollarTrim`);
  trim.rotation.x = Math.PI / 2;
  trim.position.set(0, 1.44, 0.01);

  for (const s of [-1, 1]) {
    const sh = new THREE.Vector3(s * 0.20, 1.39, 0);
    const el = new THREE.Vector3(s * 0.22, 1.13, 0.02);
    const wr = new THREE.Vector3(s * 0.16, 0.92, 0.12);
    addTaperedSegment(body, sh, el, 0.060, 0.052, robe, `${name}_UpperArm_${s}`);
    addTaperedSegment(body, el, wr, 0.052, 0.044, robe, `${name}_Forearm_${s}`);
    const hand = addMesh(body, new THREE.SphereGeometry(0.034, 8, 8), skin, `${name}_Hand_${s}`);
    hand.position.copy(wr);
  }

  const head = buildHead(mats, {
    skinKey,
    hairKey,
    beard,
    namePrefix: name,
  });
  head.position.set(0, 1.44, 0.01);
  body.add(head);

  return guest;
}

/**
 * Builds the complete palace props group: chandeliers, wall sconces,
 * 3-piece seated orchestra, music stand with open white sheet music,
 * ceremonial attendant, and background guests.
 */
export function buildPalaceProps(mats) {
  const props = new THREE.Group();
  props.name = 'PalaceProps';

  // 1. Hero left chandelier at (-2.55, 2.45, -2.25) with warm PointLight
  props.add(buildChandelier(mats, {
    name: 'Hero_Left_Chandelier',
    pos: [-2.55, 2.45, -2.25],
    scale: 1.0,
    ceilingY: 5.26,
    lightIntensity: 2.2,
    lightDistance: 8.5,
  }));

  // 2. Balancing right hall chandelier
  props.add(buildChandelier(mats, {
    name: 'Hall_Right_Chandelier',
    pos: [2.55, 2.85, -2.25],
    scale: 0.92,
    ceilingY: 5.26,
    lightIntensity: 1.3,
    lightDistance: 7.5,
  }));

  // 3. Gilded wall sconces on left and right walls
  const sconcePlacements = [
    { pos: [-5.30, 2.45, -1.60], rotY: Math.PI / 2 },
    { pos: [-5.30, 2.45, 1.40], rotY: Math.PI / 2 },
    { pos: [5.30, 2.45, -1.60], rotY: -Math.PI / 2 },
    { pos: [5.30, 2.45, 1.40], rotY: -Math.PI / 2 },
  ];
  sconcePlacements.forEach((cfg, idx) => {
    const sconce = buildWallSconce(mats, `Palace_WallSconce_${idx + 1}`);
    sconce.position.set(...cfg.pos);
    sconce.rotation.y = cfg.rotY;
    props.add(sconce);
  });

  // 4. 3-piece seated chamber orchestra in X[-3.4, -2.1], Z[-2.8, -1.9]
  props.add(buildMusician(mats, {
    name: 'Orchestra_Cellist',
    instrument: 'cello',
    skinKey: 'skinGuest',
    hairKey: 'hairDark',
    pos: [-2.95, 0, -2.35],
    rotY: 0.85,
  }));
  props.add(buildMusician(mats, {
    name: 'Orchestra_Violinist_1',
    instrument: 'violin',
    skinKey: 'skinA',
    hairKey: 'hairDark',
    pos: [-2.30, 0, -2.55],
    rotY: 0.48,
  }));
  props.add(buildMusician(mats, {
    name: 'Orchestra_Violinist_2',
    instrument: 'violin',
    skinKey: 'skinGuest',
    hairKey: 'hairGrey',
    pos: [-3.25, 0, -2.05],
    rotY: 1.05,
  }));

  // 5. Prominent dark music stand with open white sheet music at (-1.95, 0, -1.85)
  props.add(buildMusicStand(mats));

  // 6. Standing ceremonial attendant at (-0.18, 0, -2.35)
  props.add(buildAttendant(mats));

  // 7. Rear-right guest in wine-coloured sequinned evening gown at (+2.05, 0, -2.55)
  props.add(buildWineSequinGuest(mats));

  // 8. Two formal dark-robed guests at (+2.75, 0, -3.15) and (-1.55, 0, -3.30)
  props.add(buildDarkRobedGuest(mats, {
    name: 'Guest_DarkRobe_Right',
    pos: [2.75, 0, -3.15],
    rotY: -0.70,
    skinKey: 'skinGuest',
    hairKey: 'hairDark',
    beard: true,
    heightScale: 1.0,
  }));
  props.add(buildDarkRobedGuest(mats, {
    name: 'Guest_DarkRobe_Left',
    pos: [-1.55, 0, -3.30],
    rotY: 0.45,
    skinKey: 'skinA',
    hairKey: 'hairGrey',
    beard: false,
    heightScale: 0.97,
  }));

  return props;
}
