import * as THREE from 'three';

/**
 * The closed, camera-facing interior shell for the investiture diorama.
 * All dimensions are metres; the room's finished floor is y=0.
 */
export function buildPalaceRoom(mats) {
  const room = new THREE.Group();
  room.name = 'PalaceRoom';

  const cream = mats.wallCream;
  const trim = mats.wallTrimCream || mats.wallCream;
  const gold = mats.gildedGold;
  const brightGold = mats.goldBright || mats.gildedGold;
  const oak = mats.woodParquet;
  const carpet = mats.carpetRed;
  const velvet = mats.velvetRed;

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const addBox = (name, material, pos, size, parent = room, bevel = 0) => {
    let geometry = boxGeo;
    if (bevel > 0) {
      geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.position.set(...pos);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(...pos);
    mesh.scale.set(...size);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const addCylinder = (name, material, pos, radiusTop, radiusBottom, height, radial = 12, parent = room, axis = 'y') => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radial), material);
    mesh.name = name;
    mesh.position.set(...pos);
    if (axis === 'z') mesh.rotation.x = Math.PI / 2;
    if (axis === 'x') mesh.rotation.z = -Math.PI / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const addSphere = (name, material, pos, scale, parent = room, segments = 12) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, Math.max(8, segments - 2)), material);
    mesh.name = name;
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const addTube = (name, material, points, radius = 0.025, parent = room, closed = false) => {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', 0.35);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, points.length * 5), radius, 8, closed), material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Solid floor raft and complete four-sided wall/ceiling shell.
  // Floor stack sits below y=0 so the finished carpet surface is exactly y=0.
  addBox('Floor_Solid_Substrate', cream, [0, -0.13, 0.1], [11, 0.14, 9.4]);
  addBox('Wall_Rear_Solid', cream, [0, 2.7, -4.54], [11, 5.4, 0.12]);
  addBox('Wall_Front_Solid', cream, [0, 2.7, 4.74], [11, 5.4, 0.12]);
  addBox('Wall_Left_Solid', cream, [-5.44, 2.7, 0.1], [0.12, 5.4, 9.4]);
  addBox('Wall_Right_Solid', cream, [5.44, 2.7, 0.1], [0.12, 5.4, 9.4]);
  addBox('Ceiling_Solid', cream, [0, 5.34, 0.1], [11, 0.12, 9.4]);

  // Golden-oak parquet, staggered board joints across the full floor (top at y=-0.014).
  addBox('Parquet_Bed', oak, [0, -0.045, 0.1], [10.96, 0.030, 9.36]);
  const boardMat = [oak, mats.woodParquet, oak];
  const boardW = 0.34;
  const boardL = 0.78;
  let boardIndex = 0;
  for (let row = 0; row < 13; row++) {
    const z = -4.22 + row * 0.72;
    const stagger = (row % 2) * 0.39;
    for (let col = -8; col <= 8; col++) {
      const x = col * 0.68 + stagger;
      if (x < -5.48 || x > 5.48) continue;
      const plank = addBox(`Parquet_Plank_${boardIndex++}`, boardMat[(row + col + 30) % boardMat.length], [x, -0.022, z], [boardW, 0.016, boardL]);
      plank.rotation.y = (row % 2 === 0) ? 0 : Math.PI / 2;
    }
  }
  // Carpet sits flush with finished floor y=0.000 so all shoes, chairs, and stands rest visibly on it.
  addBox('Terracotta_Carpet_Pad', carpet, [0, -0.007, 0], [9.00, 0.014, 7.40]);
  addBox('Carpet_Gold_Border_Front', brightGold, [0, -0.0005, 3.61], [9.02, 0.003, 0.055]);
  addBox('Carpet_Gold_Border_Back', brightGold, [0, -0.0005, -3.61], [9.02, 0.003, 0.055]);
  addBox('Carpet_Gold_Border_Left', brightGold, [-4.46, -0.0005, 0], [0.055, 0.003, 7.23]);
  addBox('Carpet_Gold_Border_Right', brightGold, [4.46, -0.0005, 0], [0.055, 0.003, 7.23]);
  const innerBorder = mats.goldBullion || brightGold;
  for (let x = -4.25; x <= 4.26; x += 0.24) {
    addBox('Carpet_Border_Dash_Front', innerBorder, [x, 0.000, 3.49], [0.095, 0.0025, 0.024]);
    addBox('Carpet_Border_Dash_Back', innerBorder, [x, 0.000, -3.49], [0.095, 0.0025, 0.024]);
  }

  // Reusable wall bay: recessed cream field, stepped gilt frame and bead details.
  const wallBay = (label, axis, fixed, center, width, bottom, top, frontSign = 1) => {
    const height = top - bottom;
    const cy = (bottom + top) / 2;
    const depth = 0.055;
    if (axis === 'rear' || axis === 'front') {
      const z = fixed;
      addBox(`${label}_Inset`, trim, [center, cy, z], [width - 0.20, height - 0.20, 0.035]);
      addBox(`${label}_Field`, cream, [center, cy, z + frontSign * 0.025], [width - 0.38, height - 0.38, 0.025]);
      for (const side of [-1, 1]) {
        const x = center + side * (width / 2 - 0.10);
        addBox(`${label}_Stile`, gold, [x, cy, z + frontSign * depth], [0.07, height, 0.07]);
        addBox(`${label}_InnerStile`, brightGold, [x - side * 0.095, cy, z + frontSign * (depth + 0.01)], [0.025, height - 0.12, 0.025]);
      }
      for (const y of [bottom + 0.10, top - 0.10]) {
        addBox(`${label}_Rail`, gold, [center, y, z + frontSign * depth], [width, 0.07, 0.07]);
        addBox(`${label}_Bead`, brightGold, [center, y + (y < cy ? 0.055 : -0.055), z + frontSign * (depth + 0.012)], [width - 0.14, 0.025, 0.025]);
      }
      addBox(`${label}_Panel_Moulding`, brightGold, [center, cy, z + frontSign * (depth + 0.006)], [width - 0.28, height - 0.28, 0.022]);
    } else {
      const x = fixed;
      addBox(`${label}_Inset`, trim, [x, cy, center], [0.035, height - 0.20, width - 0.20]);
      addBox(`${label}_Field`, cream, [x + frontSign * 0.025, cy, center], [0.025, height - 0.38, width - 0.38]);
      for (const side of [-1, 1]) {
        const z = center + side * (width / 2 - 0.10);
        addBox(`${label}_Stile`, gold, [x + frontSign * depth, cy, z], [0.07, height, 0.07]);
        addBox(`${label}_InnerStile`, brightGold, [x + frontSign * (depth + 0.01), cy, z - side * 0.095], [0.025, height - 0.12, 0.025]);
      }
      for (const y of [bottom + 0.10, top - 0.10]) {
        addBox(`${label}_Rail`, gold, [x + frontSign * depth, y, center], [0.07, 0.07, width]);
        addBox(`${label}_Bead`, brightGold, [x + frontSign * (depth + 0.012), y + (y < cy ? 0.055 : -0.055), center], [0.025, 0.025, width - 0.14]);
      }
      addBox(`${label}_Panel_Moulding`, brightGold, [x + frontSign * (depth + 0.006), cy, center], [0.022, height - 0.28, width - 0.28]);
    }
  };

  // Four elevations, each with a lower dado tier and tall upper boiserie bays.
  const lower = 0.52;
  const dadoTop = 1.18;
  const crownBottom = 4.92;
  const rearXs = [-4.78, -3.55, -2.32, -1.08, 0.16, 1.40, 2.64, 3.87, 5.10];
  rearXs.forEach((x, i) => {
    wallBay(`Rear_Dado_${i}`, 'rear', -4.465, x, 1.15, lower, dadoTop, 1);
    wallBay(`Rear_Upper_${i}`, 'rear', -4.465, x, 1.15, 1.30, crownBottom, 1);
  });
  const frontXs = [-4.85, -3.62, -2.39, -1.16, 0.07, 1.30, 2.53, 3.76, 4.99];
  frontXs.forEach((x, i) => {
    wallBay(`Front_Dado_${i}`, 'front', 4.665, x, 1.15, lower, dadoTop, -1);
    wallBay(`Front_Upper_${i}`, 'front', 4.665, x, 1.15, 1.30, crownBottom, -1);
  });
  const sideZ = [-3.95, -2.72, -1.49, -0.26, 0.97, 2.20, 3.43, 4.51];
  sideZ.forEach((z, i) => {
    wallBay(`Left_Dado_${i}`, 'left', -5.365, z, 1.15, lower, dadoTop, 1);
    wallBay(`Left_Upper_${i}`, 'left', -5.365, z, 1.15, 1.30, crownBottom, 1);
    wallBay(`Right_Dado_${i}`, 'right', 5.365, z, 1.15, lower, dadoTop, -1);
    wallBay(`Right_Upper_${i}`, 'right', 5.365, z, 1.15, 1.30, crownBottom, -1);
  });

  // Continuous baseboards, chair rail, cornice and crown dentils on each side.
  const rails = (label, axis, fixed, sign, length) => {
    const alongX = axis === 'x';
    const p = (a, y, inset = 0) => alongX ? [a, y, fixed + sign * inset] : [fixed + sign * inset, y, a];
    const s = alongX ? [length, 0.26, 0.10] : [0.10, 0.26, length];
    addBox(`${label}_Baseboard_Main`, trim, p(0, 0.115, 0.015), s);
    addBox(`${label}_Baseboard_Gilt`, gold, p(0, 0.26, 0.07), alongX ? [length, 0.035, 0.06] : [0.06, 0.035, length]);
    addBox(`${label}_Dado_Rail`, trim, p(0, 1.22, 0.045), alongX ? [length, 0.14, 0.10] : [0.10, 0.14, length]);
    addBox(`${label}_Dado_Rail_Gold`, brightGold, p(0, 1.30, 0.10), alongX ? [length, 0.035, 0.045] : [0.045, 0.035, length]);
    addBox(`${label}_Crown_Lower`, trim, p(0, 4.93, 0.10), alongX ? [length, 0.16, 0.22] : [0.22, 0.16, length]);
    addBox(`${label}_Crown_Gilt_Line`, gold, p(0, 5.045, 0.19), alongX ? [length, 0.035, 0.045] : [0.045, 0.035, length]);
    addBox(`${label}_Crown_Upper`, trim, p(0, 5.18, 0.12), alongX ? [length, 0.24, 0.28] : [0.28, 0.24, length]);
    addBox(`${label}_Crown_Gold_Cap`, brightGold, p(0, 5.32, 0.16), alongX ? [length, 0.045, 0.20] : [0.20, 0.045, length]);
    const count = Math.floor(length / 0.24);
    for (let i = 0; i <= count; i++) {
      const a = -length / 2 + i * length / count;
      addBox(`${label}_Dentil`, gold, p(a, 5.13, 0.245), alongX ? [0.105, 0.105, 0.07] : [0.07, 0.105, 0.105]);
    }
  };
  rails('Rear', 'x', -4.45, 1, 10.85);
  rails('Front', 'x', 4.65, -1, 10.85);
  rails('Left', 'z', -5.36, 1, 9.15);
  rails('Right', 'z', 5.36, -1, 9.15);

  // Fluted gilded pilasters, with moulded bases, acanthus-like capitals and necks.
  const pilaster = (label, axis, fixed, along, sign) => {
    const center = axis === 'x' ? [along, 2.93, fixed + sign * 0.10] : [fixed + sign * 0.10, 2.93, along];
    const dims = axis === 'x' ? [0.34, 3.66, 0.16] : [0.16, 3.66, 0.34];
    addBox(`${label}_Shaft`, trim, center, dims);
    const front = (axis === 'x') ? 'z' : 'x';
    const fluteCount = 5;
    for (let j = 0; j < fluteCount; j++) {
      const off = (j - 2) * 0.064;
      if (axis === 'x') {
        addCylinder(`${label}_Flute`, brightGold, [along + off, 2.94, fixed + sign * 0.195], 0.018, 0.018, 3.30, 8);
      } else {
        addCylinder(`${label}_Flute`, brightGold, [fixed + sign * 0.195, 2.94, along + off], 0.018, 0.018, 3.30, 8);
      }
    }
    const block = (tag, y, w, h, out) => {
      const p = axis === 'x' ? [along, y, fixed + sign * out] : [fixed + sign * out, y, along];
      const size = axis === 'x' ? [w, h, 0.25] : [0.25, h, w];
      addBox(`${label}_${tag}`, gold, p, size);
      const edgeP = axis === 'x' ? [along, y, fixed + sign * (out + 0.135)] : [fixed + sign * (out + 0.135), y, along];
      const edgeSize = axis === 'x' ? [w - 0.035, 0.035, 0.028] : [0.028, 0.035, w - 0.035];
      addBox(`${label}_${tag}_Highlight`, brightGold, edgeP, edgeSize);
    };
    block('Plinth', 0.26, 0.60, 0.56, 0.12);
    block('Base_Cap', 0.58, 0.48, 0.10, 0.13);
    block('Capital_Abacus', 4.76, 0.57, 0.15, 0.12);
    block('Capital_Cushion', 4.63, 0.46, 0.13, 0.14);
    block('Capital_Neck', 4.47, 0.35, 0.13, 0.14);
    for (let j = -1; j <= 1; j++) {
      const p = axis === 'x' ? [along + j * 0.13, 4.62, fixed + sign * 0.30] : [fixed + sign * 0.30, 4.62, along + j * 0.13];
      addSphere(`${label}_Capital_Rosette`, brightGold, p, [0.07, 0.065, 0.035], room, 10);
    }
  };
  [-5.05, -3.10, -1.16, 0.78, 2.72, 4.66].forEach((x, i) => {
    pilaster(`Rear_Pilaster_${i}`, 'x', -4.47, x, 1);
    pilaster(`Front_Pilaster_${i}`, 'x', 4.67, x, -1);
  });
  [-3.95, -2.02, -0.09, 1.84, 3.77].forEach((z, i) => {
    pilaster(`Left_Pilaster_${i}`, 'z', -5.36, z, 1);
    pilaster(`Right_Pilaster_${i}`, 'z', 5.36, z, -1);
  });

  // Coffered ceiling: cream coffers framed by stepped gilded beams and a rosette centre.
  const ceilingY = 5.265;
  addBox('Ceiling_Coffer_Field', trim, [0, ceilingY, 0.1], [10.52, 0.055, 8.92]);
  for (let x = -4.30; x <= 4.31; x += 2.15) {
    addBox('Ceiling_Coffer_Beam_X', gold, [x, 5.205, 0.1], [0.075, 0.12, 8.92]);
    addBox('Ceiling_Coffer_Bead_X', brightGold, [x + 0.075, 5.19, 0.1], [0.025, 0.035, 8.88]);
  }
  for (let z = -4.30; z <= 4.31; z += 2.15) {
    addBox('Ceiling_Coffer_Beam_Z', gold, [0, 5.205, z], [10.52, 0.12, 0.075]);
    addBox('Ceiling_Coffer_Bead_Z', brightGold, [0, 5.19, z + 0.075], [10.48, 0.035, 0.025]);
  }
  for (let x = -3.23; x <= 3.24; x += 2.15) {
    for (let z = -3.225; z <= 3.226; z += 2.15) {
      addBox('Coffer_Recessed_Centre', cream, [x, 5.25, z], [1.94, 0.025, 1.94]);
      addBox('Coffer_Gold_Inset_Frame', brightGold, [x, 5.23, z], [1.74, 0.02, 1.74]);
      addBox('Coffer_Cream_Inset', trim, [x, 5.215, z], [1.65, 0.025, 1.65]);
      addSphere('Coffer_Centre_Rosette', gold, [x, 5.195, z], [0.15, 0.045, 0.15], room, 16);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addSphere('Coffer_Corner_Flower', brightGold, [x + sx * 0.71, 5.195, z + sz * 0.71], [0.075, 0.03, 0.075], room, 10);
      }
    }
  }
  // Large central ceiling medallion and concentric gilded rings.
  addCylinder('Ceiling_Medallion_Core', cream, [0, 5.17, 0.1], 0.83, 0.83, 0.12, 48);
  addCylinder('Ceiling_Medallion_Gilt_Ring', brightGold, [0, 5.095, 0.1], 0.73, 0.73, 0.035, 48);
  addCylinder('Ceiling_Medallion_Inner', trim, [0, 5.065, 0.1], 0.64, 0.64, 0.035, 48);
  addCylinder('Ceiling_Medallion_Centre', gold, [0, 5.04, 0.1], 0.20, 0.20, 0.035, 32);
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    addSphere('Medallion_Petal', brightGold, [Math.cos(a) * 0.47, 5.037, 0.1 + Math.sin(a) * 0.47], [0.09, 0.035, 0.15], room, 10).rotation.y = -a;
  }

  // Rear-wall cartouche centred at the specified architectural focal point.
  // Layered oval panels, shell crest, sculpted volutes and small leaf tips.
  const cartoucheZ = -4.405;
  const cartouche = new THREE.Group();
  cartouche.name = 'Rear_Wall_Ornate_Gold_Cartouche';
  cartouche.position.set(-0.10, 1.65, cartoucheZ);
  room.add(cartouche);
  const cartOval = (name, material, rx, ry, depth, zOffset) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, depth, 48, 1, false), material);
    mesh.name = name;
    mesh.rotation.x = Math.PI / 2;
    mesh.scale.set(rx, ry, 1);
    mesh.position.z = zOffset;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    cartouche.add(mesh);
    return mesh;
  };
  cartOval('Cartouche_Back_Shadow', gold, 0.91, 1.23, 0.10, 0.04);
  cartOval('Cartouche_Scrolled_Outer', brightGold, 0.83, 1.14, 0.08, 0.105);
  cartOval('Cartouche_Inner_Cream', trim, 0.70, 0.99, 0.07, 0.16);
  cartOval('Cartouche_Gold_Bead', gold, 0.62, 0.89, 0.045, 0.205);
  cartOval('Cartouche_Centre_Panel', cream, 0.56, 0.82, 0.045, 0.245);
  // Raised lobes create a hand-carved scalloped silhouette around the oval.
  for (let i = 0; i < 18; i++) {
    const a = i * Math.PI * 2 / 18;
    const rx = 0.82 * Math.cos(a);
    const ry = 1.13 * Math.sin(a);
    const lobe = addSphere('Cartouche_Scalloped_Gilt_Lobe', brightGold, [rx, 1.65 + ry, -4.09], [0.115, 0.15, 0.075], room, 12);
    lobe.rotation.z = -a;
  }
  // Twin S-scrolls and inner beaded rim.
  for (const side of [-1, 1]) {
    const pts = [
      [side * 0.69, 1.02, -4.08], [side * 0.93, 1.16, -4.08],
      [side * 1.00, 1.38, -4.08], [side * 0.86, 1.48, -4.08],
      [side * 0.72, 1.39, -4.08], [side * 0.78, 1.26, -4.08],
      [side * 0.91, 1.30, -4.08]
    ];
    addTube('Cartouche_Scroll_Volute', gold, pts, 0.045, room, false);
    addSphere('Cartouche_Volute_End', brightGold, [side * 0.91, 1.30, -4.065], [0.07, 0.07, 0.04], room, 12);
  }
  const rimPoints = [];
  for (let i = 0; i < 40; i++) {
    const a = i * Math.PI * 2 / 40;
    rimPoints.push([-0.10 + 0.625 * Math.cos(a), 1.65 + 0.895 * Math.sin(a), -4.095]);
  }
  addTube('Cartouche_Inner_Beaded_Rim', brightGold, rimPoints, 0.028, room, true);
  // Shell crest, anthemion leaves and hanging acanthus finial.
  addSphere('Cartouche_Crest_Button', gold, [-0.10, 2.86, -4.08], [0.12, 0.12, 0.07], room, 16);
  addTube('Cartouche_Crest_Shell_Arc', brightGold, [[-0.60, 2.72, -4.08], [-0.44, 2.94, -4.08], [-0.10, 3.02, -4.08], [0.24, 2.94, -4.08], [0.40, 2.72, -4.08]], 0.045, room);
  for (let i = -2; i <= 2; i++) {
    const leaf = addSphere('Cartouche_Crest_Leaf', brightGold, [-0.10 + i * 0.14, 2.80 + (2 - Math.abs(i)) * 0.075, -4.065], [0.075, 0.18 - Math.abs(i) * 0.018, 0.055], room, 12);
    leaf.rotation.z = -i * 0.22;
  }
  addTube('Cartouche_Lower_Drop', gold, [[-0.10, 0.48, -4.08], [-0.10, 0.35, -4.08], [-0.10, 0.25, -4.08]], 0.055, room);
  addSphere('Cartouche_Lower_Finial', brightGold, [-0.10, 0.22, -4.065], [0.10, 0.16, 0.08], room, 14);
  for (const s of [-1, 1]) {
    const leaf = addSphere('Cartouche_Lower_Acanthus', gold, [-0.10 + s * 0.25, 0.40, -4.065], [0.11, 0.23, 0.055], room, 12);
    leaf.rotation.z = -s * 0.7;
  }

  // Deep crimson rear-right velvet backdrop, with dimensional gathered pleats.
  // Positioned cleanly in front of the rear boiserie/pilasters with +Z-facing front winding.
  const curtain = new THREE.Group();
  curtain.name = 'Deep_Crimson_Pleated_Velvet_Backdrop';
  room.add(curtain);
  const curtainLeft = 1.35;
  const curtainRight = 5.30;
  const curtainTop = 4.72;
  const curtainBottom = 0.02;
  const curtainBaseZ = -4.18;
  const folds = 29;
  const verts = [];
  const uvs = [];
  const indices = [];
  const cols = folds * 8;
  for (let i = 0; i <= cols; i++) {
    const u = i / cols;
    const x = curtainLeft + (curtainRight - curtainLeft) * u;
    const phase = u * folds * Math.PI * 2;
    const pleat = 0.035 + 0.055 * (0.5 + 0.5 * Math.cos(phase));
    const bulge = 0.028 * Math.sin(phase);
    for (let j = 0; j <= 8; j++) {
      const v = j / 8;
      const y = curtainTop + (curtainBottom - curtainTop) * v;
      verts.push(x, y, curtainBaseZ + pleat + bulge);
      uvs.push(u * 5.0, v);
      if (i < cols && j < 8) {
        const a = i * 9 + j;
        const b = (i + 1) * 9 + j;
        // Counter-clockwise winding viewed from +Z so vertex normals face into the room (+Z)
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const curtainGeometry = new THREE.BufferGeometry();
  curtainGeometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  curtainGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  curtainGeometry.setIndex(indices);
  curtainGeometry.computeVertexNormals();
  const curtainMesh = new THREE.Mesh(curtainGeometry, velvet);
  curtainMesh.name = 'Curtain_Continuous_Pleated_Cloth';
  curtainMesh.castShadow = true;
  curtainMesh.receiveShadow = true;
  curtain.add(curtainMesh);
  addBox('Curtain_Header_Band', gold, [3.325, 4.70, -4.09], [4.05, 0.15, 0.12], curtain);
  addBox('Curtain_Header_Inner', velvet, [3.325, 4.59, -4.09], [3.95, 0.09, 0.10], curtain);
  addCylinder('Curtain_Rod', gold, [3.325, 4.83, -4.10], 0.055, 0.055, 4.25, 16, curtain, 'x');
  for (const x of [1.30, 5.35]) {
    addSphere('Curtain_Rod_Finial', brightGold, [x, 4.83, -4.10], [0.12, 0.12, 0.12], curtain, 12);
  }
  for (let i = 0; i <= folds; i++) {
    const x = curtainLeft + (curtainRight - curtainLeft) * i / folds;
    addBox('Curtain_Valance_Pleat', brightGold, [x, 4.64, -4.04], [0.055, 0.10, 0.055], curtain);
  }
  // Dense scalloped weighted hem and corner tie-back detail.
  addTube('Curtain_Hem_Braid', brightGold, [[curtainLeft, 0.04, -4.08], [2.35, 0.025, -4.08], [3.33, 0.04, -4.08], [4.30, 0.025, -4.08], [curtainRight, 0.04, -4.08]], 0.025, curtain);
  addBox('Curtain_Left_Tieback', gold, [1.43, 2.12, -4.01], [0.16, 0.14, 0.15], curtain);
  addSphere('Curtain_Left_Tieback_Rosette', brightGold, [1.43, 2.12, -3.91], [0.10, 0.10, 0.04], curtain, 12);

  // Corner pilaster caps and small gilded rosettes finish the uninterrupted shell.
  for (const x of [-5.33, 5.33]) {
    for (const z of [-4.43, 4.63]) {
      addBox('Room_Corner_Gilt_Block', gold, [x, 5.10, z], [0.32, 0.42, 0.32]);
      addSphere('Room_Corner_Ceiling_Rosette', brightGold, [x * 0.98, 5.02, z * 0.98], [0.12, 0.07, 0.12], room, 12);
    }
  }

  room.traverse(object => {
    if (object.isMesh) {
      object.frustumCulled = true;
    }
  });
  return room;
}
