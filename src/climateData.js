// Real-Time Local Geolocation, Open-Meteo Global Weather, WMO Weather Decoder & Active Cyclone Service

export const GLOBAL_STATIONS = [
  { id: 'beijing', name: '北京', en: 'Beijing', lat: 39.9, lon: 116.4, elev: 43, zone: '温带季风气候', belt: '中纬西风/东亚季风区', current: '近海陆架流' },
  { id: 'shanghai', name: '上海', en: 'Shanghai', lat: 31.23, lon: 121.47, elev: 4, zone: '亚热带季风气候', belt: '季风环流/副热带边缘', current: '黑潮分支暖流' },
  { id: 'lhasa', name: '拉萨', en: 'Lhasa', lat: 29.65, lon: 91.1, elev: 3650, zone: '高原山地气候', belt: '青藏高原热力区', current: '内陆高原' },
  { id: 'urumqi', name: '乌鲁木齐', en: 'Urumqi', lat: 43.82, lon: 87.61, elev: 800, zone: '温带大陆性气候', belt: '盛行西风背风/亚欧内陆', current: '内陆干旱区' },
  { id: 'hongkong', name: '香港', en: 'Hong Kong', lat: 22.32, lon: 114.17, elev: 32, zone: '亚热带季风气候', belt: '信风-季风交汇/台风多发', current: '南海暖流' },
  { id: 'tokyo', name: '东京', en: 'Tokyo', lat: 35.68, lon: 139.77, elev: 40, zone: '亚热带季风气候', belt: '中纬西风/东亚季风', current: '日本暖流 (黑潮)' },
  { id: 'singapore', name: '新加坡', en: 'Singapore', lat: 1.35, lon: 103.82, elev: 15, zone: '热带雨林气候', belt: '赤道低气压带 (ITCZ)', current: '赤道暖流' },
  { id: 'mumbai', name: '孟买', en: 'Mumbai', lat: 19.08, lon: 72.88, elev: 14, zone: '热带季风气候', belt: '南亚季风区 (西南季风)', current: '北印度洋季风洋流' },
  { id: 'riyadh', name: '利雅得', en: 'Riyadh', lat: 24.71, lon: 46.67, elev: 612, zone: '热带沙漠气候', belt: '副热带高气压带', current: '内陆荒漠' },
  { id: 'london', name: '伦敦', en: 'London', lat: 51.51, lon: -0.13, elev: 11, zone: '温带海洋性气候', belt: '盛行西风带', current: '北大西洋暖流' },
  { id: 'reykjavik', name: '雷克雅未克', en: 'Reykjavik', lat: 64.15, lon: -21.94, elev: 14, zone: '温带海洋性/亚极地', belt: '副极地低气压带 (冰岛低压)', current: '伊尔明厄尔暖流' },
  { id: 'moscow', name: '莫斯科', en: 'Moscow', lat: 55.75, lon: 37.62, elev: 156, zone: '温带大陆性气候', belt: '极地东风与西风交界', current: '亚欧大陆腹地' },
  { id: 'athens', name: '雅典', en: 'Athens', lat: 37.98, lon: 23.73, elev: 70, zone: '地中海气候', belt: '副高与西风带交替控制', current: '地中海暖水' },
  { id: 'cairo', name: '开罗', en: 'Cairo', lat: 30.04, lon: 31.24, elev: 23, zone: '热带沙漠气候', belt: '副热带高气压带/东北信风', current: '尼罗河三角洲' },
  { id: 'nairobi', name: '内罗毕', en: 'Nairobi', lat: -1.29, lon: 36.82, elev: 1795, zone: '热带草原气候 (高原)', belt: '东非高原信风带', current: '内陆高原' },
  { id: 'capetown', name: '开普敦', en: 'Cape Town', lat: -33.92, lon: 18.42, elev: 25, zone: '地中海气候', belt: '南半球西风与副高交替', current: '本格拉寒流/厄加勒斯暖流' },
  { id: 'newyork', name: '纽约', en: 'New York', lat: 40.71, lon: -74.01, elev: 10, zone: '温带大陆性湿润气候', belt: '盛行西风带', current: '墨西哥湾暖流/拉布拉多寒流' },
  { id: 'sanfrancisco', name: '旧金山', en: 'San Francisco', lat: 37.77, lon: -122.42, elev: 16, zone: '地中海气候', belt: '西风与副高交替', current: '加利福尼亚寒流' },
  { id: 'miami', name: '迈阿密', en: 'Miami', lat: 25.76, lon: -80.19, elev: 2, zone: '热带季风气候', belt: '东北信风/飓风通道', current: '墨西哥湾暖流起点' },
  { id: 'manaus', name: '马瑙斯', en: 'Manaus', lat: -3.12, lon: -60.02, elev: 92, zone: '热带雨林气候', belt: '赤道低气压带 (亚马孙)', current: '赤道低压对流区' },
  { id: 'lima', name: '利马', en: 'Lima', lat: -12.05, lon: -77.04, elev: 154, zone: '热带沙漠气候', belt: '东南信风背风岸', current: '秘鲁寒流 (洪堡寒流)' },
  { id: 'rio', name: '里约热内卢', en: 'Rio de Janeiro', lat: -22.91, lon: -43.17, elev: 11, zone: '热带草原/湿润气候', belt: '东南信风迎风岸', current: '巴西暖流' },
  { id: 'sydney', name: '悉尼', en: 'Sydney', lat: -33.87, lon: 151.21, elev: 19, zone: '亚热带湿润气候', belt: '东南信风/温带系统', current: '东澳大利亚暖流' },
  { id: 'mcmurdo', name: '麦克默多站', en: 'McMurdo', lat: -77.85, lon: 166.67, elev: 10, zone: '极地冰原气候', belt: '极地高气压带/极地东风', current: '南极环流' }
];

