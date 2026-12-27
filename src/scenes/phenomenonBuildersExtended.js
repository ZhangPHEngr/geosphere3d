import * as THREE from 'three';
import {
  fbm2D,
  ridgeNoise2D,
  createAnchoredLabel,
  createCalloutLabel,
  createGerstnerOceanMaterial,
  createFlowRibbonMaterial,
  getCloudPuffTexture,
  getGlowTexture
} from '../shaders/visualUtils.js';
import {
  buildCutawaySkirt,
  buildInstancedForest,
  buildVolumetricClouds,
  addStudioLighting
} from './dioramaHelpers.js';

/* =========================================================
   9. WATER CYCLE & URBANIZATION (海陆间水循环与城市内涝)
   ========================================================= */
export function buildWaterCycle(ctx) {
  const { group, params, flowMaterials, oceanMaterials } = ctx;
  addStudioLighting(group);
  const isUrban = params.waterUrban;
  const W = 16, D = 10;

  const heightFn = (x, z) => {
    if (x < -3.2) return -1.35 + fbm2D(x * 0.4, z * 0.4, 3) * 0.18;
    const riverZ = Math.sin(x * 0.65) * 1.4;
    const riverDist = Math.abs(z - riverZ);
    const riverCut = x > -3.2 && x < 4.5 ? Math.exp(-riverDist * riverDist * 2.2) * 0.55 : 0;
    const mtn = THREE.MathUtils.smoothstep(x, 1.8, 7.6) * 3.9 + ridgeNoise2D(x * 0.48 + 5, z * 0.48 + 2, 4) * 1.15 * THREE.MathUtils.smoothstep(x, 1.5, 6.8);
    const plain = THREE.MathUtils.smoothstep(x, -3.2, -1.6) * 0.48;
    return plain + mtn - riverCut - 0.1;
  };

  const geo = new THREE.PlaneGeometry(W, D, 140, 88);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const forest = [];

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightFn(x, z);
    pos.setY(i, y);
    const n = fbm2D(x * 1.1, z * 1.1, 3);
    const riverZ = Math.sin(x * 0.65) * 1.4;
    const inRiver = x > -3.2 && x < 4.5 && Math.abs(z - riverZ) < 0.42;

    if (x < -3.0) { cols[i * 3] = 0.12; cols[i * 3 + 1] = 0.25; cols[i * 3 + 2] = 0.36; }
    else if (inRiver) { cols[i * 3] = 0.08; cols[i * 3 + 1] = 0.56; cols[i * 3 + 2] = 0.85; }
    else if (y > 3.25) { cols[i * 3] = 0.94; cols[i * 3 + 1] = 0.96; cols[i * 3 + 2] = 0.99; }
    else if (isUrban && x > -2.0 && x < 2.2) {
      // Impervious concrete urban surface
      cols[i * 3] = 0.42 + n * 0.08; cols[i * 3 + 1] = 0.45 + n * 0.08; cols[i * 3 + 2] = 0.50 + n * 0.08;
    } else {
      cols[i * 3] = 0.16 + n * 0.08; cols[i * 3 + 1] = 0.48 + n * 0.14; cols[i * 3 + 2] = 0.22 + n * 0.06;
      if (i % 18 === 0 && x > -2.0 && x < 4.2 && !inRiver && Math.abs(z) < 4.3 && y > 0.35 && y < 2.3) {
        forest.push({ x, y, z, scale: 0.72 + Math.random() * 0.45 });
      }
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })));
  buildCutawaySkirt(group, W, D, 70, 44, heightFn, -2.5);
  buildInstancedForest(group, forest);

  if (isUrban) {
    const bMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, metalness: 0.25 });
    for (let i = 0; i < 24; i++) {
      const bx = -1.6 + (i % 6) * 0.62;
      const bz = -3.2 + Math.floor(i / 6) * 2.1 + (Math.random() - 0.5) * 0.4;
      if (Math.abs(bz - Math.sin(bx * 0.65) * 1.4) < 0.75) continue;
      const bh = 0.35 + Math.random() * 0.95;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.36, bh, 0.36), bMat);
      b.position.set(bx, heightFn(bx, bz) + bh / 2, bz);
      group.add(b);
    }
  }

  // Left Ocean (Gerstner)
  const oceanMat = createGerstnerOceanMaterial({ shoreX: -2.6, waveAmp: 0.8, opacity: 0.88 });
  oceanMaterials.push(oceanMat);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(5.6, D - 0.1, 60, 60).rotateX(-Math.PI / 2), oceanMat);
  ocean.position.set(-5.2, 0.0, 0);
  group.add(ocean);

  // 1. Evaporation Ribbons (Ocean -> Sky)
  for (const z of [-2.2, 0, 2.2]) {
    const pts = [new THREE.Vector3(-5.8, 0.25, z), new THREE.Vector3(-5.5, 2.3, z), new THREE.Vector3(-4.6, 4.4, z)];
    const m = createFlowRibbonMaterial(0xfbbf24, 0.55, 2.5, 0.88);
    flowMaterials.push(m);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.055, 8, false), m));
  }

  // 2. Moisture Transport Ribbons (Sky Ocean -> Mountains)
  for (const z of [-2.0, 0, 2.0]) {
    const pts = [new THREE.Vector3(-4.6, 4.4, z), new THREE.Vector3(0, 4.85, z), new THREE.Vector3(5.2, 4.75, z)];
    const m = createFlowRibbonMaterial(0x38bdf8, 0.55, 3.0, 0.9);
    flowMaterials.push(m);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.065, 8, false), m));
  }

  // 3. Surface River Runoff Ribbon (Mountain -> Ocean)
  const rPts = [];
  for (let i = 0; i <= 32; i++) {
    const x = THREE.MathUtils.lerp(4.8, -3.2, i / 32);
    const z = Math.sin(x * 0.65) * 1.4;
    rPts.push(new THREE.Vector3(x, heightFn(x, z) + 0.14, z));
  }
  const surfMat = createFlowRibbonMaterial(isUrban ? 0xf43f5e : 0x0ea5e9, isUrban ? 0.95 : 0.52, 4.0, 0.96);
  flowMaterials.push(surfMat);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rPts), 56, isUrban ? 0.15 : 0.09, 8, false), surfMat));

  // 4. Subsurface Groundwater Aquifer Flow (Visible along Front Cutaway)
  const gwPts = [
    new THREE.Vector3(4.5, -0.8, D / 2 + 0.06),
    new THREE.Vector3(1.2, -1.25, D / 2 + 0.06),
    new THREE.Vector3(-3.0, -1.45, D / 2 + 0.06)
  ];
  const gwMat = createFlowRibbonMaterial(0x22d3ee, isUrban ? 0.18 : 0.45, 3.0, isUrban ? 0.35 : 0.92);
  flowMaterials.push(gwMat);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gwPts), 40, isUrban ? 0.04 : 0.095, 8, false), gwMat));

  // Mountain Rain Clouds & Rain Curtain
  const cSpecs = [];
  for (let i = 0; i < 32; i++) {
    cSpecs.push({ x: 2.2 + Math.random() * 4.5, y: 4.5 + Math.random() * 0.9, z: (Math.random() - 0.5) * 7.2, sx: 1.7, sy: 1.0, opacity: 0.65 });
  }
  buildVolumetricClouds(group, cSpecs);

  const rCount = 260;
  const rPos = new Float32Array(rCount * 6);
  const rMeta = [];
  for (let i = 0; i < rCount; i++) rMeta.push({ x: 1.8 + Math.random() * 4.8, y: 1.4 + Math.random() * 3.2, z: (Math.random() - 0.5) * 6.5 });
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  const rainLines = new THREE.LineSegments(rGeo, new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.68 }));
  group.add(rainLines);

  createAnchoredLabel(group, new THREE.Vector3(-5.2, 2.5, 0), new THREE.Vector3(-5.2, 4.2, 1.5), '海洋蒸发', '太阳辐射驱动液态水汽化', '#fbbf24', 0.66);
  createAnchoredLabel(group, new THREE.Vector3(0.4, 4.9, 0), new THREE.Vector3(0.4, 6.2, 0), '高空水汽输送', '海陆间水循环纽带', '#38bdf8', 0.66);
  createAnchoredLabel(group, new THREE.Vector3(0.2, 0.5, 0.2), new THREE.Vector3(0.2, 2.3, 2.4), isUrban ? '城市硬化 · 地表径流暴增内涝' : '地表径流 + 下渗地下径流', isUrban ? '下渗锐减 · 地下水位下降' : '涵养水源 · 淡水持续更新', isUrban ? '#f43f5e' : '#2dd4bf', 0.66);

  ctx.activeObjects = { rainLines, rMeta };
}

