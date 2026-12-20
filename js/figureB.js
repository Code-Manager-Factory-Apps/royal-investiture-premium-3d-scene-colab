import * as THREE from 'three';

/**
 * Figure B — Recipient (1.82m upright man in tailored blue three-piece suit)
 * World origin: (+0.36, 0, 0), rotY = -1.43 rad (facing left toward Figure A, slightly angled to camera)
 * Local human convention: faces +Z, +X = anatomical left, -X = anatomical right, soles y = 0.
 * Upper-left chest lapel surface passes through local (0.04854, 1.355, 0.15636) -> world (0.212, 1.355, 0.070).
 */

function matOrFallback(mats, key, fallbackColor, roughness = 0.7, metalness = 0.0) {
  if (mats && mats[key]) return mats[key];
  return new THREE.MeshStandardMaterial({ color: fallbackColor, roughness, metalness });
}

function enableShadows(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

/**
 * Creates a sculpted organic geometry from a sphere by applying a deformation function
 * to every vertex, then recomputing smooth normals.
 */
function makeDeformedSphere(radius, widthSegs, heightSegs, deformFn) {
  const geo = new THREE.SphereGeometry(radius, widthSegs, heightSegs);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    deformFn(v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates an organic elliptical/anatomical tube along a CatmullRomCurve3 with variable radius
 * and optional X/Z flattening, with clean UVs and normals.
 */
function makeTaperedTube(curve, tubularSegs, radialSegs, radiusFn, scaleXZFn = null, capped = false) {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);
    const r = radiusFn(t);
    const sxz = scaleXZFn ? scaleXZFn(t) : [1, 1];

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v) * sxz[0];
      const cos = -Math.cos(v) * sxz[1];

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.x = P.x + r * (cos * N.x + sin * B.x);
      vertex.y = P.y + r * (cos * N.y + sin * B.y);
      vertex.z = P.z + r * (cos * N.z + sin * B.z);

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(j / radialSegs, t);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = (radialSegs + 1) * i + j;
      const b = (radialSegs + 1) * (i + 1) + j;
      const c = (radialSegs + 1) * (i + 1) + (j + 1);
      const d = (radialSegs + 1) * i + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  if (capped) {
    // Start cap (t = 0)
    const startCenter = curve.getPointAt(0);
    const startTan = curve.getTangentAt(0).negate();
    const startCenterIdx = positions.length / 3;
    positions.push(startCenter.x, startCenter.y, startCenter.z);
    normals.push(startTan.x, startTan.y, startTan.z);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(startCenterIdx, j + 1, j);
    }

    // End cap (t = 1)
    const endCenter = curve.getPointAt(1);
    const endTan = curve.getTangentAt(1);
    const endCenterIdx = positions.length / 3;
    positions.push(endCenter.x, endCenter.y, endCenter.z);
    normals.push(endTan.x, endTan.y, endTan.z);
    uvs.push(0.5, 1);
    const lastRingStart = (radialSegs + 1) * tubularSegs;
    for (let j = 0; j < radialSegs; j++) {
      indices.push(endCenterIdx, lastRingStart + j, lastRingStart + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds dark Oxford shoes planted flat at y = 0, plus tailored blue trousers up to y = 0.96.
 */
function buildShoesAndTrousers(root, mats) {
  const shoeMat = matOrFallback(mats, 'leatherShoeDarkBrown', '#2a1a12', 0.38, 0.08);
  const soleMat = matOrFallback(mats, 'buttonDark', '#181412', 0.65, 0.05);
  const suitMat = matOrFallback(mats, 'suitBlue', '#23466b', 0.82, 0.02);

  const legOffsets = [
    { side: 1, x: 0.094, yaw: 0.06 },   // Left leg (+X)
    { side: -1, x: -0.094, yaw: -0.06 } // Right leg (-X)
  ];

  for (const leg of legOffsets) {
    // --- Oxford Shoe (grounded on y = 0) ---
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(leg.x, 0, 0.015);
    shoeGroup.rotation.y = leg.yaw;

    // Sole & Heel
    const heelGeo = new THREE.BoxGeometry(0.072, 0.022, 0.082);
    const heel = enableShadows(new THREE.Mesh(heelGeo, soleMat));
    heel.position.set(0, 0.011, -0.055);
    shoeGroup.add(heel);

    const foreSoleGeo = new THREE.BoxGeometry(0.084, 0.012, 0.165);
    const foreSole = enableShadows(new THREE.Mesh(foreSoleGeo, soleMat));
    foreSole.position.set(0, 0.006, 0.065);
    shoeGroup.add(foreSole);

    // Sculpted Oxford upper
    const upperGeo = makeDeformedSphere(1, 24, 18, (v) => {
      v.x *= 0.044;
      v.y *= 0.042;
      v.z *= 0.135;
      // Flatten bottom to sit on sole
      if (v.y < 0) v.y *= 0.32;
      // Taper toe box
      if (v.z > 0.03) {
        const tz = (v.z - 0.03) / 0.105;
        v.x *= 1.0 - 0.38 * tz * tz;
        v.y *= 1.0 - 0.48 * tz;
      }
      // Raise instep slightly
      if (v.z > -0.04 && v.z < 0.04 && v.y > 0) {
        v.y += 0.012 * (1 - Math.abs(v.z) / 0.04);
      }
      v.y += 0.028;
      v.z += 0.022;
    });
    const upper = enableShadows(new THREE.Mesh(upperGeo, shoeMat));
    shoeGroup.add(upper);

    // Ankle collar & tongue
    const ankleCollarGeo = new THREE.CylinderGeometry(0.043, 0.047, 0.048, 20);
    const ankleCollar = enableShadows(new THREE.Mesh(ankleCollarGeo, shoeMat));
    ankleCollar.position.set(0, 0.068, -0.042);
    shoeGroup.add(ankleCollar);

    // Subtle lace bars
    for (let k = 0; k < 3; k++) {
      const lace = enableShadows(new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.034, 8), soleMat));
      lace.rotation.z = Math.PI / 2;
      lace.position.set(0, 0.066 - k * 0.007, 0.004 + k * 0.014);
      shoeGroup.add(lace);
    }

    root.add(shoeGroup);

    // --- Tailored Blue Trouser Leg ---
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(leg.x, 0.072, -0.018),
      new THREE.Vector3(leg.x * 1.01, 0.30, -0.010),
      new THREE.Vector3(leg.x * 1.02, 0.50, 0.004),
      new THREE.Vector3(leg.x * 1.01, 0.74, 0.002),
      new THREE.Vector3(leg.x * 0.96, 0.94, 0.000)
    ]);

    const legGeo = makeTaperedTube(
      legCurve,
      28,
      24,
      (t) => {
        // Ankle -> calf -> knee -> thigh -> hip
        if (t < 0.25) return 0.064 + 0.018 * (t / 0.25);
        if (t < 0.50) return 0.082 + 0.004 * Math.sin(((t - 0.25) / 0.25) * Math.PI);
        return 0.082 + 0.034 * ((t - 0.50) / 0.50);
      },
      (t) => [0.92, 1.08] // slightly deeper front-to-back for tailored trouser crease
    );
    const legMesh = enableShadows(new THREE.Mesh(legGeo, suitMat));
    root.add(legMesh);
  }

  // Pelvis / trouser seat & crotch bridge (prevents any gap between legs from all angles)
  const pelvisGeo = makeDeformedSphere(1, 24, 18, (v) => {
    v.x *= 0.178;
    v.y *= 0.125;
    v.z *= 0.128;
    if (v.z < 0) v.z *= 1.08; // natural seat fullness
  });
  const pelvis = enableShadows(new THREE.Mesh(pelvisGeo, suitMat));
  pelvis.position.set(0, 0.91, 0.0);
  root.add(pelvis);
}

