import * as THREE from 'three';
import { getCloudPuffTexture } from '../shaders/visualUtils.js';

/* =========================================================
   SHARED DIORAMA HELPERS (STRATA, FOREST, VOLUMETRIC CLOUDS, SKY)
   ========================================================= */
export function buildCutawaySkirt(group, width, depth, segX, segZ, heightFn, baseY = -2.4, customStrataCols = null) {
  const strataMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.04,
    side: THREE.DoubleSide
  });

  const strataCols = customStrataCols || [
    [0.36, 0.28, 0.20],
    [0.44, 0.35, 0.25],
    [0.24, 0.26, 0.32],
    [0.13, 0.16, 0.22]
  ];

  const makeWall = (ptsTop) => {
    const n = ptsTop.length;
    const positions = [];
    const colors = [];
    const indices = [];

    for (let i = 0; i < n; i++) {
      const p = ptsTop[i];
      const levels = [p.y, p.y - 0.35, THREE.MathUtils.lerp(p.y, baseY, 0.55), baseY];
      for (let k = 0; k < 4; k++) {
        positions.push(p.x, Math.max(baseY, levels[k]), p.z);
        colors.push(strataCols[k][0], strataCols[k][1], strataCols[k][2]);
      }
      if (i < n - 1) {
        for (let k = 0; k < 3; k++) {
          const a = i * 4 + k;
          const b = a + 1;
          const c = (i + 1) * 4 + k;
          const d = c + 1;
          indices.push(a, b, c, b, d, c);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, strataMat));
  };

  const front = [], back = [], left = [], right = [];
  for (let i = 0; i <= segX; i++) {
    const x = -width / 2 + (i / segX) * width;
    front.push(new THREE.Vector3(x, heightFn(x, depth / 2), depth / 2));
    back.push(new THREE.Vector3(x, heightFn(x, -depth / 2), -depth / 2));
  }
  for (let j = 0; j <= segZ; j++) {
    const z = -depth / 2 + (j / segZ) * depth;
    left.push(new THREE.Vector3(-width / 2, heightFn(-width / 2, z), z));
    right.push(new THREE.Vector3(width / 2, heightFn(width / 2, z), z));
  }
  makeWall(front);
  makeWall(back);
  makeWall(left);
  makeWall(right);

  const basePlate = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({ color: 0x0b101d, roughness: 0.95 })
  );
  basePlate.rotation.x = Math.PI / 2;
  basePlate.position.y = baseY;
  group.add(basePlate);
}

export function buildInstancedForest(group, locations, hueBase = 0.36) {
  if (!locations.length) return;
  const trunkGeo = new THREE.CylinderGeometry(0.025, 0.04, 0.22, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 });
  const crownGeo = new THREE.ConeGeometry(0.14, 0.44, 7);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, locations.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, locations.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  locations.forEach((loc, i) => {
    const s = loc.scale ?? 1.0;
    dummy.position.set(loc.x, loc.y + 0.1 * s, loc.z);
    dummy.scale.set(s, s, s);
    dummy.rotation.y = (i * 1.618) % (Math.PI * 2);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(loc.x, loc.y + 0.34 * s, loc.z);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
    color.setHSL((loc.hue ?? hueBase) + (Math.random() - 0.5) * 0.05, 0.48, 0.22 + Math.random() * 0.12);
    crowns.setColorAt(i, color);
  });

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  group.add(trunks, crowns);
}

export function buildVolumetricClouds(group, specs) {
  const cloudGroup = new THREE.Group();
  const tex = getCloudPuffTexture();
  for (const s of specs) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        color: s.color ?? 0xf1f5f9,
        transparent: true,
        opacity: s.opacity ?? 0.68,
        depthWrite: false
      })
    );
    sp.position.set(s.x, s.y, s.z);
    sp.scale.set(s.sx ?? 1.6, s.sy ?? 1.15, 1);
    cloudGroup.add(sp);
  }
  group.add(cloudGroup);
  return cloudGroup;
}

export function addStudioLighting(group, gridY = -3.15) {
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 bottom = vec3(0.03, 0.05, 0.10);
        vec3 horizon = vec3(0.08, 0.16, 0.28);
        vec3 zenith = vec3(0.02, 0.04, 0.10);
        vec3 col = h < 0.5 ? mix(bottom, horizon, smoothstep(0.25, 0.52, h)) : mix(horizon, zenith, smoothstep(0.50, 0.92, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(75, 32, 24), skyMat));

  group.add(new THREE.HemisphereLight(0xa5d8ff, 0x1e293b, 1.05));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.35);
  sun.position.set(14, 20, 12);
  group.add(sun);
  const rim = new THREE.DirectionalLight(0x38bdf8, 0.8);
  rim.position.set(-14, 8, -10);
  group.add(rim);

  const grid = new THREE.GridHelper(34, 34, 0x1e3a5f, 0x0d1526);
  grid.position.y = gridY;
  group.add(grid);
  return sun;
}
