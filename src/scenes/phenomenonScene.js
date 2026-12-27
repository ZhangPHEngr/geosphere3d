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
import { PHENOMENON_META } from './phenomenonCatalog.js';
import {
  buildCutawaySkirt,
  buildInstancedForest,
  buildVolumetricClouds,
  addStudioLighting
} from './dioramaHelpers.js';
import {
  buildWaterCycle,
  buildValleyBreeze,
  buildGreenhouse,
  buildPlateTectonics,
  buildRiverMeander,
  buildKarst,
  buildVerticalZonation,
  buildTyphoon3D,
  buildInversionSmog,
  buildOccludedCyclone,
  buildEkmanUpwelling,
  buildGlacierLandform
} from './phenomenonBuildersExtended.js';
import {
  buildNSTyphoon,
  buildWesterlies,
  buildSubtropicalHigh
} from './phenomenonBuildersCirculation.js';

export { PHENOMENON_META };

export class PhenomenonScene {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.currentId = 'tide';
    this.params = {
      tideView: 'bay',
      lunarAngle: 0,
      tideHour: 0.8,
      tideAuto: true,
      tideSpeed: 1.0,
      showTideVectors: true,
      oroHeight: 2600,
      oroMoisture: 82,
      monsoonSeason: 'summer',
      geoHemisphere: 1,
      geoFriction: false,
      ensoState: 'normal',
      frontType: 'cold',
      amocState: 'normal',
      // 12 New Scene Params
      waterUrban: false,
      valleyTime: 'day',
      co2Ppm: 425,
      plateMode: 'subduction',
      meanderStage: 55,
      zonationLat: 28,
      typhoonSst: 29,
      invMode: 'inversion',
      cycloneStage: 'mature',
      ekmanHemi: 1,
      glacierEra: 'glacial',
      // 3 New Circulation Scenes
      westHemi: 'north',
      subHighPos: 'june'
    };

    this.time = 0;
    this.flowMaterials = [];
    this.oceanMaterials = [];
    this.activeObjects = {};
    this.texLoader = new THREE.TextureLoader();

