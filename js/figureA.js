import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function material(mats, key, fallback) {
  return mats?.[key] || new THREE.MeshStandardMaterial({ color: fallback, roughness: 0.72 });
}

function mesh(parent, geometry, mat, name) {
  const obj = new THREE.Mesh(geometry, mat);
  if (name) obj.name = name;
  obj.castShadow = true;
  obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}

function ellipsoid(parent, mat, pos, scale, name, segments = 28) {
  const m = mesh(parent, new THREE.SphereGeometry(1, segments, Math.max(16, segments >> 1)), mat, name);
  m.position.set(...pos);
  m.scale.set(...scale);
  return m;
}

function link(parent, a, b, rA, rB, mat, name, radial = 16) {
  const start = V(...a), end = V(...b), delta = end.clone().sub(start);
  const geo = new THREE.CylinderGeometry(rB, rA, delta.length(), radial, 1, false);
  const obj = mesh(parent, geo, mat, name);
  obj.position.copy(start.add(end).multiplyScalar(0.5));
  obj.quaternion.setFromUnitVectors(V(0, 1, 0), delta.normalize());
  ellipsoid(parent, mat, a, [rA, rA, rA], `${name}_jointA`, radial + 4);
  ellipsoid(parent, mat, b, [rB, rB, rB], `${name}_jointB`, radial + 4);
  return obj;
}

function tube(parent, points, radius, mat, name, tubular = 64, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => V(...p)), false, 'centripetal');
  const obj = mesh(parent, new THREE.TubeGeometry(curve, tubular, radius, radial, false), mat, name);
  return obj;
}

function lathe(parent, profile, mat, name, segments = 48) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  return mesh(parent, new THREE.LatheGeometry(pts, segments), mat, name);
}

function roundedBox(parent, size, pos, mat, radius = 0.025, name = '') {
  const shape = new THREE.Shape();
  const w = size[0], h = size[1], r = Math.min(radius, w / 2, h / 2);
  shape.moveTo(-w / 2 + r, -h / 2); shape.lineTo(w / 2 - r, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r); shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shape.lineTo(-w / 2 + r, h / 2); shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r); shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: size[2], bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: radius * 0.35, bevelThickness: radius * 0.35, curveSegments: 8 });
  const obj = mesh(parent, geo, mat, name);
  obj.position.set(pos[0], pos[1], pos[2] - size[2] / 2);
  return obj;
}

function makeShoesAndLegs(root, mats) {
  const trouser = material(mats, 'navyUniform', '#101824');
  const seam = material(mats, 'navyVelvet', '#1b2634');
  const shoe = material(mats, 'leatherShoeBlack', '#111318');
  const sole = material(mats, 'leatherShoeDarkBrown', '#30251f');
  for (const x of [-0.088, 0.088]) {
    // Closed full-length trousers, softly shaped through the knee and calf, tucked cleanly under the tunic skirt.
    ellipsoid(root, trouser, [x, 0.285, -0.012], [0.068, 0.295, 0.082], `A_trouser_leg_${x}`);
    link(root, [x, 0.56, -0.012], [x, 0.30, -0.012], 0.064, 0.056, trouser, `A_trouser_shaft_${x}`, 20);
    ellipsoid(root, trouser, [x, 0.53, -0.010], [0.060, 0.085, 0.068], `A_knee_${x}`);
    tube(root, [[x - 0.014, 0.51, 0.058], [x - 0.012, 0.36, 0.068], [x - 0.012, 0.15, 0.058]], 0.004, seam, `A_trouser_press_${x}`, 28, 5);
    // Leather shoes sit wholly on the floor (y = 0), with welt, vamp and heel.
    ellipsoid(root, sole, [x, 0.014, 0.048], [0.078, 0.014, 0.155], `A_shoe_sole_${x}`);
    ellipsoid(root, shoe, [x, 0.050, 0.048], [0.072, 0.040, 0.150], `A_shoe_${x}`);
    ellipsoid(root, shoe, [x, 0.058, 0.112], [0.066, 0.034, 0.078], `A_shoe_vamp_${x}`);
    tube(root, [[x - 0.054, 0.072, 0.071], [x, 0.086, 0.078], [x + 0.054, 0.072, 0.071]], 0.003, sole, `A_shoe_seam_${x}`, 16, 5);
  }
  // Trouser seat remains joined cleanly beneath the tunic skirt without bulging outside it.
  ellipsoid(root, trouser, [0, 0.78, -0.012], [0.142, 0.18, 0.122], 'A_trouser_seat');
}

