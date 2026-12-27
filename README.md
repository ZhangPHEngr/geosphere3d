# GeoSphere 3D — 全球实况气候模拟与专业地理三维实验室

基于 **Three.js** 与 **Vite** 构建的交互式 3D 地球气候仿真与地理教学平台。项目集成了**全球实时气象数据可视化**与 **23 个独立三维地理/气候动力学教学场景**，采用纯原生 ES Modules 与自定义 GLSL 着色器实现，无重型前端框架依赖。

---

## 在线访问入口 (Live Demo)

- **GitHub Pages 主站（通过 GitHub Actions 自动构建部署）**：https://zhangphengr.github.io/geosphere3d/

---

## 界面效果预览 (Screenshots)

### 模式一：全球实况气候模拟
![全球实况气候模拟](docs/images/global-mode.png)

### 模式二：地理气候 3D 讲解（23 个专题）
![地理气候 3D 讲解](docs/images/phenomenon-mode.png)

---

## 1. 核心功能与需求说明 (Features & PRD)

项目包含两大核心模式，通过顶部导航栏切换：

### 模式一：全球实况气候模拟 (`global`)
以「**光 → 风 → 海洋**」全要素耦合为主线，在 3D 地球上实时模拟与叠加多维气象要素：
1. **天文与日照时间轴**
   - 支持调节**太阳直射点（1–12 月）**与**全球日照时刻（UTC 00:00–23:30）**，支持一键同步真实本地时间。
   - 实时计算昼夜晨昏线、太阳短波辐射分布与黄赤交角（23.44°）。
2. **五大分类图层（支持 `localStorage` 自动记忆）**
   - **光照与温度**：温度热力涂层、太阳短波日照辐射、瑞利大气散射光晕。
   - **气压与高低空风场**：10m 近地面低空风（14,000 稠密流线）、250hPa 高空风场（10,000 稠密流线）、垂直升降气流闭环、海平面等压线（4 hPa）、季节高低气压中心（H / L）、全球 6 经线三圈环流立体架构。
   - **海洋与洋流**：洋流动态波纹贴图层（暖流/寒流海面水纹）。
   - **水汽、云系与实况天气**：全球相对湿度、4K 卫星云系、25 个全球典型观测站 + 本地定位标牌、实时局地 3D 天气粒子（雨/雪/雷暴/雾）、真实活跃热带气旋追踪或模拟台风。
   - **星空与星座（J2000 天球）**：真实星表与银河带、25 大星座连线、古典星图绘、冬/夏季大三角、黄道面与天球网格。
3. **交互式遥测、移动端适配与任意经纬度查询**
   - 自动通过 IP 定位用户所在城市，并拉取 Open-Meteo 全球实况气象数据（气温、湿度、气压、风向风速、短波辐射、气候带与洋流信息）。
   - 支持点击地球表面任意经纬度实时查询当地气象实况。
   - **全屏移动端响应式适配**：手机竖屏/横屏自动切换为全屏 3D 画布 + 顶部双行精简栏 + 底部三键拇指快捷栏与玻璃拟态上滑抽屉，并自动调整竖屏相机视距、3D 地理名词标牌大小与移动端粒子渲染密度。

### 模式二：地理气候 3D 讲解 (`phenomenon`，23 个专题)
按「**学科领域 → 专题模块 → 3D 场景**」三级目录组织，支持关键词搜索、独立交互参数调节及三层递进式讲解（**核心结论 → 动力学因果链 → 典型案例拓展**）：
- **大气热力与全球环流**：温室效应 (`greenhouse`)、热力环流 (`thermal`)、山谷风 (`valley_breeze`)、逆温与雾霾 (`inversion_smog`)、地转偏向力 (`geostrophic`)、盛行西风带 (`westerlies`)、副热带高压 (`subtropical_high`)、季风环流 (`monsoon`)
- **天气系统与降水机制**：地形雨 (`orographic`)、冷暖锋面 (`front`)、锋面气旋/锢囚锋 (`occluded_cyclone`)、南北半球台风对比 (`ns_typhoon`)、台风三维结构 (`typhoon_3d`)
- **海洋动力与海气交互**：潮汐形成原理 (`tide`)、海陆水循环 (`water_cycle`)、埃克曼抽吸与上升流 (`ekman_upwelling`)、温盐环流 (`thermohaline`)、厄尔尼诺与南方涛动 (`enso`)
- **地质地貌与自然带分异**：板块构造 (`plate_tectonics`)、河曲与牛轭湖 (`river_meander`)、喀斯特地貌 (`karst`)、冰川地貌 (`glacier_landform`)、山地垂直自然带 (`vertical_zonation`)

---

## 2. 技术栈与外部数据源

| 类别 | 说明 |
| --- | --- |
| **构建工具** | Vite `^6.0.0` |
| **3D 渲染引擎** | Three.js `^0.170.0`（`OrbitControls`、`EffectComposer`、`UnrealBloomPass`、`OutputPass`） |
| **UI 与样式** | 原生 HTML5 + CSS3（Glassmorphism 玻璃拟态面板，无 React/Vue 等框架） |
| **语言标准** | 原生 JavaScript (ES Modules, `"type": "module"`) + 自定义 GLSL 着色器 |
| **外部实时 API** | `get.geojs.io`（IP 地理定位）、Open-Meteo API（全球实况气象与天气代码解析） |

---

## 3. 项目目录结构

