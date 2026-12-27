import * as THREE from 'three';
import {
  fbm2D,
  ridgeNoise2D,
  createAnchoredLabel,
  createGerstnerOceanMaterial,
  createFlowRibbonMaterial,
  getCloudPuffTexture
} from '../shaders/visualUtils.js';
import {
  buildCutawaySkirt,
  buildInstancedForest,
  buildVolumetricClouds,
  addStudioLighting
} from './dioramaHelpers.js';

/* =========================================================
   21. NORTHERN VS SOUTHERN HEMISPHERE TYPHOON / CYCLONE (南北半球台风对比)
   ========================================================= */
export function buildNSTyphoon(ctx) {
  const { group, flowMaterials, oceanMaterials } = ctx;
  addStudioLighting(group, -2.5);

  // Open Tropical Ocean Base spanning across Equator (z = 0)
  const oceanMat = createGerstnerOceanMaterial({ deepColor: 0x05284c, shallowColor: 0x0c4a6e, shoreX: 99.0, waveAmp: 0.72, opacity: 0.92 });
  oceanMaterials.push(oceanMat);
  group.add(new THREE.Mesh(new THREE.PlaneGeometry(16.5, 11.5, 80, 60).rotateX(-Math.PI / 2), oceanMat).translateY(-0.25));

  // Glowing Golden Equator Line (0° — Coriolis Force f = 0, No-Typhoon Belt ±5°)
  const eqBand = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 11.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
  );
  eqBand.position.y = -0.14;
  const eqLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.05, -5.7), new THREE.Vector3(0, -0.05, 5.7)]),
    new THREE.LineBasicMaterial({ color: 0xfde047 })
  );
  group.add(eqBand, eqLine);

  const puffTex = getCloudPuffTexture();
  const buildHemisphereVortex = (centerX, hemi) => {
    // hemi = +1 (Northern: Counter-Clockwise) | -1 (Southern: Clockwise)
    const vGroup = new THREE.Group();
    vGroup.position.set(centerX, 0.0, 0);

    // Spiral Cloud Bands & Eyewall
    for (let i = 0; i < 65; i++) {
      const isEye = i < 16;
      const r = isEye ? 0.65 + Math.random() * 0.25 : 0.95 + ((i - 16) / 49) * 2.55;
      const arm = i % 3;
      const theta = isEye ? (i / 16) * Math.PI * 2 : hemi * r * 1.65 + (arm * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.35;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: puffTex,
          color: isEye ? 0xffffff : 0xdbeafe,
          transparent: true,
          opacity: isEye ? 0.72 : 0.48,
          depthWrite: false
        })
      );
      sp.position.set(Math.cos(theta) * r, isEye ? 0.9 + Math.random() * 1.4 : 0.65 + Math.random() * 0.9, Math.sin(theta) * r);
      const sc = isEye ? 1.15 : 1.35;
      sp.scale.set(sc, sc * 0.72, 1);
      vGroup.add(sp);
    }

    // 4 Glowing Spiral Inflow Ribbons clearly showing opposite rotation!
    for (let arm = 0; arm < 4; arm++) {
      const pts = [];
      const baseA = (arm * Math.PI) / 2;
      for (let k = 0; k <= 28; k++) {
        const t = k / 28;
        const r = THREE.MathUtils.lerp(3.4, 0.68, t);
        // Looking down from +Y: Counter-clockwise in XZ means angle DECREASES (-t) in standard right-handed (cos a, sin a)!
        // Let's verify: at a=0 -> (+1,0,0), at a=-pi/2 -> (0,0,-1) which is UP on screen (North) -> CCW!
        const a = baseA - hemi * t * 2.4;
        const y = 0.28 + Math.pow(t, 2.2) * 2.3;
        pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
      }
      const col = hemi > 0 ? 0x22d3ee : 0xf472b6;
      const m = createFlowRibbonMaterial(col, 0.62, 3.5, 0.96);
      flowMaterials.push(m);
      vGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 44, 0.068, 8, false), m));
    }

    // Crisp Eye Ring & PGF + Coriolis Vector Demonstration
    const eyeRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.54, 32), new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide }));
    eyeRing.rotation.x = -Math.PI / 2;
    eyeRing.position.y = 0.1;
    vGroup.add(eyeRing);

    // PGF inward arrow (red) + Coriolis deflection arrow (gold)
    const pgf = new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0.5, 3.2), 1.4, 0xf43f5e, 0.35, 0.2);
    const cor = new THREE.ArrowHelper(new THREE.Vector3(hemi, 0, 0), new THREE.Vector3(0, 0.5, 2.5), 1.2, 0xfbbf24, 0.32, 0.18);
    vGroup.add(pgf, cor);

    group.add(vGroup);
    return vGroup;
  };

  const northVortex = buildHemisphereVortex(-3.5, 1);
  const southVortex = buildHemisphereVortex(3.5, -1);

  createAnchoredLabel(group, new THREE.Vector3(-3.5, 2.3, 0), new THREE.Vector3(-3.6, 4.7, 0), '北半球台风 / 飓风', '科氏力右偏 → 逆时针螺旋辐合', '#22d3ee', 0.64);
  createAnchoredLabel(group, new THREE.Vector3(0, 0.1, 2.6), new THREE.Vector3(0, 3.2, 3.2), '赤道 0° (±5° 无台风带)', '科氏力 f = 2Ω sin0° = 0 · 无法起旋', '#fde047', 0.62);
  createAnchoredLabel(group, new THREE.Vector3(3.5, 2.3, 0), new THREE.Vector3(3.6, 4.7, 0), '南半球热带气旋 (Cyclone)', '科氏力左偏 → 顺时针螺旋辐合', '#f472b6', 0.64);

  ctx.activeObjects = { northVortex, southVortex };
}

