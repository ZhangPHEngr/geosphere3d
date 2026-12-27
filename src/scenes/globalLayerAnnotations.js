import { computeGlobalSLP } from './globalPhysicsFields.js';

/**
 * Comprehensive, scientifically accurate 3D geographic term catalogs for EVERY globe layer.
 * All coordinates are synchronized with the actual physics equations in
 * `globalPhysicsFields.js` and `visualUtils.js` (seasonal shifts, ITCZ, jets, monsoons,
 * ocean currents, pressure centers, subsolar point, and terminator).
 */

export function getSeasonFactor(month) {
  return Math.sin(((month - 4) / 12) * Math.PI * 2); // +1 Jul (Boreal Summer), -1 Jan (Boreal Winter)
}

export function getDeclinationDeg(month, dayOfMonth = 15) {
  const approxDoy = (month - 1) * 30.44 + dayOfMonth;
  return 23.44 * Math.sin(((approxDoy - 80) / 365) * Math.PI * 2);
}

/**
 * 1. Temperature Heatmap Layer Terms (`chk-temp`)
 */
export function getTempAnnotations(month, dayOfMonth = 15) {
  const s = getSeasonFactor(month);
  const decl = getDeclinationDeg(month, dayOfMonth);
  const thermalEq = decl * 0.65;
  const isSummerNH = s >= 0;

  return [
    {
      title: '热赤道 · 热带高温带',
      sub: '太阳高度角大 · 全年均温 >25°C',
      lat: thermalEq,
      lon: 112,
      color: '#f97316',
      priority: 3
    },
    {
      title: '热带高温带 (赤道低压区)',
      sub: '低纬太阳辐射充沛 · 终年炎热',
      lat: thermalEq,
      lon: -62,
      color: '#f97316',
      priority: 2
    },
    {
      title: '青藏高原高寒核心区',
      sub: '海拔 >4500m · 垂直递减率 -0.6°C/100m',
      lat: 33,
      lon: 89,
      color: '#38bdf8',
      priority: 4
    },
    isSummerNH
      ? {
          title: '撒哈拉热极 · 副热带热核',
          sub: '副高晴空 + 陆地比热小 · 夏季酷热',
          lat: 24,
          lon: 14,
          color: '#ef4444',
          priority: 4
        }
      : {
          title: '澳洲内陆夏季热核',
          sub: '南半球夏至季 · 副热带大陆高温中心',
          lat: -24,
          lon: 132,
          color: '#ef4444',
          priority: 4
        },
    isSummerNH
      ? {
          title: '欧亚大陆夏季热区',
          sub: '陆地比热容小 · 夏季升温显著高于同纬海洋',
          lat: 44,
          lon: 88,
          color: '#fb923c',
          priority: 3
        }
      : {
          title: '西伯利亚寒极 · 大陆冷源',
          sub: '冬季强辐射冷却 · 北半球最低温核心',
          lat: 62,
          lon: 126,
          color: '#60a5fa',
          priority: 4
        },
    {
      title: '东亚—北太海陆温差带',
      sub: isSummerNH ? '夏季陆暖海凉 · 热力驱动夏季风' : '冬季陆冷海暖 · 海陆热力差异显著',
      lat: 37,
      lon: 134,
      color: '#fbbf24',
      priority: 3
    },
    {
      title: '格陵兰冰盖高纬冷源',
      sub: '太阳斜射 + 冰雪高反照率',
      lat: 72,
      lon: -42,
      color: '#93c5fd',
      priority: 3
    },
    {
      title: '北美大陆温带过渡带',
      sub: '中纬大陆性显著 · 气温年较差大',
      lat: 43,
      lon: -96,
      color: '#fbbf24',
      priority: 2
    },
    {
      title: '南半球温带海洋温和带',
      sub: '海洋比热容大 · 等温线平直温差小',
      lat: -42,
      lon: 152,
      color: '#34d399',
      priority: 2
    },
    {
      title: '南极大陆全球冷极',
      sub: '高纬 + 冰盖高海拔强反射 · 终年严寒',
      lat: -77,
      lon: 72,
      color: '#60a5fa',
      priority: 3
    }
  ];
}

/**
 * 2. Solar Shortwave Insolation Layer Terms (`chk-solar`) — Updates dynamically with Month & UTC!
 */
