import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  detectLocalLocation,
  fetchAllStationsLive,
  fetchActiveTropicalCyclones,
  fetchPointClimate,
  degToCompass
} from './climateData.js';
import { GlobalGlobeScene } from './scenes/globalGlobeScene.js';
import { PhenomenonScene } from './scenes/phenomenonScene.js';
import { CURRICULUM_TREE, PHENOMENON_CATALOG, PHENOMENON_META } from './scenes/phenomenonCatalog.js';
import { CONSTELLATIONS } from './scenes/starCatalog.js';
import { LAYER_TERM_GLOSSARY } from './scenes/globalLayerAnnotations.js';

const STORY_EXPLANATIONS = {
  all: {
    title: '光 → 风 → 海洋 全要素耦合系统',
    desc: '实时太阳直射点与昼夜晨昏线（光/热）驱动全球行星风带、西风带与季风（风），盛行风进一步推动表层洋流（海洋）；同时按真实世界实况渲染各地降雨、降雪、雷暴、雾霾与活跃台风。'
  },
  light: {
    title: '主线 1：光与热（太阳辐射 · 黄赤交角 · 温度）',
    desc: '地球自转轴倾角 23.44° 导致太阳直射点在南北回归线间周期移动。低纬太阳高度角大、辐射强；高纬斜射明显。陆地比热容小于海洋，夏季陆地升温快形成热低压，冬季降温快形成冷高压。'
  },
  wind: {
    title: '主线 2：风与大气环流（三圈环流 · 西风带 · 季风）',
    desc: '赤道受热上升形成赤道低压(ITCZ)，30°附近下沉形成副热带高压，其间吹东北/东南信风；30°–60°受科氏力偏转形成盛行西风带与罗斯贝波动；海陆热力差异驱动东亚季风。'
  },
  ocean: {
    title: '主线 3：海洋与洋流（风海流 · 暖流增温增湿 · 寒流降温减湿）',
    desc: '信风与盛行西风持续吹拂表层海水形成全球大洋环流：黑潮、墨西哥湾暖流与北大西洋暖流向高纬输送巨量热量与水汽；秘鲁寒流、加利福尼亚寒流与西风漂流则带来降温减湿与上升流渔场。'
  }
};

// Mobile & Portrait Viewport Helpers
function isMobileLayout() {
  return window.innerWidth <= 860;
}

function getPortraitScale() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  return aspect < 0.95 ? THREE.MathUtils.clamp(0.95 / Math.max(0.45, aspect), 1.0, 1.94) : 1.0;
}

function getResponsiveGlobeDist(base = 15.8) {
  return base * getPortraitScale();
}

function applyPhenomenonCamera(cam) {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const scale = aspect < 0.95 ? THREE.MathUtils.clamp(0.86 / Math.max(0.45, aspect), 1.0, 1.62) : 1.0;
  const tx = cam.target[0], ty = cam.target[1], tz = cam.target[2];
  const dx = cam.pos[0] - tx, dy = cam.pos[1] - ty, dz = cam.pos[2] - tz;
  camera.position.set(tx + dx * scale, ty + dy * scale, tz + dz * scale);
  controls.target.set(tx, ty, tz);
}

// High-Detail Renderer + ACES Filmic Tone Mapping + Selective Bloom (Adaptive DPR for Mobile GPU!)
const container = document.getElementById('canvas-container');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileLayout() ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.domElement.style.touchAction = 'none';
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040710);

const initAspect = window.innerWidth / Math.max(1, window.innerHeight);
const camera = new THREE.PerspectiveCamera(initAspect < 0.85 ? 50 : 42, initAspect, 0.1, 360);
camera.position.set(-8.5, 6.2, 12.2).multiplyScalar(getPortraitScale());

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.rotateSpeed = isMobileLayout() ? 0.85 : 1.0;
controls.minDistance = isMobileLayout() ? 7.6 : 6.2;
controls.maxDistance = isMobileLayout() ? 92 : 64;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.24, 0.35, 0.88);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

let appMode = 'global';
let isRunning = true;
let activeMobileSheet = null; // null | 'controls' | 'telemetry'
let tapToastTimer = null;
let stationsData = [];
let activeCyclones = [];
let searchQuery = '';
// Start with the active scene's domain ('ocean' for Tide) cleanly expanded so all 4 domain headers are visible at once!
const expandedStages = new Set(['ocean']);
const expandedModules = new Set([
  'atmos_thermal',
  'atmos_global',
  'weather_front',
  'weather_typhoon',
  'ocean_water',
  'ocean_circ',
  'land_geo',
  'land_zone'
]);

const globeScene = new GlobalGlobeScene(scene, camera);
let phenomScene = null;

// Live Local Clock Updater (runs every second!)
function formatSeasonLabel(m) {
  return m >= 5 && m <= 7 ? '夏至季' : m >= 8 && m <= 10 ? '秋分季' : m >= 11 || m <= 1 ? '冬至季' : '春分季';
}

function updateRealTimeUI(syncSliders = false) {
  const now = new Date();
  const pad = (n) => String(Math.floor(n)).padStart(2, '0');
  const localStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const utcStr = `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())} UTC`;
  document.getElementById('live-clock-bar').textContent = `🕒 本地 ${localStr} · ${utcStr}`;

  if (syncSliders) {
    const m = now.getMonth() + 1;
    const utcH = +(now.getUTCHours() + now.getUTCMinutes() / 60).toFixed(1);
    document.getElementById('ctrl-month').value = m;
    document.getElementById('val-month').textContent = `${m}月 · ${formatSeasonLabel(m)}`;
    document.getElementById('ctrl-utc').value = Math.round(utcH * 2) / 2;
    document.getElementById('val-utc').textContent = utcStr;
  }
}
updateRealTimeUI(true);
setInterval(() => updateRealTimeUI(false), 15000);

// Mobile Slide-Up Bottom Sheet Controller & Tap Toast
function openMobileSheet(which) {
  activeMobileSheet = which;
  const ctrl = document.getElementById('control-panel');
  const tele = document.getElementById('telemetry-panel');
  const btnCtrl = document.getElementById('btn-mobile-controls');
  const btnTele = document.getElementById('btn-mobile-telemetry');
  const botBar = document.getElementById('bottom-bar');

  ctrl.classList.toggle('mobile-open', which === 'controls');
  tele.classList.toggle('mobile-open', which === 'telemetry');
  if (btnCtrl) btnCtrl.classList.toggle('active', which === 'controls');
  if (btnTele) btnTele.classList.toggle('active', which === 'telemetry');
  if (botBar) botBar.classList.toggle('sheet-active', which !== null);
  if (which !== null) hideMobileToast();
}

function syncMobileDockLabels() {
  const lblCtrl = document.getElementById('lbl-mobile-controls');
  const lblTele = document.getElementById('lbl-mobile-telemetry');
  const icoQuick = document.getElementById('ico-mobile-quick');
  const lblQuick = document.getElementById('lbl-mobile-quick');
  const btnQuick = document.getElementById('btn-mobile-quick');
  const teleTitle = document.getElementById('mobile-telemetry-title');
  if (!lblCtrl) return;

  if (appMode === 'global') {
    lblCtrl.textContent = '图层与控制';
    lblTele.textContent = '实况与原理';
    icoQuick.textContent = '🏷️';
    lblQuick.textContent = layerLabelsEnabled ? '名词:开' : '名词:关';
    btnQuick.classList.toggle('active', layerLabelsEnabled);
    if (teleTitle) teleTitle.textContent = '📊 实况气象与原理';
  } else {
    lblCtrl.textContent = '23场景/参数';
    lblTele.textContent = '原理与数据';
    icoQuick.textContent = '🎯';
    lblQuick.textContent = '居中视角';
    btnQuick.classList.remove('active');
    if (teleTitle) teleTitle.textContent = '📖 地理气候多级讲解';
  }
}

function hideMobileToast() {
  const toast = document.getElementById('mobile-tap-toast');
  if (toast) toast.classList.add('hidden');
  if (tapToastTimer) {
    clearTimeout(tapToastTimer);
    tapToastTimer = null;
  }
}

function showMobileTapToast(text) {
  if (!isMobileLayout() || activeMobileSheet !== null) return;
  const toast = document.getElementById('mobile-tap-toast');
  if (!toast) return;
  toast.innerHTML = `<span>${text}</span><span style="color:#38bdf8;font-weight:600;flex-shrink:0">详情 ▸</span>`;
  toast.classList.remove('hidden');
  if (tapToastTimer) clearTimeout(tapToastTimer);
  tapToastTimer = setTimeout(hideMobileToast, 5500);
}