/* =========================================================
   22. PREVAILING WESTERLIES & JET STREAM (盛行西风带与温带海洋气候)
   ========================================================= */
export function buildWesterlies(ctx) {
  const { group, params, flowMaterials, oceanMaterials } = ctx;
  addStudioLighting(group);
  const hemiMode = params.westHemi; // 'north' (Europe/N.America) | 'south' (Roaring Forties!)
  const isSouth = hemiMode === 'south';
  const W = 16, D = 11;

  const heightFn = (x, z) => {
    if (isSouth) {
      // Southern Hemisphere Roaring Forties: mostly open uninterrupted ocean with tiny sub-Antarctic island!
      const d = Math.hypot(x - 4.5, z + 1.2);
      return d < 1.6 ? -1.4 + Math.cos((d / 1.6) * (Math.PI / 2)) * 2.4 : -1.5;
    }
    if (x < -1.2) return -1.45 + fbm2D(x * 0.4, z * 0.4, 3) * 0.2;
    const coast = THREE.MathUtils.smoothstep(x, -1.2, 0.8) * 0.75;
    const mtn = Math.exp(-Math.pow((x - 3.6) / 2.2, 2)) * 2.1 + ridgeNoise2D(x * 0.5 + 2, z * 0.5 + 4, 4) * 0.75 * THREE.MathUtils.smoothstep(x, 0.5, 4.0);
    return coast + mtn - 0.15;
  };

  const geo = new THREE.PlaneGeometry(W, D, 130, 90);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const forest = [];

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightFn(x, z);
    pos.setY(i, y);
    const n = fbm2D(x * 1.1, z * 1.1, 3);

    if (y < -0.1) { cols[i * 3] = 0.10; cols[i * 3 + 1] = 0.24; cols[i * 3 + 2] = 0.36; }
    else if (y > 2.25) { cols[i * 3] = 0.90; cols[i * 3 + 1] = 0.94; cols[i * 3 + 2] = 0.98; }
    else {
      // Lush emerald maritime temperate forest on west coast!
      cols[i * 3] = 0.14 + n * 0.08; cols[i * 3 + 1] = 0.52 + n * 0.14; cols[i * 3 + 2] = 0.24;
      if (i % 18 === 0 && x > 0.2 && x < 5.6 && y > 0.25 && y < 1.85 && Math.abs(z) < 4.5) {
        forest.push({ x, y, z, scale: 0.72 + Math.random() * 0.4 });
      }
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })));
  buildCutawaySkirt(group, W, D, 65, 45, heightFn, -2.2);
  buildInstancedForest(group, forest);

  // Ocean Surface (Huge storm swells in Southern Hemisphere Roaring Forties!)
  const oceanMat = createGerstnerOceanMaterial({
    shoreX: isSouth ? 99.0 : -0.6,
    waveAmp: isSouth ? 1.55 : 0.9,
    opacity: 0.9
  });
  oceanMaterials.push(oceanMat);
  const oceanWidth = isSouth ? W - 0.1 : 7.8;
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(oceanWidth, D - 0.1, 80, 60).rotateX(-Math.PI / 2), oceanMat);
  ocean.position.set(isSouth ? 0 : -4.1, 0.05, 0);
  group.add(ocean);

  // Persistent Westerlies Wind Ribbons (blowing West -X -> East +X with slight poleward tilt!)
  for (let i = 0; i < 6; i++) {
    const z0 = -3.6 + i * 1.45;
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      const x = THREE.MathUtils.lerp(-7.4, 7.4, t);
      const z = z0 + (isSouth ? 0.65 : -0.65) * Math.sin(t * Math.PI * 0.7);
      pts.push(new THREE.Vector3(x, Math.max(0.85, heightFn(x, z) + 0.85), z));
    }
    const m = createFlowRibbonMaterial(0x38bdf8, isSouth ? 0.95 : 0.62, 4.0, 0.94);
    flowMaterials.push(m);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, isSouth ? 0.085 : 0.06, 8, false), m));
  }

  // Elevated Polar Front Jet Stream (~10km High-Altitude Wavy Core!)
  const jetPts = [];
  for (let k = 0; k <= 40; k++) {
    const t = k / 40;
    const x = THREE.MathUtils.lerp(-7.5, 7.5, t);
    jetPts.push(new THREE.Vector3(x, 4.15, Math.sin(x * 0.65) * 1.65));
  }
  const jMat = createFlowRibbonMaterial(0xa78bfa, 0.95, 5.0, 0.98);
  flowMaterials.push(jMat);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(jetPts), 72, 0.14, 10, false), jMat));

  // Maritime Mild Clouds on Windward West Coast
  if (!isSouth) {
    const cSpecs = [];
    for (let i = 0; i < 24; i++) {
      cSpecs.push({ x: -0.5 + Math.random() * 4.0, y: 2.8 + Math.random() * 0.8, z: (Math.random() - 0.5) * 8.2, sx: 1.7, sy: 1.0, opacity: 0.56 });
    }
    buildVolumetricClouds(group, cSpecs);
  }

  createAnchoredLabel(group, new THREE.Vector3(-4.2, 1.4, 2.0), new THREE.Vector3(-4.4, 3.6, 2.6), isSouth ? '南半球“咆哮西风带” (40°–60°S)' : '北半球盛行西风带 (30°–60°N)', isSouth ? '无大陆阻挡 · 终年狂风巨浪与西风漂流' : '由副热带高压吹向副极地低压并右偏成西南风', '#38bdf8', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(0.4, 4.2, 0), new THREE.Vector3(0.4, 5.7, 0), '高空极锋急流 (Jet Stream)', '10km 高空强西风带 · 引导温带气旋东移', '#a78bfa', 0.66);
  if (!isSouth) {
    createAnchoredLabel(group, new THREE.Vector3(2.4, 1.8, 0), new THREE.Vector3(4.4, 3.9, 1.2), '大陆西岸温带海洋性气候', '西风+暖流共同造就终年温和多雨 (如西欧)', '#4ade80', 0.66);
  }
}