/* =========================================================
   10. MOUNTAIN-VALLEY BREEZE & COLD POOL FOG (山谷风与谷底逆温)
   ========================================================= */
export function buildValleyBreeze(ctx) {
  const { group, params, flowMaterials } = ctx;
  addStudioLighting(group);
  const isDay = params.valleyTime === 'day';
  const W = 16, D = 10.5;

  const heightFn = (x, z) => {
    // Deep V-shaped valley along x = 0, twin ridges at x = ±6.2
    const vShape = Math.pow(Math.abs(x) / 6.2, 1.45) * 4.2;
    const ridge = ridgeNoise2D(x * 0.45 + 3, z * 0.45 + 7, 5) * 1.15 * THREE.MathUtils.clamp(Math.abs(x) / 4.0, 0.08, 1.0);
    return vShape + ridge - 0.8;
  };

  const geo = new THREE.PlaneGeometry(W, D, 140, 90);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const forest = [];

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightFn(x, z);
    pos.setY(i, y);
    const n = fbm2D(x * 1.2, z * 1.2, 3);
    const dim = isDay ? 1.0 : 0.55;

    if (Math.abs(x) < 0.55) { cols[i * 3] = 0.08 * dim; cols[i * 3 + 1] = 0.45 * dim; cols[i * 3 + 2] = 0.78 * dim; }
    else if (y > 3.2) { cols[i * 3] = 0.90 * dim; cols[i * 3 + 1] = 0.93 * dim; cols[i * 3 + 2] = 0.97 * dim; }
    else {
      cols[i * 3] = (0.18 + n * 0.08) * dim; cols[i * 3 + 1] = (0.48 + n * 0.14) * dim; cols[i * 3 + 2] = (0.22 + n * 0.06) * dim;
      if (i % 18 === 0 && Math.abs(x) > 1.1 && Math.abs(x) < 5.6 && Math.abs(z) < 4.5 && y < 2.6) {
        forest.push({ x, y, z, scale: 0.72 + Math.random() * 0.45 });
      }
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })));
  buildCutawaySkirt(group, W, D, 70, 45, heightFn, -2.2);
  buildInstancedForest(group, forest);

  // Valley Floor Village Houses (Glowing warm windows at night!)
  const houseMat = new THREE.MeshStandardMaterial({ color: isDay ? 0xe2e8f0 : 0xfbbf24, emissive: isDay ? 0x000000 : 0xf59e0b, emissiveIntensity: isDay ? 0 : 0.9 });
  for (let i = 0; i < 10; i++) {
    const hx = (i % 2 === 0 ? 1 : -1) * (0.75 + Math.random() * 0.45);
    const hz = -3.4 + i * 0.75;
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), houseMat);
    h.position.set(hx, heightFn(hx, hz) + 0.12, hz);
    group.add(h);
  }

  // Twin Symmetric Convection Circulation Loops (Day: Upslope Valley Breeze; Night: Downslope Mountain Breeze)
  for (const side of [-1, 1]) {
    for (const z of [-2.0, 0.2, 2.4]) {
      const slopePts = [];
      for (let k = 0; k <= 16; k++) {
        const t = k / 16;
        const x = isDay ? side * THREE.MathUtils.lerp(0.6, 5.8, t) : side * THREE.MathUtils.lerp(5.8, 0.6, t);
        slopePts.push(new THREE.Vector3(x, heightFn(x, z) + 0.55, z));
      }
      const m = createFlowRibbonMaterial(isDay ? 0xfb923c : 0x38bdf8, 0.55, 3.0, 0.92);
      flowMaterials.push(m);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(slopePts), 36, 0.06, 8, false), m));
    }
  }

  // Center Vertical Return Flow
  const centerPts = isDay
    ? [new THREE.Vector3(0, 4.4, 0), new THREE.Vector3(0, 0.6, 0)]
    : [new THREE.Vector3(0, 0.4, 0), new THREE.Vector3(0, 4.2, 0)];
  const cMat = createFlowRibbonMaterial(isDay ? 0x38bdf8 : 0xfb923c, 0.5, 2.5, 0.85);
  flowMaterials.push(cMat);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(centerPts), 24, 0.075, 8, false), cMat));

  // Day: Clouds atop ridges; Night: Dense Valley Floor Cold-Pool Inversion Fog + Night Rain Cloud!
  const cSpecs = [];
  if (isDay) {
    for (const side of [-5.5, 5.5]) {
      for (let i = 0; i < 14; i++) {
        cSpecs.push({ x: side + (Math.random() - 0.5) * 1.8, y: 4.5 + Math.random() * 0.8, z: (Math.random() - 0.5) * 7.2, sx: 1.6, sy: 1.0, opacity: 0.62 });
      }
    }
  } else {
    for (let i = 0; i < 36; i++) {
      cSpecs.push({ x: (Math.random() - 0.5) * 3.4, y: 0.25 + Math.random() * 0.9, z: (Math.random() - 0.5) * 8.2, sx: 2.0, sy: 0.75, color: 0x94a3b8, opacity: 0.58 });
    }
  }
  buildVolumetricClouds(group, cSpecs);

  createAnchoredLabel(group, new THREE.Vector3(-4.2, 2.5, 1.5), new THREE.Vector3(-4.2, 5.1, 1.5), isDay ? '白天 · 谷风沿坡爬升' : '夜晚 · 山风冷空气下泄', isDay ? '山坡受热快形成低压' : '山坡辐射冷却快 · 冷空气沉入谷底', isDay ? '#fb923c' : '#38bdf8', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(0, 0.8, 0), new THREE.Vector3(0.4, 5.4, 0), isDay ? '谷底气流下沉补充' : '谷底冷湖逆温与夜雨', isDay ? '谷地白天多晴朗' : '暖湿空气被抬升成云 · 雾霾易滞留', isDay ? '#38bdf8' : '#fbbf24', 0.68);
}

/* =========================================================
   11. ATMOSPHERIC HEATING & GREENHOUSE EFFECT (大气受热与温室效应)
   ========================================================= */