/**
 * Builds the tailored blue three-piece suit torso, waistcoat, white shirt & collar,
 * patterned blue tie, notched lapels (upper-left aligned to lapelWorld), buttons, pockets & rear vent.
 */
function buildTorsoAndSuit(root, mats) {
  const suitMat = matOrFallback(mats, 'suitBlue', '#23466b', 0.82, 0.02);
  const waistcoatMat = matOrFallback(mats, 'suitWaistcoat', '#203f61', 0.80, 0.02);
  const shirtMat = matOrFallback(mats, 'shirtWhite', '#f4f4f2', 0.68, 0.0);
  const tieMat = matOrFallback(mats, 'tieBluePattern', '#1a3f66', 0.45, 0.06);
  const buttonMat = matOrFallback(mats, 'buttonDark', '#161b22', 0.35, 0.15);

  // --- Main Tailored Jacket Torso (y = 0.90 hem to y = 1.47 shoulders) ---
  // Cross-section sculpted smoothly for chest, waist, hips, and back
  const torsoGeo = new THREE.CylinderGeometry(1, 1, 0.57, 36, 22, false);
  const pos = torsoGeo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // y in CylinderGeometry is [-0.285, +0.285]; map to t in [0, 1] -> world y [0.90, 1.47]
    const t = (v.y + 0.285) / 0.57;
    const wy = 0.90 + t * 0.57;

    // Width (half-width along X)
    let rx = 0.185;
    if (t < 0.32) {
      // Hip hem (y=0.90) tapering to waist (y=1.08)
      rx = 0.192 - 0.018 * (t / 0.32);
    } else if (t < 0.82) {
      // Waist to chest/shoulders
      const u = (t - 0.32) / 0.50;
      rx = 0.174 + 0.036 * Math.sin(u * Math.PI * 0.5);
    } else {
      // Shoulder cap rounding inward toward neck base
      const u = (t - 0.82) / 0.18;
      rx = 0.210 * (1 - 0.58 * u * u);
    }

    // Depth (half-depth along Z)
    let rz = 0.130;
    if (t < 0.32) {
      rz = 0.130 - 0.008 * (t / 0.32);
    } else if (t < 0.78) {
      const u = (t - 0.32) / 0.46;
      rz = 0.122 + 0.022 * Math.sin(u * Math.PI * 0.5);
    } else {
      const u = (t - 0.78) / 0.22;
      rz = 0.144 * (1 - 0.46 * u * u);
    }

    v.x *= rx;
    v.z *= rz;

    // Carve subtle V-opening in front chest so waistcoat, shirt, and tie sit naturally
    if (v.z > 0 && wy > 1.15 && Math.abs(v.x) < 0.085) {
      const openFactor = (wy - 1.15) / 0.32;
      const centerMask = Math.max(0, 1 - Math.abs(v.x) / (0.025 + 0.055 * openFactor));
      v.z -= 0.022 * centerMask * openFactor;
    }

    // Subtle cutaway at bottom front below y = 1.04
    if (v.z > 0.05 && wy < 1.04 && Math.abs(v.x) < 0.065) {
      const cut = (1.04 - wy) / 0.14;
      const mask = 1 - Math.abs(v.x) / 0.065;
      v.z -= 0.014 * cut * mask;
    }

    // Subtle rear vent crease at center back (z < 0, y in [0.90, 1.08])
    if (v.z < -0.05 && wy < 1.08 && Math.abs(v.x) < 0.018) {
      v.z += 0.008 * (1 - Math.abs(v.x) / 0.018);
    }

    pos.setXYZ(i, v.x, wy, v.z);
  }
  torsoGeo.computeVertexNormals();
  const torso = enableShadows(new THREE.Mesh(torsoGeo, suitMat));
  root.add(torso);

  // --- Rear Vent Flap Overlap (clean tailored back detail at y = 0.90..1.07) ---
  const ventFlap = enableShadows(new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.165, 0.008), suitMat));
  ventFlap.position.set(0.008, 0.985, -0.128);
  ventFlap.rotation.y = 0.06;
  root.add(ventFlap);

  // --- Buttoned Waistcoat (visible in jacket V-opening, y = 1.06..1.45) ---
  const vestGeo = makeDeformedSphere(1, 24, 18, (v) => {
    v.x *= 0.115;
    v.y *= 0.185;
    v.z *= 0.095;
    if (v.z < 0) v.z *= 0.4;
    // V-neck carve at top
    if (v.y > 0.06 && Math.abs(v.x) < 0.052) {
      const u = (v.y - 0.06) / 0.125;
      const m = Math.max(0, 1 - Math.abs(v.x) / (0.012 + 0.042 * u));
      v.z -= 0.018 * m * u;
    }
  });
  const vest = enableShadows(new THREE.Mesh(vestGeo, waistcoatMat));
  vest.position.set(0, 1.245, 0.056);
  root.add(vest);

  // Waistcoat buttons (4 small dark buttons)
  for (let i = 0; i < 4; i++) {
    const wb = enableShadows(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12), buttonMat));
    wb.rotation.x = Math.PI / 2;
    wb.position.set(0, 1.275 - i * 0.042, 0.149 - i * 0.003);
    root.add(wb);
  }

  // --- Pale Shirt Front & Structured Collar ---
  const shirtFrontGeo = makeDeformedSphere(1, 18, 14, (v) => {
    v.x *= 0.068;
    v.y *= 0.115;
    v.z *= 0.055;
  });
  const shirtFront = enableShadows(new THREE.Mesh(shirtFrontGeo, shirtMat));
  shirtFront.position.set(0, 1.385, 0.088);
  root.add(shirtFront);

  // Folded dress shirt collar around neck
  const collarRing = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.072, 0.048, 28, 1, false), shirtMat)
  );
  collarRing.position.set(0, 1.495, 0.006);
  root.add(collarRing);

  // Left & Right shirt collar points
  for (const side of [1, -1]) {
    const pt = enableShadows(new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.038, 0.010), shirtMat));
    pt.position.set(side * 0.034, 1.482, 0.066);
    pt.rotation.y = side * -0.45;
    pt.rotation.z = side * 0.36;
    pt.rotation.x = -0.18;
    root.add(pt);
  }

  // --- Knotted Blue Patterned Silk Tie ---
  const knotGeo = makeDeformedSphere(1, 16, 12, (v) => {
    v.x *= 0.019;
    v.y *= 0.020;
    v.z *= 0.015;
    if (v.y < 0) v.x *= 0.72;
  });
  const tieKnot = enableShadows(new THREE.Mesh(knotGeo, tieMat));
  tieKnot.position.set(0, 1.472, 0.080);
  root.add(tieKnot);

  const tieCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.462, 0.084),
    new THREE.Vector3(0, 1.405, 0.124),
    new THREE.Vector3(0, 1.335, 0.140),
    new THREE.Vector3(0, 1.285, 0.143)
  ]);
  const tieBladeGeo = makeTaperedTube(
    tieCurve,
    14,
    10,
    (t) => 0.014 + 0.011 * t,
    () => [1.35, 0.35]
  );
  const tieBlade = enableShadows(new THREE.Mesh(tieBladeGeo, tieMat));
  root.add(tieBlade);

  // --- Notched Lapels (Left +X and Right -X) ---
  // Left lapel (+X) is engineered so its upper-left outer surface sits EXACTLY at
  // local (0.04854, 1.355, 0.15636) -> world (0.212, 1.355, 0.070).
  for (const side of [1, -1]) {
    const lapelShape = new THREE.Shape();
    lapelShape.moveTo(0.0, 0.0);
    lapelShape.lineTo(0.046, 0.08);
    lapelShape.lineTo(0.038, 0.175);
    lapelShape.lineTo(0.056, 0.195); // notch lower peak
    lapelShape.lineTo(0.040, 0.210); // notch cutout
    lapelShape.lineTo(0.058, 0.232); // upper collar notch
    lapelShape.lineTo(0.032, 0.305); // top collar wrap
    lapelShape.lineTo(0.004, 0.295);
    lapelShape.lineTo(0.002, 0.14);
    lapelShape.closePath();

    const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2
    });
    // Normalize UVs for woven texture
    const uvAttr = lapelGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(i, uvAttr.getX(i) * 3.0, uvAttr.getY(i) * 3.0);
    }

    const lapel = enableShadows(new THREE.Mesh(lapelGeo, suitMat));
    if (side === 1) {
      // Position upper-left lapel so at y = 1.355, x ~ 0.04854, outer front face is z = 0.15636
      lapel.position.set(0.012, 1.165, 0.140);
      lapel.rotation.y = 0.22;
      lapel.rotation.x = -0.05;
    } else {
      lapel.scale.x = -1;
      lapel.position.set(-0.012, 1.165, 0.140);
      lapel.rotation.y = -0.22;
      lapel.rotation.x = -0.05;
    }
    root.add(lapel);
  }

  // Exact lapel surface pad on the upper-left chest at local (0.04854, 1.355, 0.15636)
  // ensuring the lapel face is flush at world (0.212, 1.355, 0.070) behind PIN_ANCHOR
  const lapelPinAnchorPad = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.042, 0.008), suitMat)
  );
  lapelPinAnchorPad.position.set(0.04854, 1.355, 0.15236);
  lapelPinAnchorPad.rotation.y = 0.14;
  root.add(lapelPinAnchorPad);

  // --- Jacket Collar Wrap around back of neck ---
  const jacketCollarGeo = new THREE.TorusGeometry(0.076, 0.016, 10, 24, Math.PI * 1.25);
  const jacketCollar = enableShadows(new THREE.Mesh(jacketCollarGeo, suitMat));
  jacketCollar.position.set(0, 1.468, 0.002);
  jacketCollar.rotation.x = Math.PI / 2 + 0.18;
  jacketCollar.rotation.z = Math.PI * 0.875;
  root.add(jacketCollar);

  // --- Jacket Front Buttons (2 buttons) ---
  for (let i = 0; i < 2; i++) {
    const jb = enableShadows(new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.005, 16), buttonMat));
    jb.rotation.x = Math.PI / 2;
    jb.position.set(0, 1.148 - i * 0.105, 0.132 - i * 0.004);
    root.add(jb);
  }

  // --- Hip Flap Pockets (left & right) + Left Breast Welt Pocket ---
  for (const side of [1, -1]) {
    const flap = enableShadows(new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.028, 0.010), suitMat));
    flap.position.set(side * 0.125, 1.005, 0.088);
    flap.rotation.y = side * 0.68;
    flap.rotation.z = side * -0.04;
    root.add(flap);
  }

  const breastWelt = enableShadows(new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.016, 0.008), suitMat));
  breastWelt.position.set(0.108, 1.295, 0.118);
  breastWelt.rotation.y = 0.52;
  breastWelt.rotation.z = 0.10;
  root.add(breastWelt);
}