export function getSolarAnnotations(month, dayOfMonth, utcHour) {
  const decl = getDeclinationDeg(month, dayOfMonth);
  const subsolarLon = ((12 - utcHour) / 24) * 360;
  const wrapLon = (lo) => {
    let x = ((lo + 180) % 360 + 360) % 360 - 180;
    return x;
  };
  const morningLon = wrapLon(subsolarLon - 90);
  const eveningLon = wrapLon(subsolarLon + 90);
  const midnightLon = wrapLon(subsolarLon + 180);

  const npStatus =
    decl > 2.5
      ? '北极圈极昼区 (24h 日照)'
      : decl < -2.5
        ? '北极圈极夜区 (0 W/m² 无日照)'
        : '北极圈 · 春秋分昼夜平分';
  const spStatus =
    decl > 2.5
      ? '南极圈极夜区 (0 W/m² 无日照)'
      : decl < -2.5
        ? '南极圈极昼区 (24h 日照)'
        : '南极圈 · 春秋分昼夜平分';

  return [
    {
      title: `太阳直射点 (${Math.abs(decl).toFixed(1)}°${decl >= 0 ? 'N' : 'S'})`,
      sub: '正午太阳高度角 90° · 短波辐射极值',
      lat: decl,
      lon: wrapLon(subsolarLon),
      color: '#fde047',
      priority: 5
    },
    {
      title: '晨线 (Sunrise Terminator)',
      sub: '由夜半球进入昼半球 · 地方时约 06:00',
      lat: 10,
      lon: morningLon,
      color: '#fb923c',
      priority: 4
    },
    {
      title: '昏线 (Sunset Terminator)',
      sub: '由昼半球进入夜半球 · 地方时约 18:00',
      lat: 10,
      lon: eveningLon,
      color: '#f97316',
      priority: 4
    },
    {
      title: '北回归线 (23°26′N)',
      sub: '太阳直射最北界 · 夏至日垂直入射',
      lat: 23.44,
      lon: wrapLon(subsolarLon + 32),
      color: '#fbbf24',
      priority: 3
    },
    {
      title: '南回归线 (23°26′S)',
      sub: '太阳直射最南界 · 冬至日垂直入射',
      lat: -23.44,
      lon: wrapLon(subsolarLon - 32),
      color: '#fbbf24',
      priority: 3
    },
    {
      title: '北极圈 (66°34′N)',
      sub: npStatus,
      lat: 66.56,
      lon: wrapLon(subsolarLon + 10),
      color: '#38bdf8',
      priority: 3
    },
    {
      title: '南极圈 (66°34′S)',
      sub: spStatus,
      lat: -66.56,
      lon: wrapLon(subsolarLon - 10),
      color: '#38bdf8',
      priority: 3
    },
    {
      title: '夜半球 · 地面长波冷却区',
      sub: '无太阳短波输入 · 地面净长波辐射降温',
      lat: -decl * 0.4,
      lon: midnightLon,
      color: '#818cf8',
      priority: 3
    }
  ];
}

/**
 * 3. Rayleigh Atmosphere Halo Layer Terms (`chk-atmos`) — Dynamic with Subsolar Longitude!
 */
export function getAtmosAnnotations(utcHour) {
  const subsolarLon = ((12 - utcHour) / 24) * 360;
  const wrapLon = (lo) => ((lo + 180) % 360 + 360) % 360 - 180;
  return [
    {
      title: '瑞利大气散射蓝光层',
      sub: '空气分子强散射短波蓝紫光 · 呈现蔚蓝光晕',
      lat: 26,
      lon: wrapLon(subsolarLon - 45),
      color: '#38bdf8',
      priority: 3
    },
    {
      title: '晨昏蒙影 · 霞光散射带',
      sub: '太阳斜射光程极长 · 蓝光散尽红橙光穿透',
      lat: 16,
      lon: wrapLon(subsolarLon + 88),
      color: '#fb923c',
      priority: 4
    },
    {
      title: '对流层顶 (8–17 km)',
      sub: '水汽与风云天气集中层 · 赤道厚两极薄',
      lat: 38,
      lon: wrapLon(subsolarLon + 24),
      color: '#60a5fa',
      priority: 2
    },
    {
      title: '平流层与臭氧层 (20–50 km)',
      sub: '吸收太阳紫外线增温 · 气流平稳适合航行',
      lat: -20,
      lon: wrapLon(subsolarLon + 42),
      color: '#a78bfa',
      priority: 2
    },
    {
      title: '高层大气 / 卡门线 (~100 km)',
      sub: '稠密大气层与宇宙真空过渡边界',
      lat: 54,
      lon: wrapLon(subsolarLon - 75),
      color: '#93c5fd',
      priority: 2
    }
  ];
}

/**
 * 4. 10m Low-Altitude Surface Wind Field Terms (`chk-wind-low`) — Seasonal!
 */