// Raycaster for globe click sampling
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = { x: 0, y: 0 };

renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', async (e) => {
  if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 8) return;

  // Tapping the 3D canvas while a mobile sheet is open dismisses the sheet smoothly!
  if (isMobileLayout() && activeMobileSheet !== null) {
    openMobileSheet(null);
    return;
  }

  if (appMode !== 'global') return;

  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const hit = globeScene.handleClick(raycaster);
  if (!hit) return;

  if (hit.type === 'station') {
    updateStationHUD(hit.station);
    document.getElementById('select-station').value = hit.station.id;
    showMobileTapToast(`${hit.station.name} · ${hit.station.weather?.icon ?? ''} ${hit.station.temp}°C ${hit.station.weather?.label ?? ''}`);
  } else if (hit.type === 'point') {
    document.getElementById('hud-title').textContent = '正在实时采样该坐标...';
    document.getElementById('hud-subtitle').textContent = `${hit.lat.toFixed(2)}°, ${hit.lon.toFixed(2)}°`;
    showMobileTapToast(`⏳ 正在采样 ${Math.abs(hit.lat).toFixed(1)}°${hit.lat >= 0 ? 'N' : 'S'}, ${Math.abs(hit.lon).toFixed(1)}°${hit.lon >= 0 ? 'E' : 'W'}...`);
    const ptData = await fetchPointClimate(hit.lat, hit.lon);
    const ptObj = {
      name: '地球实时采样点',
      en: `${Math.abs(hit.lat).toFixed(1)}°${hit.lat >= 0 ? 'N' : 'S'}, ${Math.abs(hit.lon).toFixed(1)}°${hit.lon >= 0 ? 'E' : 'W'}`,
      ...ptData
    };
    updateStationHUD(ptObj);
    showMobileTapToast(`📍 ${ptObj.en} · ${ptObj.weather?.icon ?? ''} ${ptObj.temp}°C ${ptObj.weather?.label ?? ''}`);
  }
});

function setMetrics(pairs) {
  pairs.forEach(([label, val], idx) => {
    document.getElementById(`lbl-m${idx + 1}`).textContent = label;
    document.getElementById(`val-m${idx + 1}`).textContent = val;
  });
}

function updateStationHUD(s) {
  const wIcon = s.weather?.icon ?? '';
  const wLabel = s.weather?.label ?? '';
  document.getElementById('hud-title').textContent = s.en ? `${s.name} (${s.en})` : s.name;
  document.getElementById('hud-subtitle').textContent = `${s.lat.toFixed(2)}°, ${s.lon.toFixed(2)}° · 海拔 ${s.elev}m · ${s.live ? '🟢 实时气象' : '🟡 物理估算'}`;
  setMetrics([
    ['实况天气 / 气温', `${wIcon} ${wLabel} ${s.temp}°C`],
    ['相对湿度 / 云量', `${s.humidity}% · 云${s.cloud ?? 0}%`],
    ['海平面气压', `${s.pressure} hPa`],
    ['风向 / 风速', `${degToCompass(s.windDir)} ${s.windSpeed} m/s`],
    ['降水 / 短波辐射', `${s.precip ?? 0}mm · ${s.radiation}W/m²`],
    ['气候带 / 风带', `${s.zone} · ${s.belt}`]
  ]);
}

function updateLiveWeatherSummary() {
  const box = document.getElementById('live-weather-summary');
  const activeRain = stationsData.filter((s) => s.weather?.type === 'rain').map((s) => s.name.replace('📍 本地 · ', ''));
  const activeSnow = stationsData.filter((s) => s.weather?.type === 'snow').map((s) => s.name.replace('📍 本地 · ', ''));
  const activeStorm = stationsData.filter((s) => s.weather?.type === 'storm').map((s) => s.name.replace('📍 本地 · ', ''));
  const activeFog = stationsData.filter((s) => s.weather?.type === 'fog').map((s) => s.name.replace('📍 本地 · ', ''));

  const lines = [];
  if (activeCyclones.length > 0) {
    lines.push(`🌀 <strong>活跃气旋：</strong>${activeCyclones.map((c) => c.name).join('、')}`);
  } else {
    lines.push(`🌀 <strong>热带气旋实况：</strong>当前全球监测无活跃台风（已自动隐藏）`);
  }
  if (activeStorm.length) lines.push(`⛈️ <strong>雷暴：</strong>${activeStorm.slice(0, 4).join('、')}`);
  if (activeRain.length) lines.push(`🌧️ <strong>降雨：</strong>${activeRain.slice(0, 5).join('、')}`);
  if (activeSnow.length) lines.push(`❄️ <strong>降雪：</strong>${activeSnow.slice(0, 5).join('、')}`);
  if (activeFog.length) lines.push(`🌫️ <strong>大雾：</strong>${activeFog.slice(0, 4).join('、')}`);
  if (!activeStorm.length && !activeRain.length && !activeSnow.length && !activeFog.length) {
    lines.push(`☀️ <strong>全球监测站点：</strong>目前以晴朗及多云天气为主`);
  }
  box.innerHTML = lines.join('<br/>');
}

/* =========================================================
   3-LEVEL STRUCTURED CURRICULUM TREE (学段 → 模块 → 23专题)
   ========================================================= */
function renderCurriculumTree() {
  const wrap = document.getElementById('phenom-tree');
  const q = searchQuery.trim().toLowerCase();
  const curId = phenomScene?.currentId ?? 'tide';
  let visibleCount = 0;

  const html = CURRICULUM_TREE.map((stage) => {
    const stageModulesHtml = stage.modules
      .map((mod) => {
        const matchedItems = mod.items
          .map((id) => PHENOMENON_META[id])
          .filter((item) => {
            if (!item) return false;
            if (!q) return true;
            return (
              item.shortTitle.toLowerCase().includes(q) ||
              item.title.toLowerCase().includes(q) ||
              item.tiers.core.toLowerCase().includes(q) ||
              item.tiers.cases.toLowerCase().includes(q)
            );
          });
        if (!matchedItems.length) return '';
        visibleCount += matchedItems.length;

        const isModOpen = !!q || expandedModules.has(mod.id);
        const itemsHtml = isModOpen
          ? `<div class="tree-module-items">${matchedItems
              .map(
                (item) => `<button class="phenom-item ${item.id === curId ? 'active' : ''}" data-phenom="${item.id}">
                  <span class="phenom-item-left"><span>${item.icon}</span><span class="phenom-item-title">${item.shortTitle}</span></span>
                </button>`
              )
              .join('')}</div>`
          : '';

        return `<div class="tree-module">
          <button class="tree-module-header" data-toggle-mod="${mod.id}">
            <span>${isModOpen ? '▾' : '▸'} ${mod.label}</span>
            <span>(${matchedItems.length})</span>
          </button>
          ${itemsHtml}
        </div>`;
      })
      .join('');

    if (!stageModulesHtml) return '';
    const isStageOpen = !!q || expandedStages.has(stage.id);
    return `<div class="tree-stage">
      <button class="tree-stage-header" data-toggle-stage="${stage.id}">
        <span>${stage.label}</span>
        <span>${isStageOpen ? '▾' : '▸'}</span>
      </button>
      ${isStageOpen ? `<div class="tree-stage-body">${stageModulesHtml}</div>` : ''}
    </div>`;
  }).join('');

  wrap.innerHTML = html || `<p class="mini-note">未找到匹配「${searchQuery}」的 3D 场景。</p>`;
  document.getElementById('phenom-count-badge').textContent = visibleCount === PHENOMENON_CATALOG.length ? `${visibleCount} 专题` : `${visibleCount}/${PHENOMENON_CATALOG.length}`;
  const toggleAllBtn = document.getElementById('btn-toggle-all-tree');
  if (toggleAllBtn) {
    toggleAllBtn.textContent = expandedStages.size >= CURRICULUM_TREE.length ? '收起全部' : '展开全部';
  }

  wrap.querySelectorAll('[data-toggle-stage]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.toggleStage;
      if (expandedStages.has(id)) expandedStages.delete(id);
      else expandedStages.add(id);
      renderCurriculumTree();
    });
  });

  wrap.querySelectorAll('[data-toggle-mod]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.toggleMod;
      if (expandedModules.has(id)) expandedModules.delete(id);
      else expandedModules.add(id);
      renderCurriculumTree();
    });
  });

  wrap.querySelectorAll('[data-phenom]').forEach((b) => {
    b.addEventListener('click', () => selectPhenomenon(b.dataset.phenom));
  });
}

