import * as THREE from 'three';
import {
  createCinematicEarthMaterial,
  createAtmosphereHaloMaterial,
  createCloudLayerMaterial,
  createOceanCurrentRippleMaterial,
  getOceanRippleTexture,
  createFlowRibbonMaterial,
  createCalloutLabel,
  getCloudPuffTexture,
  getGlowTexture
} from '../shaders/visualUtils.js';
import {
  OceanMaskSampler,
  getSeasonalPressureCenters,
  getSurfaceWindVector,
  getUpperJetVector,
  getVerticalWindOmega,
  bakeOceanFlowMapData,
  computeGlobalSLP,
  extractGlobalIsobars
} from './globalPhysicsFields.js';
import { CelestialSphere } from './celestialSphere.js';
import {
  getTempAnnotations,
  getSolarAnnotations,
  getAtmosAnnotations,
  getWindLowAnnotations,
  getWindHighAnnotations,
  getWindVertAnnotations,
  getIsobarAnnotations,
  getOceanAnnotations,
  getHumidityAnnotations,
  getCloudAnnotations
} from './globalLayerAnnotations.js';

const EARTH_RADIUS = 5.0; // 5.0 units = 6,371 km

const PRESSURE_EXPLANATIONS = {
  asia: '夏季大陆热低压 · 吸引海洋暖湿季风辐合上升',
  siberia: '冬季大陆冷高压 · 寒潮与东亚西北风发源地',
  wpsh: '动力下沉副高 · 脊线控制我国夏季主雨带与伏旱',
  aleutian: '副极地低压海洋残留 · 北太温带气旋核心区',
  azores: '北大西洋副高 · 驱动东北信风与西欧盛行西风',
  iceland: '北大西洋副极地低压 · 欧洲温带风暴策源地',
  sh_pac: '南太平洋动力下沉高压 · 驱动东南信风',
  sh_atl: '南大西洋副热带高压 · 维持纳米布岸干旱',
  sh_ind: '南印度洋副热带高压 · 驱动南亚夏季跨赤道气流'
};

export function latLonToVec3(lat, lon, radius = EARTH_RADIUS) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

export function vec3ToLatLon(vec) {
  const v = vec.clone().normalize();
  const lat = 90 - Math.acos(THREE.MathUtils.clamp(v.y, -1, 1)) * (180 / Math.PI);
  const theta = Math.atan2(v.z, -v.x);
  let lon = theta * (180 / Math.PI) - 180;
  if (lon < -180) lon += 360;
  if (lon > 180) lon -= 360;
  return { lat, lon };
}

