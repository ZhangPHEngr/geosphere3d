// High-Precision Global Ocean Current Field (NASA Perpetual Ocean Style),
// Multi-Altitude Atmospheric Wind Field (10m Surface + 250 hPa Upper Jet Stream),
// and Seasonal Semi-Permanent Pressure Centers (H / L)

/**
 * Pixel-accurate ocean mask decoded from `/textures/earth_specular.jpg`
 * Guarantees ocean current streamlines stay strictly inside real oceans and hug real coastlines!
 */
export class OceanMaskSampler {
  constructor() {
    this.ready = false;
    this.width = 512;
    this.height = 256;
    this.data = null;
  }

  load(url = '/textures/earth_specular.jpg') {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = this.width;
        canvas.height = this.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, this.width, this.height);
        this.data = ctx.getImageData(0, 0, this.width, this.height).data;
        this.ready = true;
        resolve(true);
      };
      img.onerror = () => resolve(false);
      img.src = url;
    });
  }

  /**
   * Returns ocean openness [0 = land, 1 = deep ocean] at exact (lat, lon).
   * Matches Three.js SphereGeometry UV mapping used by latLonToVec3!
   */
  sampleOcean(lat, lon) {
    if (!this.ready || !this.data) return 1.0;
    const u = (((lon + 180) % 360) + 360) % 360 / 360;
    const v = Math.max(0, Math.min(0.999, (90 - lat) / 180));
    const px = Math.floor(u * this.width) % this.width;
    const py = Math.floor(v * this.height);
    const idx = (py * this.width + px) * 4;
    return this.data[idx] / 255;
  }

  isOcean(lat, lon) {
    return this.sampleOcean(lat, lon) > 0.32;
  }

  /**
   * Estimate coastline normal pushing slightly offshore if near land
   */
  coastGrad(lat, lon) {
    const d = 1.6;
    const dLat = this.sampleOcean(lat + d, lon) - this.sampleOcean(lat - d, lon);
    const dLon = this.sampleOcean(lat, lon + d) - this.sampleOcean(lat, lon - d);
    return { dLat, dLon };
  }
}

/**
 * Shortest angular longitude difference in degrees [-180, 180]
 */