export function getWindLowAnnotations(month) {
  const s = getSeasonFactor(month);
  const itczLat = 9.0 * s;
  const isSummerNH = s > 0.05;

  return [
    {
      title: '赤道辐合带 (ITCZ · 无风带)',
      sub: '南北信风辐合上升 · 随太阳直射点季节摆动',
      lat: itczLat,
      lon: 155,
      color: '#f43f5e',
      priority: 4
    },
    {
      title: '大西洋赤道辐合带 (ITCZ)',
      sub: '南北信风交汇上升 · 赤道多雨带',
      lat: itczLat,
      lon: -28,
      color: '#f43f5e',
      priority: 3
    },
    {
      title: '东北信风带 (北纬 5°–25°)',
      sub: '北副高吹向赤道 · 地转右偏成稳定东北风',
      lat: 16,
      lon: 146,
      color: '#2dd4bf',
      priority: 4
    },
    {
      title: '北大西洋东北信风带',
      sub: '亚速尔高压南侧吹向加勒比海',
      lat: 17,
      lon: -42,
      color: '#2dd4bf',
      priority: 3
    },
    {
      title: '东太平洋东北信风带',
      sub: '持续向西吹拂驱动北赤道暖流',
      lat: 15,
      lon: -135,
      color: '#2dd4bf',
      priority: 3
    },
    {
      title: '东南信风带 (南纬 5°–25°)',
      sub: '南副高吹向赤道 · 地转左偏成稳定东南风',
      lat: -16,
      lon: 160,
      color: '#34d399',
      priority: 4
    },
    {
      title: '南大西洋东南信风带',
      sub: '圣赫勒拿高压北侧稳定偏东风',
      lat: -16,
      lon: -18,
      color: '#34d399',
      priority: 3
    },
    {
      title: '东太平洋东南信风带',
      sub: '驱动秘鲁沿岸离岸冷水上涌与沃克环流',
      lat: -15,
      lon: -112,
      color: '#34d399',
      priority: 3
    },
    {
      title: '北半球盛行西风带 (30°–60°N)',
      sub: '副高→副极地低压 · 右偏成西南/西风',
      lat: 47,
      lon: -28,
      color: '#38bdf8',
      priority: 4
    },
    {
      title: '北太平洋盛行西风带',
      sub: '温带风暴轴 · 冬季强劲吹向北美西岸',
      lat: 45,
      lon: 170,
      color: '#38bdf8',
      priority: 4
    },
    {
      title: '南半球“咆哮西风带” (40°–60°S)',
      sub: '辽阔洋面无陆地阻挡 · 终年强西北狂风',
      lat: -49,
      lon: 95,
      color: '#60a5fa',
      priority: 4
    },
    {
      title: '南太平洋咆哮西风带',
      sub: '40°–60°S 环球强风驱动西风漂流',
      lat: -50,
      lon: -120,
      color: '#60a5fa',
      priority: 3
    },
    isSummerNH
      ? {
          title: '东亚东南夏季风',
          sub: '西太副高→亚洲热低压 · 海洋暖湿气流北上',
          lat: 30,
          lon: 118,
          color: '#fbbf24',
          priority: 5
        }
      : {
          title: '东亚西北冬季风',
          sub: '蒙古-西伯利亚高压南下 · 干冷偏北强风',
          lat: 33,
          lon: 117,
          color: '#fbbf24',
          priority: 5
        },
    isSummerNH
      ? {
          title: '南亚西南夏季风',
          sub: '南半球东南信风越赤道右偏 · 带来丰沛雨季',
          lat: 15,
          lon: 74,
          color: '#f59e0b',
          priority: 4
        }
      : {
          title: '南亚东北冬季风',
          sub: '亚欧冷高压吹向印度洋 · 冬季晴朗干爽',
          lat: 16,
          lon: 82,
          color: '#f59e0b',
          priority: 4
        },
    {
      title: '北极东风带 (65°–90°N)',
      sub: '极地高压吹向副极地 · 右偏成寒冷东北风',
      lat: 72,
      lon: 108,
      color: '#a5b4fc',
      priority: 3
    },
    {
      title: '南极极地东风带',
      sub: '南极冰盖高压向外辐散 · 左偏成东南风',
      lat: -71,
      lon: 28,
      color: '#a5b4fc',
      priority: 3
    }
  ];
}

/**
 * 5. 250 hPa High-Altitude Full-Globe Wind Field Terms (`chk-wind-high`) — Seasonal!
 * Matches `getUpperJetVector` in `globalPhysicsFields.js` pixel-for-pixel!
 */
