import * as THREE from 'three';

/* =========================================================
   DETERMINISTIC 2D FBM & RIDGED NOISE FOR HIGH-DETAIL TERRAIN
   ========================================================= */
function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function valueNoise2D(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2D(x, y, octaves = 5) {
  let val = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise2D(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return val;
}

export function ridgeNoise2D(x, y, octaves = 5) {
  let val = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    const n = 1.0 - Math.abs(valueNoise2D(x * freq, y * freq) * 2.0 - 1.0);
    val += amp * n * n;
    freq *= 2.1;
    amp *= 0.5;
  }
  return val;
}

/* =========================================================
   HIGH-DPI 3D FLOATING CALLOUT LABEL WITH LEADER LINE
   ========================================================= */
export function createCalloutLabel(text, subtext = '', accentHex = '#38bdf8', scale = 1.0) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const dpr = 2;
  const fontMain = '600 26px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  const fontSub = '400 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';

  ctx.font = fontMain;
  const wMain = ctx.measureText(text).width;
  ctx.font = fontSub;
  const wSub = subtext ? ctx.measureText(subtext).width : 0;

  const padX = 22;
  const width = Math.ceil(Math.max(wMain, wSub) + padX * 2 + 22);
  const height = subtext ? 82 : 52;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  // Rounded pill background
  const r = 12;
  ctx.beginPath();
  ctx.roundRect(2, 2, width - 4, height - 4, r);
  ctx.fillStyle = 'rgba(7, 13, 28, 0.86)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  // Accent dot
  ctx.beginPath();
  ctx.arc(18, subtext ? 27 : height / 2, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = accentHex;
  ctx.fill();

  // Text
  ctx.fillStyle = '#f8fafc';
  ctx.font = fontMain;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 32, subtext ? 27 : height / 2 + 1);

  if (subtext) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = fontSub;
    ctx.fillText(subtext, 32, 58);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  const aspect = width / height;
  const baseH = (subtext ? 0.82 : 0.56) * scale;
  sprite.scale.set(baseH * aspect, baseH, 1);
  sprite.renderOrder = 999;
  return sprite;
}

export function createAnchoredLabel(group, anchorPos, labelPos, text, subtext = '', accentHex = '#38bdf8', scale = 1.0) {
  const sprite = createCalloutLabel(text, subtext, accentHex, scale);
  sprite.position.copy(labelPos);
  group.add(sprite);

  // Thin crisp leader line + anchor dot
  const color = new THREE.Color(accentHex);
  const lineGeo = new THREE.BufferGeometry().setFromPoints([anchorPos, labelPos]);
  const line = new THREE.Line(
    lineGeo,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 })
  );
  group.add(line);

  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 10, 10),
    new THREE.MeshBasicMaterial({ color })
  );
  dot.position.copy(anchorPos);
  group.add(dot);
  return { sprite, line, dot };
}

/* =========================================================
   SOFT RADIAL CLOUD PUFF & GLOW SPRITE TEXTURES
   ========================================================= */