function renderMultiTierExplanation(meta) {
  const box = document.getElementById('phenom-tiers-box');
  const t = meta.tiers;
  box.innerHTML = `
    <details class="tier-card tier-1" open>
      <summary>📌 一级 · 核心结论（本质概括）</summary>
      <div class="tier-body">${t.core}</div>
    </details>
    <details class="tier-card tier-2" open>
      <summary>⚙️ 二级 · 动力学机制与因果链</summary>
      <div class="tier-body">
        <ul class="tier-steps">${t.mechanism.map((step) => `<li>${step}</li>`).join('')}</ul>
      </div>
    </details>
    <details class="tier-card tier-3">
      <summary>🌍 三级 · 典型案例与拓展辨析</summary>
      <div class="tier-body">${t.cases}</div>
    </details>`;
}

function selectPhenomenon(id) {
  if (!phenomScene) phenomScene = new PhenomenonScene(scene, camera);
  phenomScene.loadScenario(id);
  applyPhenomenonCamera(phenomScene.getRecommendedCamera());
  renderCurriculumTree();
  renderDynamicSubControls(id);
  updatePhenomenonHUD();
  if (isMobileLayout()) openMobileSheet(null);
}

function renderDynamicSubControls(id) {
  const box = document.getElementById('phenom-dynamic-controls');
  const p = phenomScene.params;

  if (id === 'tide') {
    box.innerHTML = `
      <div class="control-section"><label class="section-label">潮汐 3D 观察视角</label>
        <div class="btn-grid">
          <button class="chip-btn ${p.tideView === 'bay' ? 'active' : ''}" data-p="tideView" data-v="bay">🏖️ 局部海湾</button>
          <button class="chip-btn ${p.tideView === 'celestial' ? 'active' : ''}" data-p="tideView" data-v="celestial">🌍 地月日引力</button>
        </div>
      </div>
      <div class="control-section"><label class="section-label">月相与潮型</label>
        <div class="btn-grid">
          <button class="chip-btn ${p.lunarAngle === 0 ? 'active' : ''}" data-p="lunarAngle" data-v="0" data-num="1">🌑 朔 (大潮)</button>
          <button class="chip-btn ${p.lunarAngle === 90 ? 'active' : ''}" data-p="lunarAngle" data-v="90" data-num="1">🌓 上弦 (小潮)</button>
          <button class="chip-btn ${p.lunarAngle === 180 ? 'active' : ''}" data-p="lunarAngle" data-v="180" data-num="1">🌕 望 (大潮)</button>
          <button class="chip-btn ${p.lunarAngle === 270 ? 'active' : ''}" data-p="lunarAngle" data-v="270" data-num="1">🌗 下弦 (小潮)</button>
        </div>
      </div>
      <div class="control-section">
        <div class="label-row"><label class="section-label">地球自转时刻</label><span class="val-badge" id="val-tide-hour">12:00</span></div>
        <input type="range" id="ctrl-tide-hour" min="0" max="24" step="0.1" value="${p.tideHour}" />
        <label class="toggle-item" style="margin-top:6px"><input type="checkbox" id="chk-tide-auto" ${p.tideAuto ? 'checked' : ''} /><span>自动旋转演示涨落潮</span></label>
      </div>
      <div class="control-section"><label class="section-label">24小时实时潮位曲线</label><canvas id="tide-chart" width="250" height="76"></canvas></div>`;
    box.querySelector('#ctrl-tide-hour').addEventListener('input', (e) => {
      phenomScene.setParams({ tideHour: Number(e.target.value), tideAuto: false });
      box.querySelector('#chk-tide-auto').checked = false;
      updatePhenomenonHUD();
    });
    box.querySelector('#chk-tide-auto').addEventListener('change', (e) => phenomScene.setParams({ tideAuto: e.target.checked }));
  } else if (id === 'orographic') {
    box.innerHTML = `
      <div class="control-section"><div class="label-row"><label class="section-label">山脉海拔高度</label><span class="val-badge" id="val-oro-h">${p.oroHeight} m</span></div>
        <input type="range" id="ctrl-oro-h" min="1200" max="4200" step="200" value="${p.oroHeight}" /></div>
      <div class="control-section"><div class="label-row"><label class="section-label">海洋水汽含量</label><span class="val-badge" id="val-oro-m">${p.oroMoisture}%</span></div>
        <input type="range" id="ctrl-oro-m" min="20" max="100" step="5" value="${p.oroMoisture}" /></div>`;
    box.querySelector('#ctrl-oro-h').addEventListener('input', (e) => { const v = Number(e.target.value); box.querySelector('#val-oro-h').textContent = `${v} m`; phenomScene.setParams({ oroHeight: v }); updatePhenomenonHUD(); });
    box.querySelector('#ctrl-oro-m').addEventListener('input', (e) => { const v = Number(e.target.value); box.querySelector('#val-oro-m').textContent = `${v}%`; phenomScene.setParams({ oroMoisture: v }); updatePhenomenonHUD(); });
  } else if (id === 'monsoon') {
    box.innerHTML = `<div class="control-section"><label class="section-label">东亚季风季节切换</label><div class="btn-grid">
      <button class="chip-btn ${p.monsoonSeason === 'summer' ? 'active' : ''}" data-p="monsoonSeason" data-v="summer">☀️ 夏季风 (7月)</button>
      <button class="chip-btn ${p.monsoonSeason === 'winter' ? 'active' : ''}" data-p="monsoonSeason" data-v="winter">❄️ 冬季风 (1月)</button></div></div>`;
  } else if (id === 'westerlies') {
    box.innerHTML = `<div class="control-section"><label class="section-label">南北半球西风带对比</label><div class="btn-grid two-col">
      <button class="chip-btn ${p.westHemi === 'north' ? 'active' : ''}" data-p="westHemi" data-v="north">🌍 北半球西风带 (西欧温带海洋气候)</button>
      <button class="chip-btn ${p.westHemi === 'south' ? 'active' : ''}" data-p="westHemi" data-v="south">🌊 南半球“咆哮西风带” (40°–60°S)</button></div></div>`;
  } else if (id === 'subtropical_high') {
    box.innerHTML = `<div class="control-section"><label class="section-label">西太平洋副高季节北跳位置</label><div class="btn-grid two-col">
      <button class="chip-btn ${p.subHighPos === 'may' ? 'active' : ''}" data-p="subHighPos" data-v="may">🌧️ 5月 · 华南前汛期 (脊线18°N)</button>
      <button class="chip-btn ${p.subHighPos === 'june' ? 'active' : ''}" data-p="subHighPos" data-v="june">☔ 6月 · 江淮梅雨带 (脊线22°N)</button>
      <button class="chip-btn ${p.subHighPos === 'july' ? 'active' : ''}" data-p="subHighPos" data-v="july">🔥 7–8月 · 华北雨季与长江伏旱</button></div></div>`;
  } else if (id === 'water_cycle') {
    box.innerHTML = `<div class="control-section"><label class="section-label">流域下垫面状态对比</label><div class="btn-grid two-col">
      <button class="chip-btn ${!p.waterUrban ? 'active' : ''}" data-p="waterUrban" data-v="false" data-bool="1">🌲 自然植被流域 (下渗充沛)</button>
      <button class="chip-btn ${p.waterUrban ? 'active' : ''}" data-p="waterUrban" data-v="true" data-bool="1">🏙️ 城市硬化地面 (内涝/下渗锐减)</button></div></div>`;
  } else if (id === 'valley_breeze') {
    box.innerHTML = `<div class="control-section"><label class="section-label">山谷风昼夜切换</label><div class="btn-grid">
      <button class="chip-btn ${p.valleyTime === 'day' ? 'active' : ''}" data-p="valleyTime" data-v="day">☀️ 白天 · 谷风</button>
      <button class="chip-btn ${p.valleyTime === 'night' ? 'active' : ''}" data-p="valleyTime" data-v="night">🌙 夜晚 · 山风/逆温</button></div></div>`;
  } else if (id === 'greenhouse') {
    box.innerHTML = `<div class="control-section"><div class="label-row"><label class="section-label">大气 CO₂ 浓度</label><span class="val-badge" id="val-co2">${p.co2Ppm} ppm</span></div>
      <input type="range" id="ctrl-co2" min="280" max="800" step="20" value="${p.co2Ppm}" /></div>`;
    box.querySelector('#ctrl-co2').addEventListener('input', (e) => { const v = Number(e.target.value); box.querySelector('#val-co2').textContent = `${v} ppm`; phenomScene.setParams({ co2Ppm: v }); updatePhenomenonHUD(); });
  } else if (id === 'plate_tectonics') {
    box.innerHTML = `<div class="control-section"><label class="section-label">板块边界类型</label><div class="btn-grid two-col">
      <button class="chip-btn ${p.plateMode === 'subduction' ? 'active' : ''}" data-p="plateMode" data-v="subduction">🌋 消亡边界 (俯冲海沟/火山弧)</button>
      <button class="chip-btn ${p.plateMode === 'divergent' ? 'active' : ''}" data-p="plateMode" data-v="divergent">🌊 生长边界 (大洋中脊/海底扩张)</button></div></div>`;
  } else if (id === 'river_meander') {
    box.innerHTML = `<div class="control-section"><div class="label-row"><label class="section-label">曲流演化阶段</label><span class="val-badge" id="val-meander">${p.meanderStage}%</span></div>
      <input type="range" id="ctrl-meander" min="0" max="100" step="5" value="${p.meanderStage}" /></div>`;
    box.querySelector('#ctrl-meander').addEventListener('input', (e) => { const v = Number(e.target.value); box.querySelector('#val-meander').textContent = `${v}%`; phenomScene.setParams({ meanderStage: v }); updatePhenomenonHUD(); });
  } else if (id === 'vertical_zonation') {
    box.innerHTML = `<div class="control-section"><div class="label-row"><label class="section-label">山体所在纬度</label><span class="val-badge" id="val-zlat">${p.zonationLat}°N</span></div>
      <input type="range" id="ctrl-zlat" min="0" max="60" step="2" value="${p.zonationLat}" /></div>`;
    box.querySelector('#ctrl-zlat').addEventListener('input', (e) => { const v = Number(e.target.value); box.querySelector('#val-zlat').textContent = `${v}°N`; phenomScene.setParams({ zonationLat: v }); updatePhenomenonHUD(); });
  } else if (id === 'geostrophic') {
    box.innerHTML = `<div class="control-section"><label class="section-label">半球与边界层摩擦</label><div class="btn-grid">
      <button class="chip-btn ${p.geoHemisphere === 1 ? 'active' : ''}" data-p="geoHemisphere" data-v="1" data-num="1">北半球 (右偏)</button>
      <button class="chip-btn ${p.geoHemisphere === -1 ? 'active' : ''}" data-p="geoHemisphere" data-v="-1" data-num="1">南半球 (左偏)</button></div>
      <label class="toggle-item" style="margin-top:8px"><input type="checkbox" id="chk-geo-fric" ${p.geoFriction ? 'checked' : ''} /><span>开启近地面摩擦力 (斜穿等压线)</span></label></div>`;
    box.querySelector('#chk-geo-fric').addEventListener('change', (e) => { phenomScene.setParams({ geoFriction: e.target.checked }); updatePhenomenonHUD(); });
  } else if (id === 'front') {
    box.innerHTML = `<div class="control-section"><label class="section-label">锋面系统切换</label><div class="btn-grid">
      <button class="chip-btn ${p.frontType === 'cold' ? 'active' : ''}" data-p="frontType" data-v="cold">❄️ 冷锋 (积雨云/雷暴)</button>
      <button class="chip-btn ${p.frontType === 'warm' ? 'active' : ''}" data-p="frontType" data-v="warm">☀️ 暖锋 (连续性降水)</button></div></div>`;
  } else if (id === 'typhoon_3d') {
    box.innerHTML = `<div class="control-section"><div class="label-row"><label class="section-label">洋面海表温度 (SST)</label><span class="val-badge" id="val-sst">${p.typhoonSst}°C</span></div>
      <input type="range" id="ctrl-sst" min="25" max="31" step="1" value="${p.typhoonSst}" /></div>`;
    box.querySelector('#ctrl-sst').addEventListener('input', (e) => { const v = Number(e.target.value); box.querySelector('#val-sst').textContent = `${v}°C`; phenomScene.setParams({ typhoonSst: v }); updatePhenomenonHUD(); });
  } else if (id === 'inversion_smog') {
    box.innerHTML = `<div class="control-section"><label class="section-label">大气层结状态切换</label><div class="btn-grid two-col">
      <button class="chip-btn ${p.invMode === 'inversion' ? 'active' : ''}" data-p="invMode" data-v="inversion">🌫️ 逆温层结 (雾霾封锁滞留)</button>
      <button class="chip-btn ${p.invMode === 'normal' ? 'active' : ''}" data-p="invMode" data-v="normal">🌤️ 正常递减层结 (烟羽对流扩散)</button></div></div>`;
  } else if (id === 'occluded_cyclone') {
    box.innerHTML = `<div class="control-section"><label class="section-label">挪威学派温带气旋生命史</label><div class="btn-grid two-col">
      <button class="chip-btn ${p.cycloneStage === 'wave' ? 'active' : ''}" data-p="cycloneStage" data-v="wave">1. 极锋波动初生期</button>
      <button class="chip-btn ${p.cycloneStage === 'mature' ? 'active' : ''}" data-p="cycloneStage" data-v="mature">2. 成熟期 (暖扇区发展)</button>
      <button class="chip-btn ${p.cycloneStage === 'occluded' ? 'active' : ''}" data-p="cycloneStage" data-v="occluded">3. 锢囚锋形成期 (暖空气抬离)</button></div></div>`;
  } else if (id === 'enso') {
    box.innerHTML = `<div class="control-section"><label class="section-label">ENSO 太平洋状态</label><div class="btn-grid two-col">
      <button class="chip-btn ${p.ensoState === 'normal' ? 'active' : ''}" data-p="ensoState" data-v="normal">🟢 正常年 (沃克环流)</button>
      <button class="chip-btn ${p.ensoState === 'elnino' ? 'active' : ''}" data-p="ensoState" data-v="elnino">🔴 厄尔尼诺 (暖水东移)</button>
      <button class="chip-btn ${p.ensoState === 'lanina' ? 'active' : ''}" data-p="ensoState" data-v="lanina">🔵 拉尼娜 (强冷水上涌)</button></div></div>`;
  } else if (id === 'thermohaline') {
    box.innerHTML = `<div class="control-section"><label class="section-label">AMOC 大西洋翻转状态</label><div class="btn-grid two-col">
      <button class="chip-btn ${p.amocState === 'normal' ? 'active' : ''}" data-p="amocState" data-v="normal">🌊 正常强盛 (高盐冷水深沉)</button>
      <button class="chip-btn ${p.amocState === 'weak' ? 'active' : ''}" data-p="amocState" data-v="weak">🧊 全球变暖融冰 (淡水抑制下沉)</button></div></div>`;
  } else if (id === 'ekman_upwelling') {
    box.innerHTML = `<div class="control-section"><label class="section-label">半球地转偏向切换</label><div class="btn-grid">
      <button class="chip-btn ${p.ekmanHemi === 1 ? 'active' : ''}" data-p="ekmanHemi" data-v="1" data-num="1">北半球 (右偏90°离岸)</button>
      <button class="chip-btn ${p.ekmanHemi === -1 ? 'active' : ''}" data-p="ekmanHemi" data-v="-1" data-num="1">南半球 (左偏90°向岸)</button></div></div>`;
  } else if (id === 'glacier_landform') {
    box.innerHTML = `<div class="control-section"><label class="section-label">气候时期演化切换</label><div class="btn-grid">
      <button class="chip-btn ${p.glacierEra === 'glacial' ? 'active' : ''}" data-p="glacierEra" data-v="glacial">❄️ 冰期 (冰川推进)</button>
      <button class="chip-btn ${p.glacierEra === 'interglacial' ? 'active' : ''}" data-p="glacierEra" data-v="interglacial">💧 间冰期 (U型谷/湖)</button></div></div>`;
  } else {
    box.innerHTML = `<div class="control-section"><p class="mini-note">拖拽 3D 视角可 360° 观察受力矢量与立体结构，右侧面板可按一/二/三级展开深度讲解。</p></div>`;
  }

  box.querySelectorAll('[data-p]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.p;
      let val = btn.dataset.v;
      if (btn.dataset.num) val = Number(val);
      else if (btn.dataset.bool) val = val === 'true';
      phenomScene.setParams({ [key]: val });
      if (key === 'tideView') {
        applyPhenomenonCamera(phenomScene.getRecommendedCamera());
      }
      renderDynamicSubControls(id);
      updatePhenomenonHUD();
    });
  });
}

