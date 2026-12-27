import * as THREE from 'three';
import { CONSTELLATIONS, FAMOUS_ASTERISMS, getSpectralColor, computeGMSTHours } from './starCatalog.js';
import { getConstellationArtTexture } from './constellationArt.js';

const SKY_RADIUS = 96.0;

/**
 * Convert Equatorial J2000 (RA in hours 0..24, Dec in degrees -90..+90)
 * into local celestial-sphere coordinates matching GlobalGlobeScene's Earth frame!
 */
export function raDecToVec3(raHours, decDeg, radius = SKY_RADIUS) {
  const phi = (90 - decDeg) * (Math.PI / 180);
  const lonDeg = raHours * 15.0; // 1 hour RA = 15°
  const theta = (lonDeg + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

/**
 * Create a clean, depth-tested 3D sky label sprite (so opaque Earth naturally blocks labels behind it!)
 */
function createSkyLabel(text, subtext, colorHex, scale = 1.0) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const dpr = 2;
  const fontMain = '600 28px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  const fontSub = '400 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';

  ctx.font = fontMain;
  const w1 = ctx.measureText(text).width;
  ctx.font = fontSub;
  const w2 = subtext ? ctx.measureText(subtext).width : 0;

  const width = Math.ceil(Math.max(w1, w2) + 32);
  const height = subtext ? 74 : 46;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  // Subtle dark-space translucent pill so text is crisp against both Milky Way and stars
  ctx.beginPath();
  ctx.roundRect(2, 2, width - 4, height - 4, 10);
  ctx.fillStyle = 'rgba(5, 10, 24, 0.68)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = colorHex;
  ctx.globalAlpha = 0.75;
  ctx.stroke();
  ctx.globalAlpha = 1.0;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colorHex;
  ctx.font = fontMain;
  ctx.fillText(text, width / 2, subtext ? 25 : height / 2 + 1);

  if (subtext) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = fontSub;
    ctx.fillText(subtext, width / 2, 54);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false
  });
  const sp = new THREE.Sprite(mat);
  const aspect = width / height;
  const h = (subtext ? 4.4 : 2.9) * scale;
  sp.scale.set(h * aspect, h, 1);
  return sp;
}

export class CelestialSphere {
  constructor(parentGroup) {
    this.root = new THREE.Group();
    parentGroup.add(this.root);

    this.bgStarsGroup = new THREE.Group();
    this.constellationArtGroup = new THREE.Group();
    this.constellationLinesGroup = new THREE.Group();
    this.constellationLabelsGroup = new THREE.Group();
    this.brightStarLabelsGroup = new THREE.Group();
    this.asterismsGroup = new THREE.Group();
    this.eclipticGroup = new THREE.Group();

    this.root.add(
      this.bgStarsGroup,
      this.constellationArtGroup,
      this.constellationLinesGroup,
      this.constellationLabelsGroup,
      this.brightStarLabelsGroup,
      this.asterismsGroup,
      this.eclipticGroup
    );

    this.constellationCenters = new Map();

    this.buildBackgroundAndMilkyWay();
    this.buildCatalogStarsAndConstellations();
    this.buildAsterisms();
    this.buildEclipticAndCelestialGrid();

    // Default visibility: Real stars + Milky Way ON, Constellations OFF until user checks!
    this.setOptions({
      showStars: true,
      showConstellations: false,
      showConstellationArt: false,
      showAsterisms: false,
      showEcliptic: false
    });
  }