let _cloudTex = null;
export function getCloudPuffTexture() {
  if (_cloudTex) return _cloudTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const lobes = [
    [128, 128, 92, 0.45],
    [95, 118, 68, 0.35],
    [160, 124, 65, 0.35],
    [128, 96, 62, 0.32],
    [118, 148, 58, 0.25]
  ];
  for (const [cx, cy, r, alpha] of lobes) {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.55, `rgba(226, 236, 248, ${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(200, 215, 235, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  _cloudTex = new THREE.CanvasTexture(c);
  _cloudTex.colorSpace = THREE.SRGBColorSpace;
  return _cloudTex;
}

let _glowTex = null;
export function getGlowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,245,210,0.75)');
  g.addColorStop(0.6, 'rgba(255,190,90,0.22)');
  g.addColorStop(1, 'rgba(255,160,50,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _glowTex = new THREE.CanvasTexture(c);
  _glowTex.colorSpace = THREE.SRGBColorSpace;
  return _glowTex;
}

/* =========================================================
   CUSTOM GLSL GERSTNER REALISTIC OCEAN SHADER (FOR DIORAMAS)
   ========================================================= */
export function createGerstnerOceanMaterial({
  deepColor = 0x05284d,
  shallowColor = 0x0ea5a9,
  foamColor = 0xe8f6ff,
  sunDir = new THREE.Vector3(0.6, 0.8, 0.4),
  waveAmp = 1.0,
  shoreX = 1.5,
  opacity = 0.88
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWaterLevel: { value: 0 },
      uWaveAmp: { value: waveAmp },
      uShoreX: { value: shoreX },
      uDeepColor: { value: new THREE.Color(deepColor) },
      uShallowColor: { value: new THREE.Color(shallowColor) },
      uFoamColor: { value: new THREE.Color(foamColor) },
      uSunDir: { value: sunDir.clone().normalize() },
      uOpacity: { value: opacity }
    },
    vertexShader: `
      uniform float uTime;
      uniform float uWaterLevel;
      uniform float uWaveAmp;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveCrest;

      void main() {
        vec3 p = position;
        float t = uTime;

        // 4 overlapping directional Gerstner-like wave trains
        float w1 = sin(p.x * 1.15 + p.z * 0.45 + t * 2.4) * 0.085 * uWaveAmp;
        float w2 = sin(p.x * 2.35 - p.z * 1.25 + t * 3.1) * 0.042 * uWaveAmp;
        float w3 = cos(p.z * 1.85 + p.x * 0.75 - t * 2.0) * 0.036 * uWaveAmp;
        float w4 = sin(p.x * 4.5 + p.z * 3.6 + t * 4.4) * 0.014 * uWaveAmp;

        p.y += uWaterLevel + w1 + w2 + w3 + w4;
        vWaveCrest = (w1 + w2 + w3) / max(0.001, 0.16 * uWaveAmp);

        // Analytical partial derivatives for crisp wave normals
        float dx =
          cos(p.x * 1.15 + p.z * 0.45 + t * 2.4) * 1.15 * 0.085 * uWaveAmp +
          cos(p.x * 2.35 - p.z * 1.25 + t * 3.1) * 2.35 * 0.042 * uWaveAmp -
          sin(p.z * 1.85 + p.x * 0.75 - t * 2.0) * 0.75 * 0.036 * uWaveAmp +
          cos(p.x * 4.5 + p.z * 3.6 + t * 4.4) * 4.5 * 0.014 * uWaveAmp;

        float dz =
          cos(p.x * 1.15 + p.z * 0.45 + t * 2.4) * 0.45 * 0.085 * uWaveAmp -
          cos(p.x * 2.35 - p.z * 1.25 + t * 3.1) * 1.25 * 0.042 * uWaveAmp -
          sin(p.z * 1.85 + p.x * 0.75 - t * 2.0) * 1.85 * 0.036 * uWaveAmp +
          cos(p.x * 4.5 + p.z * 3.6 + t * 4.4) * 3.6 * 0.014 * uWaveAmp;

        vec3 n = normalize(vec3(-dx, 1.0, -dz));
        vNormal = normalize(mat3(modelMatrix) * n);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uShoreX;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      uniform vec3 uSunDir;
      uniform float uOpacity;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveCrest;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Shallow near shore, deep offshore
        float shoreProx = smoothstep(uShoreX - 5.2, uShoreX, vWorldPos.x);
        vec3 baseCol = mix(uDeepColor, uShallowColor, shoreProx);

        // Subsurface scattering glow on wave crests
        float sss = pow(max(0.0, dot(V, -L + N * 0.45)), 3.0) * 0.45 + max(0.0, vWaveCrest) * 0.18;
        baseCol += vec3(0.05, 0.36, 0.42) * sss;

        // Fresnel sky reflection
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 4.0);
        vec3 skyReflect = vec3(0.42, 0.74, 0.98);
        vec3 col = mix(baseCol, skyReflect, fresnel * 0.62);

        // Crisp sun specular sparkle
        vec3 H = normalize(L + V);
        float spec = pow(max(0.0, dot(N, H)), 140.0) * 1.45 + pow(max(0.0, dot(N, H)), 24.0) * 0.22;
        col += vec3(1.0, 0.96, 0.86) * spec;

        // Breaking shoreline surf foam & whitecaps
        float surfBand = smoothstep(uShoreX - 1.4, uShoreX, vWorldPos.x);
        float surfRipples = sin(vWorldPos.x * 5.0 - uTime * 3.2 + sin(vWorldPos.z * 1.8)) * 0.5 + 0.5;
        float foam = smoothstep(0.68, 0.96, vWaveCrest) * 0.5 + surfBand * smoothstep(0.45, 0.85, surfRipples) * 0.65;
        col = mix(col, uFoamColor, clamp(foam, 0.0, 0.92));

        float alpha = mix(uOpacity, 0.98, clamp(foam * 0.7 + fresnel * 0.3, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide
  });
}

/* =========================================================
   CUSTOM GLSL ANIMATED ENERGY FLOW RIBBON (OCEAN CURRENTS / CELLS)
   ========================================================= */
export function createFlowRibbonMaterial(colorHex, speed = 0.65, dashes = 4.0, opacity = 0.9) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uSpeed: { value: speed },
      uDashes: { value: dashes },
      uOpacity: { value: opacity }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uSpeed;
      uniform float uDashes;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float flow = fract(vUv.x * uDashes - uTime * uSpeed);
        // Tapered directional comet pulse (bright head -> smooth tail)
        float pulse = smoothstep(0.0, 0.72, flow) * smoothstep(1.0, 0.84, flow);
        float baseTrack = 0.16;
        float endsFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float intensity = (baseTrack + pulse * 1.55) * endsFade;
        vec3 col = uColor * (0.9 + pulse * 0.85) + vec3(0.32) * pow(pulse, 3.0);
        gl_FragColor = vec4(col, clamp(intensity * uOpacity, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/* =========================================================
   4K NASA SATELLITE EARTH GLSL SHADER (DAY/NIGHT + THERMAL/HUMIDITY)
   ========================================================= */
export function createCinematicEarthMaterial({ dayMap, nightMap, normalMap, specMap, brcMap }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDayMap: { value: dayMap },
      uNightMap: { value: nightMap },
      uNormalMap: { value: normalMap },
      uSpecMap: { value: specMap },
      uBrcMap: { value: brcMap },
      uSunDir: { value: new THREE.Vector3(1, 0.3, 0.5).normalize() },
      uShowTemp: { value: 0.0 },
      uShowHumidity: { value: 0.0 },
      uShowSolar: { value: 0.0 },
      uDeclination: { value: 20.0 },
      uSeasonFactor: { value: 0.9 },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vPosWorld;
      varying vec3 vLocalPos;

      void main() {
        vUv = uv;
        vLocalPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosWorld = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uDayMap;
      uniform sampler2D uNightMap;
      uniform sampler2D uNormalMap;
      uniform sampler2D uSpecMap;
      uniform sampler2D uBrcMap;
      uniform vec3 uSunDir;
      uniform float uShowTemp;
      uniform float uShowHumidity;
      uniform float uShowSolar;
      uniform float uDeclination;
      uniform float uSeasonFactor;
      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vPosWorld;
      varying vec3 vLocalPos;

      vec3 tempColormap(float t) {
        t = clamp(t, 0.0, 1.0);
        vec3 c0 = vec3(0.08, 0.16, 0.65); // -25C deep blue
        vec3 c1 = vec3(0.05, 0.68, 0.95); // 0C cyan
        vec3 c2 = vec3(0.22, 0.84, 0.45); // 16C green
        vec3 c3 = vec3(0.98, 0.82, 0.12); // 26C amber
        vec3 c4 = vec3(0.96, 0.22, 0.14); // 38C crimson
        if (t < 0.25) return mix(c0, c1, t * 4.0);
        if (t < 0.5) return mix(c1, c2, (t - 0.25) * 4.0);
        if (t < 0.75) return mix(c2, c3, (t - 0.5) * 4.0);
        return mix(c3, c4, (t - 0.75) * 4.0);
      }

      vec3 humidityColormap(float h) {
        h = clamp(h, 0.0, 1.0);
        vec3 dry = vec3(0.76, 0.42, 0.14);
        vec3 mid = vec3(0.18, 0.72, 0.62);
        vec3 wet = vec3(0.08, 0.36, 0.96);
        return h < 0.5 ? mix(dry, mid, h * 2.0) : mix(mid, wet, (h - 0.5) * 2.0);
      }

      void main() {
        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(cameraPosition - vPosWorld);
        vec3 L = normalize(uSunDir);

        vec3 dayCol = texture2D(uDayMap, vUv).rgb;
        vec3 nightCol = texture2D(uNightMap, vUv).rgb;
        float oceanMask = texture2D(uSpecMap, vUv).r;
        vec3 brc = texture2D(uBrcMap, vUv).rgb; // r=elevation bump, g=roughness, b=clouds

        // Micro-relief shading from normal map
        vec3 nTex = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
        vec3 up = abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 T = normalize(cross(up, N));
        vec3 B = cross(N, T);
        vec3 perturbedN = normalize(N + (T * nTex.x + B * nTex.y) * (1.0 - oceanMask) * 0.42);

        float ndl = dot(perturbedN, L);
        float rawNdl = dot(N, L);
        float dayFactor = smoothstep(-0.16, 0.22, rawNdl);
        float twilight = exp(-pow((rawNdl + 0.02) / 0.14, 2.0));

        // Enhance ocean depth richness & continent vibrancy
        vec3 richDay = mix(dayCol * 1.12, dayCol * vec3(0.75, 0.92, 1.18), oceanMask * 0.45);

        // Diffuse + subtle hemisphere ambient so land is always crisp
        float diffuse = max(0.0, ndl) * 1.15 + 0.14;
        vec3 litDay = richDay * diffuse;

        // Ocean sun specular glint
        vec3 H = normalize(L + V);
        float spec = pow(max(0.0, dot(N, H)), 58.0) * oceanMask * smoothstep(0.0, 0.25, rawNdl);
        litDay += vec3(1.0, 0.93, 0.78) * spec * 0.85;

        // Warm sunset scattering along terminator
        litDay += vec3(0.95, 0.36, 0.12) * twilight * 0.28;

        // Night side: crisp indigo moonlight so continents stay clear + glowing golden NASA Black Marble city lights
        vec3 darkSide = richDay * vec3(0.14, 0.20, 0.34) + nightCol * vec3(1.35, 1.02, 0.62) * (1.0 - dayFactor) * 1.65;
        vec3 surfaceCol = mix(darkSide, litDay, dayFactor);

        // Physical Climate Overlay Computation
        float lat = asin(clamp(vLocalPos.y, -1.0, 1.0)) * 57.29578;
        float lon = atan(vLocalPos.z, -vLocalPos.x) * 57.29578 - 180.0;
        if (lon < -180.0) lon += 360.0;
        float absLat = abs(lat);
        float isLand = 1.0 - oceanMask;
        float elev = brc.r * isLand;

        // Stackable Semi-Transparent Data Overlays on ONE Crisp 4K Satellite Base Map (100% C-infinity smooth!)
        if (uShowTemp > 0.01) {
          float latRad = lat * 0.0174533;
          float decRad = uDeclination * 0.0174533;
          // Smooth physical solar latitude gradient (zero discontinuity anywhere!)
          float cosSolar = max(0.0, cos(latRad - decRad * 0.85));
          float baseTemp = -20.0 + 50.0 * pow(cosSolar, 0.78);
          // Smooth continental seasonal thermal swing: ZERO at Equator, peaking in mid-high latitudes!
          float hemiSmooth = sin(clamp(latRad * 1.45, -1.5707, 1.5707));
          float landSeason = isLand * hemiSmooth * uSeasonFactor * 14.5;
          // Subtle diurnal land warming + topographic lapse rate
          float diurnal = isLand * rawNdl * 3.5;
          float temp = baseTemp + landSeason + diurnal - elev * 24.0;
          vec3 heat = tempColormap((temp + 22.0) / 60.0);
          surfaceCol = mix(surfaceCol, heat * (0.68 + 0.32 * dayFactor), 0.54 * uShowTemp);
        }
        if (uShowHumidity > 0.01) {
          // 100% smooth Gaussian humidity belts (zero hard latitude/longitude step jumps!)
          float itcz = uDeclination * 0.65;
          float hum = mix(0.68, 0.56, isLand);
          // Equatorial ITCZ humid belt
          hum += 0.34 * exp(-pow((lat - itcz) / 12.0, 2.0));
          // Subtropical High arid desert belts (~26°N/S, strongly arid over land!)
          hum -= (0.12 + 0.38 * isLand) * exp(-pow((absLat - 25.5) / 9.5, 2.0));
          // Mid-latitude westerlies storm-track moisture belt
          hum += 0.20 * exp(-pow((absLat - 52.0) / 13.5, 2.0));
          // Polar cold-air low moisture
          hum -= 0.16 * smoothstep(62.0, 86.0, absLat);
          // Smooth 2D Gaussian Asian Summer Monsoon moisture surge
          float monsoonPlume = exp(-pow((lon - 106.0) / 28.0, 2.0) - pow((lat - 25.0) / 14.0, 2.0));
          hum += 0.32 * max(0.0, uSeasonFactor) * monsoonPlume;
          vec3 hCol = humidityColormap(clamp(hum, 0.08, 0.98));
          surfaceCol = mix(surfaceCol, hCol * (0.72 + 0.28 * dayFactor), 0.52 * uShowHumidity);
        }
        if (uShowSolar > 0.01) {
          float insol = max(0.0, rawNdl);
          vec3 solCol = mix(vec3(0.05, 0.08, 0.22), vec3(1.0, 0.72, 0.12), pow(insol, 0.75));
          solCol += vec3(1.0, 0.95, 0.7) * pow(insol, 3.0) * 0.45;
          surfaceCol = mix(surfaceCol, solCol, 0.56 * uShowSolar);
        }

        // Atmospheric Fresnel Rayleigh Limb Scatter
        float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2);
        vec3 rimColor = mix(vec3(0.10, 0.28, 0.62), vec3(0.32, 0.76, 1.0), smoothstep(-0.2, 0.4, rawNdl));
        surfaceCol += rimColor * rim * 0.62;

        gl_FragColor = vec4(surfaceCol, 1.0);
      }
    `
  });
}

export function createAtmosphereHaloMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(1, 0.3, 0.5).normalize() }
    },
    vertexShader: `
      varying vec3 vNormalWorld;
      varying vec3 vPosWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosWorld = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vNormalWorld;
      varying vec3 vPosWorld;
      void main() {
        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(cameraPosition - vPosWorld);
        vec3 L = normalize(uSunDir);
        float intensity = pow(clamp(0.62 - dot(N, V), 0.0, 1.0), 3.2);
        float sunSide = smoothstep(-0.35, 0.45, dot(N, L));
        vec3 col = mix(vec3(0.10, 0.24, 0.58), vec3(0.26, 0.74, 1.0), sunSide);
        // Subtle sunset orange glow near terminator limb
        float term = exp(-pow((dot(N, L) + 0.05) / 0.22, 2.0));
        col += vec3(0.85, 0.38, 0.14) * term * 0.35;
        gl_FragColor = vec4(col, intensity * (0.45 + 0.75 * sunSide));
      }
    `,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false
  });
}

export function createCloudLayerMaterial(brc4kTex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCloudMap: { value: brc4kTex },
      uSunDir: { value: new THREE.Vector3(1, 0.3, 0.5).normalize() },
      uOpacity: { value: 0.56 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      void main() {
        vUv = uv;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uCloudMap;
      uniform vec3 uSunDir;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      void main() {
        // Blue channel of NASA earth_bump_roughness_clouds_4096.jpg holds crisp 4K cloud density
        float rawCloud = texture2D(uCloudMap, vUv).b;
        float alpha = smoothstep(0.16, 0.92, rawCloud) * uOpacity;
        if (alpha < 0.015) discard;
        float ndl = dot(normalize(vNormalWorld), normalize(uSunDir));
        float light = smoothstep(-0.15, 0.30, ndl);
        float sunset = exp(-pow((ndl + 0.02) / 0.16, 2.0));
        vec3 col = mix(vec3(0.10, 0.16, 0.28), vec3(0.84, 0.89, 0.96), light);
        col += vec3(0.88, 0.42, 0.18) * sunset * 0.28;
        gl_FragColor = vec4(col, alpha * (0.20 + 0.80 * light));
      }
    `,
    transparent: true,
    depthWrite: false
  });
}

/* =========================================================
   SEAMLESS OCEAN WAVE RIPPLE & CAUSTIC TEXTURE + GLSL FLOW-MAP SHADER
   Renders global ocean currents as animated water-surface ripples (distinct from wind particles!)
   ========================================================= */
let _oceanRippleTex = null;
export function getOceanRippleTexture() {
  if (_oceanRippleTex) return _oceanRippleTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  // Ultra-fine tileable high-frequency ocean micro-swell & delicate caustic shimmer
  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const w1 = Math.sin(u * 6.0 + Math.sin(v * 3.0) * 0.9);
      const w2 = Math.sin(u * 10.0 - v * 5.0 + Math.cos(u * 3.0 + v * 3.0) * 0.8);
      const w3 = Math.cos(u * 7.0 + v * 9.0 + Math.sin(u * 4.0 - v * 3.0));
      const w4 = Math.sin(u * 16.0 + v * 4.0) * 0.5 + Math.cos(u * 5.0 - v * 15.0) * 0.5;

      const swell = Math.pow(Math.max(0, (w1 * 0.4 + w2 * 0.35 + w3 * 0.25) * 0.5 + 0.5), 2.8);
      const caustic = Math.pow(1.0 - Math.abs(w1 * 0.5 + w3 * 0.5), 5.0);
      const glint = Math.pow(Math.max(0, w4 * 0.5 + 0.5), 3.6);

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, Math.round(swell * 255));
      img.data[idx + 1] = Math.min(255, Math.round(caustic * 255));
      img.data[idx + 2] = Math.min(255, Math.round(glint * 255));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  _oceanRippleTex = new THREE.CanvasTexture(canvas);
  _oceanRippleTex.wrapS = THREE.RepeatWrapping;
  _oceanRippleTex.wrapT = THREE.RepeatWrapping;
  _oceanRippleTex.minFilter = THREE.LinearMipmapLinearFilter;
  _oceanRippleTex.magFilter = THREE.LinearFilter;
  return _oceanRippleTex;
}