export class GlobalGlobeScene {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.isMobile = typeof window !== 'undefined' && (window.innerWidth <= 860 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));
    this.group = new THREE.Group();
    this.scene.add(this.group);

    const now = new Date();
    this.state = {
      month: now.getMonth() + 1,
      dayOfMonth: now.getDate(),
      utcHour: now.getUTCHours() + now.getUTCMinutes() / 60,
      // Independent stackable layers on ONE 4K Satellite Earth Base Map!
      showTemp: false,
      showHumidity: false,
      showSolar: false,
      showOcean: true,
      showWindLow: true,
      showWindHigh: false,
      showWindVert: false,
      showIsobars: false,
      showPressure: false,
      showCells: false,
      showClouds: true,
      showStations: false,
      showWeatherFX: true,
      showDemoTyphoon: false,
      showAtmos: true,
      showLayerLabels: true,
      // Real Celestial Starfield & Constellations
      showStars: true,
      showConstellations: false,
      showConstellationArt: false,
      showAsterisms: false,
      showEcliptic: false
    };

    this.time = 0;
    this.stations = [];
    this.stationMeshes = [];
    this.stationsGroup = new THREE.Group();
    this.weatherFxGroup = new THREE.Group();
    this.weatherAnimItems = [];
    this.cycloneGroup = new THREE.Group();
    this.cycloneRotators = [];
    this.activeCyclones = [];
    this.isobarsGroup = new THREE.Group();
    this.pressureGroup = new THREE.Group();
    // Dedicated per-layer 3D geographic term annotation groups (100% coverage of all layers!)
    this.tempLabelsGroup = new THREE.Group();
    this.solarLabelsGroup = new THREE.Group();
    this.atmosLabelsGroup = new THREE.Group();
    this.windLowLabelsGroup = new THREE.Group();
    this.windHighLabelsGroup = new THREE.Group();
    this.windVertLabelsGroup = new THREE.Group();
    this.isobarLabelsGroup = new THREE.Group();
    this.humidityLabelsGroup = new THREE.Group();
    this.cloudLabelsGroup = new THREE.Group();

    this.flowMaterials = [];
    this.globeLabelNodes = []; // Unified 3D label pin registry for horizon + anti-overlap culling!
    this.tmpVecA = new THREE.Vector3();
    this.tmpVecB = new THREE.Vector3();
    this.tmpProj = new THREE.Vector3();
    this.tmpQuat = new THREE.Quaternion();
    this.tmpMat4 = new THREE.Matrix4();
    this.tmpScale = new THREE.Vector3();
    this.yAxis = new THREE.Vector3(0, 1, 0);
    this.sunDir = new THREE.Vector3(1, 0.3, 0.5).normalize();
    this.pressureCenters = getSeasonalPressureCenters(this.state.month);

    this.oceanMask = new OceanMaskSampler();
    this.oceanMask.load('textures/earth_specular.jpg').then(() => {
      this.rebuildOceanFlowMap();
    });

    this.buildScene();
  }

  buildScene() {
    this.buildStarfield();
    this.buildEarthAndAtmosphere();
    this.buildGraticule();
    this.buildPerpetualOceanStreamlines();
    this.buildLowAltitudeWindStreamlines();
    this.buildHighAltitudeJetStreamlines();
    this.buildVerticalWindStreamlines();
    this.buildGlobalThreeCellCage();
    this.rebuildPressureCenters();
    this.rebuildIsobars();
    this.rebuildAllSeasonalAnnotations();
    this.rebuildSolarAndAtmosAnnotations();
    this.rebuildCloudAnnotations();
    this.group.add(
      this.isobarsGroup,
      this.pressureGroup,
      this.stationsGroup,
      this.weatherFxGroup,
      this.cycloneGroup,
      this.tempLabelsGroup,
      this.solarLabelsGroup,
      this.atmosLabelsGroup,
      this.windLowLabelsGroup,
      this.windHighLabelsGroup,
      this.windVertLabelsGroup,
      this.isobarLabelsGroup,
      this.humidityLabelsGroup,
      this.cloudLabelsGroup
    );
    this.applyVisibility();
    this.updateSunPosition();
  }

  /**
   * Create a crisp 3D geographic term callout anchored to exact (lat, lon) on Earth
   * with a glowing anchor dot + delicate radial stem + high-DPI pill card.
   */
  addGlobeTermPin(layerGroup, { lat, lon, anchorR, labelR, title, sub, color, scale = 0.43, priority = 3, kind = 'layer', addTargetRing = false }) {
    const pinGroup = new THREE.Group();
    const anchorPos = latLonToVec3(lat, lon, anchorR);
    const labelPos = latLonToVec3(lat, lon, labelR);

    const colNum = new THREE.Color(color);
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 10),
      new THREE.MeshBasicMaterial({ color: colNum })
    );
    dot.position.copy(anchorPos);
    pinGroup.add(dot);

    if (addTargetRing) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.11, 0.155, 28),
        new THREE.MeshBasicMaterial({ color: colNum, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
      );
      ring.position.copy(anchorPos);
      ring.lookAt(anchorPos.clone().multiplyScalar(2));
      pinGroup.add(ring);
    }

    const stemGeo = new THREE.BufferGeometry().setFromPoints([anchorPos, labelPos]);
    const stemMat = new THREE.LineBasicMaterial({ color: colNum, transparent: true, opacity: 0.65 });
    const stem = new THREE.Line(stemGeo, stemMat);
    pinGroup.add(stem);

    const sprite = createCalloutLabel(title, sub, color, scale);
    sprite.position.copy(labelPos);
    pinGroup.add(sprite);

    layerGroup.add(pinGroup);
    this.globeLabelNodes.push({
      pinGroup,
      sprite,
      stemMat,
      layerGroup,
      kind,
      priority,
      baseScaleX: sprite.scale.x,
      baseScaleY: sprite.scale.y,
      worldPos: new THREE.Vector3(),
      isStationLocal: kind === 'local'
    });
    return pinGroup;
  }

  clearLabelGroup(group, kind) {
    this.globeLabelNodes = this.globeLabelNodes.filter((n) => n.kind !== kind);
    while (group.children.length > 0) group.remove(group.children[0]);
  }

  rebuildTermGroup(group, kind, items, anchorR, labelR, scale = 0.42) {
    this.clearLabelGroup(group, kind);
    for (const item of items) {
      this.addGlobeTermPin(group, {
        lat: item.lat,
        lon: item.lon,
        anchorR,
        labelR,
        title: item.title,
        sub: item.sub,
        color: item.color,
        scale,
        priority: item.priority ?? 3,
        kind,
        addTargetRing: kind === 'solar' && item.priority === 5
      });
    }
  }

  rebuildAllSeasonalAnnotations() {
    this.rebuildTermGroup(
      this.tempLabelsGroup,
      'temp',
      getTempAnnotations(this.state.month, this.state.dayOfMonth),
      EARTH_RADIUS * 1.008,
      EARTH_RADIUS * 1.052,
      0.36
    );
    this.rebuildTermGroup(
      this.windLowLabelsGroup,
      'windLow',
      getWindLowAnnotations(this.state.month),
      EARTH_RADIUS * 1.024,
      EARTH_RADIUS * 1.078,
      0.36
    );
    this.rebuildTermGroup(
      this.windHighLabelsGroup,
      'windHigh',
      getWindHighAnnotations(this.state.month),
      EARTH_RADIUS * 1.132,
      EARTH_RADIUS * 1.178,
      0.37
    );
    this.rebuildTermGroup(
      this.windVertLabelsGroup,
      'windVert',
      getWindVertAnnotations(this.state.month),
      EARTH_RADIUS * 1.078,
      EARTH_RADIUS * 1.158,
      0.37
    );
    this.rebuildTermGroup(
      this.isobarLabelsGroup,
      'isobar',
      getIsobarAnnotations(this.state.month, this.pressureCenters),
      EARTH_RADIUS * 1.016,
      EARTH_RADIUS * 1.066,
      0.35
    );
    this.rebuildTermGroup(
      this.oceanLabelsGroup,
      'ocean',
      getOceanAnnotations(this.state.month),
      EARTH_RADIUS * 1.006,
      EARTH_RADIUS * 1.058,
      0.36
    );
    this.rebuildTermGroup(
      this.humidityLabelsGroup,
      'humidity',
      getHumidityAnnotations(this.state.month, this.state.dayOfMonth),
      EARTH_RADIUS * 1.008,
      EARTH_RADIUS * 1.055,
      0.36
    );
  }

  rebuildSolarAndAtmosAnnotations() {
    this.rebuildTermGroup(
      this.solarLabelsGroup,
      'solar',
      getSolarAnnotations(this.state.month, this.state.dayOfMonth, this.state.utcHour),
      EARTH_RADIUS * 1.008,
      EARTH_RADIUS * 1.060,
      0.37
    );
    this.rebuildTermGroup(
      this.atmosLabelsGroup,
      'atmos',
      getAtmosAnnotations(this.state.utcHour),
      EARTH_RADIUS * 1.048,
      EARTH_RADIUS * 1.095,
      0.35
    );
  }

  rebuildCloudAnnotations() {
    this.rebuildTermGroup(
      this.cloudLabelsGroup,
      'clouds',
      getCloudAnnotations(),
      EARTH_RADIUS * 1.016,
      EARTH_RADIUS * 1.068,
      0.35
    );
  }

  buildStarfield() {
    // True J2000 Astronomical Celestial Sphere (Real Milky Way + 25 Constellations + Bright Stars + Ecliptic)
    this.celestial = new CelestialSphere(this.group);

    this.sunGroup = new THREE.Group();
    const sunCore = new THREE.Mesh(new THREE.SphereGeometry(0.85, 24, 24), new THREE.MeshBasicMaterial({ color: 0xfffbeb }));
    const sunCorona = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: 0xffd166, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sunCorona.scale.set(9.5, 9.5, 1);
    this.sunGroup.add(sunCore, sunCorona);
    this.group.add(this.sunGroup);
  }

  buildEarthAndAtmosphere() {
    const loader = new THREE.TextureLoader();
    const loadTex = (path, srgb = false) => {
      const t = loader.load(path);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    };

    const dayMap = loadTex('textures/earth_day_4096.jpg', true);
    const nightMap = loadTex('textures/earth_night_4096.jpg', true);
    const normalMap = loadTex('textures/earth_normal.jpg', false);
    const specMap = loadTex('textures/earth_specular.jpg', false);
    const brcMap = loadTex('textures/earth_brc_4096.jpg', false);
    this.specMapTex = specMap;

    this.earthMat = createCinematicEarthMaterial({ dayMap, nightMap, normalMap, specMap, brcMap });
    this.earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS, 128, 96), this.earthMat);
    this.group.add(this.earthMesh);

    this.cloudMat = createCloudLayerMaterial(brcMap);
    this.cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.0085, 96, 64), this.cloudMat);
    this.group.add(this.cloudMesh);

    this.atmosMat = createAtmosphereHaloMaterial();
    this.atmosMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.062, 96, 64), this.atmosMat);
    this.group.add(this.atmosMesh);
  }

  buildGraticule() {
    this.graticuleGroup = new THREE.Group();
    const subtleMat = new THREE.LineBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.11 });
    const eqMat = new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.28 });
    const tropicMat = new THREE.LineBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.16 });

    for (const lat of [-66.5, -30, -23.44, 0, 23.44, 30, 66.5]) {
      const pts = [];
      for (let lon = -180; lon <= 180; lon += 4) pts.push(latLonToVec3(lat, lon, EARTH_RADIUS * 1.002));
      const mat = lat === 0 ? eqMat : Math.abs(lat) === 23.44 ? tropicMat : subtleMat;
      this.graticuleGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
    }
    for (let lon = -180; lon < 180; lon += 30) {
      const pts = [];
      for (let lat = -84; lat <= 84; lat += 6) pts.push(latLonToVec3(lat, lon, EARTH_RADIUS * 1.002));
      this.graticuleGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), subtleMat));
    }
    this.group.add(this.graticuleGroup);
  }

  /* =========================================================
     LAYER 1: GPU FLOW-ADVECTED OCEAN WAVE RIPPLE TEXTURE LAYER
     Shimmers and flows strictly on real oceans (zero particle streaks -> zero confusion with winds!)
     ========================================================= */
  buildPerpetualOceanStreamlines() {
    this.oceanGroup = new THREE.Group();
    const { data, width, height } = bakeOceanFlowMapData(this.state.month, this.oceanMask);
    this.oceanFlowTex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
    this.oceanFlowTex.wrapS = THREE.RepeatWrapping;
    this.oceanFlowTex.wrapT = THREE.ClampToEdgeWrapping;
    this.oceanFlowTex.magFilter = THREE.LinearFilter;
    this.oceanFlowTex.minFilter = THREE.LinearFilter;
    this.oceanFlowTex.needsUpdate = true;

    this.oceanRippleMat = createOceanCurrentRippleMaterial({
      flowMap: this.oceanFlowTex,
      rippleMap: getOceanRippleTexture(),
      specMap: this.specMapTex,
      sunDir: this.sunDir
    });
    this.oceanRippleMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.0035, 128, 96), this.oceanRippleMat);
    this.oceanGroup.add(this.oceanRippleMesh);

    this.oceanLabelsGroup = new THREE.Group();
    this.oceanGroup.add(this.oceanLabelsGroup);
    this.group.add(this.oceanGroup);
  }

  rebuildOceanFlowMap() {
    if (!this.oceanFlowTex) return;
    const { data } = bakeOceanFlowMapData(this.state.month, this.oceanMask, this.oceanFlowTex.image.width, this.oceanFlowTex.image.height);
    this.oceanFlowTex.image.data.set(data);
    this.oceanFlowTex.needsUpdate = true;
  }

  /* =========================================================
     FAST 2°×2° BILINEAR WIND VELOCITY LUT (Enables 24,000+ dense streamlines at 60 FPS!)
     ========================================================= */
  updateWindLUTs(force = false) {
    if (!force && this.time - this.lastLutTime < 0.16) return;
    this.lastLutTime = this.time;
    const W = 180, H = 90; // 2° resolution

    if (!this.lowWindLut) {
      this.lowWindLut = new Float32Array(W * H * 3); // [dLon, dLat, speed]
      this.highWindLut = new Float32Array(W * H * 4); // [dLon, dLat, speed, jetIntensity]
      this.vertWindLut = new Float32Array(W * H); // omega: +updraft, -downdraft
      this.lutW = W;
      this.lutH = H;
    }

    const vertActive = !!this.windVertGroup?.visible;

    if (this.windLowLines?.visible || vertActive || force) {
      for (let j = 0; j < H; j++) {
        const lat = -89 + (j / (H - 1)) * 178;
        for (let i = 0; i < W; i++) {
          const lon = -180 + (i / W) * 360;
          const v = getSurfaceWindVector(lat, lon, this.state.month, this.time, this.pressureCenters);
          const idx = (j * W + i) * 3;
          this.lowWindLut[idx] = v.dLon;
          this.lowWindLut[idx + 1] = v.dLat;
          this.lowWindLut[idx + 2] = v.speed;
        }
      }
    }

    if (this.windHighLines?.visible || vertActive || force) {
      for (let j = 0; j < H; j++) {
        const lat = -89 + (j / (H - 1)) * 178;
        for (let i = 0; i < W; i++) {
          const lon = -180 + (i / W) * 360;
          const v = getUpperJetVector(lat, lon, this.state.month, this.time);
          const idx = (j * W + i) * 4;
          this.highWindLut[idx] = v.dLon;
          this.highWindLut[idx + 1] = v.dLat;
          this.highWindLut[idx + 2] = v.speed;
          this.highWindLut[idx + 3] = v.jetIntensity;
        }
      }
    }

    if (force || !this.updraftSeeds) {
      const upSeeds = [];
      const dnSeeds = [];
      for (let j = 0; j < H; j++) {
        const lat = -89 + (j / (H - 1)) * 178;
        const cosL = Math.max(0.18, Math.cos((lat * Math.PI) / 180));
        for (let i = 0; i < W; i++) {
          const lon = -180 + (i / W) * 360;
          const w = getVerticalWindOmega(lat, lon, this.state.month, this.pressureCenters);
          this.vertWindLut[j * W + i] = w;
          if (w > 0.38) {
            const reps = Math.max(1, Math.round(w * cosL * 3.0));
            for (let r = 0; r < reps; r++) upSeeds.push(lat, lon, w);
          } else if (w < -0.38) {
            const reps = Math.max(1, Math.round(-w * cosL * 3.0));
            for (let r = 0; r < reps; r++) dnSeeds.push(lat, lon, -w);
          }
        }
      }
      this.updraftSeeds = new Float32Array(upSeeds);
      this.downdraftSeeds = new Float32Array(dnSeeds);
      this.updraftSeedCount = upSeeds.length / 3;
      this.downdraftSeedCount = dnSeeds.length / 3;
    }
  }

  /* =========================================================
     LAYER 2: 10m SURFACE LOW-ALTITUDE WINDS — 14,000 ULTRA-DENSE NULLSCHOOL TRAILS
     ========================================================= */
  buildLowAltitudeWindStreamlines() {
    this.lastLutTime = -999;
    this.windLowCount = this.isMobile ? 6500 : 14000;
    this.windLowSteps = this.isMobile ? 11 : 13; // 182,000 desktop / 71,500 mobile dense fluid segments!
    const totalVerts = this.windLowCount * this.windLowSteps * 2;
    const positions = new Float32Array(totalVerts * 3);
    const colors = new Float32Array(totalVerts * 3);

    // Flat typed arrays for zero-GC 60fps performance
    this.wlLat = new Float32Array(this.windLowCount);
    this.wlLon = new Float32Array(this.windLowCount);
    this.wlAge = new Float32Array(this.windLowCount);
    this.wlMaxAge = new Float32Array(this.windLowCount);
    this.wlHist = new Float32Array(this.windLowCount * (this.windLowSteps + 1) * 3);

    const tmp = new THREE.Vector3();
    for (let i = 0; i < this.windLowCount; i++) {
      const u = Math.random() * 2 - 1;
      const lat = THREE.MathUtils.clamp((Math.asin(u) * 180) / Math.PI, -82, 82);
      const lon = (Math.random() - 0.5) * 360;
      this.wlLat[i] = lat;
      this.wlLon[i] = lon;
      this.wlAge[i] = Math.random();
      this.wlMaxAge[i] = 1.05 + Math.random() * 1.1;
      tmp.copy(latLonToVec3(lat, lon, EARTH_RADIUS * 1.024));
      const base = i * (this.windLowSteps + 1) * 3;
      for (let s = 0; s <= this.windLowSteps; s++) {
        this.wlHist[base + s * 3] = tmp.x;
        this.wlHist[base + s * 3 + 1] = tmp.y;
        this.wlHist[base + s * 3 + 2] = tmp.z;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.windLowLines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.90, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.group.add(this.windLowLines);
  }

  /* =========================================================
     LAYER 3: 250 hPa HIGH-ALTITUDE FULL-GLOBE WINDS — 10,000 ULTRA-DENSE RIBBONS
     ========================================================= */
  buildHighAltitudeJetStreamlines() {
    this.windHighCount = this.isMobile ? 4800 : 10000;
    this.windHighSteps = this.isMobile ? 11 : 13; // 130,000 desktop / 52,800 mobile full-globe upper ribbons!
    const totalVerts = this.windHighCount * this.windHighSteps * 2;
    const positions = new Float32Array(totalVerts * 3);
    const colors = new Float32Array(totalVerts * 3);

    this.whLat = new Float32Array(this.windHighCount);
    this.whLon = new Float32Array(this.windHighCount);
    this.whAge = new Float32Array(this.windHighCount);
    this.whMaxAge = new Float32Array(this.windHighCount);
    this.whHist = new Float32Array(this.windHighCount * (this.windHighSteps + 1) * 3);

    const tmp = new THREE.Vector3();
    for (let i = 0; i < this.windHighCount; i++) {
      const u = Math.random() * 2 - 1;
      const lat = THREE.MathUtils.clamp((Math.asin(u) * 180) / Math.PI, -82, 82);
      const lon = (Math.random() - 0.5) * 360;
      this.whLat[i] = lat;
      this.whLon[i] = lon;
      this.whAge[i] = Math.random();
      this.whMaxAge[i] = 0.95 + Math.random() * 0.95;
      tmp.copy(latLonToVec3(lat, lon, EARTH_RADIUS * 1.126));
      const base = i * (this.windHighSteps + 1) * 3;
      for (let s = 0; s <= this.windHighSteps; s++) {
        this.whHist[base + s * 3] = tmp.x;
        this.whHist[base + s * 3 + 1] = tmp.y;
        this.whHist[base + s * 3 + 2] = tmp.z;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.windHighLines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.group.add(this.windHighLines);
    this.updateWindLUTs(true);
  }

  /* =========================================================
     LAYER 3B: TRUE 3D VERTICAL CONVECTION WIND ENGINE (4,400 CURVED LOOPS + 480 3D DIRECTION CONES!)
     Physically lifts 10m low-altitude wind particles UP into 250 hPa (vivid fiery red-orange-gold)
     and sinks 250 hPa high-altitude wind particles DOWN back to 10m (vivid neon electric ice-blue)!
     ========================================================= */
  pickVertSeed(dir) {
    const seeds = dir > 0 ? this.updraftSeeds : this.downdraftSeeds;
    const count = dir > 0 ? this.updraftSeedCount : this.downdraftSeedCount;
    if (!seeds || count === 0) return { lat: 0, lon: 0, str: 0.8 };
    const idx = Math.floor(Math.random() * count) * 3;
    return {
      lat: THREE.MathUtils.clamp(seeds[idx] + (Math.random() - 0.5) * 3.2, -84, 84),
      lon: ((seeds[idx + 1] + (Math.random() - 0.5) * 3.8 + 540) % 360) - 180,
      str: seeds[idx + 2]
    };
  }

  buildVerticalWindStreamlines() {
    this.windVertGroup = new THREE.Group();
    this.windVertCount = this.isMobile ? 3000 : 6500;
    this.windVertSteps = this.isMobile ? 14 : 18; // 117,000 desktop / 42,000 mobile vivid 3D curved vertical loop segments!
    const totalVerts = this.windVertCount * this.windVertSteps * 2;
    const positions = new Float32Array(totalVerts * 3);
    const colors = new Float32Array(totalVerts * 3);

    this.wvLat = new Float32Array(this.windVertCount);
    this.wvLon = new Float32Array(this.windVertCount);
    this.wvDir = new Int8Array(this.windVertCount); // +1 = Updraft, -1 = Downdraft
    this.wvAge = new Float32Array(this.windVertCount);
    this.wvMaxAge = new Float32Array(this.windVertCount);
    this.wvHist = new Float32Array(this.windVertCount * (this.windVertSteps + 1) * 3);

    const tmp = new THREE.Vector3();
    for (let i = 0; i < this.windVertCount; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const seed = this.pickVertSeed(dir);
      this.wvDir[i] = dir;
      this.wvLat[i] = seed.lat;
      this.wvLon[i] = seed.lon;
      this.wvMaxAge[i] = 1.25 + Math.random() * 0.90;
      this.wvAge[i] = Math.random() * this.wvMaxAge[i];

      const p = this.wvAge[i] / this.wvMaxAge[i];
      const u = THREE.MathUtils.smoothstep(p, 0.14, 0.84);
      const alt = dir > 0 ? u : 1.0 - u;
      const r = EARTH_RADIUS * (1.018 + alt * 0.114);
      tmp.copy(latLonToVec3(seed.lat, seed.lon, r));
      const base = i * (this.windVertSteps + 1) * 3;
      for (let s = 0; s <= this.windVertSteps; s++) {
        this.wvHist[base + s * 3] = tmp.x;
        this.wvHist[base + s * 3 + 1] = tmp.y;
        this.wvHist[base + s * 3 + 2] = tmp.z;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.windVertLines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 1.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.windVertGroup.add(this.windVertLines);

    // 600 Desktop / 320 Mobile Sleek Luminous 3D Directional Velocity Darts
    this.vertConeCount = this.isMobile ? 320 : 600;
    const coneGeo = new THREE.ConeGeometry(0.028, 0.175, 6);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.windVertCones = new THREE.InstancedMesh(coneGeo, coneMat, this.vertConeCount);
    this.vcLat = new Float32Array(this.vertConeCount);
    this.vcLon = new Float32Array(this.vertConeCount);
    this.vcDir = new Int8Array(this.vertConeCount);
    this.vcPhase = new Float32Array(this.vertConeCount);
    const col = new THREE.Color();

    for (let i = 0; i < this.vertConeCount; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const seed = this.pickVertSeed(dir);
      this.vcDir[i] = dir;
      this.vcLat[i] = seed.lat;
      this.vcLon[i] = seed.lon;
      this.vcPhase[i] = Math.random();
      if (dir > 0) col.setRGB(1.0, 0.34, 0.04); // Blazing fiery coral-orange updraft dart
      else col.setRGB(0.0, 0.86, 1.0); // Vivid neon electric-blue downdraft dart
      this.windVertCones.setColorAt(i, col);
    }
    this.windVertCones.instanceColor.needsUpdate = true;
    this.windVertGroup.add(this.windVertCones);
    this.group.add(this.windVertGroup);
  }

  reseedVerticalCones() {
    if (!this.vcLat) return;
    for (let i = 0; i < this.vertConeCount; i++) {
      const seed = this.pickVertSeed(this.vcDir[i]);
      this.vcLat[i] = seed.lat;
      this.vcLon[i] = seed.lon;
    }
  }

  /* =========================================================
     LAYER 4: PRECISION 6-MERIDIAN GLOBAL 3D THREE-CELL CIRCULATION CAGE
     True closed vertical convection loops (Surface -> Rise -> Upper -> Sink)
     ========================================================= */
  buildGlobalThreeCellCage() {
    this.cellsGroup = new THREE.Group();
    const cellDefs = [
      // Hadley (0 -> 30): Rises at 0°, flows poleward aloft, sinks at 30°, returns equatorward at surface!
      { lStart: 0, lEnd: 30, riseAtStart: true, color: 0xfb923c, label: '哈德莱环流', sub: '赤道上升 → 30°下沉' },
      // Ferrel (30 -> 60): Sinks at 30°, surface poleward (Westerlies), rises at 60°, aloft equatorward!
      { lStart: 30, lEnd: 60, riseAtStart: false, color: 0x38bdf8, label: '费雷尔环流', sub: '30°–60° 盛行西风带' },
      // Polar (60 -> 86): Rises at 60°, aloft poleward, sinks at Pole!
      { lStart: 60, lEnd: 86, riseAtStart: true, color: 0xa78bfa, label: '极地环流', sub: '60°上升 → 极地下沉' },
      // Southern Hemisphere symmetric mirror
      { lStart: 0, lEnd: -30, riseAtStart: true, color: 0xfb923c, label: '', sub: '' },
      { lStart: -30, lEnd: -60, riseAtStart: false, color: 0x38bdf8, label: '', sub: '' },
      { lStart: -60, lEnd: -86, riseAtStart: true, color: 0xa78bfa, label: '', sub: '' }
    ];

    const meridians = [0, 60, 120, 180, -120, -60];
    const rLow = EARTH_RADIUS * 1.018;
    const rHigh = EARTH_RADIUS * 1.125;

    for (const lon of meridians) {
      for (const c of cellDefs) {
        // Construct true closed 4-sided meridional loop ordered in the physical flow direction!
        const loopPts = [];
        const a = c.riseAtStart ? c.lStart : c.lEnd; // Rising latitude
        const b = c.riseAtStart ? c.lEnd : c.lStart; // Sinking latitude
        // 1. Rising Tower at latitude a
        for (let k = 0; k <= 5; k++) loopPts.push(latLonToVec3(a, lon, THREE.MathUtils.lerp(rLow, rHigh, k / 5)));
        // 2. Upper-level branch a -> b
        for (let k = 1; k <= 12; k++) loopPts.push(latLonToVec3(THREE.MathUtils.lerp(a, b, k / 12), lon, rHigh));
        // 3. Sinking Column at latitude b
        for (let k = 1; k <= 5; k++) loopPts.push(latLonToVec3(b, lon, THREE.MathUtils.lerp(rHigh, rLow, k / 5)));
        // 4. Surface return branch b -> a
        for (let k = 1; k < 12; k++) loopPts.push(latLonToVec3(THREE.MathUtils.lerp(b, a, k / 12), lon, rLow));

        const curve = new THREE.CatmullRomCurve3(loopPts, true);
        const mat = createFlowRibbonMaterial(c.color, 0.42, 3.0, lon === 120 ? 0.96 : 0.65);
        this.flowMaterials.push(mat);
        this.cellsGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, lon === 120 ? 0.036 : 0.024, 6, true), mat));
      }
    }

    // Multi-Meridian Three-Cell & 5 Planetary Pressure-Belt 3D Labels (visible from EVERY hemisphere!)
    this.cellsLabelsGroup = new THREE.Group();
    const cellTags = [
      { title: '哈德莱环流 (低纬环流)', sub: '0°受热上升 → 高空向极 → 30°动力下沉', lat: 15, lon: 120, color: '#fb923c', priority: 5 },
      { title: '费雷尔环流 (中纬环流)', sub: '30°下沉→60°上升 · 近地面盛行西风带', lat: 45, lon: 120, color: '#38bdf8', priority: 5 },
      { title: '极地环流 (高纬环流)', sub: '60°极锋抬升 → 极地冷却下沉', lat: 73, lon: 120, color: '#a78bfa', priority: 4 },
      { title: '南半球哈德莱环流', sub: '赤道上升 → 南纬 30°下沉成南副高', lat: -15, lon: 120, color: '#fb923c', priority: 4 },
      { title: '南半球费雷尔环流', sub: '30°–60°S 强盛西风间接环流', lat: -45, lon: 120, color: '#38bdf8', priority: 4 },
      { title: '哈德莱环流 (大西洋段)', sub: '0°→30°N 闭合热力直接环流圈', lat: 15, lon: -60, color: '#fb923c', priority: 4 },
      { title: '费雷尔环流 (北美/大西洋)', sub: '30°→60°N 中纬西风带动力引擎', lat: 45, lon: -60, color: '#38bdf8', priority: 4 },
      { title: '极地环流 (北极圈)', sub: '60°N 极锋上升 → 北极点下沉', lat: 73, lon: -60, color: '#a78bfa', priority: 3 },
      { title: '南半球极地环流', sub: '60°S 副极地上升 → 南极冰盖下沉', lat: -73, lon: 0, color: '#a78bfa', priority: 3 },
      // Planetary Pressure Belts on the glowing rings!
      { title: '赤道低气压带 (0°)', sub: '热力辐合上升 · 全球多雨带', lat: 0, lon: 150, color: '#f43f5e', priority: 4 },
      { title: '北副热带高气压带 (30°N)', sub: '高空堆积动力下沉 · 回归线少雨带', lat: 30, lon: 88, color: '#fbbf24', priority: 4 },
      { title: '南副热带高气压带 (30°S)', sub: '南半球动力下沉高压带', lat: -30, lon: 150, color: '#fbbf24', priority: 3 },
      { title: '北副极地低气压带 (60°N)', sub: '中纬暖西风与极地冷东风交汇抬升', lat: 60, lon: 88, color: '#38bdf8', priority: 4 },
      { title: '南副极地低气压带 (60°S)', sub: '环南极极锋低压槽带', lat: -60, lon: 88, color: '#38bdf8', priority: 3 }
    ];
    for (const ct of cellTags) {
      this.addGlobeTermPin(this.cellsLabelsGroup, {
        lat: ct.lat,
        lon: ct.lon,
        anchorR: Math.abs(ct.lat) % 30 === 0 ? EARTH_RADIUS * 1.018 : rHigh,
        labelR: Math.abs(ct.lat) % 30 === 0 ? EARTH_RADIUS * 1.072 : rHigh + 0.34,
        title: ct.title,
        sub: ct.sub,
        color: ct.color,
        scale: 0.43,
        priority: ct.priority,
        kind: 'cells'
      });
    }
    this.cellsGroup.add(this.cellsLabelsGroup);

    // Glowing Global Planetary Pressure Belt Rings (ITCZ, Subtropical Highs, Subpolar Lows)
    const belts = [
      { lat: 0, color: 0xf43f5e },
      { lat: 30, color: 0xfbbf24 },
      { lat: -30, color: 0xfbbf24 },
      { lat: 60, color: 0x38bdf8 },
      { lat: -60, color: 0x38bdf8 }
    ];
    for (const b of belts) {
      const pts = [];
      for (let lo = -180; lo <= 180; lo += 3) pts.push(latLonToVec3(b.lat, lo, EARTH_RADIUS * 1.015));
      this.cellsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color: b.color, transparent: true, opacity: 0.48 })
        )
      );
    }

    this.group.add(this.cellsGroup);
  }

  /* =========================================================
     LAYER 5: SEASONAL SEMI-PERMANENT PRESSURE CENTERS (H / L BEACONS)
     ========================================================= */
  rebuildPressureCenters() {
    this.globeLabelNodes = this.globeLabelNodes.filter((n) => n.kind !== 'pressure');
    while (this.pressureGroup.children.length > 0) this.pressureGroup.remove(this.pressureGroup.children[0]);
    this.pressureCenters = getSeasonalPressureCenters(this.state.month);

    for (const c of this.pressureCenters) {
      const g = new THREE.Group();
      const pos = latLonToVec3(c.lat, c.lon, EARTH_RADIUS * 1.016);
      g.position.copy(pos);
      g.lookAt(pos.clone().multiplyScalar(2));

      const colHex = c.type === 'H' ? '#f97316' : '#38bdf8';
      const colNum = c.type === 'H' ? 0xf97316 : 0x38bdf8;
      for (const rad of [0.22, 0.42, 0.64]) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(rad, rad + 0.015, 36),
          new THREE.MeshBasicMaterial({ color: colNum, side: THREE.DoubleSide, transparent: true, opacity: 0.65 - rad * 0.55 })
        );
        g.add(ring);
      }
      this.pressureGroup.add(g);

      const slpVal = Math.round(computeGlobalSLP(c.lat, c.lon, this.state.month, this.pressureCenters));
      const subDesc = PRESSURE_EXPLANATIONS[c.id] || (c.type === 'H' ? '高压辐散下沉' : '低压辐合上升');
      this.addGlobeTermPin(this.pressureGroup, {
        lat: c.lat,
        lon: c.lon,
        anchorR: EARTH_RADIUS * 1.018,
        labelR: EARTH_RADIUS * 1.084,
        title: `${c.name} · ${slpVal} hPa`,
        sub: subDesc,
        color: colHex,
        scale: 0.44,
        priority: 5,
        kind: 'pressure'
      });
    }
  }

  /* =========================================================
     LAYER 5B: GLOBAL SEA-LEVEL PRESSURE ISOBAR CONTOURS (4 hPa Marching Squares!)
     ========================================================= */
  rebuildIsobars() {
    while (this.isobarsGroup.children.length > 0) this.isobarsGroup.remove(this.isobarsGroup.children[0]);
    const contours = extractGlobalIsobars(this.state.month, this.pressureCenters);

    const positions = [];
    const colors = [];
    const col = new THREE.Color();

    for (const { level, segs } of contours) {
      // Color-code by synoptic pressure level: High (>1014) warm amber-orange, Neutral (1012) crisp white, Low (<1010) electric cyan
      if (level >= 1024) col.setHex(0xf97316);
      else if (level >= 1016) col.setHex(0xfbbf24);
      else if (level === 1012) col.setHex(0xf1f5f9);
      else if (level >= 1004) col.setHex(0x38bdf8);
      else col.setHex(0x22d3ee);

      const alt = EARTH_RADIUS * (level === 1012 ? 1.0155 : 1.0145);
      for (const [la1, lo1, la2, lo2] of segs) {
        const p1 = latLonToVec3(la1, lo1, alt);
        const p2 = latLonToVec3(la2, lo2, alt);
        if (p1.distanceToSquared(p2) > 1.0) continue;
        positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.isobarsGroup.add(
      new THREE.LineSegments(
        geo,
        new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.78, depthWrite: false })
      )
    );
  }

  /* =========================================================
     REAL-WORLD TRUE-SCALE CYCLONES (~600km DIAMETER)
     ========================================================= */
  setActiveCyclones(cyclones) {
    this.activeCyclones = cyclones || [];
    this.rebuildCycloneMeshes();
  }

  rebuildCycloneMeshes() {
    this.globeLabelNodes = this.globeLabelNodes.filter((n) => n.kind !== 'cyclone');
    while (this.cycloneGroup.children.length > 0) this.cycloneGroup.remove(this.cycloneGroup.children[0]);
    this.cycloneRotators = [];

    const list = [...this.activeCyclones];
    if (this.state.showDemoTyphoon && list.length === 0) {
      const isSouthernSummer = this.state.month >= 11 || this.state.month <= 3;
      list.push(
        isSouthernSummer
          ? { name: '南半球热带气旋 (约 600km)', lat: -17.5, lon: 158.0, hemisphere: -1 }
          : { name: '西北太平洋台风 (约 600km)', lat: 21.0, lon: 130.5, hemisphere: 1 }
      );
    }

    const puffTex = getCloudPuffTexture();
    for (const cyc of list) {
      const wrap = new THREE.Group();
      const center = latLonToVec3(cyc.lat, cyc.lon, EARTH_RADIUS * 1.022);
      wrap.position.copy(center);
      wrap.lookAt(center.clone().multiplyScalar(2));

      const rotator = new THREE.Group();
      const hemi = cyc.hemisphere ?? (cyc.lat >= 0 ? 1 : -1);
      const maxR = 0.25;
      for (let i = 0; i < 68; i++) {
        const isEye = i < 18;
        let r, theta, size, opacity;
        if (isEye) {
          r = 0.042 + (Math.random() - 0.5) * 0.014;
          theta = (i / 18) * Math.PI * 2;
          size = 0.075 + Math.random() * 0.025;
          opacity = 0.85;
        } else {
          const arm = i % 3;
          const frac = (i - 18) / 50;
          r = 0.055 + frac * (maxR - 0.055);
          theta = hemi * (r * 18.0) + (arm * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.28;
          size = (0.095 + (1 - frac) * 0.07) * (0.8 + Math.random() * 0.35);
          opacity = (1 - frac * 0.6) * 0.62;
        }
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: puffTex, color: isEye ? 0xffffff : 0xdbeafe, transparent: true, opacity, depthWrite: false })
        );
        sp.position.set(Math.cos(theta) * r, Math.sin(theta) * r, (isEye ? 0.025 : 0.012) + Math.random() * 0.01);
        sp.scale.set(size, size, 1);
        rotator.add(sp);
      }

      const eyeRing = new THREE.Mesh(
        new THREE.RingGeometry(0.018, 0.032, 20),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
      );
      eyeRing.position.z = 0.036;
      rotator.add(eyeRing);
      wrap.add(rotator);
      this.cycloneGroup.add(wrap);

      this.addGlobeTermPin(this.cycloneGroup, {
        lat: cyc.lat,
        lon: cyc.lon,
        anchorR: EARTH_RADIUS * 1.028,
        labelR: EARTH_RADIUS * 1.115,
        title: cyc.name,
        sub: `${hemi > 0 ? '北半球逆时针辐合' : '南半球顺时针辐合'} · 暖心台风眼与眼壁云墙`,
        color: '#f43f5e',
        scale: 0.44,
        priority: 6,
        kind: 'cyclone'
      });

      this.cycloneRotators.push({ rotator, hemi });
    }
  }

  /* =========================================================
     REAL-TIME 3D LOCAL WEATHER OVER GLOBAL STATIONS
     ========================================================= */
  setStations(stations) {
    this.stations = stations;
    this.globeLabelNodes = this.globeLabelNodes.filter((n) => n.kind !== 'local' && n.kind !== 'weatherfx');
    while (this.stationsGroup.children.length > 0) this.stationsGroup.remove(this.stationsGroup.children[0]);
    this.stationMeshes = [];
    while (this.weatherFxGroup.children.length > 0) this.weatherFxGroup.remove(this.weatherFxGroup.children[0]);
    this.weatherAnimItems = [];

    const puffTex = getCloudPuffTexture();

    for (const s of stations) {
      const isLocal = !!s.isLocal;
      const color = isLocal ? 0x2dd4bf : s.temp > 26 ? 0xfb7185 : s.temp > 15 ? 0xfbbf24 : s.temp > 0 ? 0x38bdf8 : 0xe0f2fe;

      const g = new THREE.Group();
      const pos = latLonToVec3(s.lat, s.lon, EARTH_RADIUS * 1.015);
      g.position.copy(pos);
      g.lookAt(pos.clone().multiplyScalar(2));

      const core = new THREE.Mesh(new THREE.SphereGeometry(isLocal ? 0.085 : 0.055, 12, 12), new THREE.MeshBasicMaterial({ color }));
      core.userData = { station: s };
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(isLocal ? 0.12 : 0.08, isLocal ? 0.17 : 0.115, 24),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: isLocal ? 0.95 : 0.72 })
      );
      ring.userData = { station: s };
      g.add(core, ring);

      g.userData = { station: s };
      this.stationsGroup.add(g);
      this.stationMeshes.push(g);

      if (isLocal) {
        this.addGlobeTermPin(this.stationsGroup, {
          lat: s.lat,
          lon: s.lon,
          anchorR: EARTH_RADIUS * 1.018,
          labelR: EARTH_RADIUS * 1.095,
          title: `${s.name} ${s.weather?.icon ?? ''}`,
          sub: `${s.temp}°C · ${s.weather?.label ?? '实时监测'} · ${s.pressure} hPa`,
          color: '#2dd4bf',
          scale: 0.46,
          priority: 7,
          kind: 'local'
        });
      }

      const wType = s.weather?.type;
      if (wType && ['rain', 'snow', 'storm', 'fog', 'overcast'].includes(wType)) {
        const fx = new THREE.Group();
        const fxPos = latLonToVec3(s.lat, s.lon, EARTH_RADIUS * 1.022);
        fx.position.copy(fxPos);
        fx.lookAt(fxPos.clone().multiplyScalar(2));

        const cloudColor = wType === 'storm' ? 0x64748b : wType === 'snow' ? 0xf1f5f9 : wType === 'fog' ? 0xcbd5e1 : 0x94a3b8;
        const puffCount = wType === 'fog' ? 4 : 6;
        for (let k = 0; k < puffCount; k++) {
          const sp = new THREE.Sprite(
            new THREE.SpriteMaterial({ map: puffTex, color: cloudColor, transparent: true, opacity: wType === 'fog' ? 0.4 : 0.62, depthWrite: false })
          );
          sp.position.set((Math.random() - 0.5) * 0.16, (Math.random() - 0.5) * 0.14, (wType === 'fog' ? 0.02 : 0.11) + Math.random() * 0.04);
          sp.scale.set(0.18, 0.15, 1);
          fx.add(sp);
        }

        if (wType === 'rain' || wType === 'snow' || wType === 'storm') {
          const pCount = 20;
          const pPos = new Float32Array(pCount * 3);
          const pMeta = [];
          for (let k = 0; k < pCount; k++) {
            const px = (Math.random() - 0.5) * 0.16, py = (Math.random() - 0.5) * 0.16, pz = Math.random() * 0.11;
            pMeta.push({ x: px, y: py, z: pz });
            pPos[k * 3] = px; pPos[k * 3 + 1] = py; pPos[k * 3 + 2] = pz;
          }
          const pGeo = new THREE.BufferGeometry();
          pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
          const pts = new THREE.Points(
            pGeo,
            new THREE.PointsMaterial({ color: wType === 'snow' ? 0xffffff : 0x38bdf8, size: wType === 'snow' ? 0.042 : 0.036, transparent: true, opacity: 0.92 })
          );
          fx.add(pts);

          let flash = null;
          if (wType === 'storm') {
            flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: 0xfef08a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
            flash.position.z = 0.09;
            flash.scale.set(0.24, 0.24, 1);
            fx.add(flash);
          }
          this.weatherAnimItems.push({ pts, pMeta, type: wType, flash, phase: Math.random() * 10 });
        }
        this.weatherFxGroup.add(fx);

        // Attach crisp real-time weather phenomenon tag for active precipitation/storm/fog!
        if (wType !== 'overcast') {
          const cleanName = s.name.replace('📍 本地 · ', '');
          const fxAccent = wType === 'storm' ? '#facc15' : wType === 'snow' ? '#e0f2fe' : wType === 'fog' ? '#cbd5e1' : '#38bdf8';
          const fxDesc =
            wType === 'storm'
              ? '强对流积雨云 · 雷暴天气'
              : wType === 'snow'
                ? `低温降雪实况 · ${s.temp}°C`
                : wType === 'fog'
                  ? `近地面辐射/平流雾 · 湿度 ${s.humidity}%`
                  : `水汽凝结降水 · ${s.temp}°C`;
          this.addGlobeTermPin(this.weatherFxGroup, {
            lat: s.lat,
            lon: s.lon,
            anchorR: EARTH_RADIUS * 1.028,
            labelR: EARTH_RADIUS * 1.092,
            title: `${s.weather.icon} ${cleanName} · ${s.weather.label}`,
            sub: fxDesc,
            color: fxAccent,
            scale: 0.40,
            priority: 4,
            kind: 'weatherfx'
          });
        }
      }
    }
    this.stationsGroup.visible = this.state.showStations;
    this.weatherFxGroup.visible = this.state.showWeatherFX;
  }

  syncRealTimeClock() {
    const now = new Date();
    this.state.month = now.getMonth() + 1;
    this.state.dayOfMonth = now.getDate();
    this.state.utcHour = now.getUTCHours() + now.getUTCMinutes() / 60;
    this.rebuildPressureCenters();
    this.rebuildIsobars();
    this.rebuildAllSeasonalAnnotations();
    this.rebuildSolarAndAtmosAnnotations();
    this.updateWindLUTs(true);
    this.reseedVerticalCones();
    this.updateSunPosition();
    return now;
  }

  updateSunPosition() {
    const approxDoy = (this.state.month - 1) * 30.44 + (this.state.dayOfMonth || 15);
    const declinationDeg = 23.44 * Math.sin(((approxDoy - 80) / 365) * Math.PI * 2);
    const seasonFactor = Math.sin(((this.state.month - 4) / 12) * Math.PI * 2);
    const subsolarLon = ((12 - this.state.utcHour) / 24) * 360;
    this.sunDir.copy(latLonToVec3(declinationDeg, subsolarLon, 1)).normalize();

    this.sunGroup.position.copy(this.sunDir).multiplyScalar(32);
    this.earthMat.uniforms.uSunDir.value.copy(this.sunDir);
    this.earthMat.uniforms.uDeclination.value = declinationDeg;
    this.earthMat.uniforms.uSeasonFactor.value = seasonFactor;
    this.cloudMat.uniforms.uSunDir.value.copy(this.sunDir);
    this.atmosMat.uniforms.uSunDir.value.copy(this.sunDir);
    if (this.oceanRippleMat) this.oceanRippleMat.uniforms.uSunDir.value.copy(this.sunDir);
    if (this.celestial) {
      this.celestial.updateSiderealAlignment(this.state.month, this.state.dayOfMonth, this.state.utcHour);
    }
  }

  focusOnConstellation(constellationId) {
    if (!this.celestial) return false;
    const aspect = this.camera.aspect || 1.5;
    const dist = aspect < 0.85 ? 36.0 : 24.0;
    const pos = this.celestial.getCameraPosForConstellation(constellationId, dist);
    if (!pos) return false;
    this.camera.position.copy(pos);
    this.camera.lookAt(0, 0, 0);
    return true;
  }

  applyVisibility() {
    const lblOn = this.state.showLayerLabels;
    this.earthMat.uniforms.uShowTemp.value = this.state.showTemp ? 1.0 : 0.0;
    this.earthMat.uniforms.uShowHumidity.value = this.state.showHumidity ? 1.0 : 0.0;
    this.earthMat.uniforms.uShowSolar.value = this.state.showSolar ? 1.0 : 0.0;

    this.tempLabelsGroup.visible = this.state.showTemp && lblOn;
    this.solarLabelsGroup.visible = this.state.showSolar && lblOn;
    this.atmosLabelsGroup.visible = this.state.showAtmos && lblOn;
    this.windLowLabelsGroup.visible = this.state.showWindLow && lblOn;
    this.windHighLabelsGroup.visible = this.state.showWindHigh && lblOn;
    this.windVertLabelsGroup.visible = this.state.showWindVert && lblOn;
    this.isobarLabelsGroup.visible = this.state.showIsobars && lblOn;
    this.humidityLabelsGroup.visible = this.state.showHumidity && lblOn;
    this.cloudLabelsGroup.visible = this.state.showClouds && lblOn;
    if (this.cellsLabelsGroup) this.cellsLabelsGroup.visible = this.state.showCells && lblOn;

    this.oceanGroup.visible = this.state.showOcean;
    this.oceanLabelsGroup.visible = this.state.showOcean && lblOn;
    this.windLowLines.visible = this.state.showWindLow;
    this.windHighLines.visible = this.state.showWindHigh;
    if (this.windVertGroup) this.windVertGroup.visible = this.state.showWindVert;
    // Gently rebalance horizontal wind opacity when vivid 3D vertical convection is active so red-orange/electric-blue plumes pop!
    this.windLowLines.material.opacity = this.state.showWindVert ? 0.68 : 0.90;
    this.windHighLines.material.opacity = this.state.showWindVert ? 0.78 : 0.94;
    this.isobarsGroup.visible = this.state.showIsobars;
    this.pressureGroup.visible = this.state.showPressure;
    this.cellsGroup.visible = this.state.showCells;
    this.cloudMesh.visible = this.state.showClouds;
    this.stationsGroup.visible = this.state.showStations;
    this.weatherFxGroup.visible = this.state.showWeatherFX;
    this.atmosMesh.visible = this.state.showAtmos;
    if (this.celestial) {
      this.celestial.setOptions({
        showStars: this.state.showStars,
        showConstellations: this.state.showConstellations,
        showConstellationArt: this.state.showConstellationArt,
        showAsterisms: this.state.showAsterisms,
        showEcliptic: this.state.showEcliptic,
        showLayerLabels: lblOn
      });
    }
  }

  setParams(params) {
    const prevMonth = this.state.month;
    const prevUtc = this.state.utcHour;
    const prevDemo = this.state.showDemoTyphoon;
    Object.assign(this.state, params);

    if (this.state.month !== prevMonth) {
      this.rebuildPressureCenters();
      this.rebuildIsobars();
      this.rebuildOceanFlowMap();
      this.rebuildAllSeasonalAnnotations();
      this.rebuildSolarAndAtmosAnnotations();
      this.updateWindLUTs(true);
      this.reseedVerticalCones();
      if (this.state.showDemoTyphoon) this.rebuildCycloneMeshes();
    } else {
      if (this.state.utcHour !== prevUtc) {
        this.rebuildSolarAndAtmosAnnotations();
      }
      if (this.state.showDemoTyphoon !== prevDemo) {
        this.rebuildCycloneMeshes();
      }
    }

    this.applyVisibility();
    this.updateSunPosition();
  }

  focusOnLatLon(lat, lon, dist = 15.8) {
    const target = latLonToVec3(lat, lon, dist);
    this.camera.position.copy(target);
    this.camera.lookAt(0, 0, 0);
  }

  update(dt) {
    this.time += dt;
    this.earthMat.uniforms.uTime.value = this.time;

    if (this.cloudMesh.visible) this.cloudMesh.rotation.y += dt * 0.008;
    for (const m of this.flowMaterials) m.uniforms.uTime.value = this.time;

    // 1. Animate GPU Ocean Wave Ripple Current Layer (Zero CPU particle overhead!)
    if (this.oceanGroup.visible && this.oceanRippleMat) {
      this.oceanRippleMat.uniforms.uTime.value = this.time;
    }

    // Refresh fast 2° wind LUT periodically
    if (this.windLowLines.visible || this.windHighLines.visible || this.windVertGroup?.visible) {
      this.updateWindLUTs(false);
    }

    const DEG2RAD = Math.PI / 180;
    const W = this.lutW, H = this.lutH;

    // 2. Animate 14,000 Ultra-Dense Low-Altitude Surface Winds (10m) — Zero-GC Fast Loop!
    if (this.windLowLines.visible) {
      const posArr = this.windLowLines.geometry.attributes.position.array;
      const colArr = this.windLowLines.geometry.attributes.color.array;
      const steps = this.windLowSteps;
      const stride = (steps + 1) * 3;
      const hist = this.wlHist;
      const lut = this.lowWindLut;
      const rLow = EARTH_RADIUS * 1.020;
      let oIdx = 0;

      for (let i = 0; i < this.windLowCount; i++) {
        let lat = this.wlLat[i];
        let lon = this.wlLon[i];

        // Fast LUT lookup
        const gx = Math.floor((((lon + 180) % 360 + 360) % 360) * 0.5) % W;
        const gy = Math.max(0, Math.min(H - 1, Math.floor(((lat + 89) / 178) * (H - 1))));
        const lIdx = (gy * W + gx) * 3;
        const dLon = lut[lIdx], dLat = lut[lIdx + 1], speed = lut[lIdx + 2];

        lon += dLon * dt * 12.0;
        lat += dLat * dt * 11.0;
        let age = this.wlAge[i] + dt * 0.34;
        const maxAge = this.wlMaxAge[i];

        if (lon > 180) lon -= 360;
        else if (lon < -180) lon += 360;

        let reset = false;
        if (age > maxAge || lat > 83 || lat < -83) {
          const u = Math.random() * 2 - 1;
          lat = Math.max(-82, Math.min(82, (Math.asin(u) * 180) / Math.PI));
          lon = (Math.random() - 0.5) * 360;
          age = 0;
          reset = true;
        }
        this.wlLat[i] = lat;
        this.wlLon[i] = lon;
        this.wlAge[i] = age;

        // Inline spherical -> cartesian (zero Vector3 allocation!)
        const phi = (90 - lat) * DEG2RAD;
        const theta = (lon + 180) * DEG2RAD;
        const sinP = Math.sin(phi);
        const hx = -rLow * sinP * Math.cos(theta);
        const hy = rLow * Math.cos(phi);
        const hz = rLow * sinP * Math.sin(theta);

        const base = i * stride;
        if (reset) {
          for (let s = 0; s <= steps; s++) {
            const k = base + s * 3;
            hist[k] = hx; hist[k + 1] = hy; hist[k + 2] = hz;
          }
        } else {
          for (let s = steps; s > 0; s--) {
            const dst = base + s * 3, src = dst - 3;
            hist[dst] = hist[src]; hist[dst + 1] = hist[src + 1]; hist[dst + 2] = hist[src + 2];
          }
          hist[base] = hx; hist[base + 1] = hy; hist[base + 2] = hz;
        }

        // Rich Nullschool Speed Palette (Soft Cyan -> Bright Aqua -> Emerald -> Warm Gold Gale!)
        const sp = speed > 2.5 ? 1.0 : speed * 0.4;
        let cr, cg, cb;
        if (sp < 0.45) {
          const k = sp / 0.45;
          cr = 0.24 + k * 0.16; cg = 0.78 + k * 0.18; cb = 0.94 + k * 0.06;
        } else if (sp < 0.78) {
          const k = (sp - 0.45) / 0.33;
          cr = 0.40 + k * 0.48; cg = 0.96 + k * 0.03; cb = 1.0 - k * 0.45;
        } else {
          const k = (sp - 0.78) / 0.22;
          cr = 0.88 + k * 0.12; cg = 0.99 - k * 0.22; cb = 0.55 - k * 0.35;
        }

        // Flat plateau envelope so 80%+ of all 14,000 ribbons shine clearly at once!
        const tLife = age / maxAge;
        const lifeFade = tLife < 0.12 ? tLife / 0.12 : tLife > 0.84 ? (1.0 - tLife) / 0.16 : 1.0;
        const gain = lifeFade * (0.68 + sp * 0.38);

        for (let s = 0; s < steps; s++) {
          const kA = base + s * 3, kB = kA + 3;
          const ax = hist[kA], ay = hist[kA + 1], az = hist[kA + 2];
          const bx = hist[kB], by = hist[kB + 1], bz = hist[kB + 2];
          const dx = ax - bx, dy = ay - by, dz = az - bz;
          if (dx * dx + dy * dy + dz * dz > 0.8) {
            posArr[oIdx] = ax; posArr[oIdx + 1] = ay; posArr[oIdx + 2] = az;
            posArr[oIdx + 3] = ax; posArr[oIdx + 4] = ay; posArr[oIdx + 5] = az;
          } else {
            posArr[oIdx] = ax; posArr[oIdx + 1] = ay; posArr[oIdx + 2] = az;
            posArr[oIdx + 3] = bx; posArr[oIdx + 4] = by; posArr[oIdx + 5] = bz;
          }
          const fA = (1 - s / steps) * gain;
          const fB = (1 - (s + 1) / steps) * gain;
          colArr[oIdx] = cr * fA; colArr[oIdx + 1] = cg * fA; colArr[oIdx + 2] = cb * fA;
          colArr[oIdx + 3] = cr * fB; colArr[oIdx + 4] = cg * fB; colArr[oIdx + 5] = cb * fB;
          oIdx += 6;
        }
      }
      this.windLowLines.geometry.attributes.position.needsUpdate = true;
      this.windLowLines.geometry.attributes.color.needsUpdate = true;
    }

    // 3. Animate 10,000 Ultra-Dense High-Altitude 250 hPa Winds (Full-Globe Anti-Trades + Jets + Polar Vortex!)
    if (this.windHighLines.visible) {
      const posArr = this.windHighLines.geometry.attributes.position.array;
      const colArr = this.windHighLines.geometry.attributes.color.array;
      const steps = this.windHighSteps;
      const stride = (steps + 1) * 3;
      const hist = this.whHist;
      const lut = this.highWindLut;
      let oIdx = 0;

      for (let i = 0; i < this.windHighCount; i++) {
        let lat = this.whLat[i];
        let lon = this.whLon[i];

        const gx = Math.floor((((lon + 180) % 360 + 360) % 360) * 0.5) % W;
        const gy = Math.max(0, Math.min(H - 1, Math.floor(((lat + 89) / 178) * (H - 1))));
        const lIdx = (gy * W + gx) * 4;
        const dLon = lut[lIdx], dLat = lut[lIdx + 1], speed = lut[lIdx + 2], jetIntensity = lut[lIdx + 3];

        lon += dLon * dt * 13.5;
        lat += dLat * dt * 11.5;
        let age = this.whAge[i] + dt * 0.36;
        const maxAge = this.whMaxAge[i];

        if (lon > 180) lon -= 360;
        else if (lon < -180) lon += 360;

        let reset = false;
        if (age > maxAge || lat > 83 || lat < -83) {
          const u = Math.random() * 2 - 1;
          lat = Math.max(-82, Math.min(82, (Math.asin(u) * 180) / Math.PI));
          lon = (Math.random() - 0.5) * 360;
          age = 0;
          reset = true;
        }
        this.whLat[i] = lat;
        this.whLon[i] = lon;
        this.whAge[i] = age;

        const rHigh = EARTH_RADIUS * (1.120 + jetIntensity * 0.018);
        const phi = (90 - lat) * DEG2RAD;
        const theta = (lon + 180) * DEG2RAD;
        const sinP = Math.sin(phi);
        const hx = -rHigh * sinP * Math.cos(theta);
        const hy = rHigh * Math.cos(phi);
        const hz = rHigh * sinP * Math.sin(theta);

        const base = i * stride;
        if (reset) {
          for (let s = 0; s <= steps; s++) {
            const k = base + s * 3;
            hist[k] = hx; hist[k + 1] = hy; hist[k + 2] = hz;
          }
        } else {
          for (let s = steps; s > 0; s--) {
            const dst = base + s * 3, src = dst - 3;
            hist[dst] = hist[src]; hist[dst + 1] = hist[src + 1]; hist[dst + 2] = hist[src + 2];
          }
          hist[base] = hx; hist[base + 1] = hy; hist[base + 2] = hz;
        }

        const sp = speed > 3.0 ? 1.0 : speed / 3.0;
        const j = jetIntensity > 1.0 ? 1.0 : jetIntensity;
        const cr = 0.64 + j * 0.36;
        const cg = 0.38 + sp * 0.34;
        const cb = 1.0 - j * 0.16;

        const tLife = age / maxAge;
        const lifeFade = tLife < 0.12 ? tLife / 0.12 : tLife > 0.84 ? (1.0 - tLife) / 0.16 : 1.0;
        const gain = lifeFade * (0.70 + j * 0.35);

        for (let s = 0; s < steps; s++) {
          const kA = base + s * 3, kB = kA + 3;
          const ax = hist[kA], ay = hist[kA + 1], az = hist[kA + 2];
          const bx = hist[kB], by = hist[kB + 1], bz = hist[kB + 2];
          const dx = ax - bx, dy = ay - by, dz = az - bz;
          if (dx * dx + dy * dy + dz * dz > 1.2) {
            posArr[oIdx] = ax; posArr[oIdx + 1] = ay; posArr[oIdx + 2] = az;
            posArr[oIdx + 3] = ax; posArr[oIdx + 4] = ay; posArr[oIdx + 5] = az;
          } else {
            posArr[oIdx] = ax; posArr[oIdx + 1] = ay; posArr[oIdx + 2] = az;
            posArr[oIdx + 3] = bx; posArr[oIdx + 4] = by; posArr[oIdx + 5] = bz;
          }
          const fA = (1 - s / steps) * gain;
          const fB = (1 - (s + 1) / steps) * gain;
          colArr[oIdx] = cr * fA; colArr[oIdx + 1] = cg * fA; colArr[oIdx + 2] = cb * fA;
          colArr[oIdx + 3] = cr * fB; colArr[oIdx + 4] = cg * fB; colArr[oIdx + 5] = cb * fB;
          oIdx += 6;
        }
      }
      this.windHighLines.geometry.attributes.position.needsUpdate = true;
      this.windHighLines.geometry.attributes.color.needsUpdate = true;
    }

    // 3B. Animate 4,400 True 3D Curved Vertical Convection Wind Loops + 480 Directional Velocity Cones!
    if (this.windVertGroup?.visible) {
      const posArr = this.windVertLines.geometry.attributes.position.array;
      const colArr = this.windVertLines.geometry.attributes.color.array;
      const steps = this.windVertSteps;
      const stride = (steps + 1) * 3;
      const hist = this.wvHist;
      const lowLut = this.lowWindLut;
      const highLut = this.highWindLut;
      let oIdx = 0;

      for (let i = 0; i < this.windVertCount; i++) {
        let lat = this.wvLat[i];
        let lon = this.wvLon[i];
        const dir = this.wvDir[i];
        let age = this.wvAge[i] + dt * 0.42;
        const maxAge = this.wvMaxAge[i];

        let reset = false;
        if (age > maxAge || lat > 85 || lat < -85) {
          const seed = this.pickVertSeed(dir);
          lat = seed.lat;
          lon = seed.lon;
          age = 0;
          reset = true;
        }

        const p = age / maxAge;
        // Smooth S-curve vertical conveyor: horizontal approach -> brisk vertical climb/plunge -> horizontal exit!
        const uSmooth = p <= 0.14 ? 0.0 : p >= 0.84 ? 1.0 : (() => {
          const t = (p - 0.14) / 0.70;
          return t * t * (3.0 - 2.0 * t);
        })();
        const alt = dir > 0 ? uSmooth : 1.0 - uSmooth;

        // Blend horizontal wind smoothly from 10m Surface LUT -> 250 hPa Upper LUT by altitude!
        const gx = Math.floor((((lon + 180) % 360 + 360) % 360) * 0.5) % W;
        const gy = Math.max(0, Math.min(H - 1, Math.floor(((lat + 89) / 178) * (H - 1))));
        const l3 = (gy * W + gx) * 3;
        const h4 = (gy * W + gx) * 4;
        const dLon = lowLut[l3] * (1.0 - alt) + highLut[h4] * alt;
        const dLat = lowLut[l3 + 1] * (1.0 - alt) + highLut[h4 + 1] * alt;

        // Slow horizontal drift strongly during steep mid-column climb/plunge so the 3D vertical tower stands out unmistakably!
        const midBoost = Math.sin(uSmooth * Math.PI);
        const horizScale = 1.0 - midBoost * 0.72;
        lon += dLon * dt * 7.8 * horizScale;
        lat += dLat * dt * 7.2 * horizScale;
        if (lon > 180) lon -= 360;
        else if (lon < -180) lon += 360;

        this.wvLat[i] = lat;
        this.wvLon[i] = lon;
        this.wvAge[i] = age;

        const rVert = EARTH_RADIUS * (1.018 + alt * 0.114);
        const phi = (90 - lat) * DEG2RAD;
        const theta = (lon + 180) * DEG2RAD;
        const sinP = Math.sin(phi);
        const hx = -rVert * sinP * Math.cos(theta);
        const hy = rVert * Math.cos(phi);
        const hz = rVert * sinP * Math.sin(theta);

        const base = i * stride;
        if (reset) {
          for (let s = 0; s <= steps; s++) {
            const k = base + s * 3;
            hist[k] = hx; hist[k + 1] = hy; hist[k + 2] = hz;
          }
        } else {
          for (let s = steps; s > 0; s--) {
            const dst = base + s * 3, src = dst - 3;
            hist[dst] = hist[src]; hist[dst + 1] = hist[src + 1]; hist[dst + 2] = hist[src + 2];
          }
          hist[base] = hx; hist[base + 1] = hy; hist[base + 2] = hz;
        }

        const lifeFade = p < 0.10 ? p / 0.10 : p > 0.86 ? (1.0 - p) / 0.14 : 1.0;
        const gain = lifeFade * (1.18 + midBoost * 0.42);

        for (let s = 0; s < steps; s++) {
          const kA = base + s * 3, kB = kA + 3;
          const ax = hist[kA], ay = hist[kA + 1], az = hist[kA + 2];
          const bx = hist[kB], by = hist[kB + 1], bz = hist[kB + 2];
          const dx = ax - bx, dy = ay - by, dz = az - bz;
          if (dx * dx + dy * dy + dz * dz > 1.2) {
            posArr[oIdx] = ax; posArr[oIdx + 1] = ay; posArr[oIdx + 2] = az;
            posArr[oIdx + 3] = ax; posArr[oIdx + 4] = ay; posArr[oIdx + 5] = az;
          } else {
            posArr[oIdx] = ax; posArr[oIdx + 1] = ay; posArr[oIdx + 2] = az;
            posArr[oIdx + 3] = bx; posArr[oIdx + 4] = by; posArr[oIdx + 5] = bz;
          }

          const tA = s / steps;
          const tB = (s + 1) / steps;
          const fA = (1.0 - tA * 0.85) * gain;
          const fB = (1.0 - tB * 0.85) * gain;

          if (dir > 0) {
            // 🔥 Ultra-Vivid Rising Updraft: Molten Gold Head -> Blazing Fiery Orange-Red -> Vivid Crimson Tail!
            const gA = 0.88 * (1.0 - tA) * (1.0 - tA) + 0.18 * (1.0 - tA) + 0.08;
            const bA = 0.28 * (1.0 - tA) * (1.0 - tA) + 0.02;
            const gB = 0.88 * (1.0 - tB) * (1.0 - tB) + 0.18 * (1.0 - tB) + 0.08;
            const bB = 0.28 * (1.0 - tB) * (1.0 - tB) + 0.02;
            colArr[oIdx] = 1.0 * fA; colArr[oIdx + 1] = gA * fA; colArr[oIdx + 2] = bA * fA;
            colArr[oIdx + 3] = 1.0 * fB; colArr[oIdx + 4] = gB * fB; colArr[oIdx + 5] = bB * fB;
          } else {
            // ❄️ Ultra-Vivid Sinking Downdraft: Neon Ice-Cyan Head -> Electric Sky-Blue -> Deep Vivid Cobalt Tail!
            const rA = 0.35 * (1.0 - tA) * (1.0 - tA) + 0.02;
            const gA = 0.96 * (1.0 - tA) + 0.32 * tA;
            const rB = 0.35 * (1.0 - tB) * (1.0 - tB) + 0.02;
            const gB = 0.96 * (1.0 - tB) + 0.32 * tB;
            colArr[oIdx] = rA * fA; colArr[oIdx + 1] = gA * fA; colArr[oIdx + 2] = 1.0 * fA;
            colArr[oIdx + 3] = rB * fB; colArr[oIdx + 4] = gB * fB; colArr[oIdx + 5] = 1.0 * fB;
          }
          oIdx += 6;
        }
      }
      this.windVertLines.geometry.attributes.position.needsUpdate = true;
      this.windVertLines.geometry.attributes.color.needsUpdate = true;

      // Update 600 Sleek Luminous 3D Directional Velocity Darts riding smoothly up/down each vertical column!
      for (let i = 0; i < this.vertConeCount; i++) {
        let ph = this.vcPhase[i] + dt * 0.44;
        if (ph > 1.0) {
          ph -= 1.0;
          const seed = this.pickVertSeed(this.vcDir[i]);
          this.vcLat[i] = seed.lat;
          this.vcLon[i] = seed.lon;
        }
        this.vcPhase[i] = ph;

        const dir = this.vcDir[i];
        const alt = dir > 0 ? 0.05 + ph * 0.90 : 0.95 - ph * 0.90;
        const rCone = EARTH_RADIUS * (1.018 + alt * 0.114);
        const phi = (90 - this.vcLat[i]) * DEG2RAD;
        const theta = (this.vcLon[i] + 180) * DEG2RAD;
        const sinP = Math.sin(phi);
        const nx = -sinP * Math.cos(theta);
        const ny = Math.cos(phi);
        const nz = sinP * Math.sin(theta);

        this.tmpVecA.set(nx * rCone, ny * rCone, nz * rCone);
        // Point cone radially OUTWARD (+normal) for rising updrafts, INWARD (-normal) for sinking downdrafts!
        this.tmpVecB.set(nx * dir, ny * dir, nz * dir).normalize();
        this.tmpQuat.setFromUnitVectors(this.yAxis, this.tmpVecB);
        const sc = Math.sin(ph * Math.PI) * 1.15;
        this.tmpScale.set(sc, sc, sc);
        this.tmpMat4.compose(this.tmpVecA, this.tmpQuat, this.tmpScale);
        this.windVertCones.setMatrixAt(i, this.tmpMat4);
      }
      this.windVertCones.instanceMatrix.needsUpdate = true;
    }

    // Horizon Occlusion + Screen-Space Anti-Overlap Decluttering for ALL 3D Geographic Term Pins!
    this.tmpVecB.copy(this.camera.position).normalize();
    const candidates = [];
    const lblEnabled = this.state.showLayerLabels;

    const aspect = this.camera.aspect || 1.5;
    const isNarrow = aspect < 0.9;
    const maxNx = isNarrow ? 0.78 : 0.88;
    const maxNy = isNarrow ? 0.72 : 0.86;

    for (const node of this.globeLabelNodes) {
      // Skip immediately if parent layer or global label toggle is off
      if (!node.layerGroup.visible || (!lblEnabled && !node.isStationLocal)) {
        node.pinGroup.visible = false;
        continue;
      }
      node.sprite.getWorldPosition(node.worldPos);
      this.tmpVecA.copy(node.worldPos).normalize();
      const facing = this.tmpVecA.dot(this.tmpVecB);
      if (facing < 0.36) {
        node.pinGroup.visible = false;
        continue;
      }
      this.tmpProj.copy(node.worldPos).project(this.camera);
      if (this.tmpProj.z > 1.0 || Math.abs(this.tmpProj.x) > maxNx || Math.abs(this.tmpProj.y) > maxNy) {
        node.pinGroup.visible = false;
        continue;
      }
      candidates.push({ node, facing, nx: this.tmpProj.x, ny: this.tmpProj.y });
    }

    // Prioritize higher-importance & center-facing geographic terms so labels never pile up!
    candidates.sort((a, b) => (b.node.priority - a.node.priority) * 1.4 + (b.facing - a.facing));

    const placed = [];
    // Adaptive footprint & scale in NDC coordinates (keeps labels crisp and legible on portrait phones too!)
    const camDist = this.camera.position.length();
    const labelScaleBoost = isNarrow ? THREE.MathUtils.clamp(camDist / 16.5, 1.0, 1.72) : 1.0;
    const baseW = THREE.MathUtils.clamp(0.22 * (14.5 / Math.max(7.5, camDist)), 0.13, 0.23);
    const boxHalfW = isNarrow ? THREE.MathUtils.clamp(baseW * labelScaleBoost * (1.75 / Math.max(0.45, aspect)), 0.42, 0.84) : baseW;
    const boxHalfH = isNarrow
      ? THREE.MathUtils.clamp(0.088 * labelScaleBoost * (14.5 / Math.max(7.5, camDist)), 0.095, 0.14)
      : THREE.MathUtils.clamp(0.082 * (14.5 / Math.max(7.5, camDist)), 0.052, 0.088);

    for (const c of candidates) {
      let overlaps = false;
      for (const p of placed) {
        if (Math.abs(c.nx - p.nx) < boxHalfW && Math.abs(c.ny - p.ny) < boxHalfH) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) {
        c.node.pinGroup.visible = false;
      } else {
        c.node.pinGroup.visible = true;
        c.node.sprite.scale.set(c.node.baseScaleX * labelScaleBoost, c.node.baseScaleY * labelScaleBoost, 1);
        const alpha = THREE.MathUtils.smoothstep(c.facing, 0.36, 0.56);
        c.node.sprite.material.opacity = alpha;
        c.node.stemMat.opacity = alpha * 0.65;
        placed.push({ nx: c.nx, ny: c.ny });
      }
    }

    for (const c of this.cycloneRotators) c.rotator.rotation.z += dt * 1.65 * c.hemi;

    if (this.weatherFxGroup.visible) {
      for (const item of this.weatherAnimItems) {
        const pos = item.pts.geometry.attributes.position;
        const fallSpeed = item.type === 'snow' ? 0.08 : 0.22;
        for (let k = 0; k < item.pMeta.length; k++) {
          const m = item.pMeta[k];
          m.z -= dt * fallSpeed;
          if (m.z < 0.005) m.z = 0.11;
          pos.setXYZ(k, m.x + (item.type === 'snow' ? Math.sin(this.time * 3 + k) * 0.015 : 0), m.y, m.z);
        }
        pos.needsUpdate = true;
        if (item.flash) item.flash.visible = Math.sin(this.time * 8 + item.phase) > 0.92;
      }
    }
  }

  handleClick(raycaster) {
    if (this.stationsGroup.visible) {
      const stationHit = raycaster.intersectObjects(this.stationMeshes, true);
      if (stationHit.length > 0 && stationHit[0].object.userData?.station) {
        return { type: 'station', station: stationHit[0].object.userData.station };
      }
    }
    const earthHit = raycaster.intersectObject(this.earthMesh, false);
    if (!earthHit.length) return null;
    const { lat, lon } = vec3ToLatLon(earthHit.point);
    return { type: 'point', lat, lon };
  }

  dispose() {
    this.scene.remove(this.group);
  }
}