const CURRENT_VARS = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'precipitation',
  'rain',
  'snowfall',
  'weather_code',
  'surface_pressure',
  'cloud_cover',
  'wind_speed_10m',
  'wind_direction_10m',
  'shortwave_radiation'
].join(',');

/**
 * Decode WMO Weather Interpretation Code into structured Chinese description + 3D visual type
 */
export function decodeWmoWeather(code) {
  if (code === 0) return { label: '晴朗', icon: '☀️', type: 'clear' };
  if (code === 1) return { label: '大部晴朗', icon: '🌤️', type: 'clear' };
  if (code === 2) return { label: '局部多云', icon: '⛅', type: 'cloudy' };
  if (code === 3) return { label: '阴天', icon: '☁️', type: 'overcast' };
  if (code === 45 || code === 48) return { label: '雾 / 冻雾', icon: '🌫️', type: 'fog' };
  if ([51, 53, 55, 56, 57].includes(code)) return { label: '毛毛雨', icon: '🌦️', type: 'rain' };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: code >= 65 || code === 82 ? '大到暴雨' : '降雨', icon: '🌧️', type: 'rain' };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: code === 75 || code === 86 ? '大雪' : '降雪', icon: '❄️', type: 'snow' };
  if ([95, 96, 99].includes(code)) return { label: '雷暴强对流', icon: '⛈️', type: 'storm' };
  return { label: '多云', icon: '⛅', type: 'cloudy' };
}

/**
 * Detect user's local location via IP geolocation (with timezone fallback).
 */
export async function detectLocalLocation() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json', { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const g = await res.json();
      const lat = parseFloat(g.latitude);
      const lon = parseFloat(g.longitude);
      if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
        const cityName = g.city || g.region || g.country || '本地位置';
        return {
          id: 'local_user',
          isLocal: true,
          name: `📍 本地 · ${cityName}`,
          en: g.country ? `${cityName}, ${g.country}` : cityName,
          lat,
          lon,
          elev: 20,
          zone: inferClimateZone(lat, 18, 60),
          belt: inferWindBelt(lat),
          current: '实时本地定位'
        };
      }
    }
  } catch {
    // Fallback by browser IANA timezone
  }

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  const tzFallback = {
    'Asia/Shanghai': { name: '📍 本地 · 上海/华东', en: 'Asia/Shanghai', lat: 31.23, lon: 121.47 },
    'Asia/Chongqing': { name: '📍 本地 · 重庆', en: 'Asia/Chongqing', lat: 29.56, lon: 106.55 },
    'Asia/Hong_Kong': { name: '📍 本地 · 香港', en: 'Asia/Hong_Kong', lat: 22.32, lon: 114.17 },
    'Asia/Taipei': { name: '📍 本地 · 台北', en: 'Asia/Taipei', lat: 25.03, lon: 121.56 },
    'Asia/Tokyo': { name: '📍 本地 · 东京', en: 'Asia/Tokyo', lat: 35.68, lon: 139.77 },
    'America/New_York': { name: '📍 本地 · 纽约', en: 'America/New_York', lat: 40.71, lon: -74.01 },
    'America/Los_Angeles': { name: '📍 本地 · 洛杉矶', en: 'America/Los_Angeles', lat: 34.05, lon: -118.24 },
    'Europe/London': { name: '📍 本地 · 伦敦', en: 'Europe/London', lat: 51.51, lon: -0.13 }
  };
  const fb = tzFallback[tz] || { name: '📍 本地 · 北京', en: tz || 'Local Timezone', lat: 39.9, lon: 116.4 };
  return {
    id: 'local_user',
    isLocal: true,
    ...fb,
    elev: 30,
    zone: inferClimateZone(fb.lat, 18, 60),
    belt: inferWindBelt(fb.lat),
    current: '基于本地时区定位'
  };
}