let lastRenderedTierId = null;

function updatePhenomenonHUD() {
  if (!phenomScene) return;
  const id = phenomScene.currentId;
  const p = phenomScene.params;
  const meta = PHENOMENON_META[id];
  document.getElementById('hud-title').textContent = meta.title;
  document.getElementById('hud-subtitle').textContent = meta.level;

  if (lastRenderedTierId !== id) {
    renderMultiTierExplanation(meta);
    lastRenderedTierId = id;
  }

  if (id === 'tide') {
    const h = phenomScene.computeTideHeight(p.tideHour, p.lunarAngle);
    const tideType = p.lunarAngle === 0 || p.lunarAngle === 180 ? '大潮 (Spring Tide)' : '小潮 (Neap Tide)';
    const state = h > 2.2 ? '满潮 (高潮)' : h < 1.0 ? '干潮 (低潮)' : '涨/落潮过渡';
    const hr = Math.floor(p.tideHour), mn = Math.floor((p.tideHour - hr) * 60);
    const timeStr = `${String(hr).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
    setMetrics([['当前潮位高度', `${h.toFixed(2)} m`], ['潮汐阶段', state], ['月相潮型', tideType], ['地球自转时刻', timeStr], ['力学机制', '月球引力 + 离心惯性'], ['潮汐周期', '半日潮 (~12h25m)']]);
    const hBadge = document.getElementById('val-tide-hour');
    const hSlider = document.getElementById('ctrl-tide-hour');
    if (hBadge) hBadge.textContent = timeStr;
    if (hSlider) hSlider.value = p.tideHour;
    drawTideChart();
  } else if (id === 'ns_typhoon') {
    setMetrics([['北半球旋转', '逆时针螺旋辐合'], ['南半球旋转', '顺时针螺旋辐合'], ['赤道 ±5° 区域', '无台风带 (f ≈ 0)'], ['核心物理公式', 'f = 2Ω sinφ'], ['北半球盛行季', '7–10 月 (西北太/大西洋)'], ['南半球盛行季', '12–3 月 (南太/南印度洋)']]);
  } else if (id === 'westerlies') {
    const s = p.westHemi === 'south';
    setMetrics([['纬度范围', s ? '40°–60°S 咆哮西风' : '30°–60°N 盛行西风'], ['近地面风向', s ? '强西北风' : '西南风'], ['高空急流', '~10km 极锋急流 (30-80m/s)'], ['下垫面特征', s ? '几乎全为开阔洋面' : '海洋与大陆相间'], ['洋流响应', s ? '南极西风漂流' : '北大西洋/北太平洋暖流'], ['典型气候', s ? '终年狂风巨浪' : '大陆西岸温带海洋气候']]);
  } else if (id === 'subtropical_high') {
    const map = {
      may: ['5月 · 华南前汛期', '15°–20°N', '华南暴雨', '副高刚北抬进入南海'],
      june: ['6月 · 江淮梅雨期', '20°–25°N', '江淮准静止锋阴雨', '副高外围暖湿气流持久输送'],
      july: ['7–8月 · 华北汛期', '25°–30°N', '华北东北暴雨', '长江中下游受副高控制伏旱']
    };
    const [stage, latR, rain, note] = map[p.subHighPos];
    setMetrics([['季节阶段', stage], ['副高脊线纬度', latR], ['主雨带位置', rain], ['副高中心气流', '动力下沉绝热增温'], ['中心天气特征', '晴热少雨 / 回归线沙漠'], ['区域气候效应', note]]);
  } else if (id === 'orographic') {
    setMetrics([['山脉海拔', `${p.oroHeight} m`], ['海洋水汽', `${p.oroMoisture} %`], ['迎风坡降温', '-0.6 °C / 100m'], ['背风坡焚风', '+1.0 °C / 100m'], ['山顶估算降温', `-${((p.oroHeight / 100) * 0.65).toFixed(1)} °C`], ['背风坡地貌', '雨影区 · 干热少雨']]);
  } else if (id === 'thermal') {
    setMetrics([['受热区近地面', '低压 (L) · 上升'], ['受热区高空', '高压 (H) · 等压面上凸'], ['冷却区近地面', '高压 (H) · 下沉'], ['冷却区高空', '低压 (L) · 等压面下凹'], ['近地面风向', '冷区 → 热区'], ['典型实例', '海陆风 / 城市热岛']]);
  } else if (id === 'monsoon') {
    const s = p.monsoonSeason === 'summer';
    setMetrics([['当前季节', s ? '夏季 (7月)' : '冬季 (1月)'], ['大陆气压', s ? '亚洲热低压 (L)' : '西伯利亚高压 (H)'], ['太平洋气压', s ? '夏威夷高压 (H)' : '阿留申低压 (L)'], ['主导风向', s ? '东南 / 西南季风' : '西北 / 东北季风'], ['气团性质', s ? '温暖湿润' : '寒冷干燥'], ['降水特征', s ? '锋面雨带丰沛降雨' : '晴冷少雨/寒潮']]);
  } else if (id === 'water_cycle') {
    const u = p.waterUrban;
    setMetrics([['下垫面类型', u ? '城市硬化不透水面' : '森林草地透水流域'], ['下渗比例', u ? '骤降至 ~15%' : '充沛 (~50%)'], ['地表径流', u ? '暴增 · 洪峰提前' : '平缓入海'], ['地下径流', u ? '补给不足 · 水位降' : '稳定涵养水源'], ['核心驱动力', '太阳辐射 + 重力'], ['改善措施', u ? '海绵城市/透水铺装' : '保护流域生态植被']]);
  } else if (id === 'valley_breeze') {
    const d = p.valleyTime === 'day';
    setMetrics([['当前时段', d ? '白天 (太阳照射)' : '夜晚 (辐射冷却)'], ['坡面气流', d ? '谷风 (沿坡爬升)' : '山风 (冷空气下泄)'], ['谷底垂直运动', d ? '下沉补充' : '暖空气被抬升'], ['天气现象', d ? '山顶易生积云' : '谷底冷湖逆温/夜雨'], ['污染物扩散', d ? '扩散条件良好' : '极易滞留谷底'], ['典型实例', '巴山夜雨 / 盆地浓雾']]);
  } else if (id === 'greenhouse') {
    const n = (p.co2Ppm - 280) / 520;
    setMetrics([['CO₂ 浓度', `${p.co2Ppm} ppm`], ['相对工业前升温', `+${(n * 3.8).toFixed(1)} °C`], ['太阳辐射类型', '短波辐射 (0.4-0.76μm)'], ['地面/大气辐射', '长波红外辐射'], ['保温核心环节', '大气逆辐射返还地表'], ['辐射强迫', `+${(n * 5.6).toFixed(1)} W/m²`]]);
  } else if (id === 'plate_tectonics') {
    const s = p.plateMode === 'subduction';
    setMetrics([['边界性质', s ? '消亡边界 (汇聚俯冲)' : '生长边界 (张裂扩张)'], ['宏观地貌', s ? '深海海沟 + 火山岛弧' : '大洋中脊 + 中央裂谷'], ['岩石年龄规律', s ? '海沟处洋壳最古老' : '中脊最新向两侧变老'], ['岩浆活动', s ? '俯冲脱水局部熔融' : '地幔柱上涌玄武岩浆'], ['地震特征', s ? '浅源至深源强震带' : '浅源张裂地震'], ['世界实例', s ? '马里亚纳海沟 / 安第斯' : '大西洋中脊 / 冰岛']]);
  } else if (id === 'river_meander') {
    const st = p.meanderStage;
    setMetrics([['演化阶段', st > 78 ? '裁弯取直 · 牛轭湖' : st > 35 ? '蛇曲剧烈发育期' : '顺直河道初期'], ['凹岸作用', '流速快 · 侧蚀后退'], ['凸岸作用', '流速缓 · 泥沙堆积'], ['弯道环流', '表层向凹岸 · 底层向凸岸'], ['人类利用', '凹岸建深水港 / 凸岸耕作'], ['典型分布', '内蒙古草原 / 长江荆江']]);
  } else if (id === 'karst') {
    setMetrics([['岩石基础', '可溶性石灰岩 (CaCO₃)'], ['化学反应', '溶蚀 ⇌ 碳酸钙淀积'], ['地表喀斯特', '峰丛 · 峰林 · 孤峰 · 天坑'], ['地下喀斯特', '溶洞 · 地下暗河'], ['淀积景观', '石钟乳 · 石笋 · 石柱'], ['典型分布', '桂林山水 / 云贵高原']]);
  } else if (id === 'vertical_zonation') {
    const snow = Math.max(1800, Math.round(5600 - p.zonationLat * 58));
    setMetrics([['山体纬度', `${p.zonationLat}°N`], ['估算雪线海拔', `~${snow} m`], ['自然带谱数量', p.zonationLat < 15 ? '极其丰富 (6-7带)' : p.zonationLat < 40 ? '丰富 (4-5带)' : '较简 (2-3带)'], ['主导分异因素', '海拔导致水热组合变化'], ['迎风坡雪线', '降水多 · 雪线偏低'], ['典型山脉', '喜马拉雅 / 乞力马扎罗']]);
  } else if (id === 'geostrophic') {
    const h = p.geoHemisphere === 1 ? '北半球 (右偏)' : '南半球 (左偏)';
    setMetrics([['所属半球', h], ['所在高度层', p.geoFriction ? '近地面边界层' : '高空自由大气'], ['风与等压线夹角', p.geoFriction ? '斜穿约 30°' : '0° (平行等压线)'], ['力学平衡', p.geoFriction ? 'PGF + 科氏 + 摩擦' : 'PGF = 科里奥利力'], ['科氏参数', 'f = 2Ω sinφ'], ['长波机制', '西风急流 · 罗斯贝波']]);
  } else if (id === 'front') {
    const c = p.frontType === 'cold';
    setMetrics([['锋面类型', c ? '冷锋 (Cold Front)' : '暖锋 (Warm Front)'], ['锋面坡度', c ? '较陡 (~1:50)' : '平缓 (~1:150)'], ['主导云系', c ? '积雨云砧 (Cb)' : '雨层云 / 高层云'], ['降水特征', c ? '锋后窄带暴雨雷暴' : '锋前宽带连续雨'], ['过境后变化', c ? '气温骤降 · 气压升' : '气温升高 · 气压降'], ['典型天气', c ? '寒潮 / 夏季强对流' : '春季连绵细雨']]);
  } else if (id === 'typhoon_3d') {
    const wind = Math.round(28 + (p.typhoonSst - 25) * 6.5);
    const pres = Math.round(990 - (p.typhoonSst - 25) * 12);
    setMetrics([['洋面海温 (SST)', `${p.typhoonSst} °C`], ['中心最低气压', `${pres} hPa`], ['眼墙最大风速', `${wind} m/s`], ['底层旋转方向', '北半球逆时针辐合'], ['高空流出方向', '顺时针反气旋辐散'], ['热力核心', '暖心下沉晴空台风眼']]);
  } else if (id === 'inversion_smog') {
    const inv = p.invMode === 'inversion';
    setMetrics([['层结类型', inv ? '逆温层结 (dT/dz > 0)' : '正常递减 (-0.65°C/100m)'], ['大气稳定度', inv ? '强稳定 (抑制对流)' : '不稳定 (对流活跃)'], ['烟羽形态', inv ? '熏烟/扇形水平滞留' : '波浪/锥形向上扩散'], ['城市 AQI 风险', inv ? '重度雾霾污染预警' : '空气扩散条件优良'], ['主要成因', inv ? '夜间晴空辐射冷却/下沉' : '日间地表加热对流'], ['消散条件', '日出升温或冷空气过境']]);
  } else if (id === 'occluded_cyclone') {
    const map = { wave: ['波动初生期', '极锋扰动', '极广', '锋面小雨'], mature: ['成熟发展期', '斜压能量释放', '宽阔明显', '冷锋暴雨+暖锋连阴雨'], occluded: ['锢囚鼎盛期', '暖空气完全抬离', '已被挤压消失', '大范围云雨后转弱'] };
    const [st, dyn, sec, rain] = map[p.cycloneStage];
    setMetrics([['生命史阶段', st], ['动力机制', dyn], ['暖扇区范围', sec], ['锋面降水', rain], ['旋转方向', '北半球逆时针气旋'], ['理论模型', '挪威学派锋面气旋']]);
  } else if (id === 'enso') {
    const map = { normal: ['正常年', '强东南信风', '西深东浅', '正常顺时针', '冷水上涌·丰产', '西太湿润 / 东太干燥'], elnino: ['厄尔尼诺', '信风减弱反转', '温跃层变平', '减弱甚至反转', '上升流受阻受损', '东太暴雨 / 西太干旱'], lanina: ['拉尼娜', '信风异常增强', '西深东极浅', '显著增强', '强冷水上涌', '西太洪涝 / 东太偏冷'] };
    const [a, b, c, d, e, f] = map[p.ensoState];
    setMetrics([['ENSO 状态', a], ['赤道信风', b], ['太平洋温跃层', c], ['沃克环流', d], ['秘鲁渔场', e], ['全球气候影响', f]]);
  } else if (id === 'thermohaline') {
    const w = p.amocState === 'weak';
    setMetrics([['AMOC 状态', w ? '融冰致环流减弱' : '正常强盛翻转'], ['表层输热流', w ? '北上减弱' : '墨西哥湾/北大西洋暖流'], ['深层水形成', w ? '淡水盖层抑制下沉' : '格陵兰海冷盐下沉'], ['深层水体', 'NADW (2000-4000m)'], ['驱动力', '温度 + 盐度密度差'], ['气候效应', w ? '欧洲降温 · 雨带南移' : '维系西欧温暖气候']]);
  } else if (id === 'ekman_upwelling') {
    const n = p.ekmanHemi === 1;
    setMetrics([['所在半球', n ? '北半球 (右偏)' : '南半球 (左偏)'], ['表层流偏角', n ? '风向右偏 45°' : '风向左偏 45°'], ['净埃克曼输运', n ? '右偏 90° (离岸)' : '左偏 90° (向岸)'], ['沿岸垂直运动', n ? '深层冷水上涌 (Upwelling)' : '表层暖水下沉 (Downwelling)'], ['生态渔业效应', n ? '营养盐丰沛 · 形成渔场' : '表层贫营养盐'], ['理论基础', '风应力与科氏力湍流平衡']]);
  } else if (id === 'glacier_landform') {
    const g = p.glacierEra === 'glacial';
    setMetrics([['地质气候期', g ? '第四纪冰期 (冰川推进)' : '间冰期 (冰川消融退缩)'], ['侵蚀地貌组合', '角峰 · 刃脊 · 冰斗'], ['冰川谷形态', '宽坦 U 型槽谷'], ['堆积地貌', '弧形终碛垄 (分选差)'], ['融水湖泊', g ? '冰川覆盖中' : '冰斗湖 + 冰碛堰塞湖'], ['典型分布', '阿尔卑斯 / 挪威峡湾 / 青藏']]);
  }
}

function drawTideChart() {
  const canvas = document.getElementById('tide-chart');
  if (!canvas || !phenomScene) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0.02)');

  ctx.beginPath();
  for (let x = 0; x <= w; x += 4) {
    const hr = (x / w) * 24;
    const th = phenomScene.computeTideHeight(hr, phenomScene.params.lunarAngle);
    const y = h - 8 - (th / 3.25) * (h - 16);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  const cx = (phenomScene.params.tideHour / 24) * w;
  const curH = phenomScene.computeTideHeight(phenomScene.params.tideHour, phenomScene.params.lunarAngle);
  const cy = h - 8 - (curH / 3.25) * (h - 16);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

async function loadLiveClimateData() {
  const badge = document.getElementById('api-status');
  badge.textContent = '⏳ 定位并同步实况...';

  // Detect local location + query live tropical cyclones in parallel
  const [localStation, cyclones] = await Promise.all([detectLocalLocation(), fetchActiveTropicalCyclones()]);
  activeCyclones = cyclones;
  globeScene.setActiveCyclones(activeCyclones);

  const typLabel = document.getElementById('lbl-typhoon-status');
  if (activeCyclones.length > 0) {
    typLabel.textContent = `实时活跃热带气旋 (${activeCyclones.length}个 · 真实比例)`;
  } else {
    typLabel.textContent = `模拟真实比例台风 (当前实况无活跃台风)`;
  }

  stationsData = await fetchAllStationsLive(localStation);
  globeScene.setStations(stationsData);

  const liveCount = stationsData.filter((s) => s.live).length;
  badge.textContent = liveCount > 0 ? `🟢 已同步本地及 ${liveCount} 站实况` : '🟡 离线物理模型';

  const select = document.getElementById('select-station');
  select.innerHTML = stationsData
    .map((s) => `<option value="${s.id}">${s.name} · ${s.weather?.icon ?? ''} ${s.temp}°C (${s.weather?.label ?? ''})</option>`)
    .join('');

  updateLiveWeatherSummary();

  if (stationsData.length > 0 && appMode === 'global') {
    // Focus directly on user's LOCAL location!
    updateStationHUD(stationsData[0]);
    globeScene.focusOnLatLon(stationsData[0].lat, stationsData[0].lon, getResponsiveGlobeDist(15.8));
  }
}

// Mode Switching
document.querySelectorAll('.mode-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    appMode = btn.dataset.appMode;

    if (appMode === 'global') {
      document.getElementById('controls-global').classList.remove('hidden');
      document.getElementById('controls-phenomenon').classList.add('hidden');
      document.getElementById('global-live-box').classList.remove('hidden');
      document.getElementById('phenom-tiers-box').classList.add('hidden');
      document.getElementById('legend-strip').classList.remove('hidden');
      document.querySelector('.hint-sep').classList.remove('hidden');
      document.getElementById('panel-title').textContent = '全球实况控制台';
      globeScene.group.visible = true;
      if (phenomScene) phenomScene.group.visible = false;
      controls.minDistance = isMobileLayout() ? 7.6 : 6.2;
      controls.maxDistance = isMobileLayout() ? 92 : 64;
      if (stationsData.length) {
        updateStationHUD(stationsData[0]);
        globeScene.focusOnLatLon(stationsData[0].lat, stationsData[0].lon, getResponsiveGlobeDist(15.8));
      }
      controls.target.set(0, 0, 0);
    } else {
      document.getElementById('controls-global').classList.add('hidden');
      document.getElementById('controls-phenomenon').classList.remove('hidden');
      document.getElementById('global-live-box').classList.add('hidden');
      document.getElementById('phenom-tiers-box').classList.remove('hidden');
      document.getElementById('legend-strip').classList.add('hidden');
      document.querySelector('.hint-sep').classList.add('hidden');
      document.getElementById('panel-title').textContent = '地理气候 3D 实验室 (23)';
      globeScene.group.visible = false;
      if (!phenomScene) phenomScene = new PhenomenonScene(scene, camera);
      phenomScene.group.visible = true;
      controls.minDistance = 4.5;
      controls.maxDistance = isMobileLayout() ? 58 : 36;
      applyPhenomenonCamera(phenomScene.getRecommendedCamera());
      lastRenderedTierId = null;
      renderCurriculumTree();
      renderDynamicSubControls(phenomScene.currentId);
      updatePhenomenonHUD();
    }
    hideMobileToast();
    if (isMobileLayout()) openMobileSheet(null);
    syncMobileDockLabels();
  });
});

document.getElementById('phenom-search').addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderCurriculumTree();
});

document.getElementById('btn-toggle-all-tree').addEventListener('click', () => {
  if (expandedStages.size >= CURRICULUM_TREE.length) {
    expandedStages.clear();
  } else {
    for (const st of CURRICULUM_TREE) {
      expandedStages.add(st.id);
      for (const m of st.modules) expandedModules.add(m.id);
    }
  }
  renderCurriculumTree();
});

// Sync Real-Time Clock button
document.getElementById('btn-sync-now').addEventListener('click', () => {
  globeScene.syncRealTimeClock();
  updateRealTimeUI(true);
});

const LAYER_STORAGE_KEY = 'geosphere3d_layers_v1';

const DEFAULT_LAYER_STATE = {
  showTemp: false,
  showHumidity: false,
  showSolar: false,
  showIsobars: false,
  showPressure: false,
  showWindLow: true,
  showWindHigh: false,
  showWindVert: false,
  showCells: false,
  showOcean: true,
  showClouds: true,
  showStations: false,
  showWeatherFX: true,
  showAtmos: true,
  showLayerLabels: true,
  showDemoTyphoon: false,
  showStars: true,
  showConstellations: false,
  showConstellationArt: false,
  showAsterisms: false,
  showEcliptic: false
};

const LAYER_CHECKBOX_MAP = [
  ['chk-temp', 'showTemp'],
  ['chk-humidity', 'showHumidity'],
  ['chk-solar', 'showSolar'],
  ['chk-isobars', 'showIsobars'],
  ['chk-pressure', 'showPressure'],
  ['chk-wind-low', 'showWindLow'],
  ['chk-wind-high', 'showWindHigh'],
  ['chk-wind-vert', 'showWindVert'],
  ['chk-cells', 'showCells'],
  ['chk-ocean', 'showOcean'],
  ['chk-clouds', 'showClouds'],
  ['chk-stations', 'showStations'],
  ['chk-weather-fx', 'showWeatherFX'],
  ['chk-atmos', 'showAtmos'],
  ['chk-typhoon-demo', 'showDemoTyphoon'],
  ['chk-stars', 'showStars'],
  ['chk-constellations', 'showConstellations'],
  ['chk-constellation-art', 'showConstellationArt'],
  ['chk-asterisms', 'showAsterisms'],
  ['chk-ecliptic', 'showEcliptic']
];

let layerLabelsEnabled = true;
let prevBothWindsChecked = false;

function updateActiveLayerGlossary(stateObj) {
  const box = document.getElementById('active-terms-box');
  if (!box) return;
  const activeKeys = Object.keys(LAYER_TERM_GLOSSARY).filter((k) => stateObj[k]);
  if (!activeKeys.length) {
    box.innerHTML = `<div class="active-terms-title">🏷️ 当前未勾选图层</div>`;
    return;
  }
  box.innerHTML =
    `<div class="active-terms-title">🏷️ 已选图层 · 地球 3D 地理名词对应 (${activeKeys.length})</div>` +
    activeKeys
      .map((k) => {
        const g = LAYER_TERM_GLOSSARY[k];
        return `<div class="term-row" style="border-left-color:${g.color}"><strong>${g.name}</strong>${g.terms}</div>`;
      })
      .join('');
}

function updateLabelToggleBtn() {
  const btn = document.getElementById('btn-toggle-labels');
  if (btn) {
    btn.classList.toggle('active', layerLabelsEnabled);
    btn.textContent = layerLabelsEnabled ? '🏷️ 名词' : '🏷️ 已隐';
  }
  syncMobileDockLabels();
}

function saveLayersToCache(stateObj) {
  try {
    localStorage.setItem(LAYER_STORAGE_KEY, JSON.stringify(stateObj));
  } catch {
    // Ignore storage quota/private mode errors
  }
}

function loadLayersFromCache() {
  try {
    const raw = localStorage.getItem(LAYER_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LAYER_STATE };
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_LAYER_STATE, ...parsed };
    if (merged.showWindLow && merged.showWindHigh && parsed.showWindVert === undefined) {
      merged.showWindVert = true;
    }
    return merged;
  } catch {
    return { ...DEFAULT_LAYER_STATE };
  }
}

function updateLayerGroupBadges() {
  document.querySelectorAll('.layer-group').forEach((grp) => {
    const boxes = grp.querySelectorAll('input[type="checkbox"]');
    const checked = Array.from(boxes).filter((b) => b.checked).length;
    const badge = grp.querySelector('.grp-count');
    if (badge) badge.textContent = `${checked}/${boxes.length}`;
  });
}

function applyLayerPreset(preset, persist = true) {
  if ('showLayerLabels' in preset) {
    layerLabelsEnabled = !!preset.showLayerLabels;
    updateLabelToggleBtn();
  }
  globeScene.setParams(preset);
  for (const [elId, key] of LAYER_CHECKBOX_MAP) {
    if (key in preset) document.getElementById(elId).checked = !!preset[key];
  }
  prevBothWindsChecked = document.getElementById('chk-wind-low').checked && document.getElementById('chk-wind-high').checked;
  updateLayerGroupBadges();
  updateActiveLayerGlossary({ ...globeScene.state });
  if (persist) syncAllCheckboxesToGlobe();
}

function syncAllCheckboxesToGlobe() {
  const next = { showLayerLabels: layerLabelsEnabled };
  for (const [elId, key] of LAYER_CHECKBOX_MAP) {
    next[key] = document.getElementById(elId).checked;
  }
  globeScene.setParams(next);
  saveLayersToCache(next);
  updateLayerGroupBadges();
  updateActiveLayerGlossary(next);
}

// Global Storyline Pills (Light -> Wind -> Ocean quick presets on the SAME 4K Satellite Base Map!)
document.querySelectorAll('.story-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.story-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const story = btn.dataset.story;
    document.getElementById('principle-title').textContent = STORY_EXPLANATIONS[story].title;
    document.getElementById('principle-desc').textContent = STORY_EXPLANATIONS[story].desc;

    if (story === 'light') {
      applyLayerPreset({ showTemp: true, showHumidity: false, showSolar: false, showIsobars: false, showWindLow: false, showWindHigh: false, showWindVert: false, showOcean: false, showPressure: false, showCells: false, showClouds: false });
    } else if (story === 'wind') {
      applyLayerPreset({ showTemp: false, showHumidity: false, showSolar: false, showIsobars: true, showWindLow: true, showWindHigh: true, showWindVert: true, showOcean: false, showPressure: true, showCells: true, showClouds: false });
    } else if (story === 'ocean') {
      applyLayerPreset({ showTemp: false, showHumidity: false, showSolar: false, showIsobars: false, showWindLow: false, showWindHigh: false, showWindVert: false, showOcean: true, showPressure: false, showCells: false, showClouds: false });
    } else {
      applyLayerPreset({ showTemp: false, showHumidity: false, showSolar: false, showIsobars: false, showWindLow: true, showWindHigh: false, showWindVert: false, showOcean: true, showPressure: false, showCells: false, showClouds: true });
    }
  });
});

for (const [elId] of LAYER_CHECKBOX_MAP) {
  document.getElementById(elId).addEventListener('change', () => {
    // Auto-connect Low + High winds with 3D Vertical Rising/Sinking Circulation when both are toggled on!
    if (elId === 'chk-wind-low' || elId === 'chk-wind-high') {
      const nowBoth = document.getElementById('chk-wind-low').checked && document.getElementById('chk-wind-high').checked;
      if (!prevBothWindsChecked && nowBoth) {
        document.getElementById('chk-wind-vert').checked = true;
      } else if (prevBothWindsChecked && !nowBoth) {
        document.getElementById('chk-wind-vert').checked = false;
      }
      prevBothWindsChecked = nowBoth;
    }
    syncAllCheckboxesToGlobe();
  });
}

document.getElementById('btn-toggle-labels').addEventListener('click', () => {
  layerLabelsEnabled = !layerLabelsEnabled;
  updateLabelToggleBtn();
  syncAllCheckboxesToGlobe();
});

document.getElementById('btn-reset-layers').addEventListener('click', () => {
  applyLayerPreset(DEFAULT_LAYER_STATE, true);
});

// Restore user's previously checked layers from localStorage immediately on page load!
applyLayerPreset(loadLayersFromCache(), false);

// Populate Constellation Finder Dropdown (25 Famous Constellations)
const constSelect = document.getElementById('select-constellation');
constSelect.innerHTML =
  `<option value="">🔭 快速寻找并转向知名星座 (25个)...</option>` +
  CONSTELLATIONS.map((c) => `<option value="${c.id}">✨ ${c.name} (${c.en} · ${c.group})</option>`).join('');

constSelect.addEventListener('change', (e) => {
  const cid = e.target.value;
  if (!cid) return;
  // Auto-enable constellation lines, mythological artwork, and bright star labels!
  document.getElementById('chk-stars').checked = true;
  document.getElementById('chk-constellations').checked = true;
  document.getElementById('chk-constellation-art').checked = true;
  document.getElementById('chk-asterisms').checked = true;
  syncAllCheckboxesToGlobe();
  globeScene.focusOnConstellation(cid);
  controls.target.set(0, 0, 0);
  if (isMobileLayout()) openMobileSheet(null);
});

document.getElementById('ctrl-month').addEventListener('input', (e) => {
  const m = Number(e.target.value);
  document.getElementById('val-month').textContent = `${m}月 · ${formatSeasonLabel(m)}`;
  globeScene.setParams({ month: m });
});
document.getElementById('ctrl-utc').addEventListener('input', (e) => {
  const h = Number(e.target.value);
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  document.getElementById('val-utc').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} UTC`;
  globeScene.setParams({ utcHour: h });
});