    this.loadScenario('tide');
  }

  clearGroup() {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.flowMaterials = [];
    this.oceanMaterials = [];
    this.activeObjects = {};
  }

  loadScenario(id) {
    this.currentId = id;
    this.clearGroup();

    if (id === 'tide') this.buildTideScene();
    else if (id === 'orographic') this.buildOrographicScene();
    else if (id === 'thermal') this.buildThermalScene();
    else if (id === 'monsoon') this.buildMonsoonScene();
    else if (id === 'geostrophic') this.buildGeostrophicScene();
    else if (id === 'enso') this.buildEnsoScene();
    else if (id === 'front') this.buildFrontScene();
    else if (id === 'thermohaline') this.buildThermohalineScene();
    // 12 New Extended Scenes
    else if (id === 'water_cycle') buildWaterCycle(this);
    else if (id === 'valley_breeze') buildValleyBreeze(this);
    else if (id === 'greenhouse') buildGreenhouse(this);
    else if (id === 'plate_tectonics') buildPlateTectonics(this);
    else if (id === 'river_meander') buildRiverMeander(this);
    else if (id === 'karst') buildKarst(this);
    else if (id === 'vertical_zonation') buildVerticalZonation(this);
    else if (id === 'typhoon_3d') buildTyphoon3D(this);
    else if (id === 'inversion_smog') buildInversionSmog(this);
    else if (id === 'occluded_cyclone') buildOccludedCyclone(this);
    else if (id === 'ekman_upwelling') buildEkmanUpwelling(this);
    else if (id === 'glacier_landform') buildGlacierLandform(this);
    else if (id === 'ns_typhoon') buildNSTyphoon(this);
    else if (id === 'westerlies') buildWesterlies(this);
    else if (id === 'subtropical_high') buildSubtropicalHigh(this);
  }

  setParams(next) {
    const prev = { ...this.params };
    Object.assign(this.params, next);

    const rebuildMap = {
      tide: () => this.params.tideView !== prev.tideView,
      orographic: () => this.params.oroHeight !== prev.oroHeight,
      monsoon: () => this.params.monsoonSeason !== prev.monsoonSeason,
      geostrophic: () => this.params.geoHemisphere !== prev.geoHemisphere || this.params.geoFriction !== prev.geoFriction,
      enso: () => this.params.ensoState !== prev.ensoState,
      front: () => this.params.frontType !== prev.frontType,
      thermohaline: () => this.params.amocState !== prev.amocState,
      water_cycle: () => this.params.waterUrban !== prev.waterUrban,
      valley_breeze: () => this.params.valleyTime !== prev.valleyTime,
      greenhouse: () => this.params.co2Ppm !== prev.co2Ppm,
      plate_tectonics: () => this.params.plateMode !== prev.plateMode,
      river_meander: () => this.params.meanderStage !== prev.meanderStage,
      vertical_zonation: () => this.params.zonationLat !== prev.zonationLat,
      typhoon_3d: () => this.params.typhoonSst !== prev.typhoonSst,
      inversion_smog: () => this.params.invMode !== prev.invMode,
      occluded_cyclone: () => this.params.cycloneStage !== prev.cycloneStage,
      ekman_upwelling: () => this.params.ekmanHemi !== prev.ekmanHemi,
      glacier_landform: () => this.params.glacierEra !== prev.glacierEra,
      westerlies: () => this.params.westHemi !== prev.westHemi,
      subtropical_high: () => this.params.subHighPos !== prev.subHighPos
    };
    if (rebuildMap[this.currentId]?.()) {
      this.loadScenario(this.currentId);
    }
  }

  getRecommendedCamera() {
    if (this.currentId === 'tide' && this.params.tideView === 'celestial') {
      return { pos: [0, 13.5, 27.0], target: [0, 0, 0] };
    }
    if (this.currentId === 'tide') {
      return { pos: [11.5, 8.8, 22.8], target: [-0.8, 2.3, -0.6] };
    }
    if (this.currentId === 'ns_typhoon') {
      return { pos: [0, 16.5, 24.5], target: [0, 0.8, 0] };
    }
    if (this.currentId === 'geostrophic' || this.currentId === 'occluded_cyclone') {
      return { pos: [0, 14.5, 19.5], target: [0, 0.8, 0] };
    }
    if (this.currentId === 'karst' || this.currentId === 'ekman_upwelling' || this.currentId === 'thermohaline') {
      return { pos: [12.5, 7.2, 20.5], target: [0, -0.4, 0] };
    }
    if (this.currentId === 'glacier_landform' || this.currentId === 'vertical_zonation') {
      return { pos: [13.5, 11.5, 20.5], target: [0, 1.4, 0] };
    }
    return { pos: [14.5, 10.5, 19.8], target: [0, 1.0, 0] };
  }

  /* =========================================================
     1. TIDE SCENE (ULTRA-HIGH DETAIL BAY + CELESTIAL)
     ========================================================= */
  computeTideHeight(hour, lunarDeg) {
    const lunarRad = (lunarDeg * Math.PI) / 180;
    const springFactor = 0.62 + 0.38 * Math.cos(2 * lunarRad);
    const earthAngle = (hour / 24) * Math.PI * 2;
    const phase = earthAngle - lunarRad;
    return 1.6 + 1.5 * springFactor * Math.cos(2 * phase);
  }

  buildTideScene() {
    if (this.params.tideView === 'celestial') this.buildTideCelestial();
    else this.buildTideBay();
  }

  buildTideBay() {
    addStudioLighting(this.group);

    const W = 16, D = 11;
    const heightFn = (x, z) => {
      const cov = Math.sin(z * 0.42) * 1.15; // Curved bay shoreline
      const sx = x + cov;
      const rockNoise = fbm2D(x * 0.45 + 10, z * 0.45 + 10, 5);
      const ridge = ridgeNoise2D(x * 0.32 + 4, z * 0.32 + 4, 4);
      if (sx < -1.5) return -1.85 + rockNoise * 0.32;
      if (sx < 3.8) {
        const t = (sx + 1.5) / 5.3;
        return -1.85 + Math.pow(t, 1.1) * 2.65 + (rockNoise - 0.5) * 0.16;
      }
      const c = (sx - 3.8) / 4.2;
      return 0.8 + Math.pow(c, 1.25) * 3.1 + ridge * 1.05;
    };

    const geo = new THREE.PlaneGeometry(W, D, 140, 100);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const treeSpots = [];

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = heightFn(x, z);
      pos.setY(i, y);

      const n = fbm2D(x * 1.4, z * 1.4, 3);
      if (y < -0.55) { // Seabed
        cols[i * 3] = 0.16 + n * 0.06; cols[i * 3 + 1] = 0.24 + n * 0.06; cols[i * 3 + 2] = 0.30 + n * 0.06;
      } else if (y < 0.78) { // Wet-to-dry intertidal sand & mudflat
        const wet = THREE.MathUtils.clamp((y + 0.55) / 1.33, 0, 1);
        cols[i * 3] = THREE.MathUtils.lerp(0.42, 0.82, wet) + (n - 0.5) * 0.06;
        cols[i * 3 + 1] = THREE.MathUtils.lerp(0.36, 0.72, wet) + (n - 0.5) * 0.05;
        cols[i * 3 + 2] = THREE.MathUtils.lerp(0.25, 0.50, wet);
      } else if (y < 1.55) { // Coastal rocky cliff
        cols[i * 3] = 0.36 + n * 0.12; cols[i * 3 + 1] = 0.35 + n * 0.10; cols[i * 3 + 2] = 0.33 + n * 0.08;
      } else { // Grassy cliff top
        cols[i * 3] = 0.16 + n * 0.08; cols[i * 3 + 1] = 0.44 + n * 0.14; cols[i * 3 + 2] = 0.22 + n * 0.06;
        if (i % 17 === 0 && x > 4.6 && x < 7.4 && Math.abs(z) < 4.8 && y > 1.75) {
          treeSpots.push({ x, y, z, scale: 0.75 + Math.random() * 0.55 });
        }
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    this.group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.04 })));

    buildCutawaySkirt(this.group, W, D, 70, 50, heightFn, -2.5);
    buildInstancedForest(this.group, treeSpots);

    // Detailed Wooden Pier with Handrails & Tide Gauge Pole
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b442a, roughness: 0.85 });
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 1.25), woodMat);
    pierDeck.position.set(1.2, 1.38, -1.7);
    this.group.add(pierDeck);
    for (const px of [-1.2, 0.0, 1.2, 2.4, 3.6]) {
      for (const pz of [-2.25, -1.15]) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.2, 8), woodMat);
        pile.position.set(px, 0.12, pz);
        this.group.add(pile);
      }
    }
    // Red/White Striped Tide Measurement Staff at end of pier
    for (let k = 0; k < 6; k++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.35, 10),
        new THREE.MeshStandardMaterial({ color: k % 2 === 0 ? 0xef4444 : 0xf8fafc })
      );
      seg.position.set(-1.35, -0.7 + k * 0.35, -1.1);
      this.group.add(seg);
    }

    // Striped Coastal Lighthouse + Rotating Volumetric Light Cone
    const lhX = 5.4, lhZ = 2.4, lhY = heightFn(lhX, lhZ);
    for (let k = 0; k < 5; k++) {
      const rBot = 0.42 - k * 0.035;
      const rTop = 0.42 - (k + 1) * 0.035;
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, 0.44, 16),
        new THREE.MeshStandardMaterial({ color: k % 2 === 0 ? 0xf8fafc : 0xdc2626, roughness: 0.5 })
      );
      ring.position.set(lhX, lhY + 0.22 + k * 0.44, lhZ);
      this.group.add(ring);
    }
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.35, 16),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    lantern.position.set(lhX, lhY + 2.38, lhZ);
    this.group.add(lantern);

    const beamPivot = new THREE.Group();
    beamPivot.position.set(lhX, lhY + 2.38, lhZ);
    // Soft distance-faded volumetric lighthouse light beam
    const beamMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          float fade = pow(vUv.y, 1.8) * 0.24;
          gl_FragColor = vec4(1.0, 0.94, 0.62, fade);
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const beamCone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 3.2, 20, 1, true), beamMat);
    beamCone.rotation.z = Math.PI / 2;
    beamCone.position.x = -1.6;
    beamPivot.add(beamCone);
    this.group.add(beamPivot);

    // Bobbing Navigation Buoy
    const buoy = new THREE.Group();
    const bBody = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 12), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }));
    const bLight = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
    bLight.position.y = 0.36;
    buoy.add(bBody, bLight);
    buoy.position.set(-4.2, 0, 1.8);
    this.group.add(buoy);

    // GLSL Gerstner Ocean Surface
    const oceanMat = createGerstnerOceanMaterial({ shoreX: 2.2, waveAmp: 1.05, opacity: 0.87 });
    this.oceanMaterials.push(oceanMat);
    const waterGeo = new THREE.PlaneGeometry(W - 0.1, D - 0.1, 140, 100);
    waterGeo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(waterGeo, oceanMat);
    this.group.add(water);

    // Translucent Ocean Side Water Cross-Section Wall (front & left edges)
    const waterWallMat = new THREE.MeshPhongMaterial({ color: 0x0369a1, transparent: true, opacity: 0.48, side: THREE.DoubleSide });
    const waterFrontWall = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, 2.2), waterWallMat);
    waterFrontWall.position.set(0, -1.1, D / 2 - 0.05);
    this.group.add(waterFrontWall);

    // === ASTRONOMICAL TIDAL ENGINE RIGHT IN THE BAY SKY: 3D TEXTURED MOON + 3D SUN + ORBITAL ARC + PULL BEAMS ===
    const orbitCenter = new THREE.Vector3(-1.6, 0.4, -2.6);
    const moonRx = 7.4, moonRy = 6.2;
    const sunRx = 9.2, sunRy = 7.5;

    // Subtle Celestial Diurnal Arc Showing Moon's Apparent Path Above & Below the Bay!
    const arcPts = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      arcPts.push(new THREE.Vector3(orbitCenter.x - Math.sin(a) * moonRx, orbitCenter.y + Math.cos(a) * moonRy, orbitCenter.z));
    }
    const moonArcLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(arcPts),
      new THREE.LineDashedMaterial({ color: 0x94a3b8, dashSize: 0.35, gapSize: 0.25, transparent: true, opacity: 0.42 })
    );
    moonArcLine.computeLineDistances();
    this.group.add(moonArcLine);

    // High-Resolution 3D Textured Moon + Silvery Halo + Live Label
    const moonTex = this.texLoader.load('/textures/moon_1024.jpg');
    moonTex.colorSpace = THREE.SRGBColorSpace;
    const bayMoonGroup = new THREE.Group();
    const bayMoonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.12, 40, 40),
      new THREE.MeshStandardMaterial({
        map: moonTex,
        emissiveMap: moonTex,
        emissive: new THREE.Color(0xe2e8f0),
        emissiveIntensity: 0.34,
        roughness: 0.85,
        metalness: 0.02
      })
    );
    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    moonHalo.scale.set(4.2, 4.2, 1);
    const moonLbl = createCalloutLabel('🌙 月球 (引潮力主源)', '引力拉起海面 · 周期 12h25m', '#fde68a', 0.62);
    moonLbl.position.set(0, 1.72, 0);
    bayMoonGroup.add(bayMoonMesh, moonHalo, moonLbl);
    this.group.add(bayMoonGroup);

    // 3D Glowing Sun (Positioned accurately by Lunar Phase Angle: 0°朔 / 90°上弦 / 180°望 / 270°下弦!)
    const baySunGroup = new THREE.Group();
    const baySunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.72, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xfffbeb })
    );
    const baySunHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: 0xffd166,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    baySunHalo.scale.set(4.5, 4.5, 1);
    const sunLbl = createCalloutLabel('☀️ 太阳 (46% 引潮力)', '同轴叠加成大潮 · 垂直抵消成小潮', '#fbbf24', 0.56);
    sunLbl.position.set(0, 1.25, 0);
    baySunGroup.add(baySunMesh, baySunHalo, sunLbl);
    this.group.add(baySunGroup);

    // Real-time Dynamic Gravitational Pull Streamlines connecting Ocean Surface -> 3D Moon!
    const pullBeamAnchors = [
      new THREE.Vector3(-4.2, 0.2, 0.8),
      new THREE.Vector3(-2.4, 0.2, -0.6),
      new THREE.Vector3(-0.6, 0.2, 1.2)
    ];
    const pullBeams = [];
    for (let k = 0; k < pullBeamAnchors.length; k++) {
      const bGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const bMat = new THREE.LineDashedMaterial({
        color: 0xfbbf24,
        dashSize: 0.34,
        gapSize: 0.22,
        transparent: true,
        opacity: 0.82
      });
      const bLine = new THREE.Line(bGeo, bMat);
      this.group.add(bLine);
      pullBeams.push({ line: bLine, mat: bMat, anchor: pullBeamAnchors[k] });
    }

    // Dynamic Rising Energy Particles streaming from Bay Sea Surface upward along the Tidal Force!
    const pullPCount = 48;
    const pullPPos = new Float32Array(pullPCount * 3);
    const pullPMeta = [];
    for (let i = 0; i < pullPCount; i++) {
      pullPMeta.push({
        ax: -5.4 + Math.random() * 5.2,
        az: -3.2 + Math.random() * 6.0,
        frac: Math.random(),
        speed: 0.32 + Math.random() * 0.26
      });
    }
    const pullPGeo = new THREE.BufferGeometry();
    pullPGeo.setAttribute('position', new THREE.BufferAttribute(pullPPos, 3));
    const pullParticles = new THREE.Points(
      pullPGeo,
      new THREE.PointsMaterial({
        color: 0xfde047,
        size: 0.16,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.group.add(pullParticles);

    // Dynamic Live Tidal Force Vector Arrows (Anchored right over Bay Water!)
    const gravArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-2.6, 1.2, -0.6), 2.5, 0xfbbf24, 0.46, 0.26);
    const centArrow = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-2.6, 1.2, -0.6), 1.8, 0x38bdf8, 0.40, 0.22);
    this.group.add(gravArrow, centArrow);

    const gravLbl = createCalloutLabel('引潮力矢量 (F_月)', '面向月球: 引力直拉隆起', '#fbbf24', 0.58);
    gravLbl.position.set(-2.6, 3.6, -0.6);
    this.group.add(gravLbl);

    // Crisp 3D Anchored Callout Labels for Bay Landmarks
    createAnchoredLabel(this.group, new THREE.Vector3(1.1, 0.15, 2.0), new THREE.Vector3(1.3, 2.2, 3.1), '潮间带与滩涂', '涨潮淹没 · 落潮裸露', '#38bdf8', 0.62);
    createAnchoredLabel(this.group, new THREE.Vector3(-1.35, 1.35, -1.1), new THREE.Vector3(-0.6, 2.7, -0.4), '验潮水尺标杆', '实时观测满潮/干潮落差', '#f43f5e', 0.60);

    this.activeObjects = {
      water,
      oceanMat,
      buoy,
      beamPivot,
      gravArrow,
      centArrow,
      gravLbl,
      waterFrontWall,
      bayMoonGroup,
      bayMoonMesh,
      baySunGroup,
      orbitCenter,
      moonRx,
      moonRy,
      sunRx,
      sunRy,
      pullBeams,
      pullParticles,
      pullPMeta
    };
  }

  buildTideCelestial() {
    this.group.add(new THREE.AmbientLight(0x475569, 1.1));
    const sunLight = new THREE.DirectionalLight(0xfffbeb, 2.4);
    sunLight.position.set(18, 3, 0);
    this.group.add(sunLight);

    // Starfield
    const sPos = new Float32Array(2000 * 3);
    for (let i = 0; i < 2000; i++) {
      const r = 35 + Math.random() * 40;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      sPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      sPos[i * 3 + 1] = r * Math.cos(ph);
      sPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    this.group.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.14 })));

    // 4K Textured Earth (clearly visible through crystal-clear tidal bulge!)
    const dayTex = this.texLoader.load('/textures/earth_day_4096.jpg');
    dayTex.colorSpace = THREE.SRGBColorSpace;
    const normTex = this.texLoader.load('/textures/earth_normal.jpg');
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(2.15, 64, 48),
      new THREE.MeshStandardMaterial({
        map: dayTex,
        normalMap: normTex,
        emissiveMap: dayTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.34,
        roughness: 0.68,
        metalness: 0.06
      })
    );
    this.group.add(earth);

    // Equator Ring & Red Observer Pin
    const eqRing = new THREE.Mesh(new THREE.TorusGeometry(2.19, 0.025, 8, 96), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    eqRing.rotation.x = Math.PI / 2;
    this.group.add(eqRing);

    const observerPin = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
    this.group.add(observerPin);

    // Crystal-Clear Fresnel Tidal Bulge Ellipsoid + 2 Clean Contour Rings (no noisy dense wireframe!)
    const bulgeGroup = new THREE.Group();
    const bulgeMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          float rim = pow(1.0 - abs(dot(vN, vV)), 2.2);
          vec3 col = mix(vec3(0.08, 0.62, 0.96), vec3(0.52, 0.94, 1.0), rim);
          gl_FragColor = vec4(col, 0.07 + rim * 0.48);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const bulgeShell = new THREE.Mesh(new THREE.SphereGeometry(2.55, 64, 48), bulgeMat);
    const bulgeEq = new THREE.Mesh(new THREE.TorusGeometry(2.56, 0.02, 8, 96), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 }));
    bulgeEq.rotation.x = Math.PI / 2;
    const bulgeMerid = new THREE.Mesh(new THREE.TorusGeometry(2.56, 0.018, 8, 96), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42 }));
    bulgeGroup.add(bulgeShell, bulgeEq, bulgeMerid);
    this.group.add(bulgeGroup);

    // Compact Moon Orbit Ring (r = 5.8 so Earth + Moon + Sun all sit nicely inside center viewport!)
    const orbitPts = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      orbitPts.push(new THREE.Vector3(Math.cos(a) * 5.8, 0, Math.sin(a) * 5.8));
    }
    this.group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(orbitPts), new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.5 })));

    const moonTex = this.texLoader.load('/textures/moon_1024.jpg');
    moonTex.colorSpace = THREE.SRGBColorSpace;
    const moon = new THREE.Group();
    const moonSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 36, 36),
      new THREE.MeshStandardMaterial({ map: moonTex, emissiveMap: moonTex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.28, roughness: 0.9 })
    );
    const celMoonLbl = createCalloutLabel('🌙 月球', '引潮力主源', '#fde68a', 0.56);
    celMoonLbl.position.set(0, 1.15, 0);
    moon.add(moonSphere, celMoonLbl);
    this.group.add(moon);

    // Glowing Sun + Corona on +X
    const sunCore = new THREE.Mesh(new THREE.SphereGeometry(1.05, 24, 24), new THREE.MeshBasicMaterial({ color: 0xfffbeb }));
    sunCore.position.set(10.2, 0, 0);
    const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: 0xffd166, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sunGlow.scale.set(7.5, 7.5, 1);
    sunGlow.position.set(10.2, 0, 0);
    this.group.add(sunCore, sunGlow);

    // Force Arrows attached to Bulge Axis
    const nearArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(2.9, 0, 0), 1.6, 0xfbbf24, 0.36, 0.2);
    const farArrow = new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(-2.9, 0, 0), 1.6, 0x38bdf8, 0.36, 0.2);
    bulgeGroup.add(nearArrow, farArrow);

    const lblNear = createCalloutLabel('近月点高潮', '月球引力 > 离心力', '#fbbf24', 0.64);
    lblNear.position.set(3.4, 1.85, 0);
    const lblFar = createCalloutLabel('远月点高潮', '惯性离心力 > 引力', '#38bdf8', 0.64);
    lblFar.position.set(-3.4, 1.85, 0);
    bulgeGroup.add(lblNear, lblFar);

    const lblSun = createCalloutLabel('太阳引力方向', '朔/望与月球叠加成大潮', '#fde047', 0.64);
    lblSun.position.set(8.6, 2.2, 0);
    this.group.add(lblSun);

    this.activeObjects = { earth, observerPin, bulgeGroup, moon };
  }

  /* =========================================================
     2. OROGRAPHIC RAIN & FOEHN WIND (160x96 FBM + INSTANCED FOREST)
     ========================================================= */
  buildOrographicScene() {
    addStudioLighting(this.group);
    const W = 16, D = 9.5;
    const peakScale = this.params.oroHeight / 2600;

    const heightFn = (x, z) => {
      if (x < -3.6) return -1.25 + fbm2D(x * 0.5, z * 0.5, 3) * 0.22;
      const dist = (x - 0.6) / 2.85;
      const baseRidge = Math.exp(-dist * dist) * 3.85 * peakScale;
      const detail = ridgeNoise2D(x * 0.55 + 7, z * 0.55 + 3, 5) * 1.15 * Math.exp(-dist * dist * 0.7);
      const coastRamp = THREE.MathUtils.smoothstep(x, -3.6, -2.1) * 0.35;
      return coastRamp + baseRidge + detail - 0.25;
    };

    const geo = new THREE.PlaneGeometry(W, D, 150, 90);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const forestSpots = [];

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = heightFn(x, z);
      pos.setY(i, y);
      const n = fbm2D(x * 1.2, z * 1.2, 3);

      if (x < -3.3) {
        cols[i * 3] = 0.14; cols[i * 3 + 1] = 0.26; cols[i * 3 + 2] = 0.36;
      } else if (y > 3.1 * Math.min(1.15, peakScale)) { // Alpine Snowcap
        cols[i * 3] = 0.94; cols[i * 3 + 1] = 0.96; cols[i * 3 + 2] = 0.99;
      } else if (y > 2.35 * Math.min(1.15, peakScale)) { // Exposed Alpine Granite
        cols[i * 3] = 0.42 + n * 0.12; cols[i * 3 + 1] = 0.43 + n * 0.10; cols[i * 3 + 2] = 0.46 + n * 0.10;
      } else if (x < 0.7) { // Lush Humid Windward Slope
        cols[i * 3] = 0.13 + n * 0.08; cols[i * 3 + 1] = 0.46 + n * 0.15; cols[i * 3 + 2] = 0.20 + n * 0.06;
        if (i % 15 === 0 && x > -2.6 && x < 0.1 && y > 0.25 && y < 2.15 && Math.abs(z) < 4.2) {
          forestSpots.push({ x, y, z, scale: 0.75 + Math.random() * 0.55 });
        }
      } else { // Arid Leeward Rain-Shadow Slope
        cols[i * 3] = 0.72 + n * 0.12; cols[i * 3 + 1] = 0.54 + n * 0.10; cols[i * 3 + 2] = 0.32 + n * 0.08;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    this.group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })));

    buildCutawaySkirt(this.group, W, D, 75, 45, heightFn, -2.2);
    buildInstancedForest(this.group, forestSpots);

    // Gerstner Ocean Strip on Left
    const oceanMat = createGerstnerOceanMaterial({ shoreX: -2.8, waveAmp: 0.85, opacity: 0.9 });
    this.oceanMaterials.push(oceanMat);
    const oceanGeo = new THREE.PlaneGeometry(5.6, D - 0.1, 60, 60);
    oceanGeo.rotateX(-Math.PI / 2);
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.set(-5.2, -0.05, 0);
    this.group.add(ocean);

    // Volumetric Cumulonimbus Cloud Bank on Windward Slope
    const cloudSpecs = [];
    for (let i = 0; i < 42; i++) {
      const z = (Math.random() - 0.5) * 7.2;
      const x = -2.2 + Math.random() * 2.6;
      const baseH = 2.6 * peakScale + Math.random() * 1.4;
      cloudSpecs.push({
        x, y: baseH, z,
        sx: 1.5 + Math.random() * 1.3,
        sy: 1.0 + Math.random() * 0.8,
        color: baseH < 3.0 * peakScale ? 0x94a3b8 : 0xf8fafc,
        opacity: 0.55 + Math.random() * 0.28
      });
    }
    const clouds = buildVolumetricClouds(this.group, cloudSpecs);

    // 7 Glowing 3D Airflow Streamline Tubes transitioning Cool/Moist -> White -> Hot Dry Foehn
    for (let lane = -3; lane <= 3; lane++) {
      const z = lane * 1.05;
      const ptsWindward = [], ptsLeeward = [];
      for (let i = 0; i <= 20; i++) {
        const x = THREE.MathUtils.lerp(-7.2, 0.7, i / 20);
        ptsWindward.push(new THREE.Vector3(x, Math.max(0.55, heightFn(x, z) + 0.75), z));
      }
      for (let i = 0; i <= 20; i++) {
        const x = THREE.MathUtils.lerp(0.7, 7.2, i / 20);
        ptsLeeward.push(new THREE.Vector3(x, Math.max(0.55, heightFn(x, z) + 0.75), z));
      }
      const mWin = createFlowRibbonMaterial(0x22d3ee, 0.55, 2.5, 0.85);
      const mLee = createFlowRibbonMaterial(0xf97316, 0.62, 2.5, 0.88);
      this.flowMaterials.push(mWin, mLee);
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsWindward), 40, 0.042, 6, false), mWin));
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsLeeward), 40, 0.042, 6, false), mLee));
    }

    // 3D Rain Curtain Streaks (LineSegments!)
    const rCount = 320;
    const rPos = new Float32Array(rCount * 6);
    const rMeta = [];
    for (let i = 0; i < rCount; i++) {
      rMeta.push({ x: -2.6 + Math.random() * 2.8, y: 0.5 + Math.random() * 2.6 * peakScale, z: (Math.random() - 0.5) * 6.8 });
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    const rainLines = new THREE.LineSegments(
      rGeo,
      new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.68 })
    );
    this.group.add(rainLines);

    // 3D Anchored Educational Callout Labels
    createAnchoredLabel(this.group, new THREE.Vector3(-5.2, 0.6, 2.0), new THREE.Vector3(-5.4, 2.4, 2.5), '海洋暖湿气流', '携充沛水汽向陆地输送', '#22d3ee', 0.82);
    createAnchoredLabel(this.group, new THREE.Vector3(-1.3, 3.0 * peakScale, 0), new THREE.Vector3(-1.8, 4.9 * Math.min(1.2, peakScale), 0), '凝结高度 (LCL) · 地形雨', '迎风坡绝热冷却 -0.6°C/100m', '#38bdf8', 0.85);
    createAnchoredLabel(this.group, new THREE.Vector3(3.6, 1.5, 0), new THREE.Vector3(4.5, 3.8, 0), '背风坡焚风与雨影区', '下沉绝热增温 +1.0°C/100m · 干热少雨', '#f97316', 0.85);

    this.activeObjects = { rainLines, rMeta, clouds, peakScale };
  }

  /* =========================================================
     3. THERMAL CIRCULATION & 3D ISOBARIC SURFACES
     ========================================================= */
  buildThermalScene() {
    addStudioLighting(this.group);

    // Left Heated Land/Urban Island vs Right Cool Marine/Forest Zone
    const hotBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.0, 6.8), new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.88 }));
    hotBase.position.set(-3.5, -0.5, 0);
    const hotTop = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 6.8), new THREE.MeshStandardMaterial({ color: 0xea580c, emissive: 0x7c2d12, emissiveIntensity: 0.45, roughness: 0.8 }));
    hotTop.rotation.x = -Math.PI / 2;
    hotTop.position.set(-3.5, 0.01, 0);

    const coldBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.0, 6.8), new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.85 }));
    coldBase.position.set(3.5, -0.5, 0);
    const coldTop = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 6.8), new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x075985, emissiveIntensity: 0.35, roughness: 0.35 }));
    coldTop.rotation.x = -Math.PI / 2;
    coldTop.position.set(3.5, 0.01, 0);
    this.group.add(hotBase, hotTop, coldBase, coldTop);

    // Mini Urban Buildings on Hot Side (Urban Heat Island cue)
    const bMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.25 });
    for (let i = 0; i < 12; i++) {
      const h = 0.3 + Math.random() * 0.75;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, h, 0.42), bMat);
      b.position.set(-5.2 + (i % 4) * 1.15, h / 2, -1.6 + Math.floor(i / 4) * 1.6);
      this.group.add(b);
    }

    // Translucent Curved 3D Isobaric Surfaces (Upper 500hPa + Surface 1000hPa)
    const buildIsobar = (baseY, amp, colorHex) => {
      const g = new THREE.PlaneGeometry(13.6, 6.4, 48, 24);
      g.rotateX(-Math.PI / 2);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        pos.setY(i, baseY + amp * Math.sin((-x / 6.8) * (Math.PI / 2)));
      }
      g.computeVertexNormals();
      const fill = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: colorHex, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }));
      const wire = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: colorHex, wireframe: true, transparent: true, opacity: 0.45 }));
      this.group.add(fill, wire);
    };
    buildIsobar(4.8, 0.92, 0xfbbf24);  // Upper Isobar: domes UP over Hot (-X), dips DOWN over Cold (+X)
    buildIsobar(1.05, -0.52, 0x38bdf8); // Surface Isobar: dips DOWN over Hot (-X), domes UP over Cold (+X)

    // 4 Illuminated Closed Convection Ribbon Loops
    for (const z of [-2.1, -0.7, 0.7, 2.1]) {
      const pts = [
        new THREE.Vector3(-3.8, 0.65, z),
        new THREE.Vector3(-3.8, 2.8, z),
        new THREE.Vector3(-3.2, 4.65, z),
        new THREE.Vector3(0.0, 4.7, z),
        new THREE.Vector3(3.2, 4.4, z),
        new THREE.Vector3(3.8, 2.6, z),
        new THREE.Vector3(3.8, 0.75, z),
        new THREE.Vector3(0.0, 0.6, z)
      ];
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const mat = createFlowRibbonMaterial(0xfb923c, 0.45, 4.0, 0.92);
      this.flowMaterials.push(mat);
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 0.055, 8, true), mat));
    }

    // 3D Labels
    createAnchoredLabel(this.group, new THREE.Vector3(-3.8, 0.55, 2.8), new THREE.Vector3(-4.8, 2.2, 4.0), '受热膨胀上升 · 近地面低压 (L)', '近地面等压面向下凹陷', '#fb923c', 0.82);
    createAnchoredLabel(this.group, new THREE.Vector3(-3.5, 5.5, 0), new THREE.Vector3(-3.6, 6.7, 0), '高空高压 (H) · 等压面上凸', '气流由高空高压流向低压', '#fbbf24', 0.82);
    createAnchoredLabel(this.group, new THREE.Vector3(3.8, 1.5, 2.8), new THREE.Vector3(4.8, 2.7, 4.0), '冷却收缩下沉 · 近地面高压 (H)', '近地面风由冷区吹向热区', '#38bdf8', 0.82);
  }

  /* =========================================================
     4. EAST ASIAN MONSOON & LAND-SEA THERMAL CONTRAST 3D
     ========================================================= */
  buildMonsoonScene() {
    addStudioLighting(this.group);
    const isSummer = this.params.monsoonSeason === 'summer';
    const W = 16, D = 11;

    const heightFn = (x, z) => {
      if (x > 1.8) return -1.35 + fbm2D(x * 0.4, z * 0.4, 3) * 0.2;
      const plateau = THREE.MathUtils.smoothstep(-x, 1.5, 6.2) * 2.45;
      const n = ridgeNoise2D(x * 0.45 + 2, z * 0.45 + 2, 4) * 0.7;
      return 0.25 + plateau + n * (plateau / 2.5 + 0.25);
    };

    const geo = new THREE.PlaneGeometry(W, D, 130, 90);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = heightFn(x, z);
      pos.setY(i, y);
      if (x > 1.7) { cols[i * 3] = 0.12; cols[i * 3 + 1] = 0.24; cols[i * 3 + 2] = 0.36; }
      else if (isSummer) {
        cols[i * 3] = 0.28 + (y / 3.5) * 0.42; cols[i * 3 + 1] = 0.50 - (y / 4.5) * 0.15; cols[i * 3 + 2] = 0.22;
      } else {
        // Winter frosty continental interior
        cols[i * 3] = 0.62 + (y / 3.5) * 0.28; cols[i * 3 + 1] = 0.68 + (y / 3.5) * 0.24; cols[i * 3 + 2] = 0.78 + (y / 3.5) * 0.18;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    this.group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })));
    buildCutawaySkirt(this.group, W, D, 65, 45, heightFn, -2.2);

    // Pacific Ocean on Right (open sea to the right -> shoreX = 99)
    const oceanMat = createGerstnerOceanMaterial({ deepColor: 0x05284c, shallowColor: 0x0c4a6e, shoreX: 99.0, waveAmp: 0.8, opacity: 0.9 });
    this.oceanMaterials.push(oceanMat);
    const oceanGeo = new THREE.PlaneGeometry(6.6, D - 0.1, 64, 64);
    oceanGeo.rotateX(-Math.PI / 2);
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.set(4.7, 0.0, 0);
    this.group.add(ocean);

    // 3D Glowing Pressure Columns (Land vs Pacific)
    const landColColor = isSummer ? 0xf43f5e : 0x38bdf8;
    const seaColColor = isSummer ? 0x38bdf8 : 0xf43f5e;
    const landTower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 3.2, 32, 1, true),
      new THREE.MeshBasicMaterial({ color: landColColor, transparent: true, opacity: 0.24, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    landTower.position.set(-4.2, 3.4, -1.2);
    const seaTower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 3.2, 32, 1, true),
      new THREE.MeshBasicMaterial({ color: seaColColor, transparent: true, opacity: 0.24, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    seaTower.position.set(4.8, 2.0, 1.8);
    this.group.add(landTower, seaTower);

    // Curved Coriolis-deflected Monsoon Flow Ribbons
    for (let i = 0; i < 6; i++) {
      const zOff = -3.4 + i * 1.35;
      const pts = [];
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        const x = isSummer ? THREE.MathUtils.lerp(6.4, -4.5, t) : THREE.MathUtils.lerp(-4.8, 6.4, t);
        const z = zOff + Math.sin(t * Math.PI) * (isSummer ? -1.4 : 1.4);
        pts.push(new THREE.Vector3(x, Math.max(0.85, heightFn(x, z) + 0.9), z));
      }
      const mat = createFlowRibbonMaterial(isSummer ? 0x2dd4bf : 0x7dd3fc, 0.6, 3.0, 0.92);
      this.flowMaterials.push(mat);
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.055, 8, false), mat));
    }

    // Summer Monsoon Rainband Clouds
    if (isSummer) {
      const specs = [];
      for (let i = 0; i < 32; i++) {
        specs.push({ x: -1.5 + Math.random() * 2.8, y: 2.6 + Math.random() * 0.9, z: (Math.random() - 0.5) * 8.2, sx: 1.7, sy: 1.1, opacity: 0.62 });
      }
      buildVolumetricClouds(this.group, specs);
    }

    createAnchoredLabel(this.group, new THREE.Vector3(-4.2, 4.8, -1.2), new THREE.Vector3(-4.2, 6.2, -1.2), isSummer ? '亚洲热低压 (L)' : '蒙古-西伯利亚冷高压 (H)', isSummer ? '夏季陆地升温快 · 气压低' : '冬季陆地冷却快 · 气压极高', isSummer ? '#f43f5e' : '#38bdf8', 0.85);
    createAnchoredLabel(this.group, new THREE.Vector3(4.8, 3.5, 1.8), new THREE.Vector3(4.8, 5.0, 1.8), isSummer ? '夏威夷副热带高压 (H)' : '阿留申低压 (L)', isSummer ? '驱动暖湿东南季风登陆' : '吸引干冷西北季风出海', isSummer ? '#38bdf8' : '#f43f5e', 0.85);
  }

  /* =========================================================
     5. GEOSTROPHIC WIND, CORIOLIS & ROSSBY WAVES 3D
     ========================================================= */
  buildGeostrophicScene() {
    addStudioLighting(this.group);
    const hemi = this.params.geoHemisphere;
    const fric = this.params.geoFriction;

    // Stepped 3D Isobaric Pressure Terrain (High Pressure +Z -> Low Pressure -Z)
    for (let i = -3; i <= 3; i++) {
      const z = i * 1.35;
      const h = (i + 4) * 0.14;
      const t = (i + 3) / 6;
      const col = new THREE.Color().setHSL(0.58 - t * 0.52, 0.72, 0.34);
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(14.5, h, 1.28),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.18 })
      );
      bar.position.set(0, h / 2 - 0.4, z);
      this.group.add(bar);

      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-7.25, h - 0.38, z), new THREE.Vector3(7.25, h - 0.38, z)]),
        new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.65 })
      );
      this.group.add(line);
    }

    // Crisp 3D Vector Force Balance at Center
    const origin = new THREE.Vector3(0, 0.85, 0);
    const fricAngle = fric ? 0.52 : 0;
    const windDir = new THREE.Vector3(hemi * Math.cos(fricAngle), 0, -Math.sin(fricAngle)).normalize();
    const pgfArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), origin, 3.2, 0xf43f5e, 0.52, 0.28);
    const corArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), origin, fric ? 2.4 : 3.2, 0x38bdf8, 0.52, 0.28);
    const windArrow = new THREE.ArrowHelper(windDir, origin, 4.1, 0x2dd4bf, 0.58, 0.32);
    this.group.add(pgfArrow, corArrow, windArrow);

    if (fric) {
      const fricArrow = new THREE.ArrowHelper(windDir.clone().negate(), origin, 1.9, 0xfbbf24, 0.4, 0.22);
      this.group.add(fricArrow);
      createAnchoredLabel(this.group, origin.clone().addScaledVector(windDir, -1.9), new THREE.Vector3(-3.2, 2.2, 1.5), '地面摩擦力 (F_f)', '减速并削弱科氏力 · 风斜穿等压线', '#fbbf24', 0.8);
    }

    // Laminar Flowing Wind Ribbons across Isobars
    for (let i = -2; i <= 2; i++) {
      const z0 = i * 1.4;
      const pts = [];
      for (let k = 0; k <= 20; k++) {
        const s = (k / 20 - 0.5) * 13.5;
        pts.push(new THREE.Vector3(s * hemi, 0.72 + (z0 / 8) * 0.4, z0 - s * Math.sin(fricAngle) * 0.45));
      }
      const m = createFlowRibbonMaterial(0x2dd4bf, 0.62, 3.5, 0.85);
      this.flowMaterials.push(m);
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 44, 0.048, 8, false), m));
    }

    // Elevated 3D Illuminated Rossby Wave Jet Stream Ribbon (高空西风急流槽脊)
    const rPts = [];
    for (let i = 0; i <= 72; i++) {
      const x = -7.0 + (i / 72) * 14.0;
      rPts.push(new THREE.Vector3(x, 3.2 + Math.cos(x * 0.75) * 0.3, Math.sin(x * 0.75) * 2.2));
    }
    const rCurve = new THREE.CatmullRomCurve3(rPts);
    const rMat = createFlowRibbonMaterial(0xa78bfa, 0.52, 4.5, 0.98);
    this.flowMaterials.push(rMat);
    this.group.add(new THREE.Mesh(new THREE.TubeGeometry(rCurve, 96, 0.13, 12, false), rMat));

    createAnchoredLabel(this.group, new THREE.Vector3(0, 0.85, -3.2), new THREE.Vector3(0, 2.1, -4.3), '水平气压梯度力 (PGF)', '高压指向低压 · 驱动空气运动', '#f43f5e', 0.82);
    createAnchoredLabel(this.group, new THREE.Vector3(0, 0.85, 3.1), new THREE.Vector3(0, 2.1, 4.4), `科里奥利力 (${hemi > 0 ? '北半球右偏' : '南半球左偏'})`, 'f = 2Ω sinφ', '#38bdf8', 0.82);
    createAnchoredLabel(this.group, new THREE.Vector3(-2.1, 3.2, -2.2), new THREE.Vector3(-2.5, 5.1, -2.2), '高空西风急流 · 罗斯贝波', '行星涡度梯度(β效应)形成槽脊波动', '#a78bfa', 0.84);
  }

  /* =========================================================
     6. ENSO: WALKER CIRCULATION & EL NINO / LA NINA 3D
     ========================================================= */
  buildEnsoScene() {
    addStudioLighting(this.group);
    const mode = this.params.ensoState;

    // West (Indonesia/Australia) & East (Andes/Peru) 3D Sculpted Coasts
    const buildCoast = (xPos, isWest) => {
      const g = new THREE.BoxGeometry(2.1, 3.8, 6.2, 8, 8, 12);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) > 1.2) {
          pos.setY(i, pos.getY(i) + fbm2D(pos.getX(i) * 1.2 + (isWest ? 1 : 9), pos.getZ(i) * 0.8, 4) * (isWest ? 0.65 : 1.35));
        }
      }
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: isWest ? 0x166534 : 0x92400e, roughness: 0.9 }));
      mesh.position.set(xPos, -0.85, 0);
      this.group.add(mesh);
    };
    buildCoast(-7.4, true);
    buildCoast(7.4, false);

    // Abyssal Seabed
    const seabed = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.45, 6.2), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 }));
    seabed.position.y = -2.85;
    this.group.add(seabed);

    // Dynamic Curved 3D Thermocline Surface (温跃层)
    const tGeo = new THREE.PlaneGeometry(12.8, 5.9, 64, 16);
    tGeo.rotateX(-Math.PI / 2);
    const tPos = tGeo.attributes.position;
    const tCol = new Float32Array(tPos.count * 3);
    for (let i = 0; i < tPos.count; i++) {
      const x = tPos.getX(i);
      const norm = (x + 6.4) / 12.8;
      let y = -1.3;
      if (mode === 'normal') y = -1.95 + norm * 1.45;
      else if (mode === 'elnino') y = -1.25 + norm * 0.18;
      else y = -2.25 + norm * 1.88;
      tPos.setY(i, y);

      const warm = mode === 'elnino' ? 0.85 : 1 - norm;
      tCol[i * 3] = THREE.MathUtils.lerp(0.08, 0.98, warm);
      tCol[i * 3 + 1] = THREE.MathUtils.lerp(0.62, 0.42, warm);
      tCol[i * 3 + 2] = THREE.MathUtils.lerp(0.96, 0.12, warm);
    }
    tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
    tGeo.computeVertexNormals();
    this.group.add(new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide })));

    // Translucent Glass-Box Ocean Side Walls + Gerstner Surface
    const glassWall = new THREE.Mesh(
      new THREE.PlaneGeometry(12.8, 2.85),
      new THREE.MeshPhongMaterial({ color: 0x0284c7, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    glassWall.position.set(0, -1.25, 3.0);
    this.group.add(glassWall);

    const oceanMat = createGerstnerOceanMaterial({
      deepColor: mode === 'elnino' ? 0x0e4d6d : 0x062f5c,
      shallowColor: mode === 'elnino' ? 0xea580c : 0x0ea5e9,
      shoreX: mode === 'elnino' ? 5.5 : -4.5,
      waveAmp: 0.72,
      opacity: 0.74
    });
    this.oceanMaterials.push(oceanMat);
    const surfGeo = new THREE.PlaneGeometry(12.8, 5.9, 80, 32);
    surfGeo.rotateX(-Math.PI / 2);
    const surf = new THREE.Mesh(surfGeo, oceanMat);
    surf.position.y = 0.25;
    this.group.add(surf);

    // Peru Cold Upwelling Ribbons (Strong in Normal/La Nina, Weak in El Nino)
    if (mode !== 'elnino') {
      for (const z of [-1.8, 0, 1.8]) {
        const upPts = [new THREE.Vector3(5.2, -2.5, z), new THREE.Vector3(5.8, -1.3, z), new THREE.Vector3(5.4, 0.1, z), new THREE.Vector3(2.2, 0.15, z)];
        const uMat = createFlowRibbonMaterial(0x22d3ee, mode === 'lanina' ? 0.75 : 0.48, 2.5, 0.92);
        this.flowMaterials.push(uMat);
        this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(upPts), 36, 0.06, 8, false), uMat));
      }
    }

    // Atmospheric Walker Circulation Ribbons
    for (const z of [-1.6, 0, 1.6]) {
      const isReverse = mode === 'elnino';
      const pts = isReverse
        ? [new THREE.Vector3(2.5, 0.75, z), new THREE.Vector3(2.8, 4.1, z), new THREE.Vector3(-4.5, 4.0, z), new THREE.Vector3(-4.8, 0.85, z)]
        : [new THREE.Vector3(-5.0, 0.75, z), new THREE.Vector3(-5.0, 4.2, z), new THREE.Vector3(5.2, 4.1, z), new THREE.Vector3(5.2, 0.85, z)];
      const wMat = createFlowRibbonMaterial(isReverse ? 0xfb7185 : 0xfbbf24, mode === 'lanina' ? 0.65 : 0.42, 4.0, 0.9);
      this.flowMaterials.push(wMat);
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 80, 0.06, 8, true), wMat));
    }

    // Convective Rain Clouds (West Pacific in Normal/La Nina; Shifts Central/East in El Nino!)
    const cloudCenterX = mode === 'elnino' ? 2.6 : -4.8;
    const cSpecs = [];
    for (let i = 0; i < 28; i++) {
      cSpecs.push({ x: cloudCenterX + (Math.random() - 0.5) * 3.4, y: 2.8 + Math.random() * 1.4, z: (Math.random() - 0.5) * 4.5, sx: 1.7, sy: 1.15, opacity: 0.68 });
    }
    buildVolumetricClouds(this.group, cSpecs);

    createAnchoredLabel(this.group, new THREE.Vector3(-5.5, 0.6, 2.5), new THREE.Vector3(-5.6, 5.4, 2.5), mode === 'elnino' ? '西太暖池东撤 · 干旱少雨' : '西太平洋暖池 · 强对流降雨', '印度尼西亚 / 澳大利亚沿岸', '#fb923c', 0.82);
    createAnchoredLabel(this.group, new THREE.Vector3(5.5, -0.7, 2.5), new THREE.Vector3(5.6, 5.2, 2.5), mode === 'elnino' ? '秘鲁沿岸异常增温 · 暴雨' : '秘鲁冷水上涌 · 渔场丰产', mode === 'elnino' ? '温跃层变平 · 上升流受阻' : '温跃层浅 · 深海营养盐涌升', '#38bdf8', 0.82);
  }

  /* =========================================================
     7. COLD & WARM FRONT 3D WITH LIGHTNING & RAIN CURTAIN
     ========================================================= */
  buildFrontScene() {
    addStudioLighting(this.group);
    const isCold = this.params.frontType === 'cold';
    const W = 16, D = 8.5;

    const heightFn = (x, z) => fbm2D(x * 0.35 + 4, z * 0.35 + 4, 4) * 0.65;
    const g = new THREE.PlaneGeometry(W, D, 96, 56);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = heightFn(x, z);
      pos.setY(i, y);
      cols[i * 3] = 0.16; cols[i * 3 + 1] = 0.34 + y * 0.14; cols[i * 3 + 2] = 0.22;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    this.group.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
    buildCutawaySkirt(this.group, W, D, 48, 28, heightFn, -1.6);

    // Translucent Cold Air Wedge
    const shape = new THREE.Shape();
    if (isCold) {
      shape.moveTo(-7.8, 0.2);
      shape.lineTo(1.5, 0.2);
      shape.quadraticCurveTo(-0.8, 2.7, -4.6, 3.8);
      shape.lineTo(-7.8, 3.8);
    } else {
      shape.moveTo(7.8, 0.2);
      shape.lineTo(-2.8, 0.2);
      shape.quadraticCurveTo(2.4, 1.5, 7.8, 2.8);
    }
    const wedgeGeo = new THREE.ExtrudeGeometry(shape, { depth: 6.8, bevelEnabled: false });
    wedgeGeo.translate(0, 0, -3.4);
    const wedgeMat = new THREE.MeshPhongMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.32,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.group.add(new THREE.Mesh(wedgeGeo, wedgeMat));

    // Warm Updraft Ribbons
    for (const z of [-2.2, 0, 2.2]) {
      const pts = isCold
        ? [new THREE.Vector3(5.8, 0.7, z), new THREE.Vector3(1.8, 1.0, z), new THREE.Vector3(-0.2, 3.1, z), new THREE.Vector3(-2.4, 5.2, z)]
        : [new THREE.Vector3(-6.2, 0.7, z), new THREE.Vector3(-2.4, 1.0, z), new THREE.Vector3(2.2, 2.2, z), new THREE.Vector3(6.2, 3.6, z)];
      const m = createFlowRibbonMaterial(0xfb923c, 0.55, 3.0, 0.95);
      this.flowMaterials.push(m);
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.06, 8, false), m));
    }

    // Volumetric Anvil Cumulonimbus (Cold) vs Broad Layered Nimbostratus (Warm)
    const cSpecs = [];
    if (isCold) {
      for (let i = 0; i < 44; i++) {
        const y = 2.4 + (i / 44) * 3.4;
        const spread = y > 4.9 ? 2.6 : 1.1; // Anvil top!
        cSpecs.push({ x: -1.1 + (Math.random() - 0.5) * spread * 2, y, z: (Math.random() - 0.5) * 5.8, sx: 1.9, sy: 1.3, color: y < 3.4 ? 0x64748b : 0xf1f5f9, opacity: 0.68 });
      }
    } else {
      for (let i = 0; i < 48; i++) {
        const f = i / 48;
        cSpecs.push({ x: -1.8 + f * 8.2, y: 1.9 + f * 1.9 + (Math.random() - 0.5) * 0.4, z: (Math.random() - 0.5) * 6.0, sx: 2.1, sy: 0.9, color: 0xcbd5e1, opacity: 0.58 });
      }
    }
    buildVolumetricClouds(this.group, cSpecs);

    // Rain Curtain + Optional Lightning Bolt for Cold Front
    const rCount = 340;
    const rPos = new Float32Array(rCount * 6);
    const rMeta = [];
    for (let i = 0; i < rCount; i++) {
      const rx = isCold ? -2.2 + Math.random() * 2.5 : -1.5 + Math.random() * 7.0;
      rMeta.push({ x: rx, y: 0.4 + Math.random() * 2.4, z: (Math.random() - 0.5) * 5.6 });
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    const rainLines = new THREE.LineSegments(rGeo, new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 }));
    this.group.add(rainLines);

    let lightning = null;
    if (isCold) {
      const boltPts = [new THREE.Vector3(-0.9, 3.2, 0.4), new THREE.Vector3(-1.3, 2.3, 0.2), new THREE.Vector3(-0.7, 1.5, 0.5), new THREE.Vector3(-1.1, 0.4, 0.3)];
      lightning = new THREE.Line(new THREE.BufferGeometry().setFromPoints(boltPts), new THREE.LineBasicMaterial({ color: 0xfef08a, linewidth: 2 }));
      this.group.add(lightning);
    }

    createAnchoredLabel(this.group, new THREE.Vector3(isCold ? -4.5 : 4.5, 1.5, 2.6), new THREE.Vector3(isCold ? -5.0 : 5.0, 3.8, 3.2), isCold ? '主动楔入冷气团' : '缓慢后退冷气团', isCold ? '锋面陡峭 (~1:50)' : '锋面平缓 (~1:150)', '#38bdf8', 0.82);
    createAnchoredLabel(this.group, new THREE.Vector3(isCold ? -1.0 : 2.0, isCold ? 5.2 : 3.2, 0), new THREE.Vector3(isCold ? -0.5 : 2.0, 6.4, 0), isCold ? '积雨云砧 (Cb) · 锋后暴雨雷暴' : '雨层云/高层云 · 锋前连续性降水', isCold ? '暖空气被剧烈抬升' : '暖空气沿锋面徐徐爬升', '#fb923c', 0.84);

    this.activeObjects = { rainLines, rMeta, lightning };
  }

  /* =========================================================
     8. THERMOHALINE CIRCULATION / AMOC 3D (UNIVERSITY OCEANOGRAPHY)
     ========================================================= */
  buildThermohalineScene() {
    addStudioLighting(this.group);
    const isWeak = this.params.amocState === 'weak';

    // Deep Atlantic Ocean Cutaway Glass Tank (North -7 -> Equator 0 -> South +7)
    const seabed = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.45, 6.6), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 }));
    seabed.position.y = -3.0;
    this.group.add(seabed);

    // Mid-Atlantic Ridge relief on ocean floor
    const ridge = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.1, 6), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95 }));
    ridge.scale.set(1.0, 1.0, 2.8);
    ridge.position.set(0.2, -2.3, 0);
    this.group.add(ridge);

    // Greenland Sea Ice Floes at High Latitude (-X)
    const iceMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.35, metalness: 0.1 });
    for (let i = 0; i < 7; i++) {
      const floe = new THREE.Mesh(new THREE.CylinderGeometry(0.55 + Math.random() * 0.45, 0.65, 0.22, 7), iceMat);
      floe.position.set(-6.2 + (Math.random() - 0.5) * 2.2, 0.98, (Math.random() - 0.5) * 4.8);
      this.group.add(floe);
    }

    // Translucent Ocean Volume Glass Tank
    const tankEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(15.4, 3.8, 6.4)),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 })
    );
    tankEdges.position.y = -0.9;
    this.group.add(tankEdges);

    const oceanMat = createGerstnerOceanMaterial({ deepColor: 0x052547, shallowColor: 0x0c4a6e, shoreX: 99.0, waveAmp: 0.55, opacity: 0.55 });
    this.oceanMaterials.push(oceanMat);
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 6.4, 64, 32).rotateX(-Math.PI / 2), oceanMat);
    surf.position.y = 0.95;
    this.group.add(surf);

    // Warm High-Salinity Surface Conveyor (South -> North) & Cold Dense Abyssal NADW Return (North -> South)
    const speed = isWeak ? 0.22 : 0.62;
    for (const z of [-1.6, 0, 1.6]) {
      const warmPts = [
        new THREE.Vector3(6.8, 0.72, z),
        new THREE.Vector3(2.0, 0.75, z),
        new THREE.Vector3(-2.5, 0.72, z),
        new THREE.Vector3(-5.8, 0.55, z)
      ];
      const sinkAndDeepPts = [
        new THREE.Vector3(-5.8, 0.55, z),
        new THREE.Vector3(-6.2, -1.2, z),
        new THREE.Vector3(-5.0, -2.4, z),
        new THREE.Vector3(0.0, -2.35, z),
        new THREE.Vector3(5.6, -2.3, z),
        new THREE.Vector3(6.8, -0.8, z),
        new THREE.Vector3(6.8, 0.72, z)
      ];
      const wMat = createFlowRibbonMaterial(0xf97316, speed, 3.5, 0.95);
      const dMat = createFlowRibbonMaterial(0x0284c7, speed, 4.5, isWeak ? 0.45 : 0.95);
      this.flowMaterials.push(wMat, dMat);
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(warmPts), 48, 0.11, 10, false), wMat));
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sinkAndDeepPts), 72, 0.11, 10, false), dMat));
    }

    // Freshwater meltwater cap when Weakened
    if (isWeak) {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.35, 6.2),
        new THREE.MeshPhongMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.45 })
      );
      cap.position.set(-5.4, 0.75, 0);
      this.group.add(cap);
    }

    createAnchoredLabel(this.group, new THREE.Vector3(-5.8, 0.9, 1.8), new THREE.Vector3(-5.6, 3.3, 1.8), isWeak ? '格陵兰融冰淡水盖层' : '北大西洋深层水 (NADW) 下沉', isWeak ? '盐度与密度降低 · 抑制深层翻转' : '冷却 + 结冰析盐 → 密度剧增下沉', isWeak ? '#67e8f9' : '#38bdf8', 0.84);
    createAnchoredLabel(this.group, new THREE.Vector3(0.5, 0.85, 0), new THREE.Vector3(0.5, 3.1, 0), '表层高温高盐暖流', '墨西哥湾暖流 / 北大西洋暖流北上输热', '#f97316', 0.84);
    createAnchoredLabel(this.group, new THREE.Vector3(1.5, -2.35, 2.5), new THREE.Vector3(2.2, -3.5, 3.8), '深海冷盐返回流 (~2000-4000m)', '沿大西洋海底向南输送并于南大洋涌升', '#0ea5e9', 0.82);
  }

  /* =========================================================
     REAL-TIME ANIMATION LOOP
     ========================================================= */
  update(dt) {
    this.time += dt;

    for (const m of this.oceanMaterials) m.uniforms.uTime.value = this.time;
    for (const m of this.flowMaterials) m.uniforms.uTime.value = this.time;

    if (this.currentId === 'tide') {
      if (this.params.tideAuto) {
        this.params.tideHour = (this.params.tideHour + dt * 1.15 * this.params.tideSpeed) % 24;
      }
      const tideH = this.computeTideHeight(this.params.tideHour, this.params.lunarAngle);

      if (this.params.tideView === 'bay') {
        const {
          oceanMat,
          buoy,
          beamPivot,
          gravArrow,
          centArrow,
          gravLbl,
          waterFrontWall,
          bayMoonGroup,
          bayMoonMesh,
          baySunGroup,
          orbitCenter,
          moonRx,
          moonRy,
          sunRx,
          sunRy,
          pullBeams,
          pullParticles,
          pullPMeta
        } = this.activeObjects;
        const waterY = -0.78 + (tideH / 3.1) * 1.48;
        if (oceanMat) oceanMat.uniforms.uWaterLevel.value = waterY;
        if (buoy) {
          buoy.position.y = waterY + 0.14 + Math.sin(this.time * 2.4) * 0.07;
          buoy.rotation.z = Math.sin(this.time * 1.9) * 0.12;
        }
        if (beamPivot) beamPivot.rotation.y += dt * 0.85;
        if (waterFrontWall) waterFrontWall.position.y = waterY - 1.12;

        // Live Astronomical Positions for 3D Moon & 3D Sun synchronized 100% with Tide Height!
        const lunarRad = (this.params.lunarAngle * Math.PI) / 180;
        const earthAngle = (this.params.tideHour / 24) * Math.PI * 2;
        const moonPhase = earthAngle - lunarRad; // 0 = directly overhead (High Tide #1), π = opposite side of Earth (High Tide #2)
        const sunPhase = earthAngle;

        if (bayMoonGroup && orbitCenter) {
          const mx = orbitCenter.x - Math.sin(moonPhase) * moonRx;
          const my = orbitCenter.y + Math.cos(moonPhase) * moonRy;
          const mz = orbitCenter.z;
          bayMoonGroup.position.set(mx, my, mz);
          if (bayMoonMesh) bayMoonMesh.rotation.y += dt * 0.18;

          if (baySunGroup) {
            const sx = orbitCenter.x - Math.sin(sunPhase) * sunRx;
            const sy = orbitCenter.y + Math.cos(sunPhase) * sunRy;
            baySunGroup.position.set(sx, sy, orbitCenter.z - 1.2);
            // Offset slightly when Sun & Moon overlap at 朔 (lunarAngle=0) so BOTH Moon & Sun remain clearly visible!
            if (Math.abs(Math.sin(lunarRad)) < 0.08 && Math.cos(lunarRad) > 0.5) {
              baySunGroup.position.x += 1.65;
              baySunGroup.position.y += 0.55;
            }
          }

          const moonPos = bayMoonGroup.position;
          const moonOverhead = Math.cos(moonPhase) >= -0.08;
          const origin = new THREE.Vector3(-2.6, waterY + 0.45, -0.8);
          const toMoon = moonPos.clone().sub(origin);
          const dirMoon = toMoon.clone().normalize();
          const dirOpp = dirMoon.clone().negate();

          if (gravArrow && centArrow) {
            gravArrow.visible = this.params.showTideVectors;
            centArrow.visible = this.params.showTideVectors;
            gravArrow.position.copy(origin);
            gravArrow.setDirection(dirMoon);
            gravArrow.setLength(moonOverhead ? 2.6 : 1.7, 0.44, 0.24);

            centArrow.position.copy(origin);
            centArrow.setDirection(dirOpp);
            centArrow.setLength(moonOverhead ? 1.35 : 2.5, 0.42, 0.24);
          }

          if (gravLbl) {
            const liftDir = moonOverhead ? dirMoon : dirOpp;
            gravLbl.position.copy(origin).addScaledVector(liftDir, 2.35);
            gravLbl.position.y = Math.max(waterY + 1.5, gravLbl.position.y);
          }

          // Update Dashed Gravitational Tidal-Pull Field Beams (Ocean Surface -> Moon!)
          if (pullBeams) {
            for (const pb of pullBeams) {
              const p0 = new THREE.Vector3(pb.anchor.x, waterY + 0.08, pb.anchor.z);
              const posAttr = pb.line.geometry.attributes.position;
              posAttr.setXYZ(0, p0.x, p0.y, p0.z);
              posAttr.setXYZ(1, moonPos.x, moonPos.y, moonPos.z);
              posAttr.needsUpdate = true;
              pb.line.computeLineDistances();
              pb.mat.color.setHex(moonOverhead ? 0xfbbf24 : 0x38bdf8);
              pb.mat.opacity = moonOverhead ? 0.72 : 0.36;
            }
          }

          // Animate Luminous Tidal-Lift Particles rising toward Moon (near-side) or lifting via centrifugal inertia (far-side)!
          if (pullParticles && pullPMeta) {
            const pAttr = pullParticles.geometry.attributes.position;
            pullParticles.material.color.setHex(moonOverhead ? 0xfde047 : 0x38bdf8);
            const targetTop = moonOverhead
              ? moonPos
              : new THREE.Vector3(-2.4, waterY + 5.2, -1.2);
            for (let i = 0; i < pullPMeta.length; i++) {
              const pm = pullPMeta[i];
              pm.frac = (pm.frac + dt * pm.speed) % 1;
              const px = THREE.MathUtils.lerp(pm.ax, targetTop.x, pm.frac * 0.78);
              const py = THREE.MathUtils.lerp(waterY + 0.06, targetTop.y, pm.frac * 0.78);
              const pz = THREE.MathUtils.lerp(pm.az, targetTop.z, pm.frac * 0.78);
              pAttr.setXYZ(i, px, py, pz);
            }
            pAttr.needsUpdate = true;
          }
        }
      } else {
        const { earth, observerPin, bulgeGroup, moon } = this.activeObjects;
        const lunarRad = (this.params.lunarAngle * Math.PI) / 180;
        const earthRot = (this.params.tideHour / 24) * Math.PI * 2;
        if (moon) {
          moon.position.set(Math.cos(lunarRad) * 5.8, 0, Math.sin(lunarRad) * 5.8);
          moon.rotation.y = -lunarRad;
        }
        if (bulgeGroup) {
          const springFactor = 0.62 + 0.38 * Math.cos(2 * lunarRad);
          bulgeGroup.rotation.y = -lunarRad;
          bulgeGroup.scale.set(1.14 + 0.22 * springFactor, 0.94, 0.94);
        }
        if (earth) earth.rotation.y = earthRot;
        if (observerPin) observerPin.position.set(Math.cos(-earthRot) * 2.24, 0, Math.sin(-earthRot) * 2.24);
      }
    } else if (this.currentId === 'orographic' || this.currentId === 'front' || this.currentId === 'water_cycle') {
      const { rainLines, rMeta, lightning } = this.activeObjects;
      if (rainLines && rMeta) {
        const visible = this.currentId !== 'orographic' || this.params.oroMoisture > 35;
        rainLines.visible = visible;
        if (visible) {
          const pos = rainLines.geometry.attributes.position;
          const topY = this.currentId === 'water_cycle' ? 4.4 : 2.9;
          const botY = this.currentId === 'water_cycle' ? 1.1 : 0.35;
          for (let i = 0; i < rMeta.length; i++) {
            const r = rMeta[i];
            r.y -= dt * 4.8;
            if (r.y < botY) r.y = topY;
            pos.setXYZ(i * 2, r.x, r.y, r.z);
            pos.setXYZ(i * 2 + 1, r.x + 0.12, r.y - 0.32, r.z);
          }
          pos.needsUpdate = true;
        }
      }
      if (lightning) {
        lightning.visible = Math.sin(this.time * 7.5) > 0.93 || Math.sin(this.time * 13.2) > 0.96;
      }
    } else if (this.currentId === 'ns_typhoon') {
      const { northVortex, southVortex } = this.activeObjects;
      // Looking from +Y down: +rotation.y is counter-clockwise (NH), -rotation.y is clockwise (SH)!
      if (northVortex) northVortex.rotation.y += dt * 0.55;
      if (southVortex) southVortex.rotation.y -= dt * 0.55;
    } else if (this.currentId === 'inversion_smog') {
      const { sMeta, isInv } = this.activeObjects;
      if (sMeta) {
        for (const s of sMeta) {
          s.prog = (s.prog + dt * 0.22) % 1;
          const x = s.sx + s.prog * 11.8;
          // Under inversion, smoke hits ceiling y=2.35 and spreads horizontally; under normal lapse rate, rises freely!
          const y = isInv
            ? Math.min(2.38, 1.9 + s.prog * 2.2) + Math.sin(s.prog * 8 + s.jitter) * 0.14
            : 1.9 + s.prog * 3.8 + Math.sin(s.prog * 5 + s.jitter) * 0.28;
          const z = s.sz + s.jitter * s.prog * (isInv ? 2.4 : 1.3);
          s.sp.position.set(x, y, z);
          const sc = (0.75 + s.prog * (isInv ? 2.6 : 1.7));
          s.sp.scale.set(sc, sc * (isInv ? 0.45 : 0.8), 1);
        }
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
  }
}