/**
 * Builds relaxed arms with tailored blue sleeves, 4 sleeve buttons, white cuffs,
 * and anatomical 5-fingered hands at y = 0.84.
 */
function buildArmsAndHands(root, mats) {
  const suitMat = matOrFallback(mats, 'suitBlue', '#23466b', 0.82, 0.02);
  const shirtMat = matOrFallback(mats, 'shirtWhite', '#f4f4f2', 0.68, 0.0);
  const buttonMat = matOrFallback(mats, 'buttonDark', '#161b22', 0.35, 0.15);
  const skinMat = matOrFallback(mats, 'skinB', '#b88868', 0.55, 0.0);

  for (const side of [1, -1]) {
    // Shoulder cap for seamless transition from torso
    const shoulderCap = enableShadows(new THREE.Mesh(new THREE.SphereGeometry(0.066, 18, 14), suitMat));
    shoulderCap.scale.set(0.95, 1.05, 0.95);
    shoulderCap.position.set(side * 0.195, 1.415, 0.004);
    root.add(shoulderCap);

    // Sleeve path: shoulder -> relaxed elbow -> wrist at y = 0.905
    const sleeveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.205, 1.415, 0.004),
      new THREE.Vector3(side * 0.228, 1.290, -0.008),
      new THREE.Vector3(side * 0.236, 1.165, -0.014),
      new THREE.Vector3(side * 0.232, 1.035, 0.004),
      new THREE.Vector3(side * 0.224, 0.905, 0.024)
    ]);

    const sleeveGeo = makeTaperedTube(
      sleeveCurve,
      24,
      20,
      (t) => 0.068 - 0.018 * t,
      () => [0.95, 1.05]
    );
    const sleeve = enableShadows(new THREE.Mesh(sleeveGeo, suitMat));
    root.add(sleeve);

    // 4 small sleeve buttons along outer-rear wrist
    for (let b = 0; b < 4; b++) {
      const sb = enableShadows(new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.004, 12), buttonMat));
      sb.rotation.z = Math.PI / 2;
      sb.position.set(side * 0.270, 0.922 + b * 0.015, 0.010 - b * 0.002);
      root.add(sb);
    }

    // White shirt cuff peeking below sleeve (y ~ 0.892)
    const cuffGeo = new THREE.CylinderGeometry(0.041, 0.043, 0.026, 20);
    const cuff = enableShadows(new THREE.Mesh(cuffGeo, shirtMat));
    cuff.position.set(side * 0.222, 0.894, 0.026);
    cuff.rotation.x = 0.14;
    cuff.rotation.z = side * -0.06;
    root.add(cuff);

    // --- Anatomical 5-Fingered Hand centered at y = 0.84 ---
    const handGroup = new THREE.Group();
    handGroup.position.set(side * 0.218, 0.840, 0.032);
    handGroup.rotation.x = 0.10;
    handGroup.rotation.z = side * -0.08;

    // Wrist & Palm
    const palmGeo = makeDeformedSphere(1, 18, 14, (v) => {
      v.x *= 0.016;
      v.y *= 0.042;
      v.z *= 0.036;
    });
    const palm = enableShadows(new THREE.Mesh(palmGeo, skinMat));
    handGroup.add(palm);

    // Thumb (anterior-medial) with capped tube and rounded fingertip dome
    const thumbTipPos = new THREE.Vector3(side * -0.016, -0.022, 0.040);
    const thumbCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * -0.006, 0.022, 0.026),
      new THREE.Vector3(side * -0.014, 0.002, 0.042),
      thumbTipPos
    ]);
    const thumb = enableShadows(
      new THREE.Mesh(makeTaperedTube(thumbCurve, 10, 10, (t) => 0.009 - 0.0025 * t, null, true), skinMat)
    );
    handGroup.add(thumb);
    const thumbTip = enableShadows(new THREE.Mesh(new THREE.SphereGeometry(0.0066, 12, 10), skinMat));
    thumbTip.position.copy(thumbTipPos);
    handGroup.add(thumbTip);

    // 4 Fingers (index, middle, ring, pinky) in natural relaxed curl with rounded fingertips
    const fingerSpecs = [
      { zOff: 0.024, len: 0.064, r: 0.0082 },
      { zOff: 0.008, len: 0.070, r: 0.0084 },
      { zOff: -0.009, len: 0.065, r: 0.0078 },
      { zOff: -0.025, len: 0.052, r: 0.0070 }
    ];

    for (const f of fingerSpecs) {
      const fTipPos = new THREE.Vector3(side * -0.014, -0.034 - f.len * 0.92, f.zOff + 0.004);
      const fCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.034, f.zOff),
        new THREE.Vector3(side * -0.004, -0.034 - f.len * 0.48, f.zOff + 0.002),
        fTipPos
      ]);
      const fMesh = enableShadows(
        new THREE.Mesh(makeTaperedTube(fCurve, 10, 10, (t) => f.r * (1 - 0.28 * t), null, true), skinMat)
      );
      handGroup.add(fMesh);
      const tipCap = enableShadows(new THREE.Mesh(new THREE.SphereGeometry(f.r * 0.73, 12, 10), skinMat));
      tipCap.position.copy(fTipPos);
      handGroup.add(tipCap);
    }

    root.add(handGroup);
  }
}