function makeTunic(root, mats) {
  const navy = material(mats, 'navyUniform', '#101824');
  const velvet = material(mats, 'navyVelvet', '#172231');
  const gold = material(mats, 'goldBullion', '#d9b14a');
  const bright = material(mats, 'goldBright', '#f0ce72');
  const beltMat = material(mats, 'beltGoldRed', '#ad8238');
  const darkRed = new THREE.MeshStandardMaterial({ color: '#762334', roughness: 0.55, metalness: 0.12 });

  // Continuous flared knee tunic with a softly rounded, closed hem.
  const skirt = lathe(root, [[0.145, 0.54], [0.158, 0.565], [0.174, 0.72], [0.19, 0.91], [0.184, 1.075], [0.17, 1.11], [0.14, 1.12]], navy, 'A_tunic_skirt');
  skirt.position.y = 0;
  ellipsoid(root, navy, [0, 1.205, -0.002], [0.205, 0.245, 0.138], 'A_tunic_body');
  ellipsoid(root, velvet, [0, 1.405, -0.008], [0.235, 0.09, 0.145], 'A_tunic_shoulders');
  // Front panels and center seam give the coat tailored depth.
  roundedBox(root, [0.094, 0.39, 0.024], [-0.051, 1.242, 0.135], velvet, 0.025, 'A_left_front_panel');
  roundedBox(root, [0.094, 0.39, 0.024], [0.051, 1.242, 0.135], navy, 0.025, 'A_right_front_panel');
  tube(root, [[0, 1.47, 0.132], [0, 1.25, 0.153], [0, 1.075, 0.174], [0, 0.77, 0.171], [0, 0.58, 0.153]], 0.006, gold, 'A_front_tailor_piping', 48, 7);

  // Double gold hem braid with side and front vertical edging.
  for (const y of [0.572, 0.592]) {
    const points = [];
    for (let i = 0; i <= 64; i++) {
      const t = Math.PI * 2 * i / 64;
      points.push([0.158 * Math.sin(t), y + 0.006 * Math.cos(t * 2), 0.158 * Math.cos(t)]);
    }
    tube(root, points, 0.0065, y === 0.572 ? bright : gold, `A_hem_braid_${y}`, 80, 7);
  }
  for (const side of [-1, 1]) {
    tube(root, [[side * 0.165, 1.075, 0.01], [side * 0.177, 0.89, 0.03], [side * 0.16, 0.70, 0.04], [side * 0.145, 0.58, 0.05]], 0.0055, gold, `A_skirt_side_trim_${side}`, 30, 7);
    tube(root, [[side * 0.11, 1.42, 0.105], [side * 0.19, 1.43, 0.02], [side * 0.20, 1.37, -0.05]], 0.009, gold, `A_shoulder_edge_${side}`, 24, 8);
  }

  // Wide waist belt: gold body, fine crimson stripes, and a chased buckle.
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.177, 0.188, 0.092, 64, 1, true), beltMat);
  belt.name = 'A_gold_and_crimson_waist_belt'; belt.position.y = 1.075; belt.castShadow = true; belt.receiveShadow = true; root.add(belt);
  for (const y of [1.046, 1.064, 1.087, 1.103]) {
    const ringPts = [];
    for (let i = 0; i <= 56; i++) { const t = i / 56 * Math.PI * 2; ringPts.push([0.184 * Math.sin(t), y, 0.184 * Math.cos(t)]); }
    tube(root, ringPts, 0.0042, darkRed, `A_belt_crimson_stripe_${y}`, 64, 6);
  }
  const buckle = roundedBox(root, [0.105, 0.078, 0.022], [0, 1.075, 0.188], bright, 0.012, 'A_belt_buckle');
  const buckleInner = roundedBox(root, [0.068, 0.047, 0.026], [0, 1.075, 0.201], darkRed, 0.008, 'A_buckle_inset');
  buckleInner.material = darkRed;
  roundedBox(root, [0.014, 0.052, 0.016], [0, 1.075, 0.217], bright, 0.004, 'A_buckle_tongue');

  // Gold buttons in a precise double-breasted line.
  for (const x of [-0.045, 0.045]) for (const y of [1.26, 1.34, 1.42]) {
    ellipsoid(root, bright, [x, y, 0.154], [0.012, 0.012, 0.006], `A_uniform_button_${x}_${y}`, 16);
    ellipsoid(root, gold, [x, y, 0.160], [0.004, 0.004, 0.002], `A_button_center_${x}_${y}`, 12);
  }
  // Curved rear scabbard and suspension fittings, visible from rear orbit.
  const scabbard = material(mats, 'darkMetal', '#30313a');
  tube(root, [[-0.12, 1.005, -0.12], [-0.17, 0.91, -0.17], [-0.19, 0.78, -0.18], [-0.17, 0.65, -0.17]], 0.021, scabbard, 'A_curved_rear_scabbard', 36, 12);
  tube(root, [[-0.12, 0.98, -0.13], [-0.17, 0.89, -0.18]], 0.005, gold, 'A_scabbard_gold_mouth', 16, 6);
  for (const y of [0.94, 0.80]) tube(root, [[-0.135, y, -0.145], [-0.17, y - 0.025, -0.18]], 0.006, gold, `A_scabbard_ferrule_${y}`, 12, 6);

  // High velvet collar, standing around the neck with twin bullion piping.
  const collar = lathe(root, [[0.082, 1.433], [0.093, 1.445], [0.089, 1.505], [0.080, 1.515], [0.069, 1.505], [0.068, 1.445]], velvet, 'A_high_velvet_collar', 48);
  collar.position.y = 0;
  for (const r of [0.091, 0.084]) {
    const pts = []; for (let i = 0; i <= 48; i++) { const t = i / 48 * Math.PI * 2; pts.push([r * Math.sin(t), 1.45, r * Math.cos(t)]); }
    tube(root, pts, 0.0045, bright, `A_collar_gold_braid_${r}`, 56, 6);
  }
  roundedBox(root, [0.074, 0.035, 0.012], [0, 1.476, 0.09], gold, 0.008, 'A_collar_front_clasp');

  // Winged chest badge, sculpted in relief on the left breast (local -X).
  ellipsoid(root, gold, [-0.093, 1.335, 0.143], [0.022, 0.023, 0.009], 'A_chest_badge_rosette', 20);
  for (const s of [-1, 1]) {
    const wing = new THREE.Shape();
    wing.moveTo(0, 0); wing.quadraticCurveTo(s * 0.038, 0.038, s * 0.086, 0.021);
    wing.quadraticCurveTo(s * 0.067, 0.004, s * 0.036, -0.018); wing.quadraticCurveTo(s * 0.014, -0.022, 0, 0);
    const w = mesh(root, new THREE.ExtrudeGeometry(wing, { depth: 0.009, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.003, bevelThickness: 0.002 }), bright, `A_winged_badge_${s}`);
    w.position.set(-0.093, 1.335, 0.15);
  }
  ellipsoid(root, gold, [-0.093, 1.335, 0.162], [0.013, 0.024, 0.009], 'A_badge_center_drop', 20);

  // Gold shoulder boards with braided bullion, crowned crest and fringe.
  for (const x of [-0.19, 0.19]) {
    const board = ellipsoid(root, gold, [x, 1.447, 0.005], [0.095, 0.035, 0.052], `A_epaulette_${x}`);
    board.rotation.z = x < 0 ? -0.12 : 0.12;
    for (let i = -2; i <= 2; i++) {
      tube(root, [[x + i * 0.026, 1.451, 0.044], [x + i * 0.028, 1.421, 0.053], [x + i * 0.029, 1.405, 0.053]], 0.0038, bright, `A_epaulette_fringe_${x}_${i}`, 12, 5);
    }
    // Small crowned device on top of the bullion board.
    ellipsoid(root, bright, [x, 1.482, 0.014], [0.024, 0.012, 0.018], `A_epaulette_crest_${x}`, 18);
    for (let i = -1; i <= 1; i++) link(root, [x + i * 0.009, 1.485, 0.014], [x + i * 0.008, 1.501, 0.014], 0.004, 0.002, bright, `A_crown_rays_${x}_${i}`, 8);
    tube(root, [[x - 0.023, 1.5, 0.014], [x, 1.505, 0.014], [x + 0.023, 1.5, 0.014]], 0.0035, gold, `A_crest_crown_arc_${x}`, 12, 6);
  }

  // Shoulder-to-chest aiguillette: two looped helical cords, with a tasselled end.
  const cordA = [[-0.245, 1.435, 0.045], [-0.22, 1.405, 0.095], [-0.185, 1.365, 0.135], [-0.15, 1.315, 0.15], [-0.135, 1.265, 0.15], [-0.15, 1.232, 0.15], [-0.205, 1.235, 0.14], [-0.26, 1.28, 0.115], [-0.275, 1.34, 0.08], [-0.245, 1.405, 0.05], [-0.20, 1.435, 0.045]];
  const cordB = [[-0.229, 1.438, 0.048], [-0.20, 1.405, 0.103], [-0.165, 1.36, 0.143], [-0.132, 1.315, 0.157], [-0.118, 1.265, 0.156], [-0.132, 1.226, 0.154], [-0.185, 1.224, 0.147], [-0.242, 1.275, 0.121], [-0.257, 1.34, 0.087], [-0.228, 1.405, 0.056], [-0.184, 1.438, 0.048]];
  tube(root, cordA, 0.009, bright, 'A_aiguillette_outer_braid', 72, 10);
  tube(root, cordB, 0.008, gold, 'A_aiguillette_inner_braid', 72, 9);
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const y = 1.402 - t * 0.16;
    const x = -0.22 - 0.037 * Math.sin(t * Math.PI);
    tube(root, [[x - 0.012, y + 0.01, 0.11], [x + 0.012, y, 0.118], [x - 0.012, y - 0.01, 0.126]], 0.0022, gold, `A_aiguillette_twist_${i}`, 8, 5);
  }
  ellipsoid(root, bright, [-0.205, 1.225, 0.15], [0.015, 0.017, 0.012], 'A_aiguillette_tassel_cap', 18);
  for (let i = -2; i <= 2; i++) tube(root, [[-0.205 + i * 0.004, 1.218, 0.15], [-0.205 + i * 0.005, 1.176, 0.15], [-0.205 + i * 0.005, 1.16, 0.15]], 0.0027, bright, `A_aiguillette_tassel_${i}`, 12, 5);
}