export function buildGreenhouse(ctx) {
  const { group, params, flowMaterials, oceanMaterials } = ctx;
  addStudioLighting(group);
  const co2 = params.co2Ppm; // 280 -> 800
  const ghNorm = THREE.MathUtils.clamp((co2 - 280) / 520, 0, 1);

  // Earth Surface Block (Left Ocean + Right Land)
  const land = new THREE.Mesh(
    new THREE.BoxGeometry(7.5, 1.1, 7.2),
    new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.28 - ghNorm * 0.2, 0.52, 0.34), roughness: 0.88 })
  );
  land.position.set(3.75, -0.55, 0);
  group.add(land);

  const oceanMat = createGerstnerOceanMaterial({ shoreX: 0.1, waveAmp: 0.6, opacity: 0.88 });
  oceanMaterials.push(oceanMat);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 7.2, 48, 48).rotateX(-Math.PI / 2), oceanMat);
  ocean.position.set(-3.75, 0.0, 0);
  group.add(ocean);

  // Glowing Sun at Upper Left
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 24), new THREE.MeshBasicMaterial({ color: 0xfffbeb }));
  sun.position.set(-6.2, 6.4, -1.2);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: 0xffd166, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(6.5, 6.5, 1);
  glow.position.copy(sun.position);
  group.add(sun, glow);

  // Translucent Tropospheric Greenhouse Gas Blanket (CO2 / CH4 / H2O)
  const ghLayer = new THREE.Mesh(
    new THREE.BoxGeometry(15.2, 0.9, 7.2),
    new THREE.MeshPhongMaterial({
      color: new THREE.Color().setHSL(0.08 - ghNorm * 0.06, 0.85, 0.52),
      emissive: 0x9a3412,
      emissiveIntensity: 0.15 + ghNorm * 0.55,
      transparent: true,
      opacity: 0.16 + ghNorm * 0.32,
      depthWrite: false
    })
  );
  ghLayer.position.set(0, 3.85, 0);
  group.add(ghLayer);

  // Cloud patch reflecting part of solar shortwave
  buildVolumetricClouds(group, [
    { x: -3.2, y: 3.8, z: 0.4, sx: 2.4, sy: 1.2, opacity: 0.78 },
    { x: -2.4, y: 3.9, z: -0.4, sx: 2.0, sy: 1.0, opacity: 0.7 }
  ]);

  // 1. Solar Shortwave Incoming (Golden) -> Surface
  for (const xTarget of [-1.2, 1.5, 4.0]) {
    const pts = [sun.position.clone(), new THREE.Vector3(xTarget, 0.15, 0.4)];
    const m = createFlowRibbonMaterial(0xfde047, 0.68, 3.0, 0.95);
    flowMaterials.push(m);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.075, 8, false), m));
  }
  // Reflected Shortwave off cloud (Atmospheric Attenuation)
  const refPts = [sun.position.clone(), new THREE.Vector3(-3.0, 3.9, 0.2), new THREE.Vector3(-0.8, 6.5, 0.2)];
  const refMat = createFlowRibbonMaterial(0xfef08a, 0.6, 3.0, 0.72);
  flowMaterials.push(refMat);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(refPts), 32, 0.05, 8, false), refMat));

  // 2. Terrestrial Longwave Upward (Orange-Red)
  for (const x of [-0.5, 2.2, 4.8]) {
    const pts = [new THREE.Vector3(x, 0.15, -0.5), new THREE.Vector3(x, 3.8, -0.5)];
    const m = createFlowRibbonMaterial(0xf97316, 0.5, 2.5, 0.92);
    flowMaterials.push(m);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.085, 8, false), m));
  }

  // 3. Atmospheric Counter-Radiation Downward (scales dramatically with CO2!)
  const backRadius = 0.055 + ghNorm * 0.11;
  for (const x of [0.6, 3.2, 5.6]) {
    const pts = [new THREE.Vector3(x, 3.7, 0.8), new THREE.Vector3(x, 0.18, 0.8)];
    const m = createFlowRibbonMaterial(0xf43f5e, 0.45 + ghNorm * 0.55, 2.8, 0.65 + ghNorm * 0.35);
    flowMaterials.push(m);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, backRadius, 8, false), m));
  }

  // Escaping Infrared to Space (shrinks as CO2 rises)
  const escPts = [new THREE.Vector3(4.8, 4.2, -0.5), new THREE.Vector3(5.6, 6.6, -0.5)];
  const escMat = createFlowRibbonMaterial(0xfb923c, 0.45, 2.0, 0.85 - ghNorm * 0.55);
  flowMaterials.push(escMat);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(escPts), 20, Math.max(0.03, 0.09 - ghNorm * 0.055), 8, false), escMat));

  createAnchoredLabel(group, new THREE.Vector3(-2.6, 4.1, 0.4), new THREE.Vector3(-2.8, 5.7, 1.4), '大气削弱作用 (反射/散射)', '云层反射部分太阳短波', '#fde047', 0.66);
  createAnchoredLabel(group, new THREE.Vector3(2.2, 2.0, -0.5), new THREE.Vector3(1.5, 5.5, -1.6), `温室气体层 (CO₂ ${co2} ppm)`, '吸收地面长波红外辐射', '#f97316', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(4.5, 2.0, 0.8), new THREE.Vector3(5.0, 3.0, 2.6), '大气逆辐射 (保温作用)', `CO₂ 越高逆辐射越强 · 升温 +${(ghNorm * 3.8).toFixed(1)}°C`, '#f43f5e', 0.68);
}

/* =========================================================
   12. PLATE TECTONICS: SUBDUCTION TRENCH VS MID-OCEAN RIDGE (板块构造)
   ========================================================= */
export function buildPlateTectonics(ctx) {
  const { group, params, flowMaterials, oceanMaterials } = ctx;
  addStudioLighting(group, -3.5);
  const isSub = params.plateMode === 'subduction';

  // Glowing Deep Asthenosphere Mantle Chamber
  const mantle = new THREE.Mesh(
    new THREE.BoxGeometry(15.6, 1.6, 7.0),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xef4444, emissiveIntensity: 0.65, roughness: 0.7 })
  );
  mantle.position.y = -2.5;
  group.add(mantle);

  if (isSub) {
    // Left Oceanic Lithosphere bending downward into Mantle (Subduction Slab!)
    const slabShape = new THREE.Shape();
    slabShape.moveTo(-7.8, -0.2);
    slabShape.lineTo(-1.2, -0.2);
    slabShape.quadraticCurveTo(0.8, -0.35, 3.2, -2.5);
    slabShape.lineTo(2.0, -2.8);
    slabShape.quadraticCurveTo(0.0, -1.1, -1.5, -1.05);
    slabShape.lineTo(-7.8, -1.05);
    const slabGeo = new THREE.ExtrudeGeometry(slabShape, { depth: 6.8, bevelEnabled: false });
    slabGeo.translate(0, 0, -3.4);
    group.add(new THREE.Mesh(slabGeo, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 })));

    // Right Continental Plate + Volcanic Arc Mountain Range
    const W = 8.4, D = 6.9;
    const hFn = (x, z) => {
      const lx = x; // relative to center +3.5
      const arc = Math.exp(-Math.pow((lx - 0.1) / 1.8, 2)) * 2.9 + ridgeNoise2D(lx * 0.7 + 2, z * 0.7 + 4, 4) * 0.85;
      const trenchLip = THREE.MathUtils.smoothstep(lx, -4.2, -2.5) * 1.1;
      return trenchLip + arc - 0.6;
    };
    const cGeo = new THREE.PlaneGeometry(W, D, 80, 60);
    cGeo.rotateX(-Math.PI / 2);
    const pos = cGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = hFn(x, z);
      pos.setY(i, y);
      if (y > 2.65) { cols[i * 3] = 0.85; cols[i * 3 + 1] = 0.25; cols[i * 3 + 2] = 0.12; } // Volcanic crater glow
      else if (y > 1.4) { cols[i * 3] = 0.36; cols[i * 3 + 1] = 0.34; cols[i * 3 + 2] = 0.32; }
      else { cols[i * 3] = 0.22; cols[i * 3 + 1] = 0.48; cols[i * 3 + 2] = 0.24; }
    }
    cGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    cGeo.computeVertexNormals();
    const contMesh = new THREE.Mesh(cGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }));
    contMesh.position.x = 3.6;
    group.add(contMesh);

    const contBlock = new THREE.Mesh(new THREE.BoxGeometry(W - 0.05, 2.2, D - 0.05), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 }));
    contBlock.position.set(3.6, -0.85, 0);
    group.add(contBlock);

    // Gerstner Deep Ocean & Trench on Left
    const oceanMat = createGerstnerOceanMaterial({ shoreX: -0.6, waveAmp: 0.75, opacity: 0.82 });
    oceanMaterials.push(oceanMat);
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 6.8, 60, 48).rotateX(-Math.PI / 2), oceanMat);
    ocean.position.set(-3.7, 0.75, 0);
    group.add(ocean);

    // Glowing Subduction Motion Ribbons + Rising Magma Plume -> Volcano Eruption
    const subPts = [new THREE.Vector3(-7.0, -0.55, 3.46), new THREE.Vector3(-1.3, -0.55, 3.46), new THREE.Vector3(2.4, -2.4, 3.46)];
    const sMat = createFlowRibbonMaterial(0x38bdf8, 0.42, 3.0, 0.95);
    const magPts = [new THREE.Vector3(2.5, -2.2, 0), new THREE.Vector3(3.4, 0.4, 0), new THREE.Vector3(3.7, 3.3, 0)];
    const mMat = createFlowRibbonMaterial(0xf97316, 0.65, 2.5, 0.98);
    flowMaterials.push(sMat, mMat);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(subPts), 40, 0.11, 8, false), sMat));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(magPts), 32, 0.24, 10, false), mMat));

    // Volcanic Ash Plume
    const ash = [];
    for (let i = 0; i < 22; i++) {
      const f = i / 22;
      ash.push({ x: 3.7 + f * 2.4 + (Math.random() - 0.5) * 0.6, y: 3.4 + f * 2.2, z: (Math.random() - 0.5) * 1.2, sx: 1.0 + f * 1.6, sy: 0.8 + f * 1.1, color: i < 5 ? 0xf97316 : 0x64748b, opacity: 0.68 });
    }
    buildVolumetricClouds(group, ash);

    createAnchoredLabel(group, new THREE.Vector3(-1.0, -0.3, 2.0), new THREE.Vector3(-2.6, 2.7, 2.4), '深海海沟 (俯冲消亡带)', '密度大的大洋板块向下俯冲', '#38bdf8', 0.68);
    createAnchoredLabel(group, new THREE.Vector3(3.7, 3.3, 0), new THREE.Vector3(4.0, 5.4, 0), '火山弧与岩浆房', '板块俯冲脱水熔融引发火山地震', '#f97316', 0.68);
  } else {
    // Divergent Mid-Ocean Ridge & Seafloor Spreading
    for (const side of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.35, 6.8), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }));
      plate.position.set(side * 4.3, -1.05, 0);
      const ridgeLip = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.4, 1.1, 6), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92 }));
      ridgeLip.scale.set(1.0, 1.0, 4.2);
      ridgeLip.position.set(side * 1.45, -0.35, 0);
      group.add(plate, ridgeLip);

      const spreadPts = [new THREE.Vector3(0, -2.2, 3.48), new THREE.Vector3(side * 0.9, -0.8, 3.48), new THREE.Vector3(side * 6.8, -0.8, 3.48)];
      const m = createFlowRibbonMaterial(0xf97316, 0.52, 3.5, 0.95);
      flowMaterials.push(m);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spreadPts), 40, 0.13, 8, false), m));
    }
    // Glowing Central Rift Lava Spine
    const rift = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 6.6), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    rift.position.set(0, -1.25, 0);
    group.add(rift);

    const oceanMat = createGerstnerOceanMaterial({ shoreX: 99.0, waveAmp: 0.72, opacity: 0.68 });
    oceanMaterials.push(oceanMat);
    group.add(new THREE.Mesh(new THREE.PlaneGeometry(15.6, 6.8, 64, 40).rotateX(-Math.PI / 2), oceanMat).translateY(1.2));

    createAnchoredLabel(group, new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(0, 3.4, 0), '大洋中脊裂谷 (生长边界)', '地幔热柱上涌 · 岩浆冷凝成新生洋壳', '#f97316', 0.68);
    createAnchoredLabel(group, new THREE.Vector3(4.5, -0.8, 3.4), new THREE.Vector3(4.6, 2.2, 3.4), '海底扩张双向推移', '岩石年龄由中脊向两侧递增', '#fbbf24', 0.66);
  }
}