/**
 * Builds neck, sculpted head & face, ears, eyes (y=1.66), nose, lips,
 * full organic dark beard & mustache, swept-back wavy dark hair (clean 360°),
 * and thin metallic wire-frame eyeglasses with translucent lenses.
 */
function buildHeadAndFeatures(root, mats) {
  const skinMat = matOrFallback(mats, 'skinB', '#b88868', 0.54, 0.0);
  const hairMat = matOrFallback(mats, 'hairDark', '#1b1716', 0.78, 0.03);
  const eyeWhiteMat = matOrFallback(mats, 'eyeWhite', '#f5f3ef', 0.25, 0.0);
  const irisMat = matOrFallback(mats, 'irisDarkBrown', '#2d1c14', 0.22, 0.0);
  const pupilMat = matOrFallback(mats, 'buttonDark', '#0d0b0a', 0.15, 0.0);
  const lipMat = matOrFallback(mats, 'lipB', '#8c5a4c', 0.52, 0.0);
  const frameMat = matOrFallback(mats, 'glassesFrame', '#7d848c', 0.25, 0.85);
  const lensMat = matOrFallback(mats, 'glassesLens', '#dbe8f0', 0.08, 0.05);

  const headGroup = new THREE.Group();
  // Eyes sit at y = 1.66; head center at y = 1.665
  headGroup.position.set(0, 1.665, 0.014);
  root.add(headGroup);

  // --- Neck (connects torso y=1.46 to head y=1.58) ---
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.46, 0.002),
    new THREE.Vector3(0, 1.52, 0.008),
    new THREE.Vector3(0, 1.58, 0.012)
  ]);
  const neck = enableShadows(
    new THREE.Mesh(makeTaperedTube(neckCurve, 10, 20, (t) => 0.059 - 0.005 * t, () => [0.96, 1.04]), skinMat)
  );
  root.add(neck);

  // --- Sculpted Cranium & Face ---
  const headGeo = makeDeformedSphere(1, 36, 28, (v) => {
    v.x *= 0.078;
    v.y *= 0.112;
    v.z *= 0.098;

    // Slight taper toward lower jaw/chin
    if (v.y < -0.015) {
      const jy = (-0.015 - v.y) / 0.097;
      v.x *= 1 - 0.28 * jy * jy;
      if (v.z > 0) v.z *= 1 - 0.12 * jy;
    }

    // Cranial fullness at back/top
    if (v.z < -0.01 && v.y > -0.02) {
      v.z *= 1.06;
    }

    // Subtle eye socket depression around y = -0.005 (world 1.66), x = ±0.031, z > 0.06
    if (v.z > 0.055 && Math.abs(v.y + 0.005) < 0.022 && Math.abs(Math.abs(v.x) - 0.030) < 0.022) {
      const dy = (v.y + 0.005) / 0.022;
      const dx = (Math.abs(v.x) - 0.030) / 0.022;
      const m = Math.max(0, 1 - (dx * dx + dy * dy));
      v.z -= 0.008 * m;
    }

    // Brow ridge fullness at y ~ +0.018 (world 1.683)
    if (v.z > 0.06 && Math.abs(v.y - 0.018) < 0.014 && Math.abs(v.x) < 0.048) {
      const m = 1 - Math.abs(v.y - 0.018) / 0.014;
      v.z += 0.005 * m;
    }

    // Cheekbone prominence at y ~ -0.026, x = ±0.044
    if (v.z > 0.045 && Math.abs(v.y + 0.026) < 0.018 && Math.abs(Math.abs(v.x) - 0.042) < 0.020) {
      v.z += 0.004;
    }
  });
  const headMesh = enableShadows(new THREE.Mesh(headGeo, skinMat));
  headGroup.add(headMesh);

  // --- Sculpted Nose (bridge, tip, nostrils) ---
  const noseGeo = makeDeformedSphere(1, 18, 14, (v) => {
    v.x *= 0.014;
    v.y *= 0.024;
    v.z *= 0.018;
    if (v.y < 0) {
      const ny = -v.y / 0.024;
      v.x *= 1 + 0.35 * ny;
      v.z += 0.005 * ny;
    }
  });
  const nose = enableShadows(new THREE.Mesh(noseGeo, skinMat));
  nose.position.set(0, -0.016, 0.097);
  nose.rotation.x = -0.22;
  headGroup.add(nose);

  // --- Eyes at world y = 1.66 (local y = -0.005) ---
  for (const side of [1, -1]) {
    const ex = side * 0.030;
    const ey = -0.005;
    const ez = 0.082;

    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 16, 12), eyeWhiteMat);
    eyeball.position.set(ex, ey, ez);
    headGroup.add(eyeball);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 14, 10), irisMat);
    iris.scale.z = 0.45;
    iris.position.set(ex, ey, ez + 0.0095);
    headGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0030, 10, 8), pupilMat);
    pupil.scale.z = 0.4;
    pupil.position.set(ex, ey, ez + 0.0112);
    headGroup.add(pupil);

    // Upper eyelid fold
    const lid = enableShadows(
      new THREE.Mesh(new THREE.TorusGeometry(0.0112, 0.0026, 8, 14, Math.PI), skinMat)
    );
    lid.position.set(ex, ey + 0.001, ez + 0.002);
    lid.rotation.x = -0.15;
    headGroup.add(lid);

    // Eyebrow
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.014, 0.012, 0.091),
      new THREE.Vector3(side * 0.031, 0.016, 0.090),
      new THREE.Vector3(side * 0.048, 0.012, 0.081)
    ]);
    const brow = enableShadows(
      new THREE.Mesh(makeTaperedTube(browCurve, 8, 6, (t) => 0.0035 - 0.0012 * t), hairMat)
    );
    headGroup.add(brow);
  }

  // --- Lips (partially framed by mustache & beard) ---
  const upperLip = enableShadows(new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10), lipMat));
  upperLip.scale.set(1.25, 0.35, 0.55);
  upperLip.position.set(0, -0.047, 0.088);
  headGroup.add(upperLip);

  const lowerLip = enableShadows(new THREE.Mesh(new THREE.SphereGeometry(0.015, 14, 10), lipMat));
  lowerLip.scale.set(1.15, 0.40, 0.55);
  lowerLip.position.set(0, -0.056, 0.086);
  headGroup.add(lowerLip);

  // --- Ears (left & right, sculpted helix & lobe) ---
  for (const side of [1, -1]) {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.077, -0.008, -0.010);
    earGroup.rotation.y = side * 0.22;

    const outerEar = enableShadows(new THREE.Mesh(new THREE.SphereGeometry(0.018, 14, 12), skinMat));
    outerEar.scale.set(0.38, 1.35, 0.78);
    earGroup.add(outerEar);

    const earRim = enableShadows(
      new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0035, 8, 14, Math.PI * 1.4), skinMat)
    );
    earRim.scale.set(0.75, 1.28, 0.65);
    earRim.rotation.y = side * Math.PI / 2;
    earRim.rotation.z = -0.3;
    earGroup.add(earRim);

    headGroup.add(earGroup);
  }

  // --- Full Organic Dark Beard & Mustache ---
  const beardBaseGeo = makeDeformedSphere(1, 30, 22, (v) => {
    v.x *= 0.073;
    v.y *= 0.068;
    v.z *= 0.078;
    // Full rounded chin & jaw beard
    if (v.y < 0) {
      v.z += 0.008 * (-v.y / 0.068);
      v.x *= 0.88 + 0.12 * (1 + v.y / 0.068);
    }
    // Carve mouth opening so lips remain readable
    if (v.z > 0.045 && v.y > 0.008 && Math.abs(v.x) < 0.025) {
      v.z -= 0.014 * (1 - Math.abs(v.x) / 0.025);
    }
  });
  const beardBase = enableShadows(new THREE.Mesh(beardBaseGeo, hairMat));
  beardBase.position.set(0, -0.064, 0.026);
  headGroup.add(beardBase);

  // Beard cheek/sideburn connectors (linking beard up to temples in front of ears)
  for (const side of [1, -1]) {
    const cheekBeardCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.068, 0.005, 0.014),
      new THREE.Vector3(side * 0.066, -0.036, 0.034),
      new THREE.Vector3(side * 0.044, -0.076, 0.066),
      new THREE.Vector3(side * 0.012, -0.098, 0.078)
    ]);
    const cheekBeard = enableShadows(
      new THREE.Mesh(makeTaperedTube(cheekBeardCurve, 14, 10, (t) => 0.018 + 0.007 * Math.sin(t * Math.PI)), hairMat)
    );
    headGroup.add(cheekBeard);
  }

  // Mustache
  for (const side of [1, -1]) {
    const stacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.038, 0.095),
      new THREE.Vector3(side * 0.018, -0.041, 0.091),
      new THREE.Vector3(side * 0.034, -0.052, 0.079)
    ]);
    const stache = enableShadows(
      new THREE.Mesh(makeTaperedTube(stacheCurve, 10, 8, (t) => 0.0075 - 0.002 * t), hairMat)
    );
    headGroup.add(stache);
  }

  // --- Dark Swept-Back Wavy Hair (clean 360° crown, sides, and nape) ---
  const hairCapGeo = makeDeformedSphere(1, 32, 24, (v) => {
    v.x *= 0.084;
    v.y *= 0.092;
    v.z *= 0.106;
    // Cut away lower front face so forehead/face are exposed
    if (v.z > 0.015 && v.y < 0.032) {
      v.z = Math.min(v.z, 0.015);
    }
    // Swept-back wavy height on top (reaches ~1.82m world)
    if (v.y > 0.02) {
      v.y += 0.016 * Math.sin((v.z + 0.1) * 18) * 0.25 + 0.012;
    }
    // Clean nape taper at back
    if (v.z < -0.03 && v.y < -0.02) {
      v.z *= 0.92;
    }
  });
  const hairCap = enableShadows(new THREE.Mesh(hairCapGeo, hairMat));
  hairCap.position.set(0, 0.044, -0.006);
  headGroup.add(hairCap);

  // Sculpted swept-back wavy hair locks across crown & sides for rich 360° silhouette
  const waveOffsets = [0, -0.024, 0.024, -0.046, 0.046, -0.064, 0.064];
  for (let i = 0; i < waveOffsets.length; i++) {
    const wx = waveOffsets[i];
    const sideFade = 1 - Math.abs(wx) / 0.095;
    const waveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(wx * 0.85, 0.082 * sideFade + 0.015, 0.065 * sideFade),
      new THREE.Vector3(wx * 0.95, 0.112 * sideFade + 0.020, 0.015),
      new THREE.Vector3(wx * 0.98, 0.096 * sideFade + 0.012, -0.055),
      new THREE.Vector3(wx * 0.88, 0.025 * sideFade - 0.025, -0.098 * sideFade - 0.02)
    ]);
    const waveLock = enableShadows(
      new THREE.Mesh(
        makeTaperedTube(waveCurve, 14, 8, (t) => (0.017 + 0.006 * Math.sin(t * Math.PI)) * (0.75 + 0.25 * sideFade)),
        hairMat
      )
    );
    headGroup.add(waveLock);
  }

  // Side hair above ears & nape fullness
  const napeMesh = enableShadows(
    new THREE.Mesh(
      makeDeformedSphere(1, 20, 14, (v) => {
        v.x *= 0.066;
        v.y *= 0.046;
        v.z *= 0.032;
      }),
      hairMat
    )
  );
  napeMesh.position.set(0, -0.042, -0.054);
  headGroup.add(napeMesh);

  // --- Thin Metallic Wire-Frame Eyeglasses with Translucent Lenses (world y = 1.66) ---
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, -0.005, 0.104); // world y = 1.66
  headGroup.add(glassesGroup);

  // Nose bridge
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.010, 0.002, 0.001),
    new THREE.Vector3(0, 0.004, 0.003),
    new THREE.Vector3(0.010, 0.002, 0.001)
  ]);
  const bridge = enableShadows(
    new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 8, 0.0012, 6, false), frameMat),
    false,
    false
  );
  glassesGroup.add(bridge);

  for (const side of [1, -1]) {
    const lx = side * 0.031;

    // Sleek rectangular-oval wire rim
    const rimShape = new THREE.Shape();
    const rw = 0.021;
    const rh = 0.013;
    rimShape.moveTo(-rw + 0.004, rh);
    rimShape.lineTo(rw - 0.004, rh);
    rimShape.quadraticCurveTo(rw, rh, rw, rh - 0.004);
    rimShape.lineTo(rw, -rh + 0.005);
    rimShape.quadraticCurveTo(rw, -rh, rw - 0.006, -rh);
    rimShape.lineTo(-rw + 0.006, -rh);
    rimShape.quadraticCurveTo(-rw, -rh, -rw, -rh + 0.005);
    rimShape.lineTo(-rw, rh - 0.004);
    rimShape.quadraticCurveTo(-rw, rh, -rw + 0.004, rh);

    const rimPts = rimShape.getPoints(24).map((p) => new THREE.Vector3(lx + p.x, p.y, 0));
    const rimCurve = new THREE.CatmullRomCurve3(rimPts, true);
    const rimMesh = new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 32, 0.0012, 6, true), frameMat);
    glassesGroup.add(rimMesh);

    // Translucent lens (do not cast shadow on eyes)
    const lensGeo = new THREE.ShapeGeometry(rimShape, 12);
    const lensMesh = new THREE.Mesh(lensGeo, lensMat);
    lensMesh.position.set(lx, 0, -0.0005);
    lensMesh.castShadow = false;
    lensMesh.receiveShadow = false;
    glassesGroup.add(lensMesh);

    // Temple arm curving back over the ear
    const templeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(lx + side * 0.021, 0.004, 0.0),
      new THREE.Vector3(side * 0.072, 0.005, -0.032),
      new THREE.Vector3(side * 0.078, 0.007, -0.104),
      new THREE.Vector3(side * 0.076, -0.012, -0.128)
    ]);
    const temple = new THREE.Mesh(new THREE.TubeGeometry(templeCurve, 16, 0.0012, 6, false), frameMat);
    glassesGroup.add(temple);
  }
}

/**
 * Builds and returns Figure B (bearded recipient in blue three-piece suit),
 * world-positioned at (+0.36, 0, 0) with rotY = -1.43 rad.
 */
export function buildFigureB(mats) {
  const group = new THREE.Group();
  group.name = 'FigureB_Recipient';

  buildShoesAndTrousers(group, mats);
  buildTorsoAndSuit(group, mats);
  buildArmsAndHands(group, mats);
  buildHeadAndFeatures(group, mats);

  group.position.set(0.36, 0, 0);
  group.rotation.y = -1.43;

  return group;
}
