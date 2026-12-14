(function (global) {
  'use strict';

  const STUDIO = (global.IbisStudio = global.IbisStudio || {});

  // Deterministic fast PRNG for reproducible textures & boil frames
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(hex) {
    const clean = (hex || '#000000').replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map(c => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function hslToCss(h, s, l, a = 1) {
    return `hsla(${((h % 360) + 360) % 360}, ${s}%, ${l}%, ${a})`;
  }

  const BRUSHES = [
    // --- VIDEO SIGNATURE & INK PENS ---
    {
      id: 'felt-pen',
      name: 'Felt Pen',
      cat: 'ink',
      desc: 'Tinta spidol halus (seperti di video)',
      engine: 'round',
      defaultSize: 8,
      spacing: 0.08,
      hardness: 0.92,
      taperStart: 0.25,
      taperEnd: 0.35,
      jitter: 0.02,
      pressureSize: 0.55
    },
    {
      id: 'wobbly-pen',
      name: 'Wobbly Pen',
      cat: 'ink',
      desc: 'Garis organik bergetar natural (video)',
      engine: 'wobbly',
      defaultSize: 7,
      spacing: 0.1,
      hardness: 0.9,
      taperStart: 0.2,
      taperEnd: 0.25,
      jitter: 0.14,
      pressureSize: 0.5
    },
    {
      id: 'sticky-ink',
      name: 'Sticky Ink',
      cat: 'ink',
      desc: 'Tinta pekat ekspresif tebal-tipis (video)',
      engine: 'sticky',
      defaultSize: 10,
      spacing: 0.08,
      hardness: 0.96,
      taperStart: 0.45,
      taperEnd: 0.5,
      jitter: 0.04,
      pressureSize: 0.85
    },
    {
      id: 'g-pen',
      name: 'Dip Pen (G-Pen)',
      cat: 'ink',
      desc: 'Lineart manga klasik ujung tajam',
      engine: 'round',
      defaultSize: 6,
      spacing: 0.06,
      hardness: 1.0,
      taperStart: 0.65,
      taperEnd: 0.75,
      jitter: 0,
      pressureSize: 0.85
    },
    {
      id: 'mapping-pen',
      name: 'Mapping Pen',
      cat: 'ink',
      desc: 'Pena detail manga super halus',
      engine: 'round',
      defaultSize: 3.5,
      spacing: 0.06,
      hardness: 0.98,
      taperStart: 0.6,
      taperEnd: 0.7,
      jitter: 0,
      pressureSize: 0.7
    },
    {
      id: 'genius-pen',
      name: 'Genius Pen',
      cat: 'ink',
      desc: 'Tinta komik bulat mulus anti-patah',
      engine: 'round',
      defaultSize: 9,
      spacing: 0.07,
      hardness: 0.94,
      taperStart: 0.3,
      taperEnd: 0.35,
      jitter: 0,
      pressureSize: 0.4
    },
    {
      id: 'fineliner',
      name: 'Technical Fineliner',
      cat: 'ink',
      desc: 'Ketebalan konsisten untuk arsitek/komik',
      engine: 'round',
      defaultSize: 3,
      spacing: 0.08,
      hardness: 1.0,
      taperStart: 0,
      taperEnd: 0,
      jitter: 0,
      pressureSize: 0.05
    },
    {
      id: 'calligraphy',
      name: 'Calligraphy Nib',
      cat: 'ink',
      desc: 'Ujung miring 45° ala kaligrafi',
      engine: 'chisel',
      angle: -Math.PI / 4,
      aspect: 0.28,
      defaultSize: 18,
      spacing: 0.05,
      hardness: 0.98,
      taperStart: 0.1,
      taperEnd: 0.1,
      jitter: 0,
      pressureSize: 0.25
    },
    {
      id: 'fountain-pen',
      name: 'Fountain Pen',
      cat: 'ink',
      desc: 'Tinta pulpen klasik dengan bleed halus',
      engine: 'round',
      defaultSize: 5,
      spacing: 0.08,
      hardness: 0.86,
      taperStart: 0.35,
      taperEnd: 0.4,
      jitter: 0.01,
      pressureSize: 0.6
    },

    // --- PENCIL & DRY MEDIA ---
    {
      id: 'charcoal',
      name: 'Charcoal',
      cat: 'pencil',
      desc: 'Arang bertekstur kasar dramatis (video)',
      engine: 'grain',
      grainDensity: 14,
      grainSpread: 0.62,
      defaultSize: 18,
      spacing: 0.14,
      hardness: 0.55,
      taperStart: 0.15,
      taperEnd: 0.2,
      jitter: 0.12,
      pressureSize: 0.5
    },
    {
      id: 'crayon',
      name: 'Crayon',
      cat: 'pencil',
      desc: 'Krayon lilin berbutir hangat (video)',
      engine: 'grain',
      grainDensity: 18,
      grainSpread: 0.52,
      wax: true,
      defaultSize: 16,
      spacing: 0.12,
      hardness: 0.72,
      taperStart: 0.1,
      taperEnd: 0.15,
      jitter: 0.08,
      pressureSize: 0.45
    },
    {
      id: 'pencil-hb',
      name: 'Pencil (HB)',
      cat: 'pencil',
      desc: 'Pensil grafit sketsa standar',
      engine: 'grain',
      grainDensity: 9,
      grainSpread: 0.45,
      defaultSize: 4,
      spacing: 0.1,
      hardness: 0.75,
      taperStart: 0.3,
      taperEnd: 0.35,
      jitter: 0.05,
      pressureSize: 0.45
    },
    {
      id: 'pencil-4b',
      name: 'Sketch Pencil (4B)',
      cat: 'pencil',
      desc: 'Pensil sketsa lembut & gelap untuk shading',
      engine: 'grain',
      grainDensity: 15,
      grainSpread: 0.58,
      defaultSize: 9,
      spacing: 0.1,
      hardness: 0.6,
      taperStart: 0.25,
      taperEnd: 0.3,
      jitter: 0.08,
      pressureSize: 0.55
    },
    {
      id: 'mech-pencil',
      name: 'Mechanical Pencil',
      cat: 'pencil',
      desc: 'Pensil mekanik 0.5mm presisi',
      engine: 'grain',
      grainDensity: 6,
      grainSpread: 0.25,
      defaultSize: 2.5,
      spacing: 0.09,
      hardness: 0.9,
      taperStart: 0.2,
      taperEnd: 0.2,
      jitter: 0.02,
      pressureSize: 0.3
    },
    {
      id: 'chalk',
      name: 'Pastel Chalk',
      cat: 'pencil',
      desc: 'Kapur pastel lembut bertepung',
      engine: 'grain',
      grainDensity: 22,
      grainSpread: 0.75,
      defaultSize: 24,
      spacing: 0.16,
      hardness: 0.35,
      taperStart: 0.1,
      taperEnd: 0.1,
      jitter: 0.15,
      pressureSize: 0.4
    },

    // --- PAINT, MARKER & AIRBRUSH ---
    {
      id: 'alcohol-marker',
      name: 'Alcohol Marker',
      cat: 'paint',
      desc: 'Spidol Copic semi-transparan berlapis',
      engine: 'marker',
      defaultSize: 22,
      spacing: 0.08,
      hardness: 0.85,
      taperStart: 0.05,
      taperEnd: 0.05,
      jitter: 0,
      pressureSize: 0.2,
      alphaMul: 0.48
    },
    {
      id: 'chisel-marker',
      name: 'Chisel Highlighter',
      cat: 'paint',
      desc: 'Stabilo lebar ujung miring',
      engine: 'chisel',
      angle: -0.35,
      aspect: 0.35,
      defaultSize: 28,
      spacing: 0.06,
      hardness: 0.88,
      taperStart: 0,
      taperEnd: 0,
      jitter: 0,
      pressureSize: 0.1,
      alphaMul: 0.42
    },
    {
      id: 'watercolor-wet',
      name: 'Watercolor (Wet)',
      cat: 'paint',
      desc: 'Cat air basah dengan tepi pigmen lembut',
      engine: 'watercolor',
      defaultSize: 28,
      spacing: 0.14,
      hardness: 0.35,
      taperStart: 0.1,
      taperEnd: 0.15,
      jitter: 0.08,
      pressureSize: 0.45,
      alphaMul: 0.38
    },
    {
      id: 'gouache',
      name: 'Gouache / Watercolor Mix',
      cat: 'paint',
      desc: 'Cat air pekat bergaya lukisan anime',
      engine: 'round',
      defaultSize: 22,
      spacing: 0.1,
      hardness: 0.65,
      taperStart: 0.2,
      taperEnd: 0.2,
      jitter: 0.03,
      pressureSize: 0.55,
      alphaMul: 0.82
    },
    {
      id: 'acrylic',
      name: 'Acrylic Paint',
      cat: 'paint',
      desc: 'Sapuan cat akrilik tebal berkarakter',
      engine: 'bristle',
      bristles: 9,
      defaultSize: 24,
      spacing: 0.08,
      hardness: 0.88,
      taperStart: 0.15,
      taperEnd: 0.25,
      jitter: 0.04,
      pressureSize: 0.5
    },
    {
      id: 'oil-bristle',
      name: 'Oil Bristle',
      cat: 'paint',
      desc: 'Kuas bulu minyak paralel klasik',
      engine: 'bristle',
      bristles: 14,
      defaultSize: 28,
      spacing: 0.07,
      hardness: 0.92,
      taperStart: 0.2,
      taperEnd: 0.3,
      jitter: 0.05,
      pressureSize: 0.55
    },
    {
      id: 'airbrush-soft',
      name: 'Airbrush (Soft)',
      cat: 'paint',
      desc: 'Semprotan gradasi halus untuk blush & glow',
      engine: 'airbrush',
      defaultSize: 48,
      spacing: 0.12,
      hardness: 0.1,
      taperStart: 0,
      taperEnd: 0,
      jitter: 0,
      pressureSize: 0.3,
      alphaMul: 0.45
    },
    {
      id: 'airbrush-particle',
      name: 'Airbrush (Particle)',
      cat: 'paint',
      desc: 'Semprotan bintik partikel halus',
      engine: 'spray',
      sprayCount: 24,
      defaultSize: 42,
      spacing: 0.18,
      hardness: 0.7,
      taperStart: 0,
      taperEnd: 0,
      jitter: 0.2,
      pressureSize: 0.25
    },
    {
      id: 'ink-splatter',
      name: 'Ink Splatter',
      cat: 'paint',
      desc: 'Cipratan tinta acak ekspresif',
      engine: 'splatter',
      defaultSize: 34,
      spacing: 0.35,
      hardness: 0.95,
      taperStart: 0,
      taperEnd: 0,
      jitter: 0.45,
      pressureSize: 0.4
    },

    // --- FX, PIXEL & MANGA ---
    {
      id: 'pixel-art',
      name: 'Pixel Brush',
      cat: 'fx',
      desc: 'Kuas pixel kotak tajam untuk pixel art',
      engine: 'pixel',
      defaultSize: 8,
      spacing: 0.2,
      hardness: 1.0,
      taperStart: 0,
      taperEnd: 0,
      jitter: 0,
      pressureSize: 0
    },
    {
      id: 'neon-glow',
      name: 'Neon Glow Pen',
      cat: 'fx',
      desc: 'Garis neon bercahaya terang di inti',
      engine: 'neon',
      defaultSize: 10,
      spacing: 0.08,
      hardness: 0.9,
      taperStart: 0.2,
      taperEnd: 0.25,
      jitter: 0,
      pressureSize: 0.4
    },
    {
      id: 'rainbow-pen',
      name: 'Rainbow Spectrum',
      cat: 'fx',
      desc: 'Warna pelangi berubah otomatis sepanjang garis',
      engine: 'rainbow',
      defaultSize: 12,
      spacing: 0.08,
      hardness: 0.95,
      taperStart: 0.25,
      taperEnd: 0.3,
      jitter: 0,
      pressureSize: 0.5
    },
    {
      id: 'dashed-line',
      name: 'Stitch / Dashed Pen',
      cat: 'fx',
      desc: 'Garis putus-putus / jahitan rapi',
      engine: 'dashed',
      defaultSize: 6,
      spacing: 1.5,
      hardness: 0.98,
      taperStart: 0,
      taperEnd: 0,
      jitter: 0,
      pressureSize: 0.1
    },
    {
      id: 'screentone',
      name: 'Manga Screentone',
      cat: 'fx',
      desc: 'Pola titik halftone manga klasik',
      engine: 'screentone',
      defaultSize: 32,
      spacing: 0.28,
      hardness: 1.0,
      taperStart: 0,
      taperEnd: 0,
      jitter: 0,
      pressureSize: 0.2
    },
    {
      id: 'sparkle',
      name: 'Sparkle Starlight',
      cat: 'fx',
      desc: 'Taburan kilau bintang anime',
      engine: 'sparkle',
      defaultSize: 26,
      spacing: 0.55,
      hardness: 0.9,
      taperStart: 0,
      taperEnd: 0,
      jitter: 0.55,
      pressureSize: 0.4
    },
    {
      id: 'foliage',
      name: 'Leaf & Foliage',
      cat: 'fx',
      desc: 'Stempel daun acak untuk latar alam',
      engine: 'foliage',
      defaultSize: 28,
      spacing: 0.42,
      hardness: 0.95,
      taperStart: 0,
      taperEnd: 0,
      jitter: 0.5,
      pressureSize: 0.35
    },
    {
      id: 'speed-hatch',
      name: 'Speed Hatching',
      cat: 'fx',
      desc: 'Garis arsiran paralel gaya komik/video',
      engine: 'hatch',
      defaultSize: 18,
      spacing: 0.1,
      hardness: 0.95,
      taperStart: 0.2,
      taperEnd: 0.25,
      jitter: 0.06,
      pressureSize: 0.4
    }
  ];

  const CATEGORIES = [
    { id: 'all', label: 'Semua (32)' },
    { id: 'ink', label: 'Tinta & Pen' },
    { id: 'pencil', label: 'Pensil' },
    { id: 'paint', label: 'Cat & Marker' },
    { id: 'fx', label: 'FX & Manga' }
  ];

  function getById(id) {
    return BRUSHES.find(b => b.id === id) || BRUSHES[0];
  }

  // Reusable scratch buffer so translucent strokes don't blotch at point joints
  let _scratch = null;
  function getScratch(w, h) {
    if (!_scratch) _scratch = document.createElement('canvas');
    if (_scratch.width !== w || _scratch.height !== h) {
      _scratch.width = w;
      _scratch.height = h;
    }
    return _scratch;
  }

  // Compute tapered radius along normalized stroke index t in [0..1]
  function computePointRadius(stroke, brush, pt, t, thicknessScale = 1) {
    const base = (stroke.size || brush.defaultSize) * 0.5;
    const pFactor = brush.pressureSize || 0;
    const pressure = pt.p !== undefined ? pt.p : 0.65;
    const pMult = 1 - pFactor + pFactor * (0.25 + pressure * 1.15);

    let taperMult = 1;
    const ts = (stroke.taperStart ?? brush.taperStart ?? 0) * 0.35;
    const te = (stroke.taperEnd ?? brush.taperEnd ?? 0) * 0.35;
    if (ts > 0.01 && t < ts) {
      taperMult *= Math.max(0.12, Math.sin((t / ts) * (Math.PI / 2)));
    }
    if (te > 0.01 && t > 1 - te) {
      taperMult *= Math.max(0.12, Math.sin(((1 - t) / te) * (Math.PI / 2)));
    }

    return Math.max(0.35, base * pMult * taperMult * thicknessScale);
  }

  // Draw one brush stamp at (x, y) with radius r
  function drawStamp(ctx, brush, x, y, r, angle, color, rgb, rand, stepIndex, hardness) {
    const eng = brush.engine;

    if (eng === 'round' || eng === 'marker' || eng === 'sticky' || eng === 'wobbly') {
      if (hardness >= 0.88) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const inner = Math.max(0, r * hardness * 0.8);
        const g = ctx.createRadialGradient(x, y, inner, x, y, r);
        g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},1)`);
        g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (eng === 'chisel') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(brush.angle || -Math.PI / 4);
      ctx.fillStyle = color;
      const w = r * 2;
      const h = Math.max(1.2, w * (brush.aspect || 0.3));
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
      return;
    }

    if (eng === 'grain') {
      const count = brush.grainDensity || 12;
      const spread = brush.grainSpread || 0.55;
      ctx.fillStyle = color;
      for (let i = 0; i < count; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = Math.pow(rand(), 0.7) * r * (0.5 + spread);
        const gx = x + Math.cos(ang) * dist;
        const gy = y + Math.sin(ang) * dist;
        const gr = Math.max(0.6, r * (0.14 + rand() * 0.24));
        ctx.globalAlpha = brush.wax ? (0.35 + rand() * 0.55) : (0.22 + rand() * 0.45);
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }

    if (eng === 'watercolor') {
      const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r * 1.15);
      g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0.35)`);
      g.addColorStop(0.75, `rgba(${rgb.r},${rgb.g},${rgb.b},0.55)`);
      g.addColorStop(0.95, `rgba(${rgb.r},${rgb.g},${rgb.b},0.72)`);
      g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.15, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (eng === 'bristle') {
      const n = brush.bristles || 10;
      const perp = angle + Math.PI / 2;
      ctx.fillStyle = color;
      for (let i = 0; i < n; i++) {
        const frac = (i / (n - 1)) - 0.5;
        const offset = frac * r * 1.85 + (rand() - 0.5) * r * 0.18;
        const bx = x + Math.cos(perp) * offset;
        const by = y + Math.sin(perp) * offset;
        const br = Math.max(0.7, (r / n) * (1.1 + rand() * 0.7));
        ctx.globalAlpha = 0.5 + rand() * 0.5;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }

    if (eng === 'airbrush') {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.3);
      g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},0.28)`);
      g.addColorStop(0.5, `rgba(${rgb.r},${rgb.g},${rgb.b},0.1)`);
      g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (eng === 'spray') {
      const n = brush.sprayCount || 20;
      ctx.fillStyle = color;
      for (let i = 0; i < n; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = rand() * r * 1.25;
        const sx = x + Math.cos(ang) * dist;
        const sy = y + Math.sin(ang) * dist;
        ctx.globalAlpha = 0.25 + rand() * 0.65;
        ctx.fillRect(sx, sy, 1.4 + rand() * 1.4, 1.4 + rand() * 1.4);
      }
      ctx.globalAlpha = 1;
      return;
    }

    if (eng === 'splatter') {
      ctx.fillStyle = color;
      const drops = 5 + Math.floor(rand() * 6);
      for (let i = 0; i < drops; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = rand() * r * 1.6;
        const dr = Math.max(1, r * (0.08 + rand() * 0.34));
        ctx.beginPath();
        ctx.arc(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, dr, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (eng === 'pixel') {
      const s = Math.max(2, Math.round(r * 2));
      const px = Math.round(x / s) * s;
      const py = Math.round(y / s) * s;
      ctx.fillStyle = color;
      ctx.fillRect(px - s / 2, py - s / 2, s, s);
      return;
    }

    if (eng === 'neon') {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = Math.max(8, r * 2.4);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.8, r * 0.42), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (eng === 'rainbow') {
      ctx.fillStyle = hslToCss(stepIndex * 6, 92, 56, 1);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (eng === 'dashed') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      const len = Math.max(4, r * 2.2);
      const th = Math.max(1.5, r * 0.8);
      ctx.fillRect(-len / 2, -th / 2, len, th);
      ctx.restore();
      return;
    }

    if (eng === 'screentone') {
      const grid = Math.max(5, Math.round(r * 0.38));
      const dotR = Math.max(1.1, grid * 0.34);
      ctx.fillStyle = color;
      const x0 = Math.floor((x - r) / grid) * grid;
      const y0 = Math.floor((y - r) / grid) * grid;
      for (let gx = x0; gx <= x + r; gx += grid) {
        for (let gy = y0; gy <= y + r; gy += grid) {
          const dx = gx - x;
          const dy = gy - y;
          if (dx * dx + dy * dy <= r * r) {
            ctx.beginPath();
            ctx.arc(gx, gy, dotR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      return;
    }

    if (eng === 'sparkle') {
      ctx.save();
      const sx = x + (rand() - 0.5) * r * 1.4;
      const sy = y + (rand() - 0.5) * r * 1.4;
      const sr = Math.max(2.5, r * (0.35 + rand() * 0.65));
      ctx.translate(sx, sy);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * sr, Math.sin(a) * sr);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * sr * 0.24, Math.sin(a + Math.PI / 4) * sr * 0.24);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (eng === 'foliage') {
      ctx.save();
      const leaves = 3;
      ctx.fillStyle = color;
      for (let i = 0; i < leaves; i++) {
        const lx = x + (rand() - 0.5) * r * 1.3;
        const ly = y + (rand() - 0.5) * r * 1.3;
        const lr = Math.max(2, r * (0.28 + rand() * 0.32));
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.globalAlpha = 0.65 + rand() * 0.35;
        ctx.beginPath();
        ctx.ellipse(0, 0, lr, lr * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (eng === 'hatch') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.65);
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, r * 0.14);
      for (let k = -2; k <= 2; k++) {
        const off = k * r * 0.36;
        ctx.beginPath();
        ctx.moveTo(off, -r * 0.9);
        ctx.lineTo(off, r * 0.9);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Render an entire stroke onto targetCtx, optionally using animation perturbations
  function renderStroke(targetCtx, stroke, animOpts = null) {
    const pts = stroke.points;
    if (!pts || pts.length === 0) return;

    const brush = getById(stroke.brushId);
    const isEraser = !!stroke.isEraser;
    const strokeOpacity = (stroke.opacity ?? 1) * (brush.alphaMul ?? 1);
    const thicknessScale = animOpts?.thicknessScale ?? 1;
    const perturb = animOpts?.perturbPoint || null;
    const extraJitter = animOpts?.extraJitter ?? 0;

    // Determine whether we need offscreen buffer (for eraser or clean opacity without overlap artifacts)
    const needsBuffer = !isEraser && strokeOpacity < 0.99 && brush.engine !== 'marker' && brush.engine !== 'watercolor' && brush.engine !== 'airbrush';

    let ctx = targetCtx;
    let scratch = null;
    if (needsBuffer) {
      scratch = getScratch(targetCtx.canvas.width, targetCtx.canvas.height);
      ctx = scratch.getContext('2d');
      ctx.clearRect(0, 0, scratch.width, scratch.height);
    }

    ctx.save();
    if (isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = stroke.opacity ?? 1;
    } else if (!needsBuffer) {
      ctx.globalAlpha = strokeOpacity;
    }

    const color = isEraser ? '#000000' : (stroke.color || '#111111');
    const rgb = hexToRgb(color);
    const rand = mulberry32((stroke.seed || 12345) + (animOpts?.seedOffset || 0));
    const spacingFrac = Math.max(0.03, stroke.spacing ?? brush.spacing ?? 0.1);
    const jitterAmt = (stroke.jitter ?? brush.jitter ?? 0) + extraJitter;
    const hardness = stroke.hardness ?? brush.hardness ?? 0.9;

    // Build perturbed point list
    const workPts = perturb
      ? pts.map((pt, i) => perturb(pt, i, stroke))
      : pts;

    if (workPts.length === 1) {
      const p0 = workPts[0];
      const r0 = computePointRadius(stroke, brush, p0, 0.5, thicknessScale);
      drawStamp(ctx, brush, p0.x, p0.y, r0, 0, color, rgb, rand, 0, hardness);
    } else {
      let stepIndex = 0;
      let carry = 0;

      for (let i = 1; i < workPts.length; i++) {
        const a = workPts[i - 1];
        const b = workPts[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.01) continue;
        const angle = Math.atan2(dy, dx);

        let d = carry;
        while (d <= dist) {
          const segT = d / dist;
          const totalT = (i - 1 + segT) / Math.max(1, workPts.length - 1);
          const ptInterp = {
            x: a.x + dx * segT,
            y: a.y + dy * segT,
            p: (a.p ?? 0.65) + ((b.p ?? 0.65) - (a.p ?? 0.65)) * segT
          };

          let r = computePointRadius(stroke, brush, ptInterp, totalT, thicknessScale);
          if (brush.engine === 'wobbly') {
            r *= 0.85 + Math.sin(stepIndex * 0.9 + (stroke.seed || 1)) * 0.22;
          } else if (brush.engine === 'sticky') {
            r *= 0.8 + Math.abs(Math.sin(stepIndex * 0.45)) * 0.42;
          }

          const stepDist = Math.max(1.1, r * 2 * spacingFrac);
          const jx = jitterAmt > 0 ? (rand() - 0.5) * r * 2.2 * jitterAmt : 0;
          const jy = jitterAmt > 0 ? (rand() - 0.5) * r * 2.2 * jitterAmt : 0;

          drawStamp(ctx, brush, ptInterp.x + jx, ptInterp.y + jy, r, angle, color, rgb, rand, stepIndex, hardness);
          stepIndex++;
          d += stepDist;
        }
        carry = d - dist;
      }
    }

    ctx.restore();

    if (needsBuffer && scratch) {
      targetCtx.save();
      targetCtx.globalAlpha = strokeOpacity;
      targetCtx.drawImage(scratch, 0, 0);
      targetCtx.restore();
    }
  }

  // Generate thumbnail preview for brush list item
  function renderPreview(canvas, brush) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pts = [];
    const n = 22;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      pts.push({
        x: 8 + t * (canvas.width - 16),
        y: canvas.height / 2 + Math.sin(t * Math.PI * 2) * 5.5,
        p: 0.35 + Math.sin(t * Math.PI) * 0.65
      });
    }
    const previewSize = Math.min(13, Math.max(3, brush.defaultSize * 0.55));
    renderStroke(ctx, {
      brushId: brush.id,
      color: '#1e293b',
      size: previewSize,
      opacity: 1,
      taperStart: brush.taperStart,
      taperEnd: brush.taperEnd,
      spacing: brush.spacing,
      jitter: brush.jitter,
      hardness: brush.hardness,
      seed: 77,
      points: pts
    });
  }

  STUDIO.Brushes = {
    list: BRUSHES,
    categories: CATEGORIES,
    getById,
    renderStroke,
    renderPreview,
    hexToRgb
  };
})(window);