export function getWindHighAnnotations(month) {
  const s = getSeasonFactor(month);
  const stjN = 30 + 7 * s;
  const pfjN = 52 + 5 * s;
  const stjS = -30 + 5 * s;
  const pfjS = -51 + 4 * s;
  const isSummerNH = s > 0.05;

  return [
    {
      title: '东亚副热带高空西风急流 (STJ)',
      sub: `250hPa (~12km) · 哈德莱环流角动量守恒强西风`,
      lat: stjN,
      lon: 124,
      color: '#f472b6',
      priority: 5
    },
    {
      title: '北非—西亚副热带西风急流',
      sub: '30°N 上空平直高空强西风核心带',
      lat: stjN,
      lon: 36,
      color: '#f472b6',
      priority: 4
    },
    {
      title: '北美副热带西风急流 (STJ)',
      sub: '冬季强盛贯通太平洋与北美南部上空',
      lat: stjN,
      lon: -92,
      color: '#f472b6',
      priority: 4
    },
    {
      title: '北半球高空西风带 · 极锋急流 (PFJ)',
      sub: '约 50°N 250hPa · 极锋斜压区超强高空西风',
      lat: pfjN,
      lon: 126,
      color: '#e879f9',
      priority: 5
    },
    {
      title: '北太平洋高空西风急流轴',
      sub: '高空高速西风通道 · 引导温带气旋东移',
      lat: pfjN,
      lon: 175,
      color: '#e879f9',
      priority: 4
    },
    {
      title: '北大西洋高空西风带 (极锋急流)',
      sub: '引导温带气旋与跨洋航班顺风航路',
      lat: pfjN,
      lon: -30,
      color: '#e879f9',
      priority: 4
    },
    {
      title: '高空罗斯贝波槽脊 (西风大槽)',
      sub: '高空西风南北大振幅波动 · 主导寒潮与暖脊',
      lat: 47 + 4 * s,
      lon: 82,
      color: '#c084fc',
      priority: 4
    },
    {
      title: '北美高空罗斯贝长波槽脊',
      sub: '行星尺度西风波动 · 决定冷暖气团南下路径',
      lat: 49 + 4 * s,
      lon: -114,
      color: '#c084fc',
      priority: 3
    },
    {
      title: '北半球高空反信风 (哈德莱上支)',
      sub: '赤道上升向北偏东流 · 与近地面东北信风反向',
      lat: 12 + 4 * s,
      lon: 130,
      color: '#a78bfa',
      priority: 4
    },
    {
      title: '大西洋高空反信风带',
      sub: '哈德莱环流高空回流 · 经地转右偏转为高空西风',
      lat: 14 + 4 * s,
      lon: -46,
      color: '#a78bfa',
      priority: 3
    },
    {
      title: '南半球高空反信风 (哈德莱上支)',
      sub: '赤道上升向南辐散 · 与近地面东南信风反向',
      lat: -13 + 3 * s,
      lon: 132,
      color: '#a78bfa',
      priority: 4
    },
    {
      title: '赤道沃克环流高空回流支',
      sub: '西太暖池上升 → 250hPa 自西向东流回秘鲁下沉',
      lat: 2 + 4 * s,
      lon: -125,
      color: '#38bdf8',
      priority: 4
    },
    {
      title: '热带高空东风急流 (TEJ)',
      sub: isSummerNH ? '青藏高原热源驱动 · 夏季南亚上空强东风急流' : '印度洋—非洲上空 250hPa 偏东高空气流',
      lat: 7 + 5 * s,
      lon: 72,
      color: '#22d3ee',
      priority: 4
    },
    {
      title: '南半球副热带高空西风急流',
      sub: '30°S 上空 12km 持续高空强西风带',
      lat: stjS,
      lon: 126,
      color: '#f472b6',
      priority: 4
    },
    {
      title: '南半球高空极锋西风急流',
      sub: '50°S 上空环球高空急流 · 驱动南大洋风暴轴',
      lat: pfjS,
      lon: 48,
      color: '#e879f9',
      priority: 4
    },
    {
      title: '北极高空极地涡旋 (Polar Vortex)',
      sub: '高空绕北极气旋性冷涡 · 崩溃时引发剧烈寒潮',
      lat: 72,
      lon: 112,
      color: '#818cf8',
      priority: 4
    },
    {
      title: '南极高空极地涡旋',
      sub: '南极上空稳定极强绕极气旋涡',
      lat: -72,
      lon: 20,
      color: '#818cf8',
      priority: 3
    }
  ];
}

/**
 * 5B. 3D Vertical Rising & Sinking Airflow Terms (`chk-wind-vert`) — Connects 10m <-> 250 hPa!
 */