document.getElementById('select-station').addEventListener('change', (e) => {
  const s = stationsData.find((st) => st.id === e.target.value);
  if (s) {
    updateStationHUD(s);
    globeScene.focusOnLatLon(s.lat, s.lon, getResponsiveGlobeDist(15.8));
    if (isMobileLayout()) openMobileSheet(null);
  }
});
document.getElementById('btn-refresh-live').addEventListener('click', loadLiveClimateData);

// Mobile Bottom Dock & Sheet Event Listeners
document.getElementById('btn-mobile-controls')?.addEventListener('click', () => {
  openMobileSheet(activeMobileSheet === 'controls' ? null : 'controls');
});
document.getElementById('btn-mobile-telemetry')?.addEventListener('click', () => {
  openMobileSheet(activeMobileSheet === 'telemetry' ? null : 'telemetry');
});
document.getElementById('btn-mobile-quick')?.addEventListener('click', () => {
  if (appMode === 'global') {
    layerLabelsEnabled = !layerLabelsEnabled;
    updateLabelToggleBtn();
    syncAllCheckboxesToGlobe();
  } else if (phenomScene) {
    applyPhenomenonCamera(phenomScene.getRecommendedCamera());
  }
});
document.querySelectorAll('[data-close-sheets]').forEach((el) => {
  el.addEventListener('click', () => openMobileSheet(null));
});
document.getElementById('mobile-tap-toast')?.addEventListener('click', () => {
  openMobileSheet('telemetry');
});
syncMobileDockLabels();

