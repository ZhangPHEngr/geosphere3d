// Real J2000 Astronomical Star Catalog (RA in decimal hours, Dec in degrees, Vmag, Spectral Color)
// & Authentic Stick-Figure Connections for 25 Famous Constellations (Zodiac 12 + Northern/Southern Classics)

// Spectral Class RGB Colors (O/B blue-white -> A white -> F cream -> G yellow -> K orange -> M red-orange)
const SPEC = {
  B: '#9bb8ff',
  A: '#dbe7ff',
  F: '#f8f7ff',
  G: '#fff2cc',
  K: '#ffd08a',
  M: '#ff9b6a'
};

export const CONSTELLATIONS = [
  // ================= 北天与四季经典星座 =================
  {
    id: 'uma',
    name: '大熊座 (北斗七星)',
    en: 'Ursa Major',
    group: '北天指极',
    color: '#38bdf8',
    stars: [
      { id: 'dubhe', name: '天枢', ra: 11.062, dec: 61.751, mag: 1.79, sp: 'K' },
      { id: 'merak', name: '天璇', ra: 11.031, dec: 56.382, mag: 2.37, sp: 'A' },
      { id: 'phecda', name: '天玑', ra: 11.897, dec: 53.695, mag: 2.44, sp: 'A' },
      { id: 'megrez', name: '天权', ra: 12.257, dec: 57.033, mag: 3.31, sp: 'A' },
      { id: 'alioth', name: '玉衡', ra: 12.900, dec: 55.960, mag: 1.77, sp: 'A' },
      { id: 'mizar', name: '开阳', ra: 13.399, dec: 54.925, mag: 2.27, sp: 'A' },
      { id: 'alkaid', name: '摇光', ra: 13.792, dec: 49.313, mag: 1.86, sp: 'B' },
      { id: 'muscida', name: '', ra: 8.504, dec: 60.718, mag: 3.35, sp: 'G' },
      { id: 'talitha', name: '', ra: 8.987, dec: 48.042, mag: 3.14, sp: 'A' }
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6], [0, 7], [7, 8], [8, 1]]
  },
  {
    id: 'umi',
    name: '小熊座 (北极星)',
    en: 'Ursa Minor',
    group: '北天指极',
    color: '#60a5fa',
    stars: [
      { id: 'polaris', name: '北极星 (勾陈一)', ra: 2.530, dec: 89.264, mag: 1.98, sp: 'F' },
      { id: 'yildun', name: '', ra: 17.537, dec: 86.586, mag: 4.35, sp: 'A' },
      { id: 'eps_umi', name: '', ra: 16.766, dec: 82.037, mag: 4.21, sp: 'G' },
      { id: 'zeta_umi', name: '', ra: 15.734, dec: 77.794, mag: 4.32, sp: 'A' },
      { id: 'kochab', name: '帝星 (北极二)', ra: 14.845, dec: 74.156, mag: 2.08, sp: 'K' },
      { id: 'pherkad', name: '', ra: 15.345, dec: 71.834, mag: 3.05, sp: 'A' },
      { id: 'eta_umi', name: '', ra: 16.292, dec: 75.755, mag: 4.95, sp: 'F' }
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]]
  },
  {
    id: 'cas',
    name: '仙后座 (W形)',
    en: 'Cassiopeia',
    group: '北天指极',
    color: '#38bdf8',
    stars: [
      { id: 'caph', name: '王良一', ra: 0.153, dec: 59.150, mag: 2.27, sp: 'F' },
      { id: 'schedar', name: '王良四', ra: 0.675, dec: 56.537, mag: 2.23, sp: 'K' },
      { id: 'gamma_cas', name: '策星', ra: 0.945, dec: 60.717, mag: 2.47, sp: 'B' },
      { id: 'ruchbah', name: '阁道三', ra: 1.430, dec: 60.235, mag: 2.68, sp: 'A' },
      { id: 'segin', name: '阁道二', ra: 1.907, dec: 63.670, mag: 3.37, sp: 'B' }
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4]]
  },
  {
    id: 'ori',
    name: '猎户座',
    en: 'Orion',
    group: '冬季星空',
    color: '#2dd4bf',
    stars: [
      { id: 'betelgeuse', name: '参宿四', ra: 5.919, dec: 7.407, mag: 0.42, sp: 'M' },
      { id: 'bellatrix', name: '参宿五', ra: 5.419, dec: 6.350, mag: 1.64, sp: 'B' },
      { id: 'mintaka', name: '参宿三', ra: 5.533, dec: -0.299, mag: 2.23, sp: 'B' },
      { id: 'alnilam', name: '参宿二', ra: 5.604, dec: -1.202, mag: 1.69, sp: 'B' },
      { id: 'alnitak', name: '参宿一', ra: 5.679, dec: -1.943, mag: 1.77, sp: 'B' },
      { id: 'saiph', name: '参宿六', ra: 5.796, dec: -9.670, mag: 2.09, sp: 'B' },
      { id: 'rigel', name: '参宿七', ra: 5.242, dec: -8.202, mag: 0.13, sp: 'B' },
      { id: 'meissa', name: '觜宿一', ra: 5.586, dec: 9.934, mag: 3.33, sp: 'B' }
    ],
    lines: [[7, 0], [7, 1], [0, 1], [1, 2], [0, 4], [2, 3], [3, 4], [2, 6], [4, 5], [6, 5]]
  },
  {
    id: 'cma',
    name: '大犬座 (天狼星)',
    en: 'Canis Major',
    group: '冬季星空',
    color: '#2dd4bf',
    stars: [
      { id: 'sirius', name: '天狼星', ra: 6.752, dec: -16.716, mag: -1.46, sp: 'A' },
      { id: 'mirzam', name: '', ra: 6.378, dec: -17.956, mag: 1.98, sp: 'B' },
      { id: 'muliphein', name: '', ra: 7.063, dec: -15.633, mag: 4.11, sp: 'B' },
      { id: 'wezen', name: '弧矢一', ra: 7.140, dec: -26.393, mag: 1.84, sp: 'F' },
      { id: 'adhara', name: '弧矢七', ra: 6.977, dec: -28.972, mag: 1.50, sp: 'B' },
      { id: 'aludra', name: '', ra: 7.402, dec: -29.303, mag: 2.45, sp: 'B' }
    ],
    lines: [[1, 0], [0, 2], [0, 3], [3, 4], [3, 5]]
  },
  {
    id: 'cmi',
    name: '小犬座 (南河三)',
    en: 'Canis Minor',
    group: '冬季星空',
    color: '#2dd4bf',
    stars: [
      { id: 'procyon', name: '南河三', ra: 7.655, dec: 5.225, mag: 0.34, sp: 'F' },
      { id: 'gomeisa', name: '南河二', ra: 7.453, dec: 8.289, mag: 2.89, sp: 'B' }
    ],
    lines: [[0, 1]]
  },
  {
    id: 'aur',
    name: '御夫座 (五车二)',
    en: 'Auriga',
    group: '冬季星空',
    color: '#2dd4bf',
    stars: [
      { id: 'capella', name: '五车二', ra: 5.278, dec: 45.998, mag: 0.08, sp: 'G' },
      { id: 'menkalinan', name: '五车三', ra: 5.992, dec: 44.947, mag: 1.90, sp: 'A' },
      { id: 'theta_aur', name: '', ra: 5.995, dec: 37.213, mag: 2.65, sp: 'A' },
      { id: 'elnath_aur', name: '五车五', ra: 5.438, dec: 28.607, mag: 1.65, sp: 'B' },
      { id: 'hassaleh', name: '五车一', ra: 4.950, dec: 33.166, mag: 2.69, sp: 'K' }
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]
  },
  {
    id: 'lyr',
    name: '天琴座 (织女星)',
    en: 'Lyra',
    group: '夏季星空',
    color: '#818cf8',
    stars: [
      { id: 'vega', name: '织女星', ra: 18.616, dec: 38.784, mag: 0.03, sp: 'A' },
      { id: 'eps_lyr', name: '', ra: 18.739, dec: 39.670, mag: 4.67, sp: 'A' },
      { id: 'zeta_lyr', name: '', ra: 18.746, dec: 37.605, mag: 4.36, sp: 'A' },
      { id: 'sheliak', name: '渐台二', ra: 18.835, dec: 33.363, mag: 3.52, sp: 'B' },
      { id: 'sulafat', name: '渐台三', ra: 18.982, dec: 32.690, mag: 3.25, sp: 'B' },
      { id: 'delta_lyr', name: '', ra: 18.908, dec: 36.899, mag: 4.22, sp: 'M' }
    ],
    lines: [[0, 1], [0, 2], [2, 3], [3, 4], [4, 5], [5, 2]]
  },
  {
    id: 'cyg',
    name: '天鹅座 (北十字)',
    en: 'Cygnus',
    group: '夏季星空',
    color: '#818cf8',
    stars: [
      { id: 'deneb', name: '天津四', ra: 20.691, dec: 45.280, mag: 1.25, sp: 'A' },
      { id: 'sadr', name: '天津一', ra: 20.370, dec: 40.257, mag: 2.23, sp: 'F' },
      { id: 'albireo', name: '辇道增七', ra: 19.512, dec: 27.960, mag: 3.08, sp: 'K' },
      { id: 'gienah_cyg', name: '天津九', ra: 20.770, dec: 33.970, mag: 2.48, sp: 'K' },
      { id: 'delta_cyg', name: '天津二', ra: 19.750, dec: 45.131, mag: 2.87, sp: 'B' }
    ],
    lines: [[0, 1], [1, 2], [3, 1], [1, 4]]
  },
  {
    id: 'aql',
    name: '天鹰座 (牛郎星)',
    en: 'Aquila',
    group: '夏季星空',
    color: '#818cf8',
    stars: [
      { id: 'altair', name: '牛郎星 (河鼓二)', ra: 19.846, dec: 8.868, mag: 0.77, sp: 'A' },
      { id: 'tarazed', name: '河鼓三', ra: 19.771, dec: 10.613, mag: 2.72, sp: 'K' },
      { id: 'alshain', name: '河鼓一', ra: 19.922, dec: 6.407, mag: 3.71, sp: 'G' },
      { id: 'zeta_aql', name: '', ra: 19.090, dec: 13.863, mag: 2.99, sp: 'A' },
      { id: 'delta_aql', name: '', ra: 19.425, dec: 3.115, mag: 3.36, sp: 'F' },
      { id: 'lambda_aql', name: '', ra: 19.104, dec: -4.883, mag: 3.43, sp: 'B' },
      { id: 'theta_aql', name: '', ra: 20.188, dec: -0.821, mag: 3.24, sp: 'B' }
    ],
    lines: [[1, 0], [0, 2], [1, 3], [3, 4], [4, 5], [4, 6], [6, 2]]
  },
  {
    id: 'boo',
    name: '牧夫座 (大角星)',
    en: 'Boötes',
    group: '春季星空',
    color: '#34d399',
    stars: [
      { id: 'arcturus', name: '大角星', ra: 14.261, dec: 19.182, mag: -0.05, sp: 'K' },
      { id: 'izar', name: '', ra: 14.750, dec: 27.074, mag: 2.37, sp: 'K' },
      { id: 'delta_boo', name: '', ra: 15.258, dec: 33.315, mag: 3.47, sp: 'G' },
      { id: 'nekkar', name: '', ra: 15.032, dec: 40.391, mag: 3.52, sp: 'G' },
      { id: 'seginus', name: '', ra: 14.535, dec: 38.308, mag: 3.03, sp: 'A' },
      { id: 'rho_boo', name: '', ra: 14.531, dec: 30.371, mag: 3.58, sp: 'K' },
      { id: 'muphrid', name: '', ra: 13.911, dec: 18.398, mag: 2.68, sp: 'G' }
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6]]
  },
  {
    id: 'peg',
    name: '飞马座 (秋季四边形)',
    en: 'Pegasus',
    group: '秋季星空',
    color: '#60a5fa',
    stars: [
      { id: 'markab', name: '室宿一', ra: 23.079, dec: 15.205, mag: 2.49, sp: 'B' },
      { id: 'scheat', name: '室宿二', ra: 23.063, dec: 28.083, mag: 2.42, sp: 'M' },
      { id: 'algenib', name: '壁宿一', ra: 0.221, dec: 15.184, mag: 2.83, sp: 'B' },
      { id: 'alpheratz', name: '壁宿二', ra: 0.140, dec: 29.091, mag: 2.06, sp: 'B' },
      { id: 'enif', name: '危宿三', ra: 21.736, dec: 9.875, mag: 2.38, sp: 'K' },
      { id: 'homam', name: '', ra: 22.691, dec: 10.831, mag: 3.41, sp: 'B' }
    ],
    lines: [[0, 1], [1, 3], [3, 2], [2, 0], [0, 5], [5, 4]]
  },
  {
    id: 'cru',
    name: '南十字座',
    en: 'Crux',
    group: '南天指极',
    color: '#f472b6',
    stars: [
      { id: 'acrux', name: '十字架二', ra: 12.443, dec: -63.099, mag: 0.77, sp: 'B' },
      { id: 'gacrux', name: '十字架一', ra: 12.519, dec: -57.113, mag: 1.63, sp: 'M' },
      { id: 'mimosa', name: '十字架三', ra: 12.795, dec: -59.689, mag: 1.25, sp: 'B' },
      { id: 'imai', name: '十字架四', ra: 12.252, dec: -58.749, mag: 2.79, sp: 'B' }
    ],
    lines: [[0, 1], [2, 3]]
  },

  // ================= 黄道十二宫星座 (12 Zodiac) =================
  {
    id: 'ari',
    name: '白羊座',
    en: 'Aries',
    group: '黄道十二宫',
    color: '#fbbf24',
    stars: [
      { id: 'hamal', name: '娄宿三', ra: 2.120, dec: 23.462, mag: 2.01, sp: 'K' },
      { id: 'sheratan', name: '娄宿一', ra: 1.911, dec: 20.808, mag: 2.64, sp: 'A' },
      { id: 'mesarthim', name: '', ra: 1.892, dec: 19.294, mag: 3.88, sp: 'A' },
      { id: '41ari', name: '', ra: 2.833, dec: 27.260, mag: 3.61, sp: 'B' }
    ],
    lines: [[2, 1], [1, 0], [0, 3]]
  },
  {
    id: 'tau',
    name: '金牛座 (毕宿五)',
    en: 'Taurus',
    group: '黄道十二宫',
    color: '#fbbf24',
    stars: [
      { id: 'aldebaran', name: '毕宿五', ra: 4.599, dec: 16.509, mag: 0.86, sp: 'K' },
      { id: 'elnath', name: '五车五', ra: 5.438, dec: 28.607, mag: 1.65, sp: 'B' },
      { id: 'tianguan', name: '天关', ra: 5.627, dec: 21.143, mag: 3.00, sp: 'B' },
      { id: 'ain', name: '', ra: 4.477, dec: 19.180, mag: 3.53, sp: 'K' },
      { id: 'hyadum1', name: '', ra: 4.330, dec: 15.628, mag: 3.65, sp: 'G' },
      { id: 'alcyone', name: '昴宿六 (七姐妹)', ra: 3.791, dec: 24.105, mag: 2.87, sp: 'B' }
    ],
    lines: [[2, 0], [0, 4], [4, 3], [3, 1], [3, 5]]
  },
  {
    id: 'gem',
    name: '双子座',
    en: 'Gemini',
    group: '黄道十二宫',
    color: '#fbbf24',
    stars: [
      { id: 'castor', name: '北河二', ra: 7.577, dec: 31.888, mag: 1.58, sp: 'A' },
      { id: 'pollux', name: '北河三', ra: 7.755, dec: 28.026, mag: 1.14, sp: 'K' },
      { id: 'alhena', name: '井宿三', ra: 6.629, dec: 16.399, mag: 1.93, sp: 'A' },
      { id: 'wasat', name: '', ra: 7.335, dec: 21.982, mag: 3.53, sp: 'F' },
      { id: 'mebsuta', name: '', ra: 6.732, dec: 25.131, mag: 3.06, sp: 'G' },
      { id: 'tejat', name: '', ra: 6.383, dec: 22.514, mag: 2.87, sp: 'M' }
    ],
    lines: [[0, 1], [0, 4], [4, 5], [1, 3], [3, 2], [4, 3]]
  },
  {
    id: 'cnc',
    name: '巨蟹座',
    en: 'Cancer',
    group: '黄道十二宫',
    color: '#fbbf24',
    stars: [
      { id: 'acubens', name: '', ra: 8.975, dec: 11.858, mag: 4.26, sp: 'A' },
      { id: 'asellus_aus', name: '', ra: 8.745, dec: 18.154, mag: 3.94, sp: 'K' },
      { id: 'asellus_bor', name: '', ra: 8.721, dec: 21.469, mag: 4.66, sp: 'A' },
      { id: 'iota_cnc', name: '', ra: 8.778, dec: 28.760, mag: 4.02, sp: 'G' },
      { id: 'altarf', name: '', ra: 8.275, dec: 9.186, mag: 3.52, sp: 'K' }
    ],
    lines: [[3, 2], [2, 1], [1, 0], [1, 4]]
  },
  {
    id: 'leo',
    name: '狮子座 (轩辕十四)',
    en: 'Leo',
    group: '黄道十二宫',
    color: '#fbbf24',
    stars: [
      { id: 'regulus', name: '轩辕十四', ra: 10.139, dec: 11.967, mag: 1.36, sp: 'B' },
      { id: 'eta_leo', name: '', ra: 10.122, dec: 16.763, mag: 3.48, sp: 'A' },
      { id: 'algieba', name: '轩辕十二', ra: 10.333, dec: 19.842, mag: 2.01, sp: 'K' },
      { id: 'adhafera', name: '', ra: 10.278, dec: 23.417, mag: 3.44, sp: 'F' },
      { id: 'rasalas', name: '', ra: 9.879, dec: 26.007, mag: 3.88, sp: 'K' },
      { id: 'zosma', name: '太微右垣五', ra: 11.235, dec: 20.524, mag: 2.56, sp: 'A' },
      { id: 'chertan', name: '', ra: 11.237, dec: 15.430, mag: 3.33, sp: 'A' },
      { id: 'denebola', name: '五帝座一', ra: 11.818, dec: 14.572, mag: 2.14, sp: 'A' }
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 7], [7, 6], [6, 0], [5, 6]]
  },
  {
    id: 'vir',
    name: '室女座 (角宿一)',
    en: 'Virgo',
    group: '黄道十二宫',
    color: '#fbbf24',
    stars: [
      { id: 'spica', name: '角宿一', ra: 13.420, dec: -11.161, mag: 0.98, sp: 'B' },
      { id: 'porrima', name: '东上相', ra: 12.694, dec: -1.449, mag: 2.74, sp: 'F' },
      { id: 'auva', name: '', ra: 12.927, dec: 3.397, mag: 3.38, sp: 'M' },
      { id: 'vindemiatrix', name: '东次将', ra: 13.036, dec: 10.959, mag: 2.83, sp: 'G' },
      { id: 'heze', name: '', ra: 13.578, dec: -0.596, mag: 3.38, sp: 'A' },
      { id: 'zavijava', name: '', ra: 11.845, dec: 1.765, mag: 3.61, sp: 'F' }
    ],
    lines: [[5, 1], [1, 2], [2, 3], [2, 4], [4, 0], [0, 1]]
  },
  {
    id: 'lib',
    name: '天秤座',
    en: 'Libra',
    group: '黄道十二宫',
    color: '#fbbf24',
    stars: [
      { id: 'zubenelgenubi', name: '氐宿一', ra: 14.848, dec: -16.042, mag: 2.75, sp: 'A' },
      { id: 'zubeneschamali', name: '氐宿四', ra: 15.283, dec: -9.383, mag: 2.61, sp: 'B' },
      { id: 'gamma_lib', name: '', ra: 15.592, dec: -14.790, mag: 3.91, sp: 'K' },
      { id: 'sigma_lib', name: '', ra: 15.068, dec: -25.282, mag: 3.29, sp: 'M' }
    ],
    lines: [[0, 1], [1, 2], [2, 0], [0, 3]]
  },
  {
    id: 'sco',
    name: '天蝎座 (心宿二)',
    en: 'Scorpius',
    group: '黄道十二宫',
    color: '#fbbf24',
    stars: [
      { id: 'graffias', name: '房宿四', ra: 16.091, dec: -19.805, mag: 2.62, sp: 'B' },
      { id: 'dschubba', name: '房宿三', ra: 16.005, dec: -22.622, mag: 2.32, sp: 'B' },
      { id: 'pi_sco', name: '房宿一', ra: 15.981, dec: -26.114, mag: 2.89, sp: 'B' },
      { id: 'antares', name: '心宿二 (大火)', ra: 16.490, dec: -26.432, mag: 1.06, sp: 'M' },
      { id: 'tau_sco', name: '', ra: 16.598, dec: -28.216, mag: 2.82, sp: 'B' },
      { id: 'eps_sco', name: '尾宿二', ra: 16.836, dec: -34.293, mag: 2.29, sp: 'K' },
      { id: 'zeta_sco', name: '', ra: 16.909, dec: -42.361, mag: 3.62, sp: 'K' },
      { id: 'sargas', name: '尾宿五', ra: 17.622, dec: -42.998, mag: 1.87, sp: 'F' },
      { id: 'shaula', name: '尾宿八', ra: 17.560, dec: -37.104, mag: 1.63, sp: 'B' }
    ],
    lines: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]]
  },
  {
    id: 'sgr',
    name: '人马座 (茶壶/银心)',
    en: 'Sagittarius',
    group: '黄道十二宫',
    color: '#fbbf24',
    stars: [
      { id: 'kaus_aus', name: '箕宿三', ra: 18.403, dec: -34.385, mag: 1.85, sp: 'B' },
      { id: 'kaus_med', name: '箕宿二', ra: 18.350, dec: -29.828, mag: 2.70, sp: 'K' },
      { id: 'kaus_bor', name: '斗宿二', ra: 18.466, dec: -25.422, mag: 2.81, sp: 'K' },
      { id: 'nunki', name: '斗宿四', ra: 18.921, dec: -26.297, mag: 2.02, sp: 'B' },
      { id: 'ascella', name: '斗宿六', ra: 19.043, dec: -29.880, mag: 2.60, sp: 'A' },
      { id: 'phi_sgr', name: '斗宿一', ra: 18.761, dec: -26.991, mag: 3.17, sp: 'B' },
      { id: 'alnasl', name: '箕宿一', ra: 18.097, dec: -30.424, mag: 2.99, sp: 'K' }
    ],
    lines: [[6, 1], [6, 0], [0, 1], [1, 2], [2, 5], [5, 3], [3, 4], [4, 0], [5, 0]]
  },
  {
    id: 'cap',
    name: '摩羯座',
    en: 'Capricornus',
    group: '黄道十二宫',
    color: '#fbbf24',
    stars: [
      { id: 'algedi', name: '', ra: 20.301, dec: -12.545, mag: 3.57, sp: 'G' },
      { id: 'dabih', name: '牛宿一', ra: 20.350, dec: -14.781, mag: 3.08, sp: 'K' },
      { id: 'omega_cap', name: '', ra: 20.864, dec: -26.919, mag: 4.12, sp: 'M' },
      { id: 'deneb_alg', name: '垒壁阵四', ra: 21.784, dec: -16.127, mag: 2.85, sp: 'A' },
      { id: 'nashira', name: '', ra: 21.668, dec: -16.662, mag: 3.68, sp: 'A' }
    ],
    lines: [[0, 1], [1, 2], [2, 4], [4, 3], [3, 1]]
  },
  {
    id: 'aqr',
    name: '水瓶座',
    en: 'Aquarius',
    group: '黄道十二宫',
    color: '#fbbf24',
    stars: [
      { id: 'sadalmelik', name: '危宿一', ra: 22.096, dec: -0.320, mag: 2.96, sp: 'G' },
      { id: 'sadalsuud', name: '虚宿一', ra: 21.526, dec: -5.571, mag: 2.91, sp: 'G' },
      { id: 'sadachbia', name: '', ra: 22.361, dec: -1.387, mag: 3.84, sp: 'A' },
      { id: 'skat', name: '', ra: 22.911, dec: -15.821, mag: 3.27, sp: 'A' },
      { id: 'albali', name: '', ra: 20.795, dec: -9.496, mag: 3.77, sp: 'A' }
    ],
    lines: [[4, 1], [1, 0], [0, 2], [2, 3]]
  },
  {
    id: 'psc',
    name: '双鱼座',
    en: 'Pisces',
    group: '黄道十二宫',
    color: '#fbbf24',
    stars: [
      { id: 'alrescha', name: '外屏七', ra: 2.034, dec: 2.764, mag: 3.82, sp: 'A' },
      { id: 'eta_psc', name: '', ra: 1.525, dec: 15.346, mag: 3.62, sp: 'G' },
      { id: 'nu_psc', name: '', ra: 1.690, dec: 5.488, mag: 4.45, sp: 'K' },
      { id: 'omega_psc', name: '', ra: 23.989, dec: 6.863, mag: 4.03, sp: 'F' },
      { id: 'gamma_psc', name: '', ra: 23.286, dec: 3.282, mag: 3.70, sp: 'G' },
      { id: 'iota_psc', name: '', ra: 23.666, dec: 5.626, mag: 4.13, sp: 'F' }
    ],
    lines: [[1, 2], [2, 0], [0, 3], [3, 5], [5, 4]]
  }
];