function wrapLonDiff(lon, lon0) {
  let d = lon - lon0;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/**
 * Seasonal Semi-Permanent Global Atmospheric Pressure Centers (H / L)
 */
export function getSeasonalPressureCenters(month) {
  // s = +1 in July (Boreal Summer), -1 in January (Boreal Winter)
  const s = Math.sin(((month - 4) / 12) * Math.PI * 2);
  const centers = [
    // Eurasian Continent: Dramatic thermal reversal!
    s >= 0
      ? { id: 'asia', name: '亚洲热低压 (印度低压)', short: 'L 亚洲低压', lat: 29, lon: 78, type: 'L', strength: 0.7 + 0.85 * s, rad: 34 }
      : { id: 'siberia', name: '蒙古-西伯利亚冷高压', short: 'H 西伯利亚高压', lat: 48, lon: 98, type: 'H', strength: 0.8 + 0.95 * (-s), rad: 36 },

    // Western/Central Pacific Subtropical High (shifts north & strengthens in summer!)
    { id: 'wpsh', name: '西太平洋副热带高压', short: 'H 西太副高', lat: 24 + 7 * s, lon: 148 - 14 * s, type: 'H', strength: 0.95 + 0.35 * s, rad: 30 },

    // Aleutian Low (dominant in winter!)
    { id: 'aleutian', name: '阿留申低压', short: 'L 阿留申低压', lat: 54, lon: -172, type: 'L', strength: 0.45 + 0.8 * Math.max(0, -s), rad: 28 },

    // Azores / Bermuda High (North Atlantic Subtropical High)
    { id: 'azores', name: '亚速尔副热带高压', short: 'H 亚速尔高压', lat: 31 + 5 * s, lon: -36, type: 'H', strength: 0.95 + 0.25 * s, rad: 28 },

    // Icelandic Low
    { id: 'iceland', name: '冰岛低压', short: 'L 冰岛低压', lat: 62, lon: -28, type: 'L', strength: 0.65 + 0.65 * Math.max(0, -s), rad: 26 },

    // Southern Hemisphere Subtropical High Belt (~30°S)
    { id: 'sh_pac', name: '南太平洋副高', short: 'H 南太副高', lat: -30 + 3 * s, lon: -102, type: 'H', strength: 0.95, rad: 30 },
    { id: 'sh_atl', name: '圣赫勒拿副高', short: 'H 南大西洋副高', lat: -29 + 3 * s, lon: -12, type: 'H', strength: 0.9, rad: 28 },
    { id: 'sh_ind', name: '马斯克林副高', short: 'H 南印度洋副高', lat: -31 + 3 * s, lon: 76, type: 'H', strength: 0.95, rad: 28 }
  ];
  return centers;
}

/**
 * 10m SURFACE LOW-ALTITUDE WIND FIELD (Continuous Baroclinic + Pressure Centers + Monsoon + ITCZ)
 * Returns { dLon, dLat, speed, tempProxy }
 */
export function getSurfaceWindVector(lat, lon, month, time, centers) {
  const s = Math.sin(((month - 4) / 12) * Math.PI * 2); // +1 Jul, -1 Jan
  const itczLat = 9.0 * s; // ITCZ shifts seasonally!
  const relLat = lat - itczLat;
  const hemi = lat >= 0 ? 1 : -1;

  // 1. Smooth Zonal Planetary Wind Belt Base (Cosine profile -> Zero jagged latitude steps!)
  const radLat = (lat * Math.PI) / 180;
  // Trades (<28°): westward; Westerlies (30-60°): eastward; Polar (>65°): westward
  let u = -1.25 * Math.cos(radLat * 3.0) + 0.35 * Math.sin(radLat * 2.0) * Math.sin(radLat * 2.0);
  // Boost Southern Hemisphere Roaring Forties (40-60°S)
  if (lat < -38 && lat > -64) u += 0.95 * Math.sin(((Math.abs(lat) - 38) / 26) * Math.PI);

  // Meridional convergence into ITCZ (0°) and Subpolar Low (±60°), divergence out of Subtropical High (±30°)
  let v = -0.45 * Math.sin((relLat * Math.PI) / 32);
  if (Math.abs(lat) > 32 && Math.abs(lat) < 62) {
    v = hemi * 0.32 * Math.sin(((Math.abs(lat) - 32) / 30) * Math.PI);
  }

  // 2. Superpose Semi-Permanent Pressure Centers (Geostrophic + ~26° Surface Friction Inflow/Outflow!)
  for (const c of centers) {
    const dLat = lat - c.lat;
    const dLon = wrapLonDiff(lon, c.lon) * Math.cos((c.lat * Math.PI) / 180);
    const dist2 = dLat * dLat + dLon * dLon;
    const r2 = c.rad * c.rad;
    if (dist2 > r2 * 2.5 || dist2 < 0.8) continue;

    const dist = Math.sqrt(dist2);
    const w = c.strength * Math.exp(-dist2 / (r2 * 0.65)) * (dist / (dist + 6.0));
    const cHemi = c.lat >= 0 ? 1 : -1;
    // NH: High spins clockwise (+dLat -> +dLon), Low spins CCW (+dLat -> -dLon)
    // Tangential vector around center:
    const spin = (c.type === 'H' ? 1 : -1) * cHemi;
    const tx = (dLat / dist) * spin;
    const ty = (-dLon / dist) * spin;
    // Surface friction radial component (High diverges outward +0.42, Low converges inward -0.42)
    const radial = c.type === 'H' ? 0.42 : -0.42;
    const rx = (dLon / dist) * radial;
    const ry = (dLat / dist) * radial;

    u += (tx + rx) * w * 1.45;
    v += (ty + ry) * w * 1.15;
  }

  // 3. Traveling Mid-Latitude Synoptic Wave / Storm Track Undulation
  const midMask = Math.exp(-Math.pow((Math.abs(lat) - 47) / 13, 2));
  if (midMask > 0.05) {
    const wavePhase = ((lon - time * 6.0) * 5.0 * Math.PI) / 180;
    v += Math.cos(wavePhase) * 0.72 * midMask;
    u += Math.sin(wavePhase) * 0.25 * midMask;
  }

  // 4. Asian / Indian Ocean Monsoon Enhancement
  if (lon > 52 && lon < 142 && lat > 0 && lat < 42) {
    const monMask = Math.sin(((lon - 52) / 90) * Math.PI) * Math.sin((lat / 42) * Math.PI);
    if (s > 0.05) {
      // Summer SW (India) & SE (East Asia) Monsoon
      u += (lon < 102 ? 1.35 : -0.85) * s * monMask;
      v += 1.25 * s * monMask;
    } else if (s < -0.05) {
      // Winter NW (East Asia) & NE (South Asia) Monsoon
      u += (lon > 95 ? 0.95 : -0.85) * (-s) * monMask;
      v -= 1.25 * (-s) * monMask;
    }
  }

  const speed = Math.hypot(u, v);
  const cosLat = Math.max(0.28, Math.cos(radLat));
  return { dLon: u / cosLat, dLat: v, speed };
}

/**
 * 250 hPa HIGH-ALTITUDE FULL-GLOBE CIRCULATION (~10-12 km elevation)
 * Covers ALL latitudes authentically:
 * - Equator / Tropics (0°–25°): Upper Hadley Anti-Trade poleward outflow (curving SW in NH / NW in SH — OPPOSITE to surface Trades!),
 *   Equatorial Pacific Upper Walker eastward return flow, & Indian Ocean Tropical Easterly Jet!
 * - Mid-Latitudes (25°–60°): Intense Subtropical Jet + Polar Front Jet with 5-wave Rossby Troughs & Ridges!
 * - High-Latitudes (60°–88°): Upper Polar Vortex!
 */
export function getUpperJetVector(lat, lon, month, time) {
  const s = Math.sin(((month - 4) / 12) * Math.PI * 2); // +1 Jul, -1 Jan
  const itczLat = 8.0 * s;
  const relLat = lat - itczLat;
  const absLat = Math.abs(lat);
  const radLat = (lat * Math.PI) / 180;

  // 1. Subtropical Jet (~30°) & Polar Front Jet (~52°)
  const stjLat = lat >= 0 ? 30 + 7 * s : -30 + 5 * s;
  const pfjLat = lat >= 0 ? 52 + 5 * s : -51 + 4 * s;
  const stjEnv = Math.exp(-Math.pow((lat - stjLat) / 9.0, 2));
  const pfjEnv = Math.exp(-Math.pow((lat - pfjLat) / 10.0, 2));

  // Rossby Longwave (wavenumber 5 in NH, 4 in SH) propagating eastward
  const kWave = lat >= 0 ? 5.0 : 4.0;
  const phase = ((lon - time * 4.5) * kWave * Math.PI) / 180;

  // Mid-latitude westerly jet core + Polar Vortex (>65° eastward upper polar vortex)
  const polarVortex = Math.exp(-Math.pow((absLat - 72) / 11, 2)) * (lat >= 0 ? 1.1 - 0.3 * s : 1.3 + 0.3 * s);
  let u = stjEnv * (2.65 - 0.55 * s * (lat >= 0 ? 1 : -1)) + pfjEnv * 2.95 + polarVortex;
  let v = (pfjEnv * 1.45 + stjEnv * 0.58) * Math.cos(phase);

  // 2. Tropical Upper-Tropospheric Circulation (0°–26°):
  // Upper Hadley Poleward Divergence (Anti-Trades: blows POLEWARD from ITCZ and turns EASTWARD via Coriolis!)
  const tropEnv = Math.exp(-Math.pow(relLat / 24.0, 2));
  const polewardBranch = Math.sin((relLat / 26.0) * Math.PI); // + in NH (northward), - in SH (southward)
  v += polewardBranch * 1.15 * tropEnv;

  // Upper Anti-Trade eastward turn (increases with |relLat| as Coriolis acts on poleward air!)
  u += Math.abs(polewardBranch) * 1.18 * tropEnv;

  // Equatorial Upper Walker Cell + Tropical Easterly Jet (longitudinal dipole along Equator):
  // - Central/East Pacific (-160° to -80°): Upper Walker cell blows EASTWARD (returning to Peru subsidence!)
  // - Indian Ocean / Africa (15°E to 125°E): Upper Tropical Easterly Jet blows WESTWARD!
  const eqCore = Math.exp(-Math.pow(relLat / 11.0, 2));
  const walkerPac = Math.exp(-Math.pow(wrapLonDiff(lon, -125) / 48, 2));
  const tejInd = Math.exp(-Math.pow(wrapLonDiff(lon, 72) / 52, 2));
  u += eqCore * (walkerPac * 1.45 - tejInd * (1.35 + 0.75 * Math.max(0, s)));

  const speed = Math.hypot(u, v);
  const cosLat = Math.max(0.28, Math.cos(radLat));
  return { dLon: u / cosLat, dLat: v, speed, jetIntensity: Math.max(stjEnv, pfjEnv), isTropical: eqCore };
}

/**
 * GLOBAL 3D VERTICAL CONVECTION VELOCITY FIELD (Updraft > 0, Downdraft < 0)
 * Connects 10m Surface Winds <-> 250 hPa High-Altitude Winds into true closed 3D loops:
 * - Rising (+w): ITCZ (with West Pacific Warm Pool / Amazon / Congo deep convection),
 *   ±60° Subpolar Low / Polar Front uplift, and Seasonal Low-Pressure Centers (Aleutian, Icelandic, Asian Summer Low).
 * - Sinking (-w): ±30° Subtropical High Belts, Polar Cold Subsidence (±75°–90°),
 *   East Pacific Walker Subsidence, and Seasonal High-Pressure Centers (Siberian Cold High, WPSH, Azores, SH Highs).
 */
export function getVerticalWindOmega(lat, lon, month, centers) {
  const s = Math.sin(((month - 4) / 12) * Math.PI * 2); // +1 Jul, -1 Jan
  const itczLat = 9.0 * s;
  const absLat = Math.abs(lat);

  let w = 0;

  // 1. Planetary Zonal Rising Belts: ITCZ (0° seasonal) & Subpolar Polar Fronts (±60°)
  const itczEnv = Math.exp(-Math.pow((lat - itczLat) / 7.2, 2));
  const subpolarEnv = Math.exp(-Math.pow((absLat - 60.0) / 7.2, 2));
  w += 1.05 * itczEnv + 0.88 * subpolarEnv;

  // 2. Planetary Zonal Sinking Belts: Subtropical Highs (±30° seasonal) & Polar Caps (>75°)
  const subHighN = Math.exp(-Math.pow((lat - (30.0 + 4.5 * s)) / 7.2, 2));
  const subHighS = Math.exp(-Math.pow((lat - (-30.0 + 3.0 * s)) / 7.2, 2));
  const polarSink = Math.exp(-Math.pow((absLat - 84.0) / 9.5, 2));
  w -= 0.98 * (subHighN + subHighS) + 0.92 * polarSink;

  // 3. Equatorial Zonal Walker Cell Dipole (West Pacific Warm Pool Rise <-> East Pacific Peru Sink!)
  const eqBand = Math.exp(-Math.pow((lat - itczLat * 0.7) / 10.5, 2));
  const warmPool = Math.exp(-Math.pow(wrapLonDiff(lon, 130) / 30, 2));
  const amazonRise = Math.exp(-Math.pow(wrapLonDiff(lon, -62) / 18, 2));
  const congoRise = Math.exp(-Math.pow(wrapLonDiff(lon, 22) / 16, 2));
  const eastPacSink = Math.exp(-Math.pow(wrapLonDiff(lon, -96) / 24, 2));
  w += eqBand * (0.62 * warmPool + 0.42 * amazonRise + 0.36 * congoRise - 0.88 * eastPacSink);

  // 4. Semi-Permanent Seasonal Pressure Centers (Low = Rising Convergence, High = Sinking Divergence!)
  for (const c of centers) {
    const dLat = lat - c.lat;
    const dLon = wrapLonDiff(lon, c.lon) * Math.cos((c.lat * Math.PI) / 180);
    const dist2 = dLat * dLat + dLon * dLon;
    const r2 = c.rad * c.rad * 0.42;
    if (dist2 > r2 * 3.0) continue;
    const sign = c.type === 'L' ? 1.0 : -1.0;
    w += sign * c.strength * 0.72 * Math.exp(-dist2 / r2);
  }

  return Math.max(-1.6, Math.min(1.6, w));
}

/**
 * NASA PERPETUAL OCEAN STYLE CONTINUOUS GLOBAL OCEAN CURRENT VELOCITY FIELD
 * Built from analytical Streamfunction Gyres (with Western Boundary Intensification) +
 * Equatorial Countercurrent + Antarctic Circumpolar Current + Mesoscale Eddies!
 */
const OCEAN_GYRES = [
  // Subtropical Gyres (clockwise in NH: spin = +1; counter-clockwise in SH: spin = -1)
  // West-skewed center creates authentic fast narrow Western Boundary Currents (Kuroshio, Gulf Stream, Brazil, Agulhas)!
  { name: 'N.Pacific Subtropical', lat0: 27, lon0: 168, rLat: 17, rLon: 52, spin: 1, str: 1.55, wbi: 1.8 },
  { name: 'N.Pacific Subpolar', lat0: 52, lon0: 175, rLat: 11, rLon: 34, spin: -1, str: 1.05, wbi: 1.2 },
  { name: 'S.Pacific Subtropical', lat0: -28, lon0: -135, rLat: 18, rLon: 55, spin: -1, str: 1.45, wbi: 1.6 },
  { name: 'N.Atlantic Subtropical', lat0: 30, lon0: -48, rLat: 16, rLon: 30, spin: 1, str: 1.65, wbi: 2.0 },
  { name: 'N.Atlantic Subpolar', lat0: 57, lon0: -32, rLat: 10, rLon: 24, spin: -1, str: 1.1, wbi: 1.3 },
  { name: 'S.Atlantic Subtropical', lat0: -27, lon0: -16, rLat: 16, rLon: 26, spin: -1, str: 1.4, wbi: 1.6 },
  { name: 'S.Indian Subtropical', lat0: -28, lon0: 76, rLat: 16, rLon: 34, spin: -1, str: 1.5, wbi: 1.9 }
];

export function getOceanCurrentVector(lat, lon, month, time, maskSampler) {
  const s = Math.sin(((month - 4) / 12) * Math.PI * 2);
  let u = 0;
  let v = 0;
  let warmBias = 0; // +1 warm current, -1 cold current

  // 1. Subtropical & Subpolar Basin Gyres (with Western Boundary Intensification!)
  for (const g of OCEAN_GYRES) {
    const dLonRaw = wrapLonDiff(lon, g.lon0);
    const nx = dLonRaw / g.rLon;
    const ny = (lat - g.lat0) / g.rLat;
    const r2 = nx * nx + ny * ny;
    if (r2 > 2.4) continue;

    // Western boundary boost: currents on the west side of the basin (nx < 0) are narrower & faster!
    const westBoost = nx < 0 ? 1.0 + (g.wbi - 1.0) * Math.exp(-Math.pow((nx + 0.72) / 0.35, 2)) : 1.0;
    const env = Math.exp(-r2 * 1.15) * g.str * westBoost;

    // Streamfunction curl: clockwise (spin = +1) -> u = +ny, v = -nx
    const gu = ny * g.spin * env * 1.35;
    const gv = -nx * g.spin * env * 1.05;
    u += gu;
    v += gv;

    // Poleward flow = Warm current (+), Equatorward flow = Cold current (-)
    warmBias += (lat >= 0 ? gv : -gv) * 1.15;
  }

  // 2. North & South Equatorial Currents (Westward) + Narrow Equatorial Countercurrent (Eastward at 4°–8°N)
  const nec = Math.exp(-Math.pow((lat - 13) / 5.0, 2));
  const sec = Math.exp(-Math.pow((lat + 7) / 6.0, 2));
  const ecc = Math.exp(-Math.pow((lat - 5.5) / 2.6, 2));
  u += -1.35 * nec - 1.45 * sec + 1.55 * ecc;
  warmBias += (nec + sec + ecc) * 0.65;

  // 3. North Indian Ocean Seasonal Monsoon Current Reversal (Somali Current & Monsoon Drift!)
  if (lon > 42 && lon < 102 && lat > -4 && lat < 24) {
    const indMask = Math.sin(((lon - 42) / 60) * Math.PI) * Math.sin(((lat + 4) / 28) * Math.PI);
    u += 1.55 * s * indMask;
    v += (lon < 64 ? 1.65 : -0.35) * s * indMask;
    warmBias += 0.55 * indMask;
  }

  // 4. Antarctic Circumpolar Current / West Wind Drift (45°S – 64°S)
  const acc = Math.exp(-Math.pow((lat + 54) / 7.5, 2));
  u += 1.95 * acc;
  warmBias -= 1.35 * acc;

  // 5. Mesoscale Ocean Eddies (Perpetual Ocean visual signature!)
  const eddyScale = 14.0;
  const ex = (lon + time * 1.2) / eddyScale;
  const ey = (lat - time * 0.4) / eddyScale;
  const eddyAmp = 0.24 * (1 + Math.min(1.2, Math.hypot(u, v) * 0.45));
  u += Math.sin(ey * Math.PI * 2) * Math.cos(ex * Math.PI * 2) * eddyAmp;
  v -= Math.cos(ey * Math.PI * 2) * Math.sin(ex * Math.PI * 2) * eddyAmp;

  // 6. Real Coastline Tangential Deflection (keeps currents gliding gracefully along real shores!)
  if (maskSampler && maskSampler.ready) {
    const oceanHere = maskSampler.sampleOcean(lat, lon);
    if (oceanHere < 0.75) {
      const grad = maskSampler.coastGrad(lat, lon);
      // Push gently offshore along gradient
      u += grad.dLon * 1.8;
      v += grad.dLat * 1.8;
    }
  }

  // Final thermal color metric combining latitude SST + meridional heat transport
  const sstNorm = Math.max(0, Math.min(1, (1 - Math.abs(lat) / 68) * 0.65 + 0.35 + warmBias * 0.38));
  const speed = Math.hypot(u, v);
  const cosLat = Math.max(0.32, Math.cos((lat * Math.PI) / 180));
  return { dLon: u / cosLat, dLat: v, u, v, speed, warmth: sstNorm };
}

/**
 * Bake Global Ocean Current Flow-Map (RGBA Uint8Array 256×128) for GPU Ripple Advection Shader
 * R = normalized u (eastward), G = normalized v (northward), B = warmth [0..1], A = speed [0..1]
 */
export function bakeOceanFlowMapData(month, maskSampler, w = 256, h = 128) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    // Three.js DataTexture y=0 is bottom (lat = -90), y=h-1 is top (lat = +90)
    const lat = -90 + ((y + 0.5) / h) * 180;
    for (let x = 0; x < w; x++) {
      const lon = -180 + ((x + 0.5) / w) * 360;
      const { u, v, speed, warmth } = getOceanCurrentVector(lat, lon, month, 0, maskSampler);
      const clamp01 = (val) => Math.max(0, Math.min(1, val));
      const idx = (y * w + x) * 4;
      data[idx] = Math.round(clamp01(0.5 + u * 0.24) * 255);
      data[idx + 1] = Math.round(clamp01(0.5 + v * 0.24) * 255);
      data[idx + 2] = Math.round(clamp01(warmth) * 255);
      data[idx + 3] = Math.round(clamp01(speed / 2.2) * 255);
    }
  }
  return { data, width: w, height: h };
}