// Cinema Mode & Utility Controls
let cinemaMode = false;
document.getElementById('btn-cinema').addEventListener('click', (e) => {
  cinemaMode = !cinemaMode;
  e.currentTarget.classList.toggle('active', cinemaMode);
  document.getElementById('control-panel').classList.toggle('cinema-hidden', cinemaMode);
  document.getElementById('telemetry-panel').classList.toggle('cinema-hidden', cinemaMode);
});
document.getElementById('btn-play-pause').addEventListener('click', (e) => {
  isRunning = !isRunning;
  e.currentTarget.textContent = isRunning ? '⏸ 运行中' : '▶ 已暂停';
});
document.getElementById('btn-reset-cam').addEventListener('click', () => {
  if (appMode === 'global') {
    if (stationsData.length) globeScene.focusOnLatLon(stationsData[0].lat, stationsData[0].lon, getResponsiveGlobeDist(15.8));
    else camera.position.set(-8.5, 6.2, 12.2).multiplyScalar(getPortraitScale());
    controls.target.set(0, 0, 0);
  } else if (phenomScene) {
    applyPhenomenonCamera(phenomScene.getRecommendedCamera());
  }
});
document.getElementById('btn-toggle-panel').addEventListener('click', () => {
  const p = document.getElementById('control-panel');
  p.classList.toggle('collapsed');
  document.getElementById('btn-toggle-panel').textContent = p.classList.contains('collapsed') ? '▶' : '◀';
});