/* =========================================================
   13. RIVER MEANDER & OXBOW LAKE EVOLUTION (曲流与牛轭湖)
   ========================================================= */
export function buildRiverMeander(ctx) {
  const { group, params, flowMaterials } = ctx;
  addStudioLighting(group);
  const stage = params.meanderStage / 100; // 0.0 -> 1.0
  const isCutoff = stage > 0.78;
  const W = 16, D = 10.5;

  const bendAmp = 0.65 + Math.min(stage, 0.85) * 3.85;
  const riverCenterZ = (x) => Math.sin(x * 0.56) * bendAmp;

  const heightFn = (x, z) => {
    const cz = riverCenterZ(x);
    let d = Math.abs(z - cz);
    if (isCutoff && Math.abs(x) < 3.6) {
      // Short-circuit straight flood cutoff channel + abandoned oxbow loop!
      const dCut = Math.abs(z);
      d = Math.min(d, dCut * 0.95);
    }
    const channel = Math.exp(-d * d * 2.4) * 1.15;
    return 0.45 + fbm2D(x * 0.4, z * 0.4, 3) * 0.25 - channel;
  };

  const geo = new THREE.PlaneGeometry(W, D, 150, 100);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const forest = [];

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightFn(x, z);
    pos.setY(i, y);
    const n = fbm2D(x * 1.2, z * 1.2, 3);

    if (y < -0.08) {
      // River water / Oxbow Lake
      const isOxbowWater = isCutoff && Math.abs(x) < 3.4 && Math.abs(z) > 1.2;
      cols[i * 3] = isOxbowWater ? 0.06 : 0.05;
      cols[i * 3 + 1] = isOxbowWater ? 0.56 : 0.48;
      cols[i * 3 + 2] = isOxbowWater ? 0.65 : 0.84;
    } else if (y < 0.28) {
      // Sandy convex point bar deposit
      cols[i * 3] = 0.80 + n * 0.06; cols[i * 3 + 1] = 0.72 + n * 0.05; cols[i * 3 + 2] = 0.48;
    } else {
      // Lush alluvial floodplain
      cols[i * 3] = 0.18 + n * 0.08; cols[i * 3 + 1] = 0.52 + n * 0.12; cols[i * 3 + 2] = 0.24;
      if (i % 28 === 0 && Math.abs(x) < 7.2 && Math.abs(z) < 4.6 && y > 0.42) {
        forest.push({ x, y, z, scale: 0.65 + Math.random() * 0.35 });
      }
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 })));
  buildCutawaySkirt(group, W, D, 75, 50, heightFn, -1.8);
  buildInstancedForest(group, forest);

  // Flowing Main River Ribbon
  const pts = [];
  for (let i = 0; i <= 52; i++) {
    const x = -7.6 + (i / 52) * 15.2;
    const z = isCutoff && Math.abs(x) < 3.6 ? Math.sin(x * 0.4) * 0.25 : riverCenterZ(x);
    pts.push(new THREE.Vector3(x, 0.08, z));
  }
  const m = createFlowRibbonMaterial(0x38bdf8, 0.68, 5.0, 0.95);
  flowMaterials.push(m);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.14, 8, false), m));

  const apexX = Math.PI / (2 * 0.56);
  const apexZ = bendAmp;
  createAnchoredLabel(group, new THREE.Vector3(apexX, 0.25, apexZ + 0.55), new THREE.Vector3(apexX + 0.8, 2.7, apexZ + 0.8), isCutoff ? '废弃弯道形成牛轭湖' : '凹岸 · 流速快受侵蚀', isCutoff ? '洪水自然裁弯取直 · 泥沙淤塞封口' : '水深岸陡 · 适合建港', isCutoff ? '#2dd4bf' : '#f43f5e', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(apexX, 0.25, apexZ - 1.1), new THREE.Vector3(apexX - 2.6, 2.4, apexZ - 1.4), '凸岸 · 泥沙堆积边滩', '流速缓慢 · 形成肥沃河漫滩', '#fbbf24', 0.66);
}

/* =========================================================
   14. KARST PEAK FOREST & UNDERGROUND CAVE (喀斯特地貌与溶洞)
   ========================================================= */
export function buildKarst(ctx) {
  const { group, flowMaterials } = ctx;
  addStudioLighting(group, -3.5);
  const W = 15, D = 9.5;

  // Steep Guilin Conical Limestone Peak Forest + Central Sinkhole
  const peaks = [[-5.2, -2.2, 3.6, 1.5], [-2.0, -2.8, 4.1, 1.4], [2.4, -2.4, 3.8, 1.6], [5.4, -1.6, 3.4, 1.4], [-4.5, 2.0, 3.2, 1.3], [4.6, 2.2, 3.5, 1.5]];
  const heightFn = (x, z) => {
    let h = 0.65;
    for (const [px, pz, ph, pr] of peaks) {
      const d = Math.hypot(x - px, z - pz);
      h += Math.exp(-(d * d) / (pr * pr)) * ph;
    }
    // Central Sinkhole Funnel (天坑漏斗)
    const sd = Math.hypot(x - 0.2, z - 0.6);
    if (sd < 1.9) h -= Math.cos((sd / 1.9) * (Math.PI / 2)) * 1.45;
    return h + fbm2D(x * 0.8, z * 0.8, 3) * 0.28;
  };

  const geo = new THREE.PlaneGeometry(W, D, 130, 84);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightFn(x, z);
    pos.setY(i, y);
    const n = fbm2D(x * 1.5, z * 1.5, 3);
    if (y > 2.2) { cols[i * 3] = 0.48 + n * 0.12; cols[i * 3 + 1] = 0.50 + n * 0.1; cols[i * 3 + 2] = 0.46; } // Exposed karst limestone
    else { cols[i * 3] = 0.14 + n * 0.08; cols[i * 3 + 1] = 0.46 + n * 0.14; cols[i * 3 + 2] = 0.24; }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));

  // Limestone Cutaway Block with Hollow Front Cavern Window!
  const limeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, 3.2, 2.2), limeMat);
  backWall.position.set(0, -1.1, -3.5);
  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.2, D), limeMat);
  leftPillar.position.set(-6.3, -1.1, 0);
  const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.2, D), limeMat);
  rightPillar.position.set(6.3, -1.1, 0);
  const caveFloor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.5, D), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95 }));
  caveFloor.position.set(0, -2.9, 0);
  group.add(backWall, leftPillar, rightPillar, caveFloor);

  // Glowing Cave Illumination Light
  const caveLight = new THREE.PointLight(0x38bdf8, 4.5, 11);
  caveLight.position.set(0, -1.3, 1.5);
  group.add(caveLight);

  // Stalactites (石钟乳), Stalagmites (石笋) & Limestone Columns (石柱) inside Cavern!
  const calcMat = new THREE.MeshStandardMaterial({ color: 0xd6c7a9, roughness: 0.62 });
  for (let i = 0; i < 18; i++) {
    const cx = -4.5 + i * 0.52;
    const cz = -1.6 + (i % 3) * 1.8;
    const hTop = 0.65 + (i % 4) * 0.28;
    const stalactite = new THREE.Mesh(new THREE.ConeGeometry(0.16, hTop, 8), calcMat);
    stalactite.rotation.x = Math.PI;
    stalactite.position.set(cx, 0.35 - hTop / 2, cz);
    group.add(stalactite);

    if (i % 2 === 0) {
      const hBot = 0.75 + ((i * 3) % 4) * 0.26;
      const stalagmite = new THREE.Mesh(new THREE.ConeGeometry(0.19, hBot, 8), calcMat);
      stalagmite.position.set(cx, -2.65 + hBot / 2, cz);
      group.add(stalagmite);
    }
  }
  // Iconic Joined Karst Column
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.0, 10), calcMat);
  col.position.set(-2.2, -1.15, 1.2);
  group.add(col);

  // Glowing Underground River winding through Cavern + Percolating CO2 Water from Sinkhole
  const uPts = [new THREE.Vector3(-4.8, -2.52, -0.8), new THREE.Vector3(-1.2, -2.52, 1.8), new THREE.Vector3(2.4, -2.52, 0.5), new THREE.Vector3(5.0, -2.52, 2.2)];
  const uMat = createFlowRibbonMaterial(0x00e5ff, 0.58, 4.0, 0.96);
  const dripPts = [new THREE.Vector3(0.2, 0.6, 0.6), new THREE.Vector3(0.2, -2.4, 0.6)];
  const dMat = createFlowRibbonMaterial(0x7dd3fc, 0.72, 3.0, 0.9);
  flowMaterials.push(uMat, dMat);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(uPts), 48, 0.22, 8, false), uMat));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(dripPts), 20, 0.07, 8, false), dMat));

  createAnchoredLabel(group, new THREE.Vector3(-2.0, 4.6, -2.8), new THREE.Vector3(-2.8, 5.8, -2.4), '喀斯特峰林与孤峰', '石灰岩长期流水溶蚀残留', '#2dd4bf', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(0.2, 0.4, 0.6), new THREE.Vector3(1.6, 2.8, 1.6), '漏斗天坑 · 酸性水下渗', 'CaCO₃ + H₂O + CO₂ ⇌ Ca(HCO₃)₂', '#fbbf24', 0.66);
  createAnchoredLabel(group, new THREE.Vector3(1.4, -2.3, 1.4), new THREE.Vector3(2.8, -1.1, 4.2), '溶洞石钟乳 · 地下暗河', '碳酸钙重新析出淀积成景', '#38bdf8', 0.68);
}