/**
 * Query real-time active global tropical cyclones (GDACS official disaster/cyclone API).
 * Returns [] if no active cyclones exist right now — so we NEVER fake a typhoon when none exists!
 */
export async function fetchActiveTropicalCyclones() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://www.gdacs.org/gdacsapi/api/events/geteventlist/MAP?eventlist=TC', { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = await res.json();
    const features = json?.features || [];
    const now = Date.now();
    const active = [];

    for (const f of features) {
      const props = f.properties || {};
      const coords = f.geometry?.coordinates;
      if (!coords || coords.length < 2) continue;
      // Only include cyclones active within the last 4 days
      const toDate = props.todate ? Date.parse(props.todate) : 0;
      const isCurrent = props.iscurrent === 'true' || props.iscurrent === true || (toDate && now - toDate < 4 * 86400 * 1000);
      if (!isCurrent) continue;

      const lon = coords[0];
      const lat = coords[1];
      active.push({
        name: props.name || props.eventname || '活跃热带气旋',
        lat,
        lon,
        hemisphere: lat >= 0 ? 1 : -1,
        alertLevel: props.alertlevel || 'Green',
        windKmh: props.severitydata?.severity || 110
      });
    }
    return active;
  } catch {
    // Offline or blocked -> report zero confirmed active cyclones
    return [];
  }
}

/**
 * Fetch real-time climate & weather data for local city + all 24 global stations in one batch call.
 */
export async function fetchAllStationsLive(localStation = null) {
  const targetStations = localStation ? [localStation, ...GLOBAL_STATIONS] : GLOBAL_STATIONS;
  const lats = targetStations.map((s) => s.lat).join(',');
  const lons = targetStations.map((s) => s.lon).join(',');
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=${CURRENT_VARS}&timezone=auto`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data) ? data : [data];

    return targetStations.map((station, i) => {
      const entry = list[i];
      const c = entry?.current;
      if (!c) {
        const est = estimateStationData(station);
        return { ...station, live: false, ...est, weather: decodeWmoWeather(est.weatherCode) };
      }
      const wInfo = decodeWmoWeather(c.weather_code ?? 0);
      return {
        ...station,
        zone: station.isLocal ? inferClimateZone(station.lat, c.temperature_2m, c.relative_humidity_2m) : station.zone,
        elev: Math.round(entry.elevation ?? station.elev ?? 0),
        live: true,
        temp: c.temperature_2m,
        apparentTemp: c.apparent_temperature,
        humidity: c.relative_humidity_2m,
        pressure: Math.round(c.surface_pressure),
        cloud: c.cloud_cover,
        precip: c.precipitation ?? 0,
        rain: c.rain ?? 0,
        snowfall: c.snowfall ?? 0,
        weatherCode: c.weather_code ?? 0,
        weather: wInfo,
        windSpeed: +(c.wind_speed_10m / 3.6).toFixed(1),
        windDir: c.wind_direction_10m,
        radiation: Math.round(c.shortwave_radiation ?? 0),
        updatedAt: c.time
      };
    });
  } catch (err) {
    console.warn('Open-Meteo batch fetch failed, using physical fallback:', err.message);
    return targetStations.map((s) => {
      const est = estimateStationData(s);
      return { ...s, live: false, ...est, weather: decodeWmoWeather(est.weatherCode) };
    });
  }
}

export async function fetchPointClimate(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=${CURRENT_VARS}&timezone=auto`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const c = data.current;
    const wInfo = decodeWmoWeather(c.weather_code ?? 0);
    return {
      live: true,
      lat,
      lon,
      elev: Math.round(data.elevation ?? 0),
      temp: c.temperature_2m,
      apparentTemp: c.apparent_temperature,
      humidity: c.relative_humidity_2m,
      pressure: Math.round(c.surface_pressure),
      cloud: c.cloud_cover,
      precip: c.precipitation ?? 0,
      rain: c.rain ?? 0,
      snowfall: c.snowfall ?? 0,
      weatherCode: c.weather_code ?? 0,
      weather: wInfo,
      windSpeed: +(c.wind_speed_10m / 3.6).toFixed(1),
      windDir: c.wind_direction_10m,
      radiation: Math.round(c.shortwave_radiation ?? 0),
      zone: inferClimateZone(lat, c.temperature_2m, c.relative_humidity_2m),
      belt: inferWindBelt(lat)
    };
  } catch {
    const est = estimateStationData({ lat, lon, elev: 0 });
    return {
      live: false,
      lat,
      lon,
      elev: 0,
      ...est,
      weather: decodeWmoWeather(est.weatherCode),
      zone: inferClimateZone(lat, est.temp, est.humidity),
      belt: inferWindBelt(lat)
    };
  }
}