function handleViewportResize() {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  const aspect = w / h;
  camera.fov = aspect < 0.85 ? 50 : 42;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileLayout() ? 1.5 : 2));
  renderer.setSize(w, h);
  composer.setSize(w, h);
  controls.rotateSpeed = isMobileLayout() ? 0.85 : 1.0;
  controls.maxDistance = appMode === 'global' ? (isMobileLayout() ? 92 : 64) : (isMobileLayout() ? 58 : 36);
  if (!isMobileLayout() && activeMobileSheet !== null) {
    openMobileSheet(null);
  }
}

window.addEventListener('resize', handleViewportResize);
window.addEventListener('orientationchange', () => setTimeout(handleViewportResize, 120));

let lastTime = performance.now();
let hudTick = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.max(0, Math.min((now - lastTime) / 1000, 0.05));
  lastTime = now;

  if (isRunning) {
    if (appMode === 'global') {
      globeScene.update(dt);
    } else if (phenomScene) {
      phenomScene.update(dt);
      hudTick += dt;
      if (phenomScene.currentId === 'tide' && phenomScene.params.tideAuto && hudTick > 0.14) {
        hudTick = 0;
        updatePhenomenonHUD();
      }
    }
  }

  controls.update();
  composer.render();
}

loadLiveClimateData();
requestAnimationFrame(animate);