export function getWindVertAnnotations(month) {
  const s = getSeasonFactor(month);
  const itczLat = 9.0 * s;
  const isSummerNH = s > 0.05;

  return [
    {
      title: '🔥 赤道热力上升气流 (ITCZ)',
      sub: '低空信风辐合受热直冲 250hPa · 转为高空反信风',
      lat: itczLat,
      lon: 108,
      color: '#ff5e2b',
      priority: 6
    },
    {
      title: '🔥 西太暖池深对流上升柱',
      sub: '高海温强蒸发抬升 · 沃克环流上升支',
      lat: itczLat,
      lon: 146,
      color: '#ff5e2b',
      priority: 5
    },
    {
      title: '🔥 赤道大西洋对流上升带',
      sub: '热力强对流将低空风带入高空环流',
      lat: itczLat,
      lon: -35,
      color: '#ff5e2b',
      priority: 4
    },
    {
      title: '❄️ 北副热带高压动力下沉气流 (30°N)',
      sub: '高空气流堆积下沉至 10m · 辐散成信风与西风',
      lat: 30 + 4.5 * s,
      lon: 148 - 10 * s,
      color: '#00e5ff',
      priority: 5
    },
    {
      title: '❄️ 亚速尔副高下沉带 (30°N)',
      sub: '高空反信风下沉回补近地面东北信风',
      lat: 31 + 4.5 * s,
      lon: -36,
      color: '#00e5ff',
      priority: 4
    },
    {
      title: '❄️ 南副热带高压下沉气流 (30°S)',
      sub: '南半球高空下沉干热气流 · 补给东南信风与西风',
      lat: -30 + 3 * s,
      lon: 120,
      color: '#00e5ff',
      priority: 4
    },
    isSummerNH
      ? {
          title: '🔥 亚洲热低压季风上升气流',
          sub: '夏季陆地强加热抬升 · 直连高空热带东风急流',
          lat: 29,
          lon: 78,
          color: '#ff5e2b',
          priority: 5
        }
      : {
          title: '❄️ 西伯利亚冷高压下沉气流',
          sub: '冬季强冷空气下沉堆积 · 向外辐散东亚冬季风',
          lat: 48,
          lon: 98,
          color: '#00e5ff',
          priority: 5
        },
    {
      title: '🔥 北半球副极地极锋上升带 (60°N)',
      sub: '暖西风沿极锋爬升至高空急流 · 闭合费雷尔环流',
      lat: 58,
      lon: 162,
      color: '#fb923c',
      priority: 4
    },
    {
      title: '🔥 北大西洋极锋上升气流 (冰岛低压)',
      sub: '冷暖气团交锋强抬升至 250hPa',
      lat: 61,
      lon: -28,
      color: '#fb923c',
      priority: 4
    },
    {
      title: '🔥 南半球副极地环球上升带 (60°S)',
      sub: '咆哮西风遇极地冷空气强抬升',
      lat: -60,
      lon: 85,
      color: '#fb923c',
      priority: 4
    },
    {
      title: '❄️ 东太平洋沃克环流下沉支',
      sub: '高空西风回流至秘鲁外海下沉 · 闭合赤道东西环流',
      lat: 2 * s,
      lon: -96,
      color: '#00e5ff',
      priority: 4
    },
    {
      title: '❄️ 北极冷空气辐射下沉柱',
      sub: '极地高空冷却下沉至近地面 · 吹出极地东风',
      lat: 80,
      lon: 115,
      color: '#38bdf8',
      priority: 4
    },
    {
      title: '❄️ 南极冰盖强下沉气流',
      sub: '严寒冷却下沉向外辐散成南极东风',
      lat: -80,
      lon: 40,
      color: '#38bdf8',
      priority: 3
    }
  ];
}

/**
 * 6. Global 4 hPa Sea-Level Pressure Isobar Terms (`chk-isobars`) — Dynamic with real SLP!
 */
export function getIsobarAnnotations(month, centers) {
  const s = getSeasonFactor(month);
  const itcz = 7.5 * s;
  const slpAt = (la, lo) => Math.round(computeGlobalSLP(la, lo, month, centers));

  return [
    {
      title: `赤道低压槽 · ${slpAt(itcz, 142)} hPa`,
      sub: '青色低值等压线带 · 热力上升气压偏低',
      lat: itcz,
      lon: 142,
      color: '#22d3ee',
      priority: 4
    },
    {
      title: `副热带高压脊 · ${slpAt(26 + 6 * s, 148 - 10 * s)} hPa`,
      sub: '橙黄闭合高值等压线 · 下沉控制晴朗区',
      lat: 26 + 6 * s,
      lon: 148 - 10 * s,
      color: '#f97316',
      priority: 4
    },
    {
      title: `北大西洋副高脊 · ${slpAt(31 + 5 * s, -36)} hPa`,
      sub: '闭合高压中心 · 等压线向外递减',
      lat: 31 + 5 * s,
      lon: -36,
      color: '#f97316',
      priority: 3
    },
    {
      title: s >= 0 ? `亚洲热低压槽 · ${slpAt(29, 78)} hPa` : `西伯利亚强高压核 · ${slpAt(48, 98)} hPa`,
      sub: s >= 0 ? '夏季陆地热低压闭合低值中心' : '冬季等压线密集闭合 · 气压梯度力极大',
      lat: s >= 0 ? 29 : 48,
      lon: s >= 0 ? 78 : 98,
      color: s >= 0 ? '#38bdf8' : '#f97316',
      priority: 5
    },
    {
      title: '密集等压线带 (强气压梯度)',
      sub: '等压线间距越密 → 气压梯度力越大 → 风速越猛',
      lat: 49,
      lon: 162,
      color: '#fbbf24',
      priority: 4
    },
    {
      title: '1012 hPa 标准气压基准线',
      sub: '白色基准等压线 · 区分高压(橙)与低压(青)',
      lat: 16,
      lon: 175,
      color: '#f1f5f9',
      priority: 3
    },
    {
      title: `南半球副极地深低压槽 · ${slpAt(-61, 90)} hPa`,
      sub: '60°S 环球极密等压线带 · 咆哮西风动力学根源',
      lat: -61,
      lon: 90,
      color: '#38bdf8',
      priority: 4
    },
    {
      title: `冰岛低压密集梯度区 · ${slpAt(60, -30)} hPa`,
      sub: '北大西洋温带风暴高频区 · 气压急降',
      lat: 60,
      lon: -30,
      color: '#38bdf8',
      priority: 3
    }
  ];
}