function makeArmsAndPin(root, mats, pinLocal) {
  const navy = material(mats, 'navyUniform', '#101824');
  const velvet = material(mats, 'navyVelvet', '#172231');
  const skin = material(mats, 'skinA', '#e4b8a1');
  const white = material(mats, 'shirtWhite', '#f1eee8');
  const gold = material(mats, 'goldBullion', '#d9b14a');
  const silver = material(mats, 'insigniaSilver', '#b9c3c8');
  const ribbon = material(mats, 'insigniaRibbon', '#8e2632');

  // Relaxed arm (+X anatomical left), closed sleeve and articulated 5-fingered hand at the side.
  link(root, [0.205, 1.40, 0.005], [0.245, 1.13, 0.018], 0.071, 0.052, navy, 'A_left_upper_sleeve', 24);
  ellipsoid(root, velvet, [0.245, 1.13, 0.018], [0.056, 0.07, 0.056], 'A_left_elbow');
  link(root, [0.245, 1.13, 0.018], [0.235, 0.91, 0.035], 0.051, 0.038, navy, 'A_left_forearm_sleeve', 20);
  ellipsoid(root, white, [0.235, 0.905, 0.035], [0.043, 0.035, 0.045], 'A_left_white_cuff');
  link(root, [0.235, 0.895, 0.038], [0.235, 0.855, 0.045], 0.032, 0.034, skin, 'A_left_wrist', 16);
  ellipsoid(root, skin, [0.235, 0.848, 0.046], [0.034, 0.052, 0.036], 'A_left_hand');
  const relaxedFingers = [
    { z: 0.072, x: 0.228, len: 0.062, rA: 0.0082, rB: 0.0062 },
    { z: 0.056, x: 0.233, len: 0.068, rA: 0.0085, rB: 0.0064 },
    { z: 0.040, x: 0.235, len: 0.063, rA: 0.0080, rB: 0.0060 },
    { z: 0.025, x: 0.234, len: 0.052, rA: 0.0072, rB: 0.0055 },
  ];
  relaxedFingers.forEach((f, i) => {
    const midY = 0.812 - f.len * 0.5;
    const tipY = 0.812 - f.len;
    link(root, [f.x, 0.812, f.z], [f.x - 0.005, midY, f.z + 0.004], f.rA, (f.rA + f.rB) * 0.5, skin, `A_left_finger_${i}_prox`, 12);
    link(root, [f.x - 0.005, midY, f.z + 0.004], [f.x - 0.012, tipY, f.z + 0.002], (f.rA + f.rB) * 0.5, f.rB, skin, `A_left_finger_${i}_dist`, 12);
  });
  // Modeled thumb on the anterior-medial side of the relaxed hand
  link(root, [0.214, 0.865, 0.068], [0.205, 0.838, 0.088], 0.010, 0.0085, skin, 'A_left_thumb_prox', 12);
  link(root, [0.205, 0.838, 0.088], [0.204, 0.810, 0.091], 0.0085, 0.0070, skin, 'A_left_thumb_dist', 12);

  // Reaching right arm (-X anatomical right): connected shoulder -> elbow -> forearm -> velvet cuff -> white cuff -> wrist -> palm at pinLocal.
  const shoulder = V(-0.205, 1.40, 0.020);
  const elbow = V(-0.215, 1.215, 0.255);
  const palmPos = V(pinLocal.x - 0.012, pinLocal.y - 0.010, pinLocal.z - 0.052);
  const wristPos = V(pinLocal.x - 0.036, pinLocal.y - 0.020, pinLocal.z - 0.105);
  const sleeveEnd = V(pinLocal.x - 0.048, pinLocal.y - 0.026, pinLocal.z - 0.128);
  const cuffSleeveStart = elbow.clone().lerp(sleeveEnd, 0.72);
  const forearmAxis = palmPos.clone().sub(sleeveEnd).normalize();

  link(root, [shoulder.x, shoulder.y, shoulder.z], [elbow.x, elbow.y, elbow.z], 0.074, 0.058, navy, 'A_reaching_upper_sleeve', 24);
  ellipsoid(root, navy, [elbow.x, elbow.y, elbow.z], [0.060, 0.062, 0.060], 'A_reaching_elbow');
  link(root, [elbow.x, elbow.y, elbow.z], [cuffSleeveStart.x, cuffSleeveStart.y, cuffSleeveStart.z], 0.058, 0.047, navy, 'A_reaching_forearm_sleeve', 24);
  link(root, [cuffSleeveStart.x, cuffSleeveStart.y, cuffSleeveStart.z], [sleeveEnd.x, sleeveEnd.y, sleeveEnd.z], 0.049, 0.045, velvet, 'A_reaching_velvet_cuff', 24);

  // Crisp white shirt cuff peeking seamlessly out of the velvet cuff toward the wrist.
  const cuffCenter = sleeveEnd.clone().lerp(wristPos, 0.55);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.040, 0.046, 24), white);
  cuff.name = 'A_reaching_white_wrist_cuff';
  cuff.position.copy(cuffCenter);
  cuff.quaternion.setFromUnitVectors(V(0, 1, 0), forearmAxis);
  cuff.castShadow = cuff.receiveShadow = true;
  root.add(cuff);
  for (const off of [-0.018, 0.018]) {
    const c = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.0022, 6, 24), white);
    c.position.copy(cuffCenter).addScaledVector(forearmAxis, off);
    c.quaternion.copy(cuff.quaternion);
    root.add(c);
  }

  // Continuous skin wrist joining cuff directly into the pinching palm (consistent skinA tone throughout).
  link(root, [wristPos.x, wristPos.y, wristPos.z], [palmPos.x, palmPos.y, palmPos.z], 0.031, 0.034, skin, 'A_reaching_wrist', 20);
  const palm = ellipsoid(root, skin, [palmPos.x, palmPos.y, palmPos.z], [0.034, 0.042, 0.044], 'A_pinching_palm', 32);
  palm.rotation.y = -0.18;

  // Index finger reaches the badge from above; thumb closes beneath it.
  link(root, [palmPos.x - 0.012, palmPos.y + 0.022, palmPos.z + 0.024], [pinLocal.x - 0.006, pinLocal.y + 0.012, pinLocal.z + 0.001], 0.0095, 0.0072, skin, 'A_pinching_index_proximal', 14);
  ellipsoid(root, skin, [pinLocal.x - 0.002, pinLocal.y + 0.010, pinLocal.z + 0.004], [0.0085, 0.008, 0.0085], 'A_index_fingertip', 18);
  link(root, [palmPos.x - 0.016, palmPos.y - 0.014, palmPos.z + 0.016], [pinLocal.x - 0.006, pinLocal.y - 0.012, pinLocal.z + 0.001], 0.0105, 0.0078, skin, 'A_pinching_thumb', 14);
  ellipsoid(root, skin, [pinLocal.x - 0.003, pinLocal.y - 0.010, pinLocal.z + 0.004], [0.0088, 0.0088, 0.0088], 'A_thumb_fingertip', 18);

  // Remaining three fingers curl naturally from the palm, individually separated.
  for (let i = 0; i < 3; i++) {
    const baseY = palmPos.y - 0.006 - i * 0.016;
    const baseX = palmPos.x + 0.010 + i * 0.006;
    const baseZ = palmPos.z + 0.026 - i * 0.004;
    const mid = [baseX + 0.012, baseY - 0.010, baseZ + 0.014];
    const tip = [baseX + 0.004, baseY - 0.018, baseZ + 0.004];
    link(root, [baseX, baseY, baseZ], mid, 0.0085, 0.0068, skin, `A_curled_finger_${i + 3}_proximal`, 12);
    link(root, mid, tip, 0.0068, 0.0056, skin, `A_curled_finger_${i + 3}_distal`, 12);
    ellipsoid(root, skin, tip, [0.0062, 0.006, 0.006], `A_curled_finger_tip_${i + 3}`, 14);
  }

  // Insignia plaque is centered at the contract's exact world PIN_ANCHOR, facing outward from Figure B's lapel.
  const badge = new THREE.Group();
  badge.name = 'A_royal_insignia_at_PIN_ANCHOR';
  badge.position.copy(pinLocal);
  badge.rotation.y = Math.PI + 0.25;
  root.add(badge);
  ellipsoid(badge, silver, [0, 0, 0], [0.029, 0.039, 0.008], 'A_insignia_silver_shield', 28);
  ellipsoid(badge, gold, [0, 0, 0.008], [0.020, 0.029, 0.006], 'A_insignia_gold_center', 24);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0); wingShape.quadraticCurveTo(0.032, 0.032, 0.073, 0.020); wingShape.quadraticCurveTo(0.055, 0.002, 0.028, -0.015); wingShape.quadraticCurveTo(0.009, -0.021, 0, 0);
  for (const s of [-1, 1]) {
    const wing = mesh(badge, new THREE.ExtrudeGeometry(wingShape, { depth: 0.005, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.002, bevelThickness: 0.0015 }), silver, `A_insignia_wing_${s}`);
    wing.scale.x = s; wing.position.set(0, 0.003, 0.011);
    for (let j = 0; j < 4; j++) {
      const feather = tube(badge, [[s * (0.022 + j * 0.009), 0.006 + j * 0.002, 0.018], [s * (0.044 + j * 0.009), 0.012 - j * 0.005, 0.018]], 0.0018, gold, `A_insignia_feather_${s}_${j}`, 5, 5);
      feather.visible = true;
    }
  }
  // Crown, orb and lower ribbon make the tiny badge legible at close-up scale.
  roundedBox(badge, [0.022, 0.012, 0.006], [0, 0.036, 0.012], gold, 0.002, 'A_insignia_crown_band');
  for (let i = -1; i <= 1; i++) ellipsoid(badge, brightMaterial(mats), [i * 0.007, 0.045, 0.014], [0.0035, 0.008, 0.003], `A_insignia_crown_point_${i}`, 12);
  ellipsoid(badge, gold, [0, 0.021, 0.017], [0.006, 0.008, 0.004], 'A_insignia_jewel', 14);
  const ribbonGeo = new THREE.Shape(); ribbonGeo.moveTo(-0.011, -0.035); ribbonGeo.lineTo(0.011, -0.035); ribbonGeo.lineTo(0.014, -0.067); ribbonGeo.lineTo(0, -0.059); ribbonGeo.lineTo(-0.014, -0.067); ribbonGeo.closePath();
  mesh(badge, new THREE.ExtrudeGeometry(ribbonGeo, { depth: 0.003, bevelEnabled: false }), ribbon, 'A_insignia_crimson_ribbon');
}