/* =========================================================
   15. VERTICAL ZONATION & SNOWLINE (山地垂直自然带谱与雪线)
   ========================================================= */
export function buildVerticalZonation(ctx) {
  const { group, params } = ctx;
  addStudioLighting(group);
  const lat = params.zonationLat; // 0 (Equator) -> 60 (High Lat)
  const snowShift = (lat / 60) * 2.4; // Higher latitude -> Lower snowline & fewer belts!
  const W = 14, D = 14;

  const heightFn = (x, z) => {
    const r = Math.hypot(x, z);
    const peak = Math.max(0, 5.4 - r * 0.78);
    const detail = ridgeNoise2D(x * 0.55 + 2, z * 0.55 + 5, 5) * 0.85 * Math.max(0, 1 - r / 7.5);
    return Math.max(0.05, peak + detail);
  };

  const geo = new THREE.PlaneGeometry(W, D, 140, 140);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const forest = [];

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightFn(x, z);
    pos.setY(i, y);

    // Windward/Moist South Slope (+Z) has LOWER snowline than Dry North Slope (-Z)!
    const aspectBias = z > 0 ? -0.35 : 0.35;
    const effElev = y + snowShift + aspectBias;

    if (effElev > 4.45) { // Permanent Snow & Glacier Belt
      cols[i * 3] = 0.95; cols[i * 3 + 1] = 0.97; cols[i * 3 + 2] = 1.0;
    } else if (effElev > 3.65) { // Alpine Scree / Tundra
      cols[i * 3] = 0.46; cols[i * 3 + 1] = 0.48; cols[i * 3 + 2] = 0.52;
    } else if (effElev > 2.85) { // Alpine Meadow
      cols[i * 3] = 0.56; cols[i * 3 + 1] = 0.68; cols[i * 3 + 2] = 0.24;
    } else if (effElev > 1.95) { // Subalpine Conifer Forest
      cols[i * 3] = 0.12; cols[i * 3 + 1] = 0.36; cols[i * 3 + 2] = 0.22;
      if (i % 34 === 0 && y > 0.35) forest.push({ x, y, z, scale: 0.62, hue: 0.42 });
    } else if (effElev > 1.05) { // Temperate Broadleaf Forest
      cols[i * 3] = 0.24; cols[i * 3 + 1] = 0.56; cols[i * 3 + 2] = 0.20;
      if (i % 32 === 0 && y > 0.25) forest.push({ x, y, z, scale: 0.72, hue: 0.32 });
    } else { // Tropical Rainforest / Evergreen Base Belt
      cols[i * 3] = 0.08; cols[i * 3 + 1] = 0.48; cols[i * 3 + 2] = 0.26;
      if (i % 30 === 0 && y > 0.15) forest.push({ x, y, z, scale: 0.8, hue: 0.37 });
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })));
  buildCutawaySkirt(group, W, D, 60, 60, heightFn, -1.6);
  buildInstancedForest(group, forest);

  const snowAltMeters = Math.max(1800, Math.round(5600 - lat * 58));
  const baseBeltName = lat < 15 ? '基带：热带雨林/季雨林' : lat < 35 ? '基带：亚热带常绿阔叶林' : lat < 50 ? '基带：温带落叶阔叶林' : '基带：亚寒带针叶林';

  createAnchoredLabel(group, new THREE.Vector3(0, 5.2, 0.6), new THREE.Vector3(0, 6.4, 0.8), `永久积雪冰川带 (雪线 ~${snowAltMeters}m)`, '迎风坡降水多雪线偏低 · 纬度越高雪线越低', '#e0f2fe', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(2.2, 2.8, 1.4), new THREE.Vector3(4.5, 4.0, 2.0), '针叶林 / 高山草甸带', '随海拔升高水热组合垂直更替', '#4ade80', 0.65);
  createAnchoredLabel(group, new THREE.Vector3(-3.8, 0.6, 2.6), new THREE.Vector3(-4.6, 2.4, 3.4), baseBeltName, `山体纬度 ${lat}°N · 带谱随纬度升高递减`, '#fbbf24', 0.66);
}

/* =========================================================
   16. 3D CUTAWAY TYPHOON ENGINE (台风三维剖切热力结构)
   ========================================================= */