/**
 * 7. Ocean Current Ripple Texture Terms (`chk-ocean`) — 18 Major Global Ocean Currents!
 */
export function getOceanAnnotations(month) {
  const s = getSeasonFactor(month);
  const isSummerNH = s > 0.05;

  return [
    { title: '黑潮暖流 (日本暖流)', sub: '北太西边界强暖流 · 沿岸增温增湿', lat: 28, lon: 132, color: '#ff6b35', priority: 5 },
    { title: '亲潮寒流 (千岛寒流)', sub: '极地冷流南下 · 与黑潮交汇成北海道渔场', lat: 46, lon: 154, color: '#22d3ee', priority: 4 },
    { title: '北太平洋暖流', sub: '盛行西风驱动向东流 · 润泽北美西岸', lat: 42, lon: -172, color: '#fb923c', priority: 3 },
    { title: '加利福尼亚寒流', sub: '东边界冷涌升寒流 · 沿岸降温减湿多海雾', lat: 31, lon: -124, color: '#38bdf8', priority: 4 },
    { title: '北赤道暖流', sub: '东北信风吹拂向西流 · 积聚西太暖池', lat: 13, lon: -155, color: '#ff6b35', priority: 3 },
    { title: '赤道逆流 (4°–8°N)', sub: '赤道无风带补偿流 · 自西向东流回东太', lat: 5.5, lon: -140, color: '#fbbf24', priority: 4 },
    { title: '南赤道暖流', sub: '东南信风驱动自东向西跨洋输送暖水', lat: -9, lon: -135, color: '#fb923c', priority: 3 },
    { title: '东澳大利亚暖流', sub: '南太西边界暖流 · 澳洲东岸增温增湿', lat: -28, lon: 156, color: '#ff6b35', priority: 4 },
    { title: '秘鲁寒流 (洪堡寒流)', sub: '沿岸离岸冷涌升 · 秘鲁渔场与阿塔卡马荒漠', lat: -18, lon: -79, color: '#22d3ee', priority: 5 },
    { title: '墨西哥湾暖流 (湾流)', sub: '全球最强西边界暖流 · 巨量热量北输', lat: 35, lon: -70, color: '#ff6b35', priority: 5 },
    { title: '北大西洋暖流', sub: '跨洋北上造就西欧温带海洋气候与不冻港', lat: 56, lon: -18, color: '#fb923c', priority: 5 },
    { title: '拉布拉多寒流', sub: '极地冷流携冰山南下 · 汇湾流成纽芬兰渔场', lat: 53, lon: -52, color: '#22d3ee', priority: 4 },
    { title: '加那利寒流', sub: '东边界寒流降温减湿 · 加剧撒哈拉西岸干旱', lat: 26, lon: -19, color: '#38bdf8', priority: 4 },
    { title: '巴西暖流', sub: '南大西洋西边界暖流 · 巴西东岸湿润多雨', lat: -24, lon: -40, color: '#ff6b35', priority: 4 },
    { title: '本格拉寒流', sub: '非洲西南冷涌升寒流 · 造就纳米布海岸荒漠', lat: -22, lon: 10, color: '#22d3ee', priority: 4 },
    isSummerNH
      ? {
          title: '夏季索马里寒流 / 顺时针季风流',
          sub: '西南季风离岸抽吸深层冷水上涌 · 北印度洋顺时针',
          lat: 10,
          lon: 62,
          color: '#22d3ee',
          priority: 5
        }
      : {
          title: '冬季北印度洋逆时针季风暖流',
          sub: '东北季风驱动向西流 · 沿索马里沿岸向南',
          lat: 10,
          lon: 62,
          color: '#fb923c',
          priority: 5
        },
    { title: '马达加斯加 / 厄加勒斯暖流', sub: '南印度洋西边界强暖流 · 沿岸增温增湿', lat: -28, lon: 37, color: '#ff6b35', priority: 3 },
    { title: '西澳大利亚寒流', sub: '南印度洋东边界寒流 · 加剧澳洲西部干旱', lat: -27, lon: 109, color: '#38bdf8', priority: 4 },
    { title: '南极西风漂流 (南极环流)', sub: '全球流量最大环球寒流 · 咆哮西风带驱动', lat: -54, lon: 72, color: '#38bdf8', priority: 4 },
    { title: '南极西风漂流 (太平洋段)', sub: '自西向东贯通南大洋 · 阻隔热交换维持南极冰盖', lat: -54, lon: -110, color: '#38bdf8', priority: 3 }
  ];
}

/**
 * 8. Relative Humidity & Atmospheric Moisture Layer Terms (`chk-humidity`)
 */