export function createOceanCurrentRippleMaterial({ flowMap, rippleMap, specMap, sunDir }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uFlowMap: { value: flowMap },
      uRippleMap: { value: rippleMap },
      uSpecMap: { value: specMap },
      uSunDir: { value: sunDir.clone().normalize() },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vPosWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosWorld = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uFlowMap;
      uniform sampler2D uRippleMap;
      uniform sampler2D uSpecMap;
      uniform vec3 uSunDir;
      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying vec3 vPosWorld;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      // Delicate hydrodynamic bow-wake V-ripple pointing strictly DOWNSTREAM inside a local rotated cell!
      // Zero Moiré artifacts because direction is sampled once per micro-cell!
      float directionalWakeLayer(vec2 uv, vec2 gridScale, float timeOffset) {
        vec2 gPos = uv * gridScale;
        vec2 cellId = floor(gPos);
        vec2 f = fract(gPos) - 0.5;

        // Sample current velocity & speed at cell center
        vec2 cellUv = (cellId + 0.5) / gridScale;
        vec4 fd = texture2D(uFlowMap, cellUv);
        vec2 vel = (fd.rg - 0.5) * 2.0;
        float spd = fd.a;
        float vLen = length(vel);
        if (vLen < 0.03 || spd < 0.06) return 0.0;

        vec2 dir = vel / vLen;
        vec2 perp = vec2(-dir.y, dir.x);

        // Local coordinates aligned strictly with flow direction (along = downstream, across = lateral)
        float along = dot(f, dir);
        float across = dot(f, perp);

        // Animate smooth downstream gliding wave front inside each cell
        float rnd = hash21(cellId);
        float phase = fract(uTime * (0.42 + spd * 0.78) + rnd + timeOffset);
        // Glides from upstream (-0.32) -> downstream (+0.32) with soft fade-in/out
        float headPos = mix(-0.32, 0.34, phase);
        float life = sin(phase * 3.14159265);

        // Ultra-fine hydrodynamic V-chevron wake: razor-delicate leading tip & slender swept-back ripple wings
        float distFromWake = abs((along - headPos) + abs(across) * 1.38);
        float wakeLine = exp(-pow(distFromWake / 0.042, 2.0));

        // Delicate secondary trailing ripple crest right behind the main V-wake
        float distTrailing = abs((along - (headPos - 0.13)) + abs(across) * 1.24);
        float trailLine = exp(-pow(distTrailing / 0.038, 2.0)) * 0.48;

        // Taper smoothly across lateral width & keep inside circular cell mask so zero grid seams appear
        float widthFade = exp(-pow(across / 0.24, 2.0));
        float cellMask = smoothstep(0.48, 0.22, length(f));

        return (wakeLine + trailLine) * widthFade * cellMask * life * smoothstep(0.05, 0.45, spd);
      }

      void main() {
        // Strictly mask to real ocean basins via 2K earth_specular.jpg
        float oceanMask = smoothstep(0.28, 0.55, texture2D(uSpecMap, vUv).r);
        if (oceanMask < 0.02) discard;

        vec4 flowData = texture2D(uFlowMap, vUv);
        vec2 vel = (flowData.rg - 0.5) * 2.0;
        float warmth = flowData.b;
        float speed = flowData.a;

        // 1. Ultra-fine dual-phase advected micro-ripple water grain (delicate 76x38 tiling!)
        float cycle = uTime * 0.26;
        float phase0 = fract(cycle);
        float phase1 = fract(cycle + 0.5);
        float blend = abs(1.0 - 2.0 * phase0);

        vec2 fineTile = vUv * vec2(76.0, 38.0);
        vec2 flowOffset = vec2(-vel.x, vel.y) * 1.15;
        vec3 rip0 = texture2D(uRippleMap, fineTile + flowOffset * phase0).rgb;
        vec3 rip1 = texture2D(uRippleMap, fineTile + flowOffset * phase1).rgb;
        vec3 rip = mix(rip0, rip1, blend);

        // 2. Three ultra-fine staggered layers of delicate hydrodynamic V-wake water ripples!
        float latCos = max(0.32, sin(vUv.y * 3.14159265));
        vec2 g1 = vec2(260.0 * latCos, 130.0);
        vec2 g2 = vec2(200.0 * latCos, 100.0);
        float wake1 = directionalWakeLayer(vUv, g1, 0.0);
        float wake2 = directionalWakeLayer(vUv + vec2(0.5) / g1, g1, 0.5);
        float wake3 = directionalWakeLayer(vUv + vec2(0.31, 0.73) / g2, g2, 0.25);
        float wakes = clamp(wake1 * 0.85 + wake2 * 0.85 + wake3 * 0.60, 0.0, 1.25);

        // Delicate water texture shimmer underneath
        float microWater = rip.r * 0.35 + rip.g * 0.45 + rip.b * 0.25;

        // Rich Ocean Current Thermal Palette (Ice-Sapphire Cold <-> Sea Teal <-> Coral-Amber Warm!)
        vec3 coldDeep = vec3(0.03, 0.36, 0.86);
        vec3 coldHighlight = vec3(0.45, 0.94, 1.00);
        vec3 midTeal = vec3(0.06, 0.66, 0.78);
        vec3 warmDeep = vec3(0.86, 0.24, 0.08);
        vec3 warmHighlight = vec3(1.00, 0.82, 0.38);

        vec3 baseTint = warmth < 0.5
          ? mix(coldDeep, midTeal, warmth * 2.0)
          : mix(midTeal, warmDeep, (warmth - 0.5) * 2.0);
        vec3 wakeTint = warmth < 0.5
          ? mix(coldHighlight, vec3(0.62, 0.96, 0.98), warmth * 2.0)
          : mix(vec3(0.98, 0.88, 0.54), warmHighlight, (warmth - 0.5) * 2.0);

        // Day/night shading with crisp visibility over dark oceans
        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(cameraPosition - vPosWorld);
        float ndl = dot(N, normalize(uSunDir));
        float light = 0.58 + 0.48 * smoothstep(-0.25, 0.4, ndl);
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.8);

        // Compose: airy translucent thermal tint + ultra-fine water shimmer + silk-fine V-wake crests
        vec3 col = mix(baseTint, wakeTint, clamp(microWater * 0.42 + wakes * 0.82, 0.0, 1.0)) * light;
        col += vec3(0.95, 0.98, 1.0) * pow(clamp(wakes, 0.0, 1.0), 2.2) * 0.28;

        float streamStrength = smoothstep(0.06, 0.78, speed);
        float alpha = oceanMask * (0.07 + streamStrength * 0.19 + microWater * streamStrength * 0.14 + wakes * 0.52 + fresnel * 0.05);

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.84));
      }
    `,
    transparent: true,
    depthWrite: false
  });
}