  buildBackgroundAndMilkyWay() {
    // 1. 4,800 Realistic Background Field Stars
    const bgCount = 4800;
    const bgPos = new Float32Array(bgCount * 3);
    const bgCol = new Float32Array(bgCount * 3);
    for (let i = 0; i < bgCount; i++) {
      const u = Math.random() * 2 - 1;
      const dec = (Math.asin(u) * 180) / Math.PI;
      const ra = Math.random() * 24;
      const p = raDecToVec3(ra, dec, SKY_RADIUS + 4);
      bgPos[i * 3] = p.x; bgPos[i * 3 + 1] = p.y; bgPos[i * 3 + 2] = p.z;

      const t = Math.random();
      const b = 0.32 + Math.pow(Math.random(), 2.2) * 0.68;
      if (t < 0.22) { bgCol[i * 3] = 0.70 * b; bgCol[i * 3 + 1] = 0.84 * b; bgCol[i * 3 + 2] = 1.0 * b; }
      else if (t < 0.82) { bgCol[i * 3] = 0.94 * b; bgCol[i * 3 + 1] = 0.96 * b; bgCol[i * 3 + 2] = 1.0 * b; }
      else { bgCol[i * 3] = 1.0 * b; bgCol[i * 3 + 1] = 0.84 * b; bgCol[i * 3 + 2] = 0.62 * b; }
    }
    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
    bgGeo.setAttribute('color', new THREE.BufferAttribute(bgCol, 3));
    this.bgStarsGroup.add(
      new THREE.Points(
        bgGeo,
        new THREE.PointsMaterial({ size: 0.42, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false })
      )
    );

    // 2. True Astronomically Inclined Milky Way Band (North Galactic Pole: RA 12.857h, Dec +27.13°)
    const ngp = raDecToVec3(12.857, 27.13, 1.0).normalize();
    const gCenter = raDecToVec3(17.761, -29.01, 1.0).normalize(); // Sagittarius A* Galactic Center!
    const gOrtho = new THREE.Vector3().crossVectors(ngp, gCenter).normalize();
    const gAxis1 = new THREE.Vector3().crossVectors(gOrtho, ngp).normalize();

    const mwCount = 3400;
    const mwPos = new Float32Array(mwCount * 3);
    const mwCol = new Float32Array(mwCount * 3);
    const tmp = new THREE.Vector3();

    for (let i = 0; i < mwCount; i++) {
      // Cluster denser toward Galactic Center (lonG ≈ 0)
      const lonG = Math.random() * Math.PI * 2;
      const spread = (Math.random() + Math.random() + Math.random() - 1.5) * 0.22; // Gaussian-like latitude band
      const cosB = Math.cos(spread), sinB = Math.sin(spread);
      tmp
        .copy(gAxis1).multiplyScalar(Math.cos(lonG) * cosB)
        .addScaledVector(gOrtho, Math.sin(lonG) * cosB)
        .addScaledVector(ngp, sinB)
        .normalize()
        .multiplyScalar(SKY_RADIUS + 6);

      mwPos[i * 3] = tmp.x; mwPos[i * 3 + 1] = tmp.y; mwPos[i * 3 + 2] = tmp.z;

      // Brighter golden-blue bulge toward Sagittarius Galactic Center!
      const bulge = 0.45 + 0.55 * Math.pow(Math.max(0, Math.cos(lonG)), 2.0);
      const b = (0.28 + Math.random() * 0.45) * bulge;
      mwCol[i * 3] = (0.52 + bulge * 0.26) * b;
      mwCol[i * 3 + 1] = (0.66 + bulge * 0.14) * b;
      mwCol[i * 3 + 2] = 0.96 * b;
    }
    const mwGeo = new THREE.BufferGeometry();
    mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPos, 3));
    mwGeo.setAttribute('color', new THREE.BufferAttribute(mwCol, 3));
    this.bgStarsGroup.add(
      new THREE.Points(
        mwGeo,
        new THREE.PointsMaterial({
          size: 0.72,
          vertexColors: true,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      )
    );

    // Subtle Galactic Structure Astronomical Labels (visible with Starfield & Milky Way!)
    this.bgSkyLabelsGroup = new THREE.Group();
    const galacticTags = [
      { text: '银心方向 (人马座 A*)', sub: '银河系中心 · 距地球约 2.6 万光年', ra: 17.76, dec: -29.0, color: '#fde68a' },
      { text: '夏季银河盘面 (天鹅座)', sub: '银道面恒星密集带 · 倾角 62.9°', ra: 20.5, dec: 42.0, color: '#93c5fd' },
      { text: '冬季银河外旋臂 (猎户—御夫)', sub: '猎户臂外缘恒星稀疏带', ra: 5.8, dec: 24.0, color: '#93c5fd' },
      { text: '北银极 (后发座方向)', sub: '垂直银河盘面北极 · 河外星系透视窗', ra: 12.86, dec: 27.13, color: '#c4b5fd' }
    ];
    for (const gt of galacticTags) {
      const sp = createSkyLabel(gt.text, gt.sub, gt.color, 0.72);
      sp.position.copy(raDecToVec3(gt.ra, gt.dec, SKY_RADIUS - 3.2));
      this.bgSkyLabelsGroup.add(sp);
    }
    this.bgStarsGroup.add(this.bgSkyLabelsGroup);
  }

  buildCatalogStarsAndConstellations() {
    // Collect all real catalog stars for a custom GLSL magnitude-scaled diffraction glow shader!
    const starPositions = [];
    const starColors = [];
    const starSizes = [];

    const linePositions = [];
    const lineColors = [];

    for (const c of CONSTELLATIONS) {
      const cColor = new THREE.Color(c.color);
      const starVecs = [];
      const centroid = new THREE.Vector3();

      for (const st of c.stars) {
        const v = raDecToVec3(st.ra, st.dec, SKY_RADIUS);
        starVecs.push(v);
        centroid.add(v);

        starPositions.push(v.x, v.y, v.z);
        const sc = new THREE.Color(getSpectralColor(st.sp));
        starColors.push(sc.r, sc.g, sc.b);
        // Magnitude-scaled size: Sirius (-1.46) shines brightest, mag 4.5 is delicate
        const size = THREE.MathUtils.clamp((5.6 - st.mag) * 4.4, 7.5, 32.0);
        starSizes.push(size);

        // Add crisp name tag for major bright navigation stars (mag <= 1.85 or Polaris)
        if (st.name && (st.mag <= 1.85 || st.id === 'polaris' || st.id === 'alcyone')) {
          const sp = createSkyLabel(st.name, `m=${st.mag.toFixed(1)}`, getSpectralColor(st.sp), 0.72);
          sp.position.copy(v.clone().normalize().multiplyScalar(SKY_RADIUS - 3.0));
          sp.position.y -= 1.8;
          this.brightStarLabelsGroup.add(sp);
        }
      }

      // Constellation stick-figure connections
      for (const [iA, iB] of c.lines) {
        const a = starVecs[iA];
        const b = starVecs[iB];
        if (!a || !b) continue;
        linePositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
        lineColors.push(cColor.r, cColor.g, cColor.b, cColor.r, cColor.g, cColor.b);
      }

      // Constellation Centroid Label + Sphere-Tangent Mythological Artwork Mesh!
      centroid.divideScalar(c.stars.length).normalize();
      this.constellationCenters.set(c.id, centroid.clone());

      // Compute true angular span of the constellation's stars so artwork fits cleanly behind its stars
      let maxDist = 0;
      const centerOnSphere = centroid.clone().multiplyScalar(SKY_RADIUS);
      for (const sv of starVecs) maxDist = Math.max(maxDist, sv.distanceTo(centerOnSphere));
      const artSize = THREE.MathUtils.clamp(maxDist * 2.25, 22, 46);

      const artTex = getConstellationArtTexture(c.id, c.color);
      const artMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(artSize, artSize),
        new THREE.MeshBasicMaterial({
          map: artTex,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthTest: true,
          depthWrite: false
        })
      );
      artMesh.position.copy(centroid.clone().multiplyScalar(SKY_RADIUS + 0.8));
      artMesh.lookAt(0, 0, 0);
      this.constellationArtGroup.add(artMesh);

      const lbl = createSkyLabel(c.name, `${c.en} · ${c.group}`, c.color, 0.96);
      lbl.position.copy(centroid.clone().multiplyScalar(SKY_RADIUS - 2.0));
      this.constellationLabelsGroup.add(lbl);
    }

    // Custom GLSL Diffraction-Halo Star Shader for Real Catalog Stars (always visible with Starfield!)
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    starGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(starColors, 3));
    starGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(starSizes, 1));

    const starMat = new THREE.ShaderMaterial({
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        varying vec3 vColor;
        void main() {
          vColor = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (160.0 / max(20.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          vec2 p = gl_PointCoord - vec2(0.5);
          float d = length(p);
          if (d > 0.5) discard;
          // Crisp star core + subtle 4-point cross diffraction flare + soft halo
          float core = exp(-d * d * 48.0);
          float halo = exp(-d * 6.5) * 0.65;
          float spike = (exp(-abs(p.x) * 28.0) * exp(-abs(p.y) * 5.0) + exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 5.0)) * 0.35;
          float alpha = clamp(core + halo + spike, 0.0, 1.0);
          vec3 col = mix(vColor, vec3(1.0), core * 0.78);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.bgStarsGroup.add(new THREE.Points(starGeo, starMat));

    // Constellation Stick-Figure LineSegments
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    lineGeo.setAttribute('color', new THREE.Float32BufferAttribute(lineColors, 3));
    this.constellationLinesGroup.add(
      new THREE.LineSegments(
        lineGeo,
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      )
    );
  }

  buildAsterisms() {
    // Seasonal Triangles (Winter Triangle, Summer Triangle, Big Dipper Pointer to Polaris)
    for (const ast of FAMOUS_ASTERISMS) {
      const pts = ast.pts.map((p) => raDecToVec3(p.ra, p.dec, SKY_RADIUS - 0.8));
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(
        geo,
        new THREE.LineDashedMaterial({
          color: ast.color,
          dashSize: 1.6,
          gapSize: 1.1,
          transparent: true,
          opacity: 0.85
        })
      );
      line.computeLineDistances();
      this.asterismsGroup.add(line);

      // Centroid label
      const mid = new THREE.Vector3();
      pts.slice(0, -1).forEach((p) => mid.add(p));
      mid.divideScalar(pts.length - 1).normalize().multiplyScalar(SKY_RADIUS - 3.5);
      const lbl = createSkyLabel(ast.name, '著名星空连线', ast.color, 0.85);
      lbl.position.copy(mid);
      this.asterismsGroup.add(lbl);
    }
  }

  buildEclipticAndCelestialGrid() {
    // 1. Golden Tilted Ecliptic Circle (23.44° to Celestial Equator -> Zodiac Belt Plane!)
    const obl = (23.44 * Math.PI) / 180;
    const ecPts = [];
    for (let deg = 0; deg <= 360; deg += 3) {
      const lam = (deg * Math.PI) / 180;
      const raRad = Math.atan2(Math.sin(lam) * Math.cos(obl), Math.cos(lam));
      const decRad = Math.asin(Math.sin(obl) * Math.sin(lam));
      const raH = (((raRad * 180) / Math.PI) / 15 + 24) % 24;
      const decD = (decRad * 180) / Math.PI;
      ecPts.push(raDecToVec3(raH, decD, SKY_RADIUS - 1.2));
    }
    this.eclipticGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(ecPts),
        new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.55 })
      )
    );

    // 2. Celestial Equator (Dec = 0°) & Subtle RA/Dec Grid
    const eqPts = [];
    for (let h = 0; h <= 24; h += 0.25) eqPts.push(raDecToVec3(h, 0, SKY_RADIUS - 1.2));
    this.eclipticGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(eqPts),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 })
      )
    );

    const gridMat = new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.16 });
    for (let h = 0; h < 24; h += 2) {
      const mPts = [];
      for (let dec = -80; dec <= 80; dec += 10) mPts.push(raDecToVec3(h, dec, SKY_RADIUS - 1.5));
      this.eclipticGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(mPts), gridMat));
    }
    for (const dec of [-60, -30, 30, 60]) {
      const pPts = [];
      for (let h = 0; h <= 24; h += 0.5) pPts.push(raDecToVec3(h, dec, SKY_RADIUS - 1.5));
      this.eclipticGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pPts), gridMat));
    }

    // 3. Key J2000 Astronomical Coordinate & Ecliptic Landmark Labels!
    this.eclipticLabelsGroup = new THREE.Group();
    const eclipticTags = [
      { text: '春分点 (RA 0h · Dec 0°)', sub: '黄道与天赤道升交点 · 3月21日前后', ra: 0, dec: 0, color: '#fde047' },
      { text: '夏至点 (RA 6h · +23.44°)', sub: '黄道最北点 · 太阳直射北回归线', ra: 6, dec: 23.44, color: '#fb923c' },
      { text: '秋分点 (RA 12h · Dec 0°)', sub: '黄道与天赤道降交点 · 9月23日前后', ra: 12, dec: 0, color: '#fde047' },
      { text: '冬至点 (RA 18h · -23.44°)', sub: '黄道最南点 · 太阳直射南回归线', ra: 18, dec: -23.44, color: '#38bdf8' },
      { text: '黄道面 (Ecliptic · 倾角 23.44°)', sub: '地球公转轨道平面 · 黄道十二宫所在', ra: 9.2, dec: 16.5, color: '#fbbf24' },
      { text: '黄道面 (Ecliptic · 南段)', sub: '太阳周年视运动轨迹', ra: 21.2, dec: -16.5, color: '#fbbf24' },
      { text: '天赤道 (Celestial Equator · 0°)', sub: '地球赤道面无限延伸交天球大圆', ra: 3.0, dec: 0, color: '#38bdf8' },
      { text: '天赤道 (Dec 0°)', sub: '赤纬零度基准圈', ra: 15.0, dec: 0, color: '#38bdf8' },
      { text: '北天极 (NCP · +90°)', sub: '地轴北指点 · 紧邻北极星', ra: 0, dec: 87.5, color: '#a5b4fc' },
      { text: '南天极 (SCP · -90°)', sub: '地轴南指点 · 南半球天球旋转轴', ra: 0, dec: -87.5, color: '#a5b4fc' }
    ];
    for (const et of eclipticTags) {
      const sp = createSkyLabel(et.text, et.sub, et.color, 0.78);
      sp.position.copy(raDecToVec3(et.ra, et.dec, SKY_RADIUS - 3.6));
      this.eclipticLabelsGroup.add(sp);
    }
    this.eclipticGroup.add(this.eclipticLabelsGroup);
  }

  /**
   * Align Celestial Sphere with Earth's Real Sidereal Rotation (GMST) for (month, day, utcHour)!
   */
  updateSiderealAlignment(month, day, utcHour) {
    const gmstHours = computeGMSTHours(month, day, utcHour);
    // Rotate celestial sphere around +Y so RA = GMST aligns over Greenwich Meridian (lon = 0°)
    this.root.rotation.y = (gmstHours * 15.0 * Math.PI) / 180;
  }

  setOptions({ showStars, showConstellations, showConstellationArt, showAsterisms, showEcliptic, showLayerLabels = true }) {
    if (showStars !== undefined) {
      this.bgStarsGroup.visible = showStars;
      if (this.bgSkyLabelsGroup) this.bgSkyLabelsGroup.visible = showStars && showLayerLabels;
    }
    if (showConstellations !== undefined) {
      this.constellationLinesGroup.visible = showConstellations;
    }
    if (showConstellationArt !== undefined) {
      this.constellationArtGroup.visible = showConstellationArt;
    }
    if (showConstellations !== undefined || showConstellationArt !== undefined) {
      const linesOn = this.constellationLinesGroup.visible;
      const artOn = this.constellationArtGroup.visible;
      this.constellationLabelsGroup.visible = (linesOn || artOn) && showLayerLabels;
    }
    if (showAsterisms !== undefined) {
      this.asterismsGroup.visible = showAsterisms;
      this.brightStarLabelsGroup.visible = showAsterisms && showLayerLabels;
    }
    if (showEcliptic !== undefined) {
      this.eclipticGroup.visible = showEcliptic;
      if (this.eclipticLabelsGroup) this.eclipticLabelsGroup.visible = showEcliptic && showLayerLabels;
    }
  }

  /**
   * Compute an ideal camera position looking PAST Earth directly at the chosen constellation!
   */
  getCameraPosForConstellation(constellationId, dist = 16.5) {
    const localDir = this.constellationCenters.get(constellationId);
    if (!localDir) return null;
    // Transform local celestial direction into current world orientation (respecting GMST rotation!)
    this.root.updateMatrixWorld(true);
    const worldDir = localDir.clone().applyQuaternion(this.root.quaternion).normalize();
    // Place camera on the opposite side of Earth looking directly toward worldDir,
    // slightly offset sideways (+0.28) so the constellation frames cleanly beside Earth instead of hidden behind its center!
    const up = Math.abs(worldDir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const side = new THREE.Vector3().crossVectors(worldDir, up).normalize();
    return worldDir.clone().negate().addScaledVector(side, 0.28).addScaledVector(up, -0.10).normalize().multiplyScalar(dist);
  }
}