export function getHumidityAnnotations(month, dayOfMonth = 15) {
  const s = getSeasonFactor(month);
  const decl = getDeclinationDeg(month, dayOfMonth);
  const itcz = decl * 0.65;
  const isSummerNH = s > 0.05;

  return [
    {
      title: '赤道高湿多雨带 (ITCZ 水汽核)',
      sub: '高温强蒸发 + 辐合上升 · 相对湿度常年 >85%',
      lat: itcz,
      lon: 112,
      color: '#3b82f6',
      priority: 4
    },
    {
      title: '亚马孙—赤道雨林高湿带',
      sub: '热带雨林蒸腾 + 信风水汽汇聚',
      lat: itcz,
      lon: -62,
      color: '#3b82f6',
      priority: 3
    },
    {
      title: '撒哈拉—阿拉伯副高干旱带',
      sub: '副热带高压下沉绝热增温 · 全球最大荒漠低湿区',
      lat: 24,
      lon: 18,
      color: '#d97706',
      priority: 5
    },
    {
      title: '中亚内陆温带干旱区',
      sub: '深居亚欧大陆腹地 · 距海遥远水汽难达',
      lat: 42,
      lon: 66,
      color: '#f59e0b',
      priority: 4
    },
    {
      title: '澳大利亚内陆副高干旱区',
      sub: '南回归线副高下沉控制 · 干燥少雨',
      lat: -25,
      lon: 132,
      color: '#d97706',
      priority: 4
    },
    {
      title: '北美西南部副热带干旱区',
      sub: '副高下沉 + 落基山脉雨影与寒流减湿',
      lat: 29,
      lon: -110,
      color: '#d97706',
      priority: 3
    },
    isSummerNH
      ? {
          title: '东亚夏季风水汽输送通道',
          sub: '南海与印度洋丰沛水汽北上 · 季风区湿润多雨',
          lat: 26,
          lon: 112,
          color: '#06b6d4',
          priority: 5
        }
      : {
          title: '东亚冬季大陆干冷气团区',
          sub: '西伯利亚干冷偏北风控制 · 冬季湿度偏低',
          lat: 34,
          lon: 112,
          color: '#fbbf24',
          priority: 4
        },
    {
      title: '中纬西风风暴轴湿润带',
      sub: '温带锋面气旋频繁 · 西欧常年湿润多阴雨',
      lat: 52,
      lon: -18,
      color: '#38bdf8',
      priority: 4
    },
    {
      title: '南大洋西风湿润带',
      sub: '开阔洋面强蒸发与温带风暴水汽充沛',
      lat: -52,
      lon: 110,
      color: '#38bdf8',
      priority: 3
    },
    {
      title: '极地严寒低水汽区',
      sub: '低温导致饱和水汽压极低 · 绝对含水量微弱',
      lat: 77,
      lon: 55,
      color: '#93c5fd',
      priority: 3
    }
  ];
}

/**
 * 9. 4K Satellite Planetary Cloud Layer Terms (`chk-clouds`)
 */
export function getCloudAnnotations() {
  return [
    {
      title: '热带辐合带对流云带 (ITCZ)',
      sub: '深厚积雨云塔连绵 · 卫星云图最亮赤道云带',
      lat: 4,
      lon: 135,
      color: '#e2e8f0',
      priority: 4
    },
    {
      title: '赤道大西洋对流云带',
      sub: '南北信风交汇抬升形成的深对流云团',
      lat: 3,
      lon: -38,
      color: '#e2e8f0',
      priority: 3
    },
    {
      title: '副热带高压晴空少云带',
      sub: '高空下沉气流绝热增温 · 强烈抑制成云',
      lat: 24,
      lon: 24,
      color: '#fde68a',
      priority: 4
    },
    {
      title: '南半球副高晴空少云区',
      sub: '澳洲内陆常年下沉晴朗少云',
      lat: -24,
      lon: 132,
      color: '#fde68a',
      priority: 3
    },
    {
      title: '北太平洋温带锋面气旋云系',
      sub: '中纬风暴轴冷暖锋交锋 · 典型逗号状螺旋云系',
      lat: 47,
      lon: 165,
      color: '#bae6fd',
      priority: 4
    },
    {
      title: '北大西洋温带风暴云带',
      sub: '冰岛低压与西风槽驱动的大尺度锋面云系',
      lat: 54,
      lon: -26,
      color: '#bae6fd',
      priority: 4
    },
    {
      title: '南大洋环球风暴云带',
      sub: '50°S 咆哮西风带连续涡旋云系',
      lat: -53,
      lon: 55,
      color: '#bae6fd',
      priority: 3
    },
    {
      title: '寒流沿岸海洋层积云带',
      sub: '秘鲁寒流冷却底层空气形成大片持久低云冷雾',
      lat: -16,
      lon: -84,
      color: '#cbd5e1',
      priority: 3
    }
  ];
}

/**
 * Compact Right-HUD Term Reference for every active sidebar checkbox!
 */