function brightMaterial(mats) { return material(mats, 'goldBright', '#f0ce72'); }

function makeHead(root, mats) {
  const skin = material(mats, 'skinA', '#e4b8a1');
  const hair = material(mats, 'hairGrey', '#d2d0c8');
  const hairDark = material(mats, 'hairDark', '#989a99');
  const white = material(mats, 'eyeWhite', '#f8f2e7');
  const iris = material(mats, 'irisBlueGrey', '#657882');
  const pupil = material(mats, 'irisDarkBrown', '#292321');
  const lip = material(mats, 'lipA', '#9c6258');

  // Consistent skin neck linking high collar to the downward-inclined head.
  link(root, [0, 1.46, 0.004], [0, 1.585, 0.024], 0.062, 0.056, skin, 'A_neck', 24);

  const head = new THREE.Group(); head.name = 'A_sculpted_inclined_head';
  head.position.set(0, 1.60, 0.030);
  // Positive X rotation pitches the +Z face downward toward the insignia on Figure B's lapel.
  head.rotation.x = 0.26;
  root.add(head);
  // Skull, jaw and chin share consistent skinA tone so lighting sculpts smoothly without tone patches.
  ellipsoid(head, skin, [0, 0.045, 0], [0.108, 0.137, 0.101], 'A_face_cranium', 40);
  ellipsoid(head, skin, [0, -0.047, 0.018], [0.091, 0.084, 0.092], 'A_face_jaw', 36);
  ellipsoid(head, skin, [0, -0.098, 0.022], [0.058, 0.032, 0.064], 'A_chin', 28);
  // Ears, cheek planes, brow ridges and silver-grey eyebrows.
  for (const s of [-1, 1]) {
    ellipsoid(head, skin, [s * 0.098, 0.018, -0.004], [0.018, 0.034, 0.020], `A_ear_${s}`, 22);
    ellipsoid(head, skin, [s * 0.048, -0.015, 0.058], [0.036, 0.038, 0.024], `A_cheek_${s}`, 24);
    ellipsoid(head, skin, [s * 0.042, 0.048, 0.072], [0.038, 0.012, 0.016], `A_brow_ridge_${s}`, 24);
    tube(head, [[s * 0.018, 0.049, 0.094], [s * 0.044, 0.054, 0.093], [s * 0.069, 0.048, 0.082]], 0.0042, hair, `A_eyebrow_${s}`, 12, 6);
  }
  // Profile bridge, softly modelled nose tip and subtle recessed nostrils.
  link(head, [0, 0.035, 0.082], [0, -0.015, 0.128], 0.020, 0.012, skin, 'A_nose_bridge', 20);
  ellipsoid(head, skin, [0, -0.019, 0.132], [0.023, 0.017, 0.025], 'A_nose_tip', 24);
  for (const s of [-1, 1]) ellipsoid(head, lip, [s * 0.012, -0.030, 0.132], [0.0045, 0.0028, 0.0045], `A_nostril_${s}`, 12);
  // Eyes gaze down toward the badge; eyelid rims and dark pupils add definition.
  for (const s of [-1, 1]) {
    const eye = ellipsoid(head, white, [s * 0.044, 0.027, 0.087], [0.027, 0.014, 0.014], `A_eye_white_${s}`, 24);
    eye.rotation.z = -s * 0.12;
    ellipsoid(head, iris, [s * 0.043, 0.024, 0.099], [0.009, 0.009, 0.004], `A_iris_${s}`, 20);
    ellipsoid(head, pupil, [s * 0.043, 0.024, 0.102], [0.0045, 0.006, 0.0025], `A_pupil_${s}`, 16);
    ellipsoid(head, white, [s * 0.041 - 0.002, 0.027, 0.104], [0.0017, 0.002, 0.001], `A_eye_glint_${s}`, 12);
    tube(head, [[s * 0.018, 0.038, 0.089], [s * 0.043, 0.042, 0.092], [s * 0.068, 0.037, 0.082]], 0.0032, skin, `A_upper_eyelid_${s}`, 12, 6);
  }
  // Fine mouth line and lower lip, understated mature expression.
  tube(head, [[-0.031, -0.061, 0.097], [0, -0.065, 0.105], [0.031, -0.061, 0.097]], 0.0032, lip, 'A_mouth_line', 14, 6);
  ellipsoid(head, lip, [0, -0.072, 0.099], [0.026, 0.006, 0.008], 'A_lower_lip', 20);
  // Combed grey-white hair cap covers crown and full rear with a clean hairline.
  const cap = ellipsoid(head, hair, [0, 0.11, -0.004], [0.111, 0.081, 0.105], 'A_hair_crown_cap', 40);
  cap.rotation.x = -0.12;
  ellipsoid(head, hair, [0, 0.047, -0.065], [0.105, 0.102, 0.064], 'A_hair_back_volume', 36);
  for (const s of [-1, 1]) {
    ellipsoid(head, hair, [s * 0.096, 0.035, -0.015], [0.026, 0.067, 0.056], `A_hair_side_${s}`, 28);
    // Comb strokes sweep backward over temples and crown.
    for (let i = 0; i < 5; i++) {
      const x = s * (0.025 + i * 0.014);
      tube(head, [[x, 0.145 - i * 0.003, 0.035], [x * 1.12, 0.177 - i * 0.002, -0.006], [s * (0.076 + i * 0.003), 0.145 - i * 0.005, -0.061]], 0.0032, hair, `A_combed_hair_ridge_${s}_${i}`, 20, 5);
    }
  }
  // Sideburn transition and rear nape hair match the silver-grey hair cleanly.
  ellipsoid(head, hair, [-0.095, -0.012, -0.015], [0.014, 0.038, 0.036], 'A_sideburn_left', 20);
  ellipsoid(head, hair, [0.095, -0.012, -0.015], [0.014, 0.038, 0.036], 'A_sideburn_right', 20);
  ellipsoid(head, hair, [0, -0.055, -0.065], [0.078, 0.038, 0.040], 'A_hair_nape', 24);
}

export function buildFigureA(mats) {
  const group = new THREE.Group();
  group.name = 'FigureA_Dignitary';
  const origin = mats?.SCENE_ANCHORS?.figAOrigin || [-0.38, 0, 0];
  const rotationY = mats?.SCENE_ANCHORS?.figARotY ?? 1.45;
  group.position.set(origin[0], origin[1], origin[2]);
  group.rotation.y = rotationY;

  // Convert the shared world pin to this figure's local frame once; the badge
  // and pinching fingertips are built around this single exact local point.
  const pinWorld = mats?.SCENE_ANCHORS?.pinWorld || [0.200, 1.355, 0.068];
  const pinLocal = V(pinWorld[0] - origin[0], pinWorld[1] - origin[1], pinWorld[2] - origin[2]);
  pinLocal.applyQuaternion(group.quaternion.clone().invert());

  makeShoesAndLegs(group, mats);
  makeTunic(group, mats);
  makeArmsAndPin(group, mats, pinLocal);
  makeHead(group, mats);
  group.userData.pinWorld = pinWorld.slice();
  return group;
}