/**
 * Compute Global Sea-Level Pressure (SLP in hPa) at (lat, lon, month)
 * Combines planetary zonal pressure belts (ITCZ Low, 30° Subtropical High, 60° Subpolar Low, Polar High)
 * with seasonal semi-permanent pressure centers (Siberian High / Asian Low, WPSH, Azores, Iceland, Aleutian).
 */
export function computeGlobalSLP(lat, lon, month, centers) {
  const s = Math.sin(((month - 4) / 12) * Math.PI * 2);
  const itcz = 7.5 * s;
  const relLat = lat - itcz;
  const absLat = Math.abs(lat);

  // Zonal baseline SLP (~1008 ITCZ, ~1020 at 30°, ~998 at 60°S/60°N, ~1016 at Poles)
  let p = 1012.0;
  p -= 5.2 * Math.exp(-Math.pow(relLat / 13.0, 2)); // Equatorial Trough
  p += 7.8 * Math.exp(-Math.pow((absLat - 31.0) / 12.5, 2)); // Subtropical High Belts
  p -= (lat < 0 ? 22.0 : 9.5) * Math.exp(-Math.pow((absLat - 62.0) / 10.5, 2)); // Subpolar Low / Antarctic Trough
  p += 6.5 * Math.exp(-Math.pow((absLat - 86.0) / 10.0, 2)); // Polar High

  // Superpose Semi-Permanent Seasonal Pressure Centers
  for (const c of centers) {
    const dLat = lat - c.lat;
    const dLon = wrapLonDiff(lon, c.lon) * Math.cos((c.lat * Math.PI) / 180);
    const dist2 = dLat * dLat + dLon * dLon;
    const r2 = c.rad * c.rad;
    if (dist2 > r2 * 3.2) continue;
    const amp = (c.type === 'H' ? 1 : -1) * c.strength * 14.5;
    p += amp * Math.exp(-dist2 / (r2 * 0.58));
  }
  return p;
}