/* =========================================================
   23. SUBTROPICAL HIGH, DESERT BELT & MEIYU RAINBAND (副热带高压与雨带进退)
   ========================================================= */
export function buildSubtropicalHigh(ctx) {
  const { group, params, flowMaterials, oceanMaterials } = ctx;
  addStudioLighting(group);
  const season = params.subHighPos; // 'may' (华南) | 'june' (江淮梅雨) | 'july' (华北雨季+长江伏旱)

  // China / East Asia + Western Pacific Stylized Relief (North = -Z, South = +Z, West Land = -X, East Ocean = +X)
  const W = 16, D = 11.5;
  const heightFn = (x, z) => {
    if (x > 1.2) return -1.3;
    const hill = THREE.MathUtils.smoothstep(1.2, -5.5, x) * 1.45 + ridgeNoise2D(x * 0.4 + 2, z * 0.4 + 3, 4) * 0.65;
    return 0.2 + hill;
  };
  const geo = new THREE.PlaneGeometry(W, D, 120, 88);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightFn(x, z);
    pos.setY(i, y);
    if (x > 1.1) { cols[i * 3] = 0.10; cols[i * 3 + 1] = 0.24; cols[i * 3 + 2] = 0.36; }
    else {
      // Scorched golden-amber zone under Subtropical High ridge!
      const ridgeZ = season === 'may' ? 3.5 : season === 'june' ? 1.8 : -0.4;
      const inHeatDome = Math.abs(z - ridgeZ) < 1.6 && x > -3.5;
      if (inHeatDome && season === 'july') {
        cols[i * 3] = 0.86; cols[i * 3 + 1] = 0.46; cols[i * 3 + 2] = 0.16; // Yangtze Fu-Han scorching drought!
      } else {
        cols[i * 3] = 0.20 + y * 0.12; cols[i * 3 + 1] = 0.48 - y * 0.04; cols[i * 3 + 2] = 0.22;
      }
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })));
  buildCutawaySkirt(group, W, D, 60, 44, heightFn, -2.0);

  const oceanMat = createGerstnerOceanMaterial({ deepColor: 0x05284c, shallowColor: 0x0c4a6e, shoreX: 99.0, waveAmp: 0.72, opacity: 0.9 });
  oceanMaterials.push(oceanMat);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(7.2, D - 0.1, 64, 56).rotateX(-Math.PI / 2), oceanMat);
  ocean.position.set(4.4, 0.02, 0);
  group.add(ocean);

  // Position of Western Pacific Subtropical High (西太副高脊线北跳: May +3.2 -> June +1.6 -> July -0.4)
  const ridgeZ = season === 'may' ? 3.2 : season === 'june' ? 1.6 : -0.4;
  const rainZ = ridgeZ - 2.35; // Rainband forms along the NORTHERN flank of the Subtropical High!

  // Glowing Translucent High-Pressure Subsidence Dome (副高动力下沉增温气柱)
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 36, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhongMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.35, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide })
  );
  dome.scale.set(1.45, 0.95, 0.88);
  dome.position.set(2.2, 0.1, ridgeZ);
  group.add(dome);

  // Downward Subsidence Warming Arrows inside the Subtropical High Core!
  for (const dx of [-1.2, 0, 1.2]) {
    const subPts = [new THREE.Vector3(2.2 + dx, 4.4, ridgeZ), new THREE.Vector3(2.2 + dx, 0.5, ridgeZ)];
    const sMat = createFlowRibbonMaterial(0xfbbf24, 0.55, 2.5, 0.94);
    flowMaterials.push(sMat);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(subPts), 24, 0.08, 8, false), sMat));
  }

  // Clockwise Warm Moist Airflow gliding along Western/Northern Flank of Subtropical High into China!
  for (const offset of [-0.5, 0.2]) {
    const pts = [
      new THREE.Vector3(5.6, 0.65, ridgeZ + 1.4 + offset),
      new THREE.Vector3(0.4, 0.95, ridgeZ + 0.9 + offset),
      new THREE.Vector3(-2.6, 1.35, ridgeZ - 0.6 + offset),
      new THREE.Vector3(-1.2, 1.65, rainZ + 0.2),
      new THREE.Vector3(2.4, 1.5, rainZ)
    ];
    const m = createFlowRibbonMaterial(0x2dd4bf, 0.62, 4.0, 0.95);
    flowMaterials.push(m);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.075, 8, false), m));
  }

  // Cold Northerly Air colliding with Warm Moist Air at Rainband!
  for (const x of [-3.2, -0.8, 1.2]) {
    const cPts = [new THREE.Vector3(x, 1.6, -5.2), new THREE.Vector3(x, 1.5, rainZ - 0.3)];
    const cMat = createFlowRibbonMaterial(0x38bdf8, 0.5, 2.5, 0.88);
    flowMaterials.push(cMat);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cPts), 24, 0.065, 8, false), cMat));
  }

  // Frontal Rainband Clouds (华南前汛期 / 江淮梅雨 / 华北东北雨季)
  const cSpecs = [];
  for (let i = 0; i < 34; i++) {
    cSpecs.push({ x: -4.8 + Math.random() * 8.2, y: 2.3 + Math.random() * 0.85, z: rainZ + (Math.random() - 0.5) * 1.4, sx: 1.75, sy: 1.05, opacity: 0.7 });
  }
  buildVolumetricClouds(group, cSpecs);

  const rainNames = {
    may: ['5月 · 华南前汛期雨带', '副高脊线位于 15°–20°N · 暖湿气流登陆华南'],
    june: ['6月 · 江淮准静止锋“梅雨”带', '副高北跳至 20°–25°N · 冷暖拉锯阴雨连绵'],
    july: ['7–8月 · 华北东北雨季', '副高北跳至 25°–30°N · 锋面雨带推进至北方']
  };
  createAnchoredLabel(group, new THREE.Vector3(2.2, 2.7, ridgeZ), new THREE.Vector3(3.4, 4.8, ridgeZ + 0.6), season === 'july' ? '西太副高 (H) · 长江中下游伏旱' : '西太平洋副热带高压 (H)', '高空辐合动力下沉增温 · 晴热少雨 (顺时针辐散)', '#f97316', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(-1.4, 2.7, rainZ), new THREE.Vector3(-2.6, 4.9, rainZ - 0.6), rainNames[season][0], rainNames[season][1], '#38bdf8', 0.68);
}
