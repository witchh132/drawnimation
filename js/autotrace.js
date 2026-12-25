(function (global) {
  'use strict';

  const STUDIO = (global.IbisStudio = global.IbisStudio || {});

  function boxBlurGray(src, w, h) {
    const tmp = new Float32Array(w * h);
    const dst = new Float32Array(w * h);
    // Horizontal
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const xm1 = x > 0 ? x - 1 : 0;
        const xp1 = x < w - 1 ? x + 1 : w - 1;
        tmp[row + x] = (src[row + xm1] + src[row + x] + src[row + xp1]) / 3;
      }
    }
    // Vertical
    for (let y = 0; y < h; y++) {
      const ym1 = y > 0 ? (y - 1) * w : 0;
      const y0 = y * w;
      const yp1 = y < h - 1 ? (y + 1) * w : (h - 1) * w;
      for (let x = 0; x < w; x++) {
        dst[y0 + x] = (tmp[ym1 + x] + tmp[y0 + x] + tmp[yp1 + x]) / 3;
      }
    }
    return dst;
  }

  function extractEdgeMap(srcCanvas, opts = {}) {
    const maxSide = opts.maxSide || 680;
    const scale = Math.min(1, maxSide / Math.max(srcCanvas.width, srcCanvas.height));
    const w = Math.max(16, Math.round(srcCanvas.width * scale));
    const h = Math.max(16, Math.round(srcCanvas.height * scale));

    const work = document.createElement('canvas');
    work.width = w; work.height = h;
    const wCtx = work.getContext('2d');
    wCtx.drawImage(srcCanvas, 0, 0, w, h);
    const rgba = wCtx.getImageData(0, 0, w, h).data;

    let lum = new Float32Array(w * h);
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      const a = rgba[p + 3] / 255;
      alpha[i] = rgba[p + 3];
      // Blend over white so transparent backgrounds stay clean 255
      const r = rgba[p] * a + 255 * (1 - a);
      const g = rgba[p + 1] * a + 255 * (1 - a);
      const b = rgba[p + 2] * a + 255 * (1 - a);
      lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    }

    const smoothPasses = Math.max(0, Math.min(5, opts.smooth ?? 1));
    for (let s = 0; s < smoothPasses; s++) {
      lum = boxBlurGray(lum, w, h);
    }

    const sens = Math.max(5, Math.min(100, opts.sensitivity ?? 55));
    const mode = opts.mode || 'edges'; // 'edges' | 'ink'
    const edges = new Uint8Array(w * h);

    if (mode === 'ink') {
      // Fast integral image for adaptive dark-ink extraction
      const integ = new Float64Array((w + 1) * (h + 1));
      for (let y = 1; y <= h; y++) {
        let rowSum = 0;
        for (let x = 1; x <= w; x++) {
          rowSum += lum[(y - 1) * w + (x - 1)];
          integ[y * (w + 1) + x] = integ[(y - 1) * (w + 1) + x] + rowSum;
        }
      }
      const rad = 7;
      const diffThresh = 38 - (sens / 100) * 30; // 8..38
      const globalCut = 110 + (sens / 100) * 110;
      for (let y = 0; y < h; y++) {
        const y1 = Math.max(0, y - rad);
        const y2 = Math.min(h - 1, y + rad);
        for (let x = 0; x < w; x++) {
          if (alpha[y * w + x] < 20) continue;
          const x1 = Math.max(0, x - rad);
          const x2 = Math.min(w - 1, x + rad);
          const area = (x2 - x1 + 1) * (y2 - y1 + 1);
          const sum =
            integ[(y2 + 1) * (w + 1) + (x2 + 1)] -
            integ[y1 * (w + 1) + (x2 + 1)] -
            integ[(y2 + 1) * (w + 1) + x1] +
            integ[y1 * (w + 1) + x1];
          const localMean = sum / area;
          const v = lum[y * w + x];
          if ((v < localMean - diffThresh && v < 235) || v < globalCut * 0.45) {
            edges[y * w + x] = 1;
          }
        }
      }
    } else {
      // Sobel + Non-Maximum Suppression (crisp 1px outlines)
      const mag = new Float32Array(w * h);
      const dir = new Uint8Array(w * h); // 0:0deg, 1:45deg, 2:90deg, 3:135deg
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = y * w + x;
          const tl = lum[i - w - 1], tc = lum[i - w], tr = lum[i - w + 1];
          const ml = lum[i - 1],                       mr = lum[i + 1];
          const bl = lum[i + w - 1], bc = lum[i + w], br = lum[i + w + 1];

          const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
          const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
          let m = Math.hypot(gx, gy);

          // Also include strong alpha contour edges (PNG cutouts)
          const agx = Math.abs(alpha[i + 1] - alpha[i - 1]);
          const agy = Math.abs(alpha[i + w] - alpha[i - w]);
          m = Math.max(m, (agx + agy) * 1.4);
          mag[i] = m;

          let ang = (Math.atan2(gy, gx) * 180) / Math.PI;
          if (ang < 0) ang += 180;
          if (ang < 22.5 || ang >= 157.5) dir[i] = 0;
          else if (ang < 67.5) dir[i] = 1;
          else if (ang < 112.5) dir[i] = 2;
          else dir[i] = 3;
        }
      }

      const thresh = 175 - (sens / 100) * 145; // 30..175
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = y * w + x;
          const m = mag[i];
          if (m < thresh) continue;
          let m1 = 0, m2 = 0;
          const d = dir[i];
          if (d === 0) { m1 = mag[i - 1]; m2 = mag[i + 1]; }
          else if (d === 1) { m1 = mag[i - w + 1]; m2 = mag[i + w - 1]; }
          else if (d === 2) { m1 = mag[i - w]; m2 = mag[i + w]; }
          else { m1 = mag[i - w - 1]; m2 = mag[i + w + 1]; }
          if (m >= m1 && m >= m2) edges[i] = 1;
        }
      }
    }

    // Remove isolated 1-pixel noise specks
    const clean = new Uint8Array(edges);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (!edges[i]) continue;
        const n =
          edges[i - w - 1] + edges[i - w] + edges[i - w + 1] +
          edges[i - 1] + edges[i + 1] +
          edges[i + w - 1] + edges[i + w] + edges[i + w + 1];
        if (n === 0) clean[i] = 0;
      }
    }

    return { edges: clean, width: w, height: h, scale };
  }

  // Ramer-Douglas-Peucker polyline simplification
  function simplifyRDP(pts, eps) {
    if (pts.length <= 2) return pts;
    const first = pts[0], last = pts[pts.length - 1];
    let maxDist = 0, idx = 0;
    const dx = last.x - first.x, dy = last.y - first.y;
    const lenSq = dx * dx + dy * dy;

    for (let i = 1; i < pts.length - 1; i++) {
      let d;
      if (lenSq < 1e-6) {
        d = Math.hypot(pts[i].x - first.x, pts[i].y - first.y);
      } else {
        const t = Math.max(0, Math.min(1, ((pts[i].x - first.x) * dx + (pts[i].y - first.y) * dy) / lenSq));
        d = Math.hypot(pts[i].x - (first.x + t * dx), pts[i].y - (first.y + t * dy));
      }
      if (d > maxDist) { maxDist = d; idx = i; }
    }

    if (maxDist > eps) {
      const left = simplifyRDP(pts.slice(0, idx + 1), eps);
      const right = simplifyRDP(pts.slice(idx), eps);
      return left.slice(0, -1).concat(right);
    }
    return [first, last];
  }

  const NEIGHBORS = [
    [1, 0], [1, 1], [0, 1], [-1, 1],
    [-1, 0], [-1, -1], [0, -1], [1, -1]
  ];

  // Trace binary edge map into vector polyline strokes (compatible with Jiggle Animation!)
  function traceToStrokes(srcCanvas, destRect, opts = {}, nextSeqId = () => Date.now()) {
    const map = extractEdgeMap(srcCanvas, opts);
    const { edges, width: w, height: h } = map;
    const visited = new Uint8Array(w * h);

    const sx = destRect.w / w;
    const sy = destRect.h / h;
    const ox = destRect.x;
    const oy = destRect.y;

    const chains = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const start = y * w + x;
        if (!edges[start] || visited[start]) continue;

        const chain = [];
        let cx = x, cy = y;
        let lastDir = 0;

        while (true) {
          const cur = cy * w + cx;
          visited[cur] = 1;
          chain.push({ x: ox + cx * sx, y: oy + cy * sy, p: 0.65 });

          let bestDir = -1;
          let bestScore = 999;
          for (let d = 0; d < 8; d++) {
            const nx = cx + NEIGHBORS[d][0];
            const ny = cy + NEIGHBORS[d][1];
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const ni = ny * w + nx;
            if (!edges[ni] || visited[ni]) continue;
            const turn = Math.min(Math.abs(d - lastDir), 8 - Math.abs(d - lastDir));
            if (turn < bestScore) {
              bestScore = turn;
              bestDir = d;
            }
          }
          if (bestDir === -1) break;
          lastDir = bestDir;
          cx += NEIGHBORS[bestDir][0];
          cy += NEIGHBORS[bestDir][1];
          if (chain.length > 2500) break;
        }

        if (chain.length >= 4) {
          const simp = simplifyRDP(chain, Math.max(0.8, 1.35 * Math.min(sx, sy)));
          if (simp.length >= 2) chains.push(simp);
        }
      }
    }

    const brushId = opts.brushId || 'felt-pen';
    const color = opts.color || '#111111';
    const size = Math.max(1, opts.thickness ?? 3);
    const animTagged = !!opts.animTagged;

    return chains.map((pts, idx) => ({
      id: nextSeqId(),
      brushId,
      isEraser: false,
      color,
      size,
      opacity: 1,
      spacing: 0.14,
      jitter: 0,
      hardness: 0.94,
      taperStart: 0.18,
      taperEnd: 0.18,
      animTagged,
      seed: 1000 + idx * 17,
      points: pts
    }));
  }

  // Render clean raster outline canvas (for ultra-dense detail or fast preview)
  function traceToRasterCanvas(srcCanvas, targetW, targetH, destRect, opts = {}) {
    const map = extractEdgeMap(srcCanvas, opts);
    const { edges, width: w, height: h } = map;
    const rgb = STUDIO.Brushes.hexToRgb(opts.color || '#111111');

    const thick = Math.max(1, Math.round(opts.thickness ?? 2));
    let mask = edges;
    if (thick > 1) {
      const passes = Math.min(4, Math.floor(thick / 2));
      for (let pass = 0; pass < passes; pass++) {
        const next = new Uint8Array(mask);
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const p = y * w + x;
            if (mask[p]) continue;
            if (mask[p - 1] || mask[p + 1] || mask[p - w] || mask[p + w]) next[p] = 1;
          }
        }
        mask = next;
      }
    }

    const small = document.createElement('canvas');
    small.width = w; small.height = h;
    const sCtx = small.getContext('2d');
    const img = sCtx.createImageData(w, h);
    const d = img.data;
    for (let i = 0; i < w * h; i++) {
      if (!mask[i]) continue;
      const p = i * 4;
      d[p] = rgb.r; d[p + 1] = rgb.g; d[p + 2] = rgb.b; d[p + 3] = 255;
    }
    sCtx.putImageData(img, 0, 0);

    const out = document.createElement('canvas');
    out.width = targetW; out.height = targetH;
    const oCtx = out.getContext('2d');
    oCtx.drawImage(small, destRect.x, destRect.y, destRect.w, destRect.h);
    return out;
  }

  STUDIO.AutoTrace = {
    extractEdgeMap,
    traceToStrokes,
    traceToRasterCanvas
  };
})(window);