/**
 * Extract Smooth Global Isobar Contour Segments using Marching Squares
 * Returns array of { level, segments: [[lat1, lon1, lat2, lon2], ...] }
 */
export function extractGlobalIsobars(month, centers) {
  const nLon = 120; // 3° longitude resolution
  const nLat = 60;  // 2.8° latitude resolution (-84° to +84°)
  const latMin = -84, latMax = 84;
  const dLon = 360 / nLon;
  const dLat = (latMax - latMin) / nLat;

  // Precompute grid values
  const grid = new Float32Array((nLat + 1) * (nLon + 1));
  for (let j = 0; j <= nLat; j++) {
    const lat = latMin + j * dLat;
    for (let i = 0; i <= nLon; i++) {
      const lon = -180 + (i % nLon) * dLon;
      grid[j * (nLon + 1) + i] = computeGlobalSLP(lat, lon, month, centers);
    }
  }

  const levels = [988, 992, 996, 1000, 1004, 1008, 1012, 1016, 1020, 1024, 1028, 1032, 1036, 1040];
  const results = [];

  for (const level of levels) {
    const segs = [];
    for (let j = 0; j < nLat; j++) {
      const lat0 = latMin + j * dLat;
      const lat1 = lat0 + dLat;
      for (let i = 0; i < nLon; i++) {
        const lon0 = -180 + i * dLon;
        const lon1 = lon0 + dLon;

        const v00 = grid[j * (nLon + 1) + i];
        const v10 = grid[j * (nLon + 1) + i + 1];
        const v11 = grid[(j + 1) * (nLon + 1) + i + 1];
        const v01 = grid[(j + 1) * (nLon + 1) + i];

        // Quick reject if all 4 corners on same side of threshold
        const b0 = v00 >= level ? 1 : 0;
        const b1 = v10 >= level ? 1 : 0;
        const b2 = v11 >= level ? 1 : 0;
        const b3 = v01 >= level ? 1 : 0;
        const code = b0 | (b1 << 1) | (b2 << 2) | (b3 << 3);
        if (code === 0 || code === 15) continue;

        const interp = (a, b, va, vb) => a + ((level - va) / (vb - va + 1e-6)) * (b - a);
        const pts = [];
        // Bottom edge (00-10)
        if (b0 !== b1) pts.push([lat0, interp(lon0, lon1, v00, v10)]);
        // Right edge (10-11)
        if (b1 !== b2) pts.push([interp(lat0, lat1, v10, v11), lon1]);
        // Top edge (01-11)
        if (b3 !== b2) pts.push([lat1, interp(lon0, lon1, v01, v11)]);
        // Left edge (00-01)
        if (b0 !== b3) pts.push([interp(lat0, lat1, v00, v01), lon0]);

        if (pts.length === 2) {
          segs.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]);
        } else if (pts.length === 4) {
          segs.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]);
          segs.push([pts[2][0], pts[2][1], pts[3][0], pts[3][1]]);
        }
      }
    }
    if (segs.length > 0) results.push({ level, segs });
  }
  return results;
}