export const LAYER_TERM_GLOSSARY = {
  showTemp: {
    name: '🌡️ 温度热力',
    color: '#f97316',
    terms: '热赤道 · 青藏高寒核 · 西伯利亚寒极/撒哈拉热极 · 海陆比热温差 · 南极冷极'
  },
  showSolar: {
    name: '☀️ 太阳日照',
    color: '#fde047',
    terms: '太阳直射点(90°) · 晨线/昏线 · 南北回归线(23.44°) · 极昼极夜极圈(66.56°)'
  },
  showAtmos: {
    name: '✨ 大气散射',
    color: '#38bdf8',
    terms: '瑞利散射蓝晕 · 晨昏蒙影霞光 · 对流层顶(8–17km) · 平流层臭氧层 · 卡门线'
  },
  showWindLow: {
    name: '🌬️ 近地面低空风 (10m)',
    color: '#2dd4bf',
    terms: '赤道辐合带(ITCZ) · 东北/东南信风带 · 盛行西风带 · 咆哮西风带 · 东亚/南亚季风 · 极地东风带'
  },
  showWindHigh: {
    name: '✈️ 高空风场 (250hPa)',
    color: '#e879f9',
    terms: '高空西风带(极锋急流 PFJ) · 副热带西风急流(STJ) · 罗斯贝波槽脊 · 高空反信风 · 沃克高空回流 · 热带东风急流(TEJ) · 极地涡旋'
  },
  showWindVert: {
    name: '⬆️⬇️ 垂直升降气流 (高低空循环)',
    color: '#ff5e2b',
    terms: '🔥红橙上升(ITCZ赤道热力上升 · ±60°极锋抬升 · 夏季亚洲热低压) · ❄️亮蓝下沉(±30°副高动力下沉 · 东太沃克下沉 · 冬季西伯利亚冷高压 · 极地冷下沉)'
  },
  showIsobars: {
    name: '📈 海平面等压线',
    color: '#fbbf24',
    terms: '赤道低压槽 · 副热带高压脊 · 1012 hPa 基准线 · 密集等压线强风带 · 60°S 副极地深低压槽'
  },
  showPressure: {
    name: '🧭 季节高低气压中心',
    color: '#fb923c',
    terms: '西伯利亚冷高压 / 亚洲热低压 · 西太平洋副高 · 阿留申低压 · 亚速尔高压 · 冰岛低压 · 南半球三大副高'
  },
  showCells: {
    name: '🔁 三圈环流架构',
    color: '#60a5fa',
    terms: '哈德莱环流(0°–30°) · 费雷尔环流(30°–60°) · 极地环流(60°–90°) · 赤道低压带 · 副高带 · 副极地低压带'
  },
  showOcean: {
    name: '🌊 海洋洋流',
    color: '#ff6b35',
    terms: '黑潮/亲潮 · 湾流/北大西洋暖流/拉布拉多寒流 · 秘鲁/加利福尼亚/加那利/本格拉寒流 · 赤道暖流与逆流 · 索马里季风洋流 · 西风漂流'
  },
  showHumidity: {
    name: '💧 相对湿度',
    color: '#3b82f6',
    terms: 'ITCZ 高湿带 · 撒哈拉/澳洲副高干旱带 · 中亚内陆干旱区 · 东亚夏季风水汽通道 · 西风风暴轴湿润带'
  },
  showClouds: {
    name: '☁️ 卫星云系',
    color: '#e2e8f0',
    terms: 'ITCZ 对流云带 · 副高晴空少云区 · 温带锋面逗号云系 · 南大洋风暴云带 · 寒流层积云冷雾带'
  },
  showStations: {
    name: '📍 关键站点实况',
    color: '#2dd4bf',
    terms: '本地定位气象站 + 全球 24 个代表性气候观测站实时温湿压风'
  },
  showWeatherFX: {
    name: '🌧️ 实时局地 3D 天气',
    color: '#38bdf8',
    terms: '按 WMO 实况自动标注降雨 · 降雪 · 强对流雷暴 · 辐射大雾发生地'
  },
  showDemoTyphoon: {
    name: '🌀 热带气旋',
    color: '#f43f5e',
    terms: '暖心晴空台风眼 · 眼壁强对流云墙 · 北逆南顺螺旋雨带 (600km 真实比例)'
  },
  showStars: {
    name: '🌌 真实星表与银河',
    color: '#a5b4fc',
    terms: 'J2000 恒星光谱 · 银河盘面 · 银心(人马座方向) · 北银极(62.9°倾角)'
  },
  showConstellations: {
    name: '✨ 25 大星座连线',
    color: '#c084fc',
    terms: '黄道十二宫 + 猎户/大熊/小熊/仙后/天鹅/天琴/天鹰/大犬/南十字等 25 星座'
  },
  showConstellationArt: {
    name: '🎨 星座形象示意图',
    color: '#f472b6',
    terms: '古典星图人物与神话动物矢量形象叠合'
  },
  showAsterisms: {
    name: '⭐ 著名亮星与星群',
    color: '#fde047',
    terms: '天狼星/织女星/牛郎星/北极星等一等亮星 · 冬季大三角 · 夏季大三角 · 北斗指极线'
  },
  showEcliptic: {
    name: '🟡 黄道面与天球网格',
    color: '#fbbf24',
    terms: '黄道面(23.44°黄赤交角) · 天赤道 · 春分点/夏至点/秋分点/冬至点 · 北天极/南天极'
  }
};