// Iconic Seasonal Asterisms (冬季大三角 & 夏季大三角 & 北斗指北线!)
export const FAMOUS_ASTERISMS = [
  {
    name: '冬季大三角',
    color: '#2dd4bf',
    pts: [
      { ra: 5.919, dec: 7.407 },   // Betelgeuse 参宿四
      { ra: 6.752, dec: -16.716 }, // Sirius 天狼星
      { ra: 7.655, dec: 5.225 },   // Procyon 南河三
      { ra: 5.919, dec: 7.407 }
    ]
  },
  {
    name: '夏季大三角',
    color: '#a78bfa',
    pts: [
      { ra: 18.616, dec: 38.784 }, // Vega 织女星
      { ra: 20.691, dec: 45.280 }, // Deneb 天津四
      { ra: 19.846, dec: 8.868 },  // Altair 牛郎星
      { ra: 18.616, dec: 38.784 }
    ]
  },
  {
    name: '北斗指北线 (天璇→天枢→北极星)',
    color: '#60a5fa',
    pts: [
      { ra: 11.031, dec: 56.382 }, // Merak 天璇
      { ra: 11.062, dec: 61.751 }, // Dubhe 天枢
      { ra: 2.530, dec: 89.264 }   // Polaris 北极星
    ]
  }
];

export function getSpectralColor(sp) {
  return SPEC[sp] || '#f1f5f9';
}

/**
 * Compute approximate Greenwich Mean Sidereal Time (in hours, 0..24) from month, day, utcHour
 * Used to align the 3D Celestial Sphere accurately with Earth's real rotation!
 */
export function computeGMSTHours(month, day, utcHour) {
  const approxDoy = (month - 1) * 30.44 + (day || 15);
  // Vernal Equinox (~March 21, day 80) has GMST ≈ 0h at 12:00 UTC -> RA 0h faces opposite Sun
  const siderealOffset = ((approxDoy - 80) / 365.2422) * 24.0;
  return (((utcHour - 12.0) + siderealOffset) % 24 + 24) % 24;
}