export function buildTyphoon3D(ctx) {
  const { group, params, flowMaterials, oceanMaterials } = ctx;
  addStudioLighting(group, -2.5);
  const sst = params.typhoonSst; // 25 -> 31 C
  const power = THREE.MathUtils.clamp((sst - 24) / 7, 0.25, 1.0);

  // Warm Tropical Ocean Surface (Open Ocean -> shoreX = 99 so no coastal surf stripes)
  const oceanMat = createGerstnerOceanMaterial({ deepColor: 0x05284c, shallowColor: 0x0c4a6e, shoreX: 99.0, waveAmp: 0.6 + power * 0.9, opacity: 0.92 });
  oceanMaterials.push(oceanMat);
  group.add(new THREE.Mesh(new THREE.PlaneGeometry(16, 16, 80, 80).rotateX(-Math.PI / 2), oceanMat).translateY(-0.2));

  // 270-Degree Cutaway Volumetric Cloud Wall (Front-Right Quarter Sliced Open to Reveal Eye!)
  const puffTex = getCloudPuffTexture();
  const cloudGroup = new THREE.Group();
  for (let i = 0; i < 165; i++) {
    const angle = Math.PI * 0.45 + Math.random() * Math.PI * 1.52; // Leave 0°–80° open slice!
    const layer = Math.random();
    const r = layer < 0.35 ? 1.15 + Math.random() * 0.65 : 1.75 + Math.random() * 4.2;
    const h = layer < 0.35 ? 0.5 + Math.random() * 4.4 : 0.7 + Math.pow(r / 6.2, 0.5) * 3.8 + (Math.random() - 0.5) * 0.8;
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: puffTex,
        color: h < 1.8 ? 0x94a3b8 : 0xf8fafc,
        transparent: true,
        opacity: 0.48 + power * 0.22,
        depthWrite: false
      })
    );
    sp.position.set(Math.cos(angle) * r, h, Math.sin(angle) * r);
    const sc = (layer < 0.35 ? 1.55 : 2.05) * (0.75 + Math.random() * 0.5);
    sp.scale.set(sc, sc * 0.72, 1);
    cloudGroup.add(sp);
  }
  group.add(cloudGroup);

  // 1. Low-Level Counter-Clockwise Moist Spiral Inflow Ribbons
  for (let arm = 0; arm < 4; arm++) {
    const pts = [];
    const baseA = (arm * Math.PI) / 2;
    for (let k = 0; k <= 32; k++) {
      const t = k / 32;
      const r = THREE.MathUtils.lerp(6.4, 1.25, t);
      const a = baseA + t * 2.8;
      const y = t < 0.72 ? 0.35 + t * 0.4 : 0.65 + Math.pow((t - 0.72) / 0.28, 1.3) * 4.2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    const m = createFlowRibbonMaterial(0x22d3ee, 0.5 + power * 0.5, 4.0, 0.94);
    flowMaterials.push(m);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.08, 8, false), m));
  }

  // 2. Upper-Level Clockwise Anticyclonic Outflow Ribbons (15km Troposphere Top!)
  for (let arm = 0; arm < 4; arm++) {
    const pts = [];
    const baseA = (arm * Math.PI) / 2 + 0.4;
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      const r = THREE.MathUtils.lerp(1.4, 6.6, t);
      const a = baseA - t * 1.9; // Clockwise outflow!
      pts.push(new THREE.Vector3(Math.cos(a) * r, 4.85 - t * 0.45, Math.sin(a) * r));
    }
    const m = createFlowRibbonMaterial(0xa78bfa, 0.45 + power * 0.35, 3.5, 0.88);
    flowMaterials.push(m);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.07, 8, false), m));
  }

  // 3. Central Warm-Core Eye Subsidence (Amber downward column)
  const eyePts = [new THREE.Vector3(0, 4.7, 0), new THREE.Vector3(0, 0.3, 0)];
  const eMat = createFlowRibbonMaterial(0xfbbf24, 0.45, 2.5, 0.95);
  flowMaterials.push(eMat);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(eyePts), 20, 0.14, 10, false), eMat));

  createAnchoredLabel(group, new THREE.Vector3(0, 2.8, 0), new THREE.Vector3(1.6, 5.8, 1.2), '台风眼 · 暖心晴空下沉区', '绝热增温 · 气压最低 · 微风少云', '#fbbf24', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(-1.4, 2.5, 0.5), new THREE.Vector3(-4.2, 4.6, 2.2), '眼墙剧烈上升带', `SST ${sst}°C 潜热释放 · 风雨最强`, '#22d3ee', 0.66);
  createAnchoredLabel(group, new THREE.Vector3(3.6, 4.6, -2.5), new THREE.Vector3(4.5, 5.7, -2.2), '高空顺时针反气旋辐散', '对流层顶 (~15km) 抽吸排空维持低气压', '#a78bfa', 0.66);
}

/* =========================================================
   17. ATMOSPHERIC INVERSION & SMOG TRAPPING (逆温层与污染扩散)
   ========================================================= */
export function buildInversionSmog(ctx) {
  const { group, params } = ctx;
  addStudioLighting(group);
  const isInv = params.invMode === 'inversion';

  // Urban Ground Slab + City Skyline + 3 Red/White Industrial Chimneys
  const ground = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.8, 8.5), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }));
  ground.position.y = -0.4;
  group.add(ground);

  const bMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.22 });
  for (let i = 0; i < 28; i++) {
    const h = 0.45 + Math.random() * 1.35;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, h, 0.55), bMat);
    b.position.set(-2.2 + (i % 7) * 1.1, h / 2, -2.6 + Math.floor(i / 7) * 1.75);
    group.add(b);
  }
  const stackPositions = [[-5.6, -1.6], [-5.2, 0.6], [-5.8, 2.3]];
  for (const [sx, sz] of stackPositions) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.9, 12), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
    stack.position.set(sx, 0.95, sz);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.35, 12), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
    band.position.set(sx, 1.55, sz);
    group.add(stack, band);
  }

  // Translucent Warm Inversion Cap Layer (Glass Ceiling at y = 2.6!)
  if (isInv) {
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 0.85, 8.2),
      new THREE.MeshPhongMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.35, transparent: true, opacity: 0.28, depthWrite: false })
    );
    cap.position.y = 2.95;
    group.add(cap);
  }

  // 3D Vertical Temperature Profile (T-Z Curve) mounted on Right Back Wall!
  const axisX = 6.2;
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(axisX - 2.0, 0.1, -3.8), new THREE.Vector3(axisX + 1.4, 0.1, -3.8)]), new THREE.LineBasicMaterial({ color: 0x94a3b8 })));
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(axisX - 2.0, 0.1, -3.8), new THREE.Vector3(axisX - 2.0, 5.4, -3.8)]), new THREE.LineBasicMaterial({ color: 0x94a3b8 })));

  const tzPts = isInv
    ? [new THREE.Vector3(axisX - 0.8, 0.1, -3.7), new THREE.Vector3(axisX - 1.1, 2.2, -3.7), new THREE.Vector3(axisX + 0.8, 3.2, -3.7), new THREE.Vector3(axisX - 0.6, 5.3, -3.7)]
    : [new THREE.Vector3(axisX + 0.9, 0.1, -3.7), new THREE.Vector3(axisX - 1.3, 5.3, -3.7)];
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tzPts), 32, 0.08, 8, false), new THREE.MeshBasicMaterial({ color: isInv ? 0xf43f5e : 0x2dd4bf })));

  // Animated Smoke / Smog Plume Particles
  const puffTex = getCloudPuffTexture();
  const smokeGroup = new THREE.Group();
  const sMeta = [];
  for (let i = 0; i < 85; i++) {
    const st = stackPositions[i % 3];
    const prog = Math.random();
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: puffTex,
        color: isInv ? 0xd4a373 : 0xcbd5e1,
        transparent: true,
        opacity: isInv ? 0.56 : 0.36,
        depthWrite: false
      })
    );
    smokeGroup.add(sp);
    sMeta.push({ sp, sx: st[0], sz: st[1], prog, jitter: (Math.random() - 0.5) * 1.4 });
  }
  group.add(smokeGroup);

  createAnchoredLabel(group, new THREE.Vector3(0.5, isInv ? 2.9 : 4.2, 0), new THREE.Vector3(0.2, 5.4, 0.8), isInv ? '逆温盖层 (上暖下冷 dT/dz > 0)' : '正常递减层结 (不稳定对流)', isInv ? '强稳定层结锁死垂直扩散 · 雾霾重度积聚' : '烟羽自由向上湍流扩散 · 空气洁净', isInv ? '#f59e0b' : '#2dd4bf', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(axisX, 3.1, -3.7), new THREE.Vector3(5.6, 5.9, -3.0), 'T-Z 垂直气温廓线', isInv ? '逆温层气温随高度反常升高' : '正常递减率 -0.65°C/100m', isInv ? '#f43f5e' : '#38bdf8', 0.64);

  ctx.activeObjects = { sMeta, isInv };
}

/* =========================================================
   18. EXTRATROPICAL OCCLUDED CYCLONE LIFE CYCLE (温带锋面气旋与锢囚锋)
   ========================================================= */
