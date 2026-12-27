import * as THREE from 'three';

/**
 * High-DPI Luminous Celestial Star-Atlas Vector Artwork Renderer (Stellarium / Hevelius Modern Glow Style)
 * Generates crisp 512x512 transparent artwork textures for all 25 constellations!
 */
const textureCache = new Map();

function setupCanvas(colorHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  // Subtle celestial aura wash at center
  const aura = ctx.createRadialGradient(256, 256, 18, 256, 256, 235);
  aura.addColorStop(0, `${colorHex}26`);
  aura.addColorStop(0.55, `${colorHex}10`);
  aura.addColorStop(1, `${colorHex}00`);
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 512, 512);

  // Crisp glowing engraved star-atlas style
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = colorHex;
  ctx.fillStyle = `${colorHex}24`;
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 3.8;
  return { canvas, ctx };
}

function strokeAndFill(ctx, fn, fillAlpha = true) {
  ctx.beginPath();
  fn(ctx);
  if (fillAlpha) ctx.fill();
  ctx.stroke();
}

const ART_DRAWERS = {
  // 1. 大熊座 (Ursa Major — Striding Great Bear)
  uma: (ctx) => {
    strokeAndFill(ctx, (c) => {
      // Bear body, humped back, snout, ears, four legs & long celestial tail
      c.moveTo(65, 220); // snout
      c.quadraticCurveTo(95, 185, 130, 188); // head
      c.lineTo(142, 168); c.lineTo(156, 182); // ear
      c.quadraticCurveTo(220, 145, 315, 175); // broad back
      c.quadraticCurveTo(385, 165, 455, 198); // long mythical tail (Dipper handle!)
      c.quadraticCurveTo(400, 212, 345, 224);
      c.quadraticCurveTo(368, 280, 385, 360); // rear outer leg
      c.lineTo(352, 368); c.lineTo(326, 295);
      c.lineTo(306, 365); c.lineTo(276, 365); c.lineTo(278, 288); // rear inner leg
      c.quadraticCurveTo(225, 292, 188, 280); // belly
      c.lineTo(175, 368); c.lineTo(145, 368); c.lineTo(145, 285); // front leg
      c.lineTo(105, 345); c.lineTo(80, 335); c.lineTo(118, 260); // raised front paw
      c.quadraticCurveTo(75, 250, 65, 220);
      c.closePath();
    });
    // Fur contour detail lines
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(160, 215); ctx.quadraticCurveTo(235, 195, 310, 215);
    ctx.moveTo(112, 206); ctx.arc(110, 206, 3, 0, Math.PI * 2);
    ctx.stroke();
  },

  // 2. 小熊座 (Ursa Minor — Little Bear)
  umi: (ctx) => {
    strokeAndFill(ctx, (c) => {
      c.moveTo(135, 315); // snout
      c.quadraticCurveTo(158, 275, 198, 276);
      c.lineTo(208, 258); c.lineTo(220, 272); // ear
      c.quadraticCurveTo(275, 255, 330, 268);
      c.quadraticCurveTo(375, 185, 405, 108); // long upturned tail toward Polaris!
      c.quadraticCurveTo(382, 205, 352, 295);
      c.lineTo(358, 368); c.lineTo(330, 368); c.lineTo(315, 316);
      c.quadraticCurveTo(260, 326, 218, 318);
      c.lineTo(205, 368); c.lineTo(178, 368); c.lineTo(178, 322);
      c.quadraticCurveTo(145, 332, 135, 315);
      c.closePath();
    });
  },

  // 3. 仙后座 (Cassiopeia — Seated Queen on Throne)
  cas: (ctx) => {
    // Ornate throne frame
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(130, 395); ctx.lineTo(140, 145); ctx.lineTo(225, 130); ctx.lineTo(235, 265);
    ctx.moveTo(135, 310); ctx.lineTo(335, 310); ctx.lineTo(335, 395);
    ctx.stroke();
    // Seated Queen silhouette + crown
    ctx.lineWidth = 3.6;
    strokeAndFill(ctx, (c) => {
      c.arc(245, 148, 26, 0, Math.PI * 2);
    });
    // Crown
    ctx.beginPath();
    ctx.moveTo(222, 126); ctx.lineTo(230, 102); ctx.lineTo(245, 118); ctx.lineTo(260, 102); ctx.lineTo(268, 126);
    ctx.stroke();
    strokeAndFill(ctx, (c) => {
      c.moveTo(222, 178); c.quadraticCurveTo(185, 240, 178, 308);
      c.lineTo(318, 308); c.quadraticCurveTo(368, 345, 392, 395);
      c.lineTo(265, 395); c.lineTo(245, 330); c.lineTo(295, 245);
      c.quadraticCurveTo(335, 200, 382, 165); // raised arm with mirror
      c.lineTo(365, 152); c.lineTo(282, 208); c.lineTo(266, 178);
      c.closePath();
    });
  },

  // 4. 猎户座 (Orion — Heroic Hunter with Club, Shield & Sword)
  ori: (ctx) => {
    // Head
    strokeAndFill(ctx, (c) => c.arc(256, 128, 24, 0, Math.PI * 2));
    // Torso, belted tunic & striding legs
    strokeAndFill(ctx, (c) => {
      c.moveTo(192, 172); // right shoulder (Betelgeuse)
      c.lineTo(320, 178); // left shoulder (Bellatrix)
      c.lineTo(296, 268); // waist right
      c.lineTo(338, 318); // tunic flare
      c.lineTo(324, 428); c.lineTo(292, 428); c.lineTo(278, 326); // right leg (Rigel)
      c.lineTo(236, 326); c.lineTo(214, 428); c.lineTo(182, 428); c.lineTo(198, 316); // left leg (Saiph)
      c.lineTo(216, 268);
      c.closePath();
    });
    // Raised arm + heavy wooden club
    strokeAndFill(ctx, (c) => {
      c.moveTo(192, 176); c.lineTo(155, 130); c.lineTo(175, 72);
      c.lineTo(198, 66); c.lineTo(182, 134); c.lineTo(208, 172);
      c.closePath();
    });
    // Extended arm + curved Lion-Pelt Shield
    ctx.beginPath();
    ctx.moveTo(320, 180); ctx.lineTo(385, 198);
    ctx.moveTo(382, 126); ctx.quadraticCurveTo(426, 204, 378, 294);
    ctx.quadraticCurveTo(396, 205, 382, 126);
    ctx.stroke();
    // Iconic Orion Belt & hanging Sword!
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(212, 266); ctx.lineTo(300, 266);
    ctx.moveTo(256, 268); ctx.lineTo(252, 355);
    ctx.stroke();
  },

  // 5. 大犬座 (Canis Major — Leaping Great Hound)
  cma: (ctx) => {
    strokeAndFill(ctx, (c) => {
      c.moveTo(148, 140); // nose
      c.lineTo(195, 126); c.lineTo(212, 102); c.lineTo(222, 138); // perked ear
      c.quadraticCurveTo(265, 192, 336, 252); // arched back
      c.quadraticCurveTo(395, 228, 430, 245); // raised tail
      c.quadraticCurveTo(385, 272, 352, 286);
      c.lineTo(398, 388); c.lineTo(368, 396); c.lineTo(318, 315); // hind leg
      c.quadraticCurveTo(255, 295, 212, 250); // chest (Sirius!)
      c.lineTo(145, 310); c.lineTo(122, 295); c.lineTo(185, 224); // leaping foreleg
      c.lineTo(148, 140);
      c.closePath();
    });
  },

  // 6. 小犬座 (Canis Minor — Little Hunting Dog)
  cmi: (ctx) => {
    strokeAndFill(ctx, (c) => {
      c.moveTo(135, 232); c.lineTo(185, 206); c.lineTo(202, 184); c.lineTo(215, 214);
      c.quadraticCurveTo(282, 222, 342, 232);
      c.quadraticCurveTo(378, 202, 396, 212); // wagging tail
      c.lineTo(352, 262); c.lineTo(368, 334); c.lineTo(344, 336); c.lineTo(324, 278);
      c.lineTo(222, 282); c.lineTo(206, 336); c.lineTo(182, 334); c.lineTo(188, 264);
      c.lineTo(135, 232);
      c.closePath();
    });
  },

  // 7. 御夫座 (Auriga — Charioteer with Reins & Helmet)
  aur: (ctx) => {
    strokeAndFill(ctx, (c) => {
      c.arc(256, 138, 28, 0, Math.PI * 2);
    });
    // Crested helmet plume
    ctx.beginPath();
    ctx.moveTo(234, 114); ctx.quadraticCurveTo(256, 74, 288, 108);
    ctx.stroke();
    strokeAndFill(ctx, (c) => {
      c.moveTo(180, 185); c.lineTo(332, 185); c.lineTo(358, 315);
      c.lineTo(306, 405); c.lineTo(206, 405); c.lineTo(154, 315);
      c.closePath();
    });
    // Chariot wheel & curved reins
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(365, 340, 48, 0, Math.PI * 2);
    ctx.moveTo(180, 210); ctx.quadraticCurveTo(105, 250, 112, 335);
    ctx.stroke();
  },

  // 8. 天琴座 (Lyra — Classical Golden Harp)
  lyr: (ctx) => {
    // Curved soundbox & graceful lyre horns
    strokeAndFill(ctx, (c) => {
      c.moveTo(195, 375);
      c.quadraticCurveTo(165, 395, 256, 405);
      c.quadraticCurveTo(347, 395, 317, 375);
      c.quadraticCurveTo(385, 275, 355, 138);
      c.quadraticCurveTo(342, 112, 324, 132);
      c.quadraticCurveTo(338, 245, 294, 332);
      c.lineTo(218, 332);
      c.quadraticCurveTo(174, 245, 188, 132);
      c.quadraticCurveTo(170, 112, 157, 138);
      c.quadraticCurveTo(127, 275, 195, 375);
      c.closePath();
    });
    // Crossbar & 5 vibrating harp strings
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(158, 152); ctx.lineTo(354, 152);
    for (const sx of [216, 236, 256, 276, 296]) {
      ctx.moveTo(sx, 152); ctx.lineTo(sx, 342);
    }
    ctx.stroke();
  },

  // 9. 天鹅座 (Cygnus — Graceful Swan in Full Flight)
  cyg: (ctx) => {
    strokeAndFill(ctx, (c) => {
      c.moveTo(256, 75); // Swan head & beak reaching forward
      c.quadraticCurveTo(270, 95, 266, 205); // long graceful neck
      c.quadraticCurveTo(355, 192, 448, 238); // right outstretched wing
      c.quadraticCurveTo(395, 292, 286, 286);
      c.quadraticCurveTo(280, 355, 296, 425); // tail feathers (Deneb)
      c.lineTo(256, 398); c.lineTo(216, 425);
      c.quadraticCurveTo(232, 355, 226, 286);
      c.quadraticCurveTo(117, 292, 64, 238); // left outstretched wing
      c.quadraticCurveTo(157, 192, 246, 205);
      c.quadraticCurveTo(242, 95, 256, 75);
      c.closePath();
    });
    // Feather line accents
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(120, 248); ctx.quadraticCurveTo(185, 240, 232, 256);
    ctx.moveTo(392, 248); ctx.quadraticCurveTo(327, 240, 280, 256);
    ctx.stroke();
  },

  // 10. 天鹰座 (Aquila — Soaring Imperial Eagle)
  aql: (ctx) => {
    strokeAndFill(ctx, (c) => {
      c.moveTo(256, 108); // sharp hooked eagle head
      c.lineTo(276, 138); c.lineTo(272, 186);
      c.quadraticCurveTo(372, 138, 446, 205); // swept eagle wing
      c.lineTo(418, 236); c.lineTo(432, 258); c.lineTo(385, 274);
      c.lineTo(302, 268); c.lineTo(316, 398); c.lineTo(256, 368); c.lineTo(196, 398);
      c.lineTo(210, 268); c.lineTo(127, 274); c.lineTo(80, 258); c.lineTo(94, 236);
      c.lineTo(66, 205); c.quadraticCurveTo(140, 138, 240, 186);
      c.lineTo(236, 138);
      c.closePath();
    });
  },

  // 11. 牧夫座 (Boötes — Herdsman with Staff)
  boo: (ctx) => {
    strokeAndFill(ctx, (c) => c.arc(256, 118, 24, 0, Math.PI * 2));
    strokeAndFill(ctx, (c) => {
      c.moveTo(195, 165); c.lineTo(318, 165); c.lineTo(298, 295);
      c.lineTo(328, 422); c.lineTo(292, 422); c.lineTo(256, 326);
      c.lineTo(220, 422); c.lineTo(184, 422); c.lineTo(214, 295);
      c.closePath();
    });
    // Shepherd's crook staff
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(358, 415); ctx.lineTo(358, 130); ctx.arc(380, 130, 22, Math.PI, 0, false);
    ctx.moveTo(316, 180); ctx.lineTo(358, 205);
    ctx.stroke();
  },

  // 12. 飞马座 (Pegasus — Winged Horse)
  peg: (ctx) => {
    strokeAndFill(ctx, (c) => {
      c.moveTo(92, 165); // horse muzzle
      c.lineTo(138, 128); c.lineTo(154, 108); c.lineTo(164, 135); // ear
      c.quadraticCurveTo(215, 165, 225, 225); // arched neck
      c.lineTo(378, 225); // horse barrel (Great Square!)
      c.quadraticCurveTo(405, 275, 382, 342);
      c.lineTo(212, 342);
      c.lineTo(155, 415); c.lineTo(126, 402); c.lineTo(174, 322); // rearing front leg 1
      c.lineTo(118, 358); c.lineTo(98, 340); c.lineTo(162, 275); // rearing front leg 2
      c.quadraticCurveTo(148, 215, 92, 165);
      c.closePath();
    });
    // Sweeping Feathered Wing
    strokeAndFill(ctx, (c) => {
      c.moveTo(255, 232);
      c.quadraticCurveTo(318, 110, 432, 118);
      c.quadraticCurveTo(405, 185, 355, 222);
      c.quadraticCurveTo(395, 208, 412, 178);
      c.quadraticCurveTo(348, 255, 255, 268);
      c.closePath();
    });
  },

  // 13. 南十字座 (Crux — Radiant Celestial Southern Cross)
  cru: (ctx) => {
    strokeAndFill(ctx, (c) => {
      c.moveTo(256, 72); c.lineTo(278, 214); c.lineTo(402, 228);
      c.lineTo(278, 252); c.lineTo(256, 438); c.lineTo(234, 252);
      c.lineTo(110, 228); c.lineTo(234, 214);
      c.closePath();
    });
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(256, 232, 62, 0, Math.PI * 2);
    ctx.stroke();
  },

  // 14. 白羊座 (Aries — Golden Ram with Spiraled Horns)
  ari: (ctx) => {
    strokeAndFill(ctx, (c) => {
      c.moveTo(118, 228); // muzzle
      c.quadraticCurveTo(145, 178, 198, 192);
      c.quadraticCurveTo(282, 182, 362, 212); // woolly back
      c.quadraticCurveTo(402, 236, 385, 286);
      c.lineTo(405, 368); c.lineTo(376, 372); c.lineTo(346, 298);
      c.quadraticCurveTo(275, 308, 215, 298);
      c.lineTo(175, 372); c.lineTo(148, 365); c.lineTo(174, 284);
      c.quadraticCurveTo(132, 266, 118, 228);
      c.closePath();
    });
    // Iconic Spiraled Ram Horn
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(168, 188);
    ctx.bezierCurveTo(140, 120, 232, 112, 228, 176);
    ctx.bezierCurveTo(225, 212, 185, 210, 190, 182);
    ctx.stroke();
  },

  // 15. 金牛座 (Taurus — Charging Celestial Bull)
  tau: (ctx) => {
    strokeAndFill(ctx, (c) => {
      c.moveTo(185, 326); // broad snout
      c.lineTo(155, 245); // cheek
      c.quadraticCurveTo(192, 188, 268, 185); // muscular neck & hump
      c.quadraticCurveTo(352, 178, 412, 232);
      c.lineTo(395, 345); c.lineTo(305, 345);
      c.lineTo(252, 412); c.lineTo(222, 400); c.lineTo(255, 336); // charging foreleg
      c.lineTo(185, 326);
      c.closePath();
    });
    // Twin Sweeping Bull Horns!
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(178, 212); ctx.quadraticCurveTo(105, 162, 85, 92);
    ctx.moveTo(228, 192); ctx.quadraticCurveTo(195, 122, 165, 76);
    ctx.stroke();
  },

  // 16. 双子座 (Gemini — Twin Figures Clasping Hands)
  gem: (ctx) => {
    for (const cx of [186, 326]) {
      strokeAndFill(ctx, (c) => c.arc(cx, 124, 24, 0, Math.PI * 2));
      strokeAndFill(ctx, (c) => {
        c.moveTo(cx - 34, 164); c.lineTo(cx + 34, 164); c.lineTo(cx + 28, 295);
        c.lineTo(cx + 38, 418); c.lineTo(cx + 12, 418); c.lineTo(cx, 325);
        c.lineTo(cx - 12, 418); c.lineTo(cx - 38, 418); c.lineTo(cx - 28, 295);
        c.closePath();
      });
    }
    // Joined arms across center
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(220, 195); ctx.lineTo(292, 195);
    ctx.stroke();
  },

  // 17. 巨蟹座 (Cancer — Celestial Crab)
  cnc: (ctx) => {
    // Carapace shell
    strokeAndFill(ctx, (c) => c.ellipse(256, 275, 86, 64, 0, 0, Math.PI * 2));
    // Twin raised pincers
    ctx.lineWidth = 4.2;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(256 + dir * 48, 224);
      ctx.quadraticCurveTo(256 + dir * 105, 165, 256 + dir * 72, 108);
      ctx.moveTo(256 + dir * 82, 154);
      ctx.quadraticCurveTo(256 + dir * 45, 138, 256 + dir * 56, 102);
      ctx.stroke();
      // 3 crab legs per side
      ctx.lineWidth = 2.8;
      for (let k = 0; k < 3; k++) {
        const y0 = 262 + k * 24;
        ctx.beginPath();
        ctx.moveTo(256 + dir * 82, y0);
        ctx.lineTo(256 + dir * 140, y0 + 18);
        ctx.lineTo(256 + dir * 165, y0 + 52);
        ctx.stroke();
      }
      ctx.lineWidth = 4.2;
    }
  },

  // 18. 狮子座 (Leo — Regal Crouching Lion)
  leo: (ctx) => {
    strokeAndFill(ctx, (c) => {
      c.moveTo(106, 206); // lion nose
      c.lineTo(138, 168);
      c.quadraticCurveTo(175, 126, 226, 152); // grand mane crown (Sickle!)
      c.quadraticCurveTo(252, 192, 278, 212);
      c.quadraticCurveTo(335, 204, 385, 232); // strong lion back
      c.lineTo(405, 365); c.lineTo(374, 370); c.lineTo(352, 298);
      c.quadraticCurveTo(280, 305, 216, 294);
      c.lineTo(164, 368); c.lineTo(132, 362); c.lineTo(164, 278);
      c.quadraticCurveTo(118, 256, 106, 206);
      c.closePath();
    });
    // Arched tufted tail + mane curls
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(385, 232); ctx.bezierCurveTo(445, 190, 452, 265, 424, 296);
    ctx.moveTo(172, 165); ctx.quadraticCurveTo(212, 215, 185, 262);
    ctx.stroke();
  },

  // 19. 室女座 (Virgo — Winged Maiden with Wheat Sheaf)
  vir: (ctx) => {
    strokeAndFill(ctx, (c) => c.arc(218, 125, 24, 0, Math.PI * 2));
    // Flowing gown & sweeping angel wing
    strokeAndFill(ctx, (c) => {
      c.moveTo(192, 162); c.lineTo(246, 162);
      c.quadraticCurveTo(292, 265, 336, 405);
      c.lineTo(164, 405); c.quadraticCurveTo(174, 275, 192, 162);
      c.closePath();
    });
    strokeAndFill(ctx, (c) => {
      c.moveTo(242, 178); c.quadraticCurveTo(345, 118, 412, 178);
      c.quadraticCurveTo(368, 245, 272, 252);
      c.closePath();
    });
    // Golden wheat stalk at Spica
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(122, 325); ctx.lineTo(182, 205);
    ctx.moveTo(144, 265); ctx.lineTo(128, 244);
    ctx.moveTo(156, 242); ctx.lineTo(140, 222);
    ctx.stroke();
  },

  // 20. 天秤座 (Libra — Scales of Justice)
  lib: (ctx) => {
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(256, 98); ctx.lineTo(256, 392); // central pillar
    ctx.moveTo(186, 392); ctx.lineTo(326, 392); // base
    ctx.moveTo(114, 152); ctx.quadraticCurveTo(256, 118, 398, 152); // balance beam
    ctx.stroke();
    // Hanging twin pans
    for (const px of [128, 384]) {
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px, 152); ctx.lineTo(px - 44, 294);
      ctx.moveTo(px, 152); ctx.lineTo(px + 44, 294);
      ctx.stroke();
      ctx.lineWidth = 3.6;
      strokeAndFill(ctx, (c) => {
        c.moveTo(px - 52, 294); c.quadraticCurveTo(px, 344, px + 52, 294); c.closePath();
      });
    }
  },

  // 21. 天蝎座 (Scorpius — Iconic S-Curved Scorpion with Stinger)
  sco: (ctx) => {
    // Segmented body curving down into hooked stinger tail!
    strokeAndFill(ctx, (c) => {
      c.moveTo(152, 168); c.quadraticCurveTo(205, 148, 256, 185);
      c.quadraticCurveTo(286, 242, 294, 328);
      c.quadraticCurveTo(318, 398, 382, 384);
      c.quadraticCurveTo(426, 355, 394, 304); // raised venomous stinger!
      c.lineTo(372, 324); c.quadraticCurveTo(382, 354, 356, 356);
      c.quadraticCurveTo(324, 350, 316, 295);
      c.quadraticCurveTo(312, 232, 272, 178);
      c.quadraticCurveTo(212, 198, 152, 168);
      c.closePath();
    });
    // Twin curved claws + legs
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(175, 164); ctx.quadraticCurveTo(106, 128, 92, 184);
    ctx.moveTo(192, 188); ctx.quadraticCurveTo(132, 212, 118, 265);
    ctx.stroke();
  },

  // 22. 人马座 (Sagittarius — Centaur Archer Drawing Bow)
  sgr: (ctx) => {
    // Centaur body + Archer torso
    strokeAndFill(ctx, (c) => c.arc(248, 118, 22, 0, Math.PI * 2));
    strokeAndFill(ctx, (c) => {
      c.moveTo(222, 148); c.lineTo(276, 148); c.lineTo(286, 242);
      c.lineTo(385, 252); c.lineTo(408, 386); c.lineTo(378, 386); c.lineTo(356, 305);
      c.lineTo(256, 308); c.lineTo(205, 386); c.lineTo(176, 378); c.lineTo(222, 282);
      c.closePath();
    });
    // Curved Archer's Bow + Drawn Arrow pointing Left!
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(162, 102); ctx.quadraticCurveTo(96, 192, 162, 286);
    ctx.moveTo(162, 102); ctx.lineTo(232, 192); ctx.lineTo(162, 286); // taut bowstring
    ctx.moveTo(232, 192); ctx.lineTo(74, 192); // arrow shaft
    ctx.moveTo(98, 174); ctx.lineTo(74, 192); ctx.lineTo(98, 210); // arrowhead
    ctx.stroke();
  },

  // 23. 摩羯座 (Capricornus — Mythical Sea-Goat)
  cap: (ctx) => {
    strokeAndFill(ctx, (c) => {
      c.moveTo(105, 215); // goat muzzle
      c.lineTo(148, 176); c.quadraticCurveTo(212, 192, 256, 226);
      c.quadraticCurveTo(342, 225, 392, 186); // curling fishtail
      c.lineTo(432, 152); c.lineTo(416, 218); c.lineTo(438, 252); // tail fin
      c.quadraticCurveTo(368, 286, 272, 298);
      c.lineTo(192, 308); c.lineTo(154, 372); c.lineTo(126, 362); c.lineTo(162, 282);
      c.quadraticCurveTo(122, 256, 105, 215);
      c.closePath();
    });
    // Swept Goat Horns
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(156, 176); ctx.quadraticCurveTo(172, 118, 224, 118);
    ctx.moveTo(172, 182); ctx.quadraticCurveTo(196, 134, 242, 138);
    ctx.stroke();
  },

  // 24. 水瓶座 (Aquarius — Water-Bearer Pouring Starlight Urn)
  aqr: (ctx) => {
    // Classical Amphora Urn tilted sideways
    strokeAndFill(ctx, (c) => {
      c.moveTo(172, 164); c.quadraticCurveTo(222, 112, 295, 148);
      c.quadraticCurveTo(335, 188, 288, 242);
      c.lineTo(246, 252); c.lineTo(195, 205);
      c.closePath();
    });
    // Cascading rippling water streams!
    ctx.lineWidth = 3.6;
    for (let k = 0; k < 3; k++) {
      const ox = 178 + k * 24;
      ctx.beginPath();
      ctx.moveTo(ox, 204 + k * 14);
      ctx.bezierCurveTo(ox - 52, 268, ox + 42, 326, ox - 28, 412);
      ctx.stroke();
    }
  },

  // 25. 双鱼座 (Pisces — Twin Swimming Fishes Linked by Ribbon)
  psc: (ctx) => {
    const drawFish = (cx, cy, rot) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      strokeAndFill(ctx, (c) => {
        c.moveTo(-64, 0);
        c.quadraticCurveTo(-8, -38, 48, -10);
        c.lineTo(78, -32); c.lineTo(66, 0); c.lineTo(78, 32); c.lineTo(48, 10);
        c.quadraticCurveTo(-8, 38, -64, 0);
        c.closePath();
      });
      ctx.restore();
    };
    drawFish(145, 185, -0.35);
    drawFish(368, 165, 1.95);
    // Flowing Knotted Celestial Cord joining both tails at Alrescha (bottom center!)
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(195, 165); ctx.quadraticCurveTo(212, 315, 256, 378);
    ctx.quadraticCurveTo(328, 325, 385, 222);
    ctx.stroke();
  }
};

export function getConstellationArtTexture(id, colorHex = '#38bdf8') {
  const key = `${id}_${colorHex}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const { canvas, ctx } = setupCanvas(colorHex);
  const drawer = ART_DRAWERS[id];
  if (drawer) drawer(ctx);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  textureCache.set(key, tex);
  return tex;
}