```text
climate-simulator/
├── index.html                          # 单页应用入口与双模式 UI 骨架
├── package.json                        # 项目依赖与 npm 脚本 (dev / build / preview)
├── README.md                           # 项目说明、需求文档与开发规范
├── docs/
│   └── images/                         # README 效果预览截图
│       ├── global-mode.png
│       └── phenomenon-mode.png
├── public/
│   └── textures/                       # 地球昼/夜/法线/高光/云层 4K 贴图与月球贴图
│       ├── earth_brc_4096.jpg
│       ├── earth_clouds_1024.png
│       ├── earth_day.jpg
│       ├── earth_day_4096.jpg
│       ├── earth_night_4096.jpg
│       ├── earth_normal.jpg
│       ├── earth_specular.jpg
│       └── moon_1024.jpg
└── src/
    ├── main.js                         # 应用主入口：WebGL 渲染器、后期处理、UI 事件绑定与双模式调度
    ├── style.css                       # 全局玻璃拟态样式与响应式布局
    ├── climateData.js                  # 25 个全球观测站元数据、IP 定位、Open-Meteo 实况拉取与 WMO 解码
    ├── shaders/
    │   └── visualUtils.js              # 公共 Shader 工具、颜色映射与粒子/流线渲染辅助函数
    └── scenes/
        ├── globalGlobeScene.js         # 全球实况地球场景主控制器（地球本体、光照、图层管理、拾取）
        ├── globalPhysicsFields.js      # 低空/高空风场流线、垂直环流、等压线、三圈环流与洋流物理场
        ├── globalLayerAnnotations.js   # 图层专业地理名词标注与术语表 (LAYER_TERM_GLOSSARY)
        ├── celestialSphere.js          # J2000 天球、银河、黄道面与天球坐标网格
        ├── starCatalog.js              # 真实星表与 25 大星座连线/亮星数据
        ├── constellationArt.js         # 星座古典星图绘形象渲染
        ├── phenomenonCatalog.js        # 23 个教学专题三级目录与三层讲解文本配置
        ├── phenomenonScene.js          # 专题教学模式场景调度器、相机预设与动态控件驱动
        ├── phenomenonBuildersCirculation.js # 大气环流/天气类专题 3D 场景构建器
        ├── phenomenonBuildersExtended.js    # 海洋/地质地貌类专题 3D 场景构建器
        └── dioramaHelpers.js           # 3D 教学沙盘通用几何体、地形与箭头标注构建辅助函数
```

---

## 4. 快速开始 (Getting Started)

### 环境要求
- Node.js `>= 18`
- npm `>= 9`

### 安装与运行
```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发服务器 (默认端口 5173)
npm run dev

# 3. 生产环境编译 (输出至 dist/ 目录)
npm run build

# 4. 本地预览生产构建 (默认端口 4173)
npm run preview
```

### 外网穿透 / 生产静态托管说明
- **推荐做法**：生产部署或通过内网穿透（如 ngrok / Cloudflare Tunnel）对外暴露时，建议先执行 `npm run build`，再使用静态文件服务器托管 `dist/` 目录（例如 `python3 -m http.server 5173 --directory dist` 或 Nginx/Caddy），可大幅降低带宽消耗并避免暴露 `src/` 源码。
- **Vite 6 Host 限制注意**：Vite 6 的 `dev` / `preview` 服务器默认仅允许 `localhost` 与 `127.0.0.1` 访问。若需通过外部域名直接访问 `npm run dev`，需在根目录新建 `vite.config.js` 并配置 `server.allowedHosts`。

---

## 5. 开发规范与 Agent 协作指南 (Conventions for Contributors & AI Agents)

供后续人类开发者或 AI Coding Agent 接手迭代时遵循：

### 5.1 架构与代码规范
- **无框架原生原则**：保持原生 ES Modules + 原生 DOM 操作，不随意引入 React/Vue/Tailwind 等重型依赖；UI 样式统一维护在 [src/style.css](src/style.css) 与 [index.html](index.html)。
- **场景与数据解耦**：
  - 实时气象与地理数据逻辑统一放在 [src/climateData.js](src/climateData.js)；
  - 全球模式渲染与物理场计算放在 `globalGlobeScene.js` 与 `globalPhysicsFields.js`；
  - 专题教学模式的数据配置放在 `phenomenonCatalog.js`，三维建模放在 `phenomenonBuilders*.js` 与 `dioramaHelpers.js`。
- **渲染与性能约束**：
  - 渲染器统一使用 `ACESFilmicToneMapping`，`pixelRatio` 上限限制为 `Math.min(window.devicePixelRatio, 2)`；
  - 切换模式或切换 23 个专题场景时，必须妥善清理/释放旧场景的 `Geometry`、`Material` 与动态创建的粒子缓冲，避免 WebGL 内存泄漏。

### 5.2 新增一个 3D 地理教学专题的标准步骤
1. **注册目录与讲解文本**：在 [src/scenes/phenomenonCatalog.js](src/scenes/phenomenonCatalog.js) 的 `CURRICULUM_TREE` 中加入专题 ID，并在 `PHENOMENON_CATALOG` 中补充 `title`、`level` 与 `tiers`（`core` / `mechanism` / `cases`）。
2. **编写 3D 沙盘构建器**：在 `phenomenonBuildersCirculation.js` 或 `phenomenonBuildersExtended.js` 中实现该专题的构建函数，复用 `dioramaHelpers.js` 的地形与箭头工具，并返回 `{ group, update(dt, state), controls }`。
3. **接入场景调度器**：在 [src/scenes/phenomenonScene.js](src/scenes/phenomenonScene.js) 中注册该专题 ID 的构建器映射与默认相机视角。
4. **验证构建**：修改完成后务必执行 `npm run build` 确认无打包报错。

### 5.3 Git 提交建议
提交到 GitHub 前，建议确保仓库根目录的 `.gitignore` 至少包含以下忽略项：
```gitignore
node_modules/
dist/
*.log
.DS_Store
```