export function buildOccludedCyclone(ctx) {
  const { group, params, flowMaterials } = ctx;
  addStudioLighting(group);
  const stage = params.cycloneStage; // 'wave' | 'mature' | 'occluded'

  // Base Synoptic Map Slab
  const base = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.5, 11.5), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }));
  base.position.y = -0.25;
  group.add(base);

  // Concentric Low-Pressure Isobar Rings around Cyclone Center (0, 0.05, 0)
  for (let r = 1.6; r <= 5.2; r += 1.2) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.05, 64), new THREE.MeshBasicMaterial({ color: 0x64748b, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);
  }

  // Warm Sector Angle narrows as Cold Front overtakes Warm Front!
  const warmStart = stage === 'wave' ? 0.15 : stage === 'mature' ? 0.35 : 0.72;
  const warmEnd = stage === 'wave' ? Math.PI - 0.15 : stage === 'mature' ? Math.PI * 0.78 : Math.PI * 0.82;
  const warmRadius = stage === 'occluded' ? 4.8 : 5.4;

  // Warm Air Sector (Coral Translucent Wedge)
  const wShape = new THREE.Shape();
  wShape.moveTo(0, 0);
  wShape.absarc(0, 0, warmRadius, warmStart, warmEnd, false);
  wShape.lineTo(0, 0);
  const wGeo = new THREE.ExtrudeGeometry(wShape, { depth: stage === 'occluded' ? 1.8 : 0.9, bevelEnabled: false });
  wGeo.rotateX(Math.PI / 2);
  const warmMesh = new THREE.Mesh(wGeo, new THREE.MeshPhongMaterial({ color: 0xf97316, transparent: true, opacity: 0.38, depthWrite: false }));
  warmMesh.position.y = stage === 'occluded' ? 2.1 : 0.95; // Lifted aloft during occlusion!
  group.add(warmMesh);

  // Cold Air Mass Surrounding (Blue Translucent Sector)
  const cShape = new THREE.Shape();
  cShape.moveTo(0, 0);
  cShape.absarc(0, 0, 5.4, warmEnd, warmStart + Math.PI * 2, false);
  cShape.lineTo(0, 0);
  const cGeo = new THREE.ExtrudeGeometry(cShape, { depth: 0.85, bevelEnabled: false });
  cGeo.rotateX(Math.PI / 2);
  const coldMesh = new THREE.Mesh(cGeo, new THREE.MeshPhongMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.32, depthWrite: false }));
  coldMesh.position.y = 0.88;
  group.add(coldMesh);

  // Occluded Front Spine (Purple glowing front near center when occluded!)
  if (stage === 'occluded') {
    const occPts = [new THREE.Vector3(0, 0.18, 0), new THREE.Vector3(Math.cos(0.75) * 2.2, 0.18, Math.sin(0.75) * 2.2)];
    const oMat = createFlowRibbonMaterial(0xa855f7, 0.45, 2.5, 0.98);
    flowMaterials.push(oMat);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(occPts), 24, 0.12, 8, false), oMat));
  }

  // Counter-Clockwise Cyclonic Spiral Wind Ribbons
  for (let arm = 0; arm < 3; arm++) {
    const pts = [];
    for (let k = 0; k <= 28; k++) {
      const t = k / 28;
      const r = THREE.MathUtils.lerp(5.6, 0.65, t);
      const a = (arm * Math.PI * 2) / 3 + t * 2.5;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0.45 + t * 2.1, Math.sin(a) * r));
    }
    const m = createFlowRibbonMaterial(arm === 0 ? 0xfb923c : 0x38bdf8, 0.55, 3.5, 0.92);
    flowMaterials.push(m);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.075, 8, false), m));
  }

  // Comma-Shaped Frontal Cloud Shield Aloft
  const cSpecs = [];
  for (let i = 0; i < 42; i++) {
    const f = i / 42;
    const a = f * 3.8 - 0.6;
    const r = 0.6 + f * 4.4;
    cSpecs.push({ x: Math.cos(a) * r, y: 2.3 + Math.random() * 0.7, z: Math.sin(a) * r, sx: 1.7, sy: 1.0, opacity: 0.55 });
  }
  buildVolumetricClouds(group, cSpecs);

  const stageLabels = {
    wave: ['锋面波动初生期', '极锋受扰动产生低压气旋波动'],
    mature: ['气旋成熟期 · 暖扇区清晰', '冷锋移速快追赶暖锋 · 锋面雨带活跃'],
    occluded: ['锢囚锋形成期 (气旋鼎盛转衰)', '冷锋追上暖锋将暖湿气团彻底抬离地面']
  };
  createAnchoredLabel(group, new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, 4.9, 0), `低压中心 L · ${stageLabels[stage][0]}`, stageLabels[stage][1], stage === 'occluded' ? '#a855f7' : '#38bdf8', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(-2.5, 1.2, 2.8), new THREE.Vector3(-4.2, 3.4, 3.4), '冷锋 (移动较快)', '主动向暖扇区推进', '#38bdf8', 0.64);
  createAnchoredLabel(group, new THREE.Vector3(2.8, 1.2, 2.4), new THREE.Vector3(4.5, 3.4, 2.8), '暖锋 (移动较慢)', '暖湿空气沿锋面爬升', '#f97316', 0.64);
}

/* =========================================================
   19. EKMAN SPIRAL & COASTAL UPWELLING (埃克曼螺旋与沿岸上升流)
   ========================================================= */
export function buildEkmanUpwelling(ctx) {
  const { group, params, flowMaterials, oceanMaterials } = ctx;
  addStudioLighting(group, -4.2);
  const hemi = params.ekmanHemi; // 1 = Northern (right 90°), -1 = Southern (left 90°)

  // Right Continental Shelf & Arid Coastline
  const coastShape = new THREE.Shape();
  coastShape.moveTo(2.4, -3.5);
  coastShape.lineTo(7.4, -3.5);
  coastShape.lineTo(7.4, 1.8);
  coastShape.lineTo(4.6, 1.2);
  coastShape.lineTo(3.2, -0.8);
  coastShape.lineTo(2.4, -3.5);
  const cGeo = new THREE.ExtrudeGeometry(coastShape, { depth: 7.4, bevelEnabled: false });
  cGeo.translate(0, 0, -3.7);
  group.add(new THREE.Mesh(cGeo, new THREE.MeshStandardMaterial({ color: 0x7c5333, roughness: 0.9 })));

  // Ocean Floor + Transparent Water Tank Wireframe
  const floor = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.4, 7.4), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 }));
  floor.position.set(-2.5, -3.7, 0);
  group.add(floor);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(10.0, 4.5, 7.4)), new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28 }));
  edges.position.set(-2.5, -1.25, 0);
  group.add(edges);

  // Gerstner Ocean Surface
  const oceanMat = createGerstnerOceanMaterial({ deepColor: 0x05284d, shallowColor: 0x10b981, shoreX: 4.4, waveAmp: 0.6, opacity: 0.52 });
  oceanMaterials.push(oceanMat);
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 7.4, 56, 36).rotateX(-Math.PI / 2), oceanMat);
  surf.position.set(-1.5, 1.0, 0);
  group.add(surf);

  // Alongshore Wind Stress Ribbon blowing along +Z (Southward in NH -> Ekman offshore to -X!)
  const wPts = [new THREE.Vector3(-1.5, 1.65, -3.2), new THREE.Vector3(-1.5, 1.65, 3.2)];
  const wMat = createFlowRibbonMaterial(0xfbbf24, 0.72, 3.5, 0.96);
  flowMaterials.push(wMat);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wPts), 32, 0.11, 8, false), wMat));

  // Textbook 3D EKMAN SPIRAL (14 Stacked Depth Arrows rotating & decaying exponentially!)
  const spiralOriginX = -2.2, spiralOriginZ = 0.0;
  const tipPts = [];
  const levels = 14;
  for (let i = 0; i < levels; i++) {
    const zFrac = i / (levels - 1); // 0 (surface) -> 1 (100m Ekman depth)
    const y = 0.85 - zFrac * 3.8;
    const mag = 2.65 * Math.exp(-zFrac * 2.25);
    // Surface starts 45° right (NH) or left (SH) of +Z wind, spiraling further with depth
    const angle = hemi * (Math.PI / 4 + zFrac * Math.PI * 1.15);
    const dir = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle)).normalize();
    const col = new THREE.Color().setHSL(0.52 + zFrac * 0.18, 0.92, 0.62 - zFrac * 0.16);
    const arr = new THREE.ArrowHelper(dir, new THREE.Vector3(spiralOriginX, y, spiralOriginZ), Math.max(0.28, mag), col.getHex(), 0.24, 0.14);
    group.add(arr);
    tipPts.push(new THREE.Vector3(spiralOriginX + dir.x * mag, y, spiralOriginZ + dir.z * mag));
  }
  // Vertical Pole + Glowing Spiral Envelope Curve connecting all Arrow Tips!
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(spiralOriginX, 0.95, spiralOriginZ), new THREE.Vector3(spiralOriginX, -3.0, spiralOriginZ)]), new THREE.LineBasicMaterial({ color: 0x94a3b8 })));
  const spMat = createFlowRibbonMaterial(0x2dd4bf, 0.45, 2.5, 0.96);
  flowMaterials.push(spMat);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tipPts), 56, 0.055, 8, false), spMat));

  // Net Ekman Transport Arrow (90° perpendicular to wind -> Offshore -X in NH, Onshore +X in SH!)
  const netArrow = new THREE.ArrowHelper(new THREE.Vector3(-hemi, 0, 0), new THREE.Vector3(1.4, 0.75, -1.8), 3.2, 0xf43f5e, 0.5, 0.28);
  group.add(netArrow);

  // Coastal Deep Cold Upwelling Ribbons (when Offshore Transport in NH) or Downwelling (when Onshore in SH)
  for (const z of [-1.8, 0.4, 2.2]) {
    const upPts = hemi > 0
      ? [new THREE.Vector3(0.4, -3.2, z), new THREE.Vector3(2.8, -1.8, z), new THREE.Vector3(3.2, 0.65, z), new THREE.Vector3(-0.2, 0.72, z)]
      : [new THREE.Vector3(-0.2, 0.72, z), new THREE.Vector3(3.2, 0.65, z), new THREE.Vector3(2.8, -1.8, z), new THREE.Vector3(0.4, -3.2, z)];
    const uMat = createFlowRibbonMaterial(hemi > 0 ? 0x00e5ff : 0xf97316, 0.58, 3.5, 0.95);
    flowMaterials.push(uMat);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upPts), 44, 0.085, 8, false), uMat));
  }

  createAnchoredLabel(group, new THREE.Vector3(-1.5, 1.7, 2.5), new THREE.Vector3(-1.5, 3.5, 2.8), '沿岸风应力 (Wind Stress)', '表层海流偏转 45°', '#fbbf24', 0.66);
  createAnchoredLabel(group, new THREE.Vector3(spiralOriginX - 1.5, -1.2, 0.5), new THREE.Vector3(-5.2, -0.5, 2.4), '3D 埃克曼螺旋', '随深度流速指数衰减并持续偏转', '#2dd4bf', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(2.9, 0.4, 0.4), new THREE.Vector3(4.2, 3.2, 0.6), hemi > 0 ? '离岸净输运 → 沿岸冷水上涌' : '向岸净输运 → 沿岸表水下沉', hemi > 0 ? '北半球右偏 90° · 营养盐涌升成大渔场' : '南半球左偏 90° · 表层暖水堆积下沉', hemi > 0 ? '#00e5ff' : '#f97316', 0.68);
}