export function estimateStationData({ lat, elev = 0 }) {
  const absLat = Math.abs(lat);
  const month = new Date().getMonth() + 1;
  const season = Math.sin(((month - 4) / 12) * Math.PI * 2);
  const baseTemp = 26 - 0.56 * absLat + (lat >= 0 ? 1 : -1) * season * 10 - (elev / 1000) * 6.5;
  const humidity = absLat < 12 ? 82 : absLat < 32 ? 38 : absLat < 60 ? 64 : 48;
  const pressure = 1013 - (absLat < 10 ? 5 : absLat < 35 ? -8 : absLat < 65 ? 10 : -5) - elev * 0.11;
  const weatherCode = humidity > 78 ? 61 : humidity > 60 ? 2 : 0;
  return {
    temp: +baseTemp.toFixed(1),
    apparentTemp: +baseTemp.toFixed(1),
    humidity: Math.round(humidity),
    pressure: Math.round(pressure),
    cloud: Math.round(humidity * 0.7),
    precip: humidity > 78 ? 1.2 : 0,
    rain: humidity > 78 && baseTemp > 0 ? 1.2 : 0,
    snowfall: humidity > 78 && baseTemp <= 0 ? 0.8 : 0,
    weatherCode,
    windSpeed: +(4 + (absLat > 35 && absLat < 60 ? 6 : 2)).toFixed(1),
    windDir: absLat < 30 ? (lat >= 0 ? 55 : 125) : absLat < 60 ? 255 : 65,
    radiation: Math.max(0, Math.round(650 * Math.cos((absLat * Math.PI) / 180)))
  };
}

export function inferWindBelt(lat) {
  const a = Math.abs(lat);
  if (a < 10) return '赤道低气压带 (ITCZ)';
  if (a < 30) return lat >= 0 ? '东北信风带' : '东南信风带';
  if (a < 38) return '副热带高气压带';
  if (a < 60) return lat >= 0 ? '北半球盛行西风带' : '南半球盛行西风带';
  if (a < 70) return '副极地低气压带';
  return '极地高气压带 / 极地东风';
}

export function inferClimateZone(lat, temp, humidity) {
  const a = Math.abs(lat);
  if (a > 66.5) return '极地气候';
  if (a < 15 && humidity > 70) return '热带雨林/湿润气候';
  if (a >= 15 && a <= 35 && humidity < 45) return '热带/亚热带沙漠气候';
  if (temp < 0) return '寒带/高山气候';
  if (a >= 35 && a <= 60 && humidity > 65) return '温带海洋性/季风气候';
  return '中纬度大陆/过渡气候';
}

export function degToCompass(deg) {
  const dirs = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}