/* =========================================================
   20. ALPINE GLACIER & U-SHAPED VALLEY (冰川刨蚀与冰川地貌)
   ========================================================= */
export function buildGlacierLandform(ctx) {
  const { group, params, flowMaterials } = ctx;
  addStudioLighting(group);
  const isGlacial = params.glacierEra === 'glacial';
  const W = 16, D = 11.5;

  // Classic Alpine Glacial Massif: Back Pyramidal Horn + Knife Arêtes + Cirque Bowls + Wide U-Shaped Trough + Terminal Moraine!
  const heightFn = (x, z) => {
    // U-shaped glacial trough runs from Back (-Z = -5.5) toward Front (+Z = +5.5) along x = 0
    const uFactor = Math.pow(Math.min(1, Math.abs(x) / 3.4), 2.8); // Flat U bottom + steep U walls!
    const slopeDown = THREE.MathUtils.lerp(2.2, -0.45, (z + 5.75) / 11.5);
    let h = slopeDown + uFactor * 3.2;

    // Back Pyramidal Horn Peak at (0, -4.6)
    const dHorn = Math.hypot(x, z + 4.8);
    if (dHorn < 2.8) h += Math.max(0, (1 - dHorn / 2.8) * 3.8);

    // Side Cirque Amphitheater Rim + Arête Ridges
    const ridge = ridgeNoise2D(x * 0.52 + 3, z * 0.52 + 6, 5) * 1.15 * Math.min(1, Math.abs(x) / 2.8 + (z < -3.0 ? 0.6 : 0.1));
    h += ridge;

    // Arcuate Terminal Moraine Ridge at z ≈ +3.6
    const dMoraine = Math.abs(Math.hypot(x * 0.85, z - 2.6) - 2.2);
    if (z > 2.2 && dMoraine < 0.75 && Math.abs(x) < 3.4) {
      h += Math.cos((dMoraine / 0.75) * (Math.PI / 2)) * 0.68;
    }
    return h;
  };

  const geo = new THREE.PlaneGeometry(W, D, 150, 110);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const forest = [];

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightFn(x, z);
    pos.setY(i, y);
    const n = fbm2D(x * 1.2, z * 1.2, 3);

    const snowThreshold = isGlacial ? 1.85 : 3.35;
    if (y > snowThreshold) { cols[i * 3] = 0.93; cols[i * 3 + 1] = 0.96; cols[i * 3 + 2] = 1.0; }
    else if (y > 1.35 || Math.abs(x) > 3.2) { cols[i * 3] = 0.36 + n * 0.14; cols[i * 3 + 1] = 0.38 + n * 0.12; cols[i * 3 + 2] = 0.42 + n * 0.12; }
    else if (z > 3.2 && Math.abs(x) < 3.2) { // Moraine gravel debris
      cols[i * 3] = 0.52 + n * 0.1; cols[i * 3 + 1] = 0.46 + n * 0.08; cols[i * 3 + 2] = 0.38;
    } else {
      cols[i * 3] = 0.18 + n * 0.08; cols[i * 3 + 1] = 0.45 + n * 0.12; cols[i * 3 + 2] = 0.24;
      if (!isGlacial && i % 24 === 0 && Math.abs(x) < 2.6 && z > 0.2 && z < 3.4) {
        forest.push({ x, y, z, scale: 0.65 + Math.random() * 0.35 });
      }
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })));
  buildCutawaySkirt(group, W, D, 75, 55, heightFn, -1.8);
  buildInstancedForest(group, forest);

  if (isGlacial) {
    // Glowing Blue-White Sculpted Valley Glacier Tongue filling the U-Trough!
    const iceGeo = new THREE.PlaneGeometry(4.4, 7.8, 48, 80);
    iceGeo.rotateX(-Math.PI / 2);
    const ipos = iceGeo.attributes.position;
    for (let i = 0; i < ipos.count; i++) {
      const ix = ipos.getX(i), iz = ipos.getZ(i);
      const wz = iz - 0.35;
      const dome = Math.cos((ix / 2.2) * (Math.PI / 2)) * 0.65;
      const snout = THREE.MathUtils.smoothstep(4.0, 2.2, wz);
      const crevasse = Math.sin(wz * 5.2 + ix * 0.8) * 0.055;
      ipos.setY(i, heightFn(ix, wz) + Math.max(0.02, dome * snout) + crevasse);
    }
    iceGeo.computeVertexNormals();
    const iceMesh = new THREE.Mesh(
      iceGeo,
      new THREE.MeshPhongMaterial({ color: 0xbae6fd, emissive: 0x0284c7, emissiveIntensity: 0.28, shininess: 90, transparent: true, opacity: 0.88 })
    );
    iceMesh.position.z = -0.35;
    group.add(iceMesh);

    // Slow Plastic Ice Flow Ribbons
    for (const x of [-0.9, 0, 0.9]) {
      const pts = [];
      for (let k = 0; k <= 20; k++) {
        const z = THREE.MathUtils.lerp(-3.8, 3.2, k / 20);
        pts.push(new THREE.Vector3(x, heightFn(x, z) + 0.65, z));
      }
      const m = createFlowRibbonMaterial(0x38bdf8, 0.25, 3.0, 0.9);
      flowMaterials.push(m);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.065, 8, false), m));
    }
  } else {
    // Interglacial: Sparkling Turquoise Moraine-Dammed Lake & Cirque Tarn!
    const lakeMat = new THREE.MeshPhongMaterial({ color: 0x06b6d4, emissive: 0x0e7490, emissiveIntensity: 0.35, shininess: 110, transparent: true, opacity: 0.85 });
    const moraineLake = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.12, 32), lakeMat);
    moraineLake.scale.set(1.15, 1, 1.45);
    moraineLake.position.set(0, 0.08, 2.2);
    const tarn = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.12, 24), lakeMat);
    tarn.position.set(0, 1.75, -2.5);
    group.add(moraineLake, tarn);
  }

  createAnchoredLabel(group, new THREE.Vector3(0, 5.5, -4.8), new THREE.Vector3(0, 6.8, -4.4), '角峰 (Horn) 与刃脊', '多面冰斗后退交切形成金字塔尖峰', '#e0f2fe', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(0, 1.2, 0.2), new THREE.Vector3(-3.8, 3.5, 0.5), isGlacial ? '山岳冰川冰舌刨蚀推进' : '宽坦 U 型冰川槽谷', isGlacial ? '强烈拔蚀与磨蚀谷底基岩' : '冰期退缩后遗留典型 U 型剖面', '#38bdf8', 0.68);
  createAnchoredLabel(group, new THREE.Vector3(0, 0.35, 3.8), new THREE.Vector3(3.6, 2.4, 3.8), isGlacial ? '弧形终碛垄 (冰川末端堆积)' : '冰碛湖与终碛堤', isGlacial ? '冰川融化卸下混杂砾石泥沙' : '冰融水受终碛堤阻塞汇集成湖', '#fbbf24', 0.66);
}
