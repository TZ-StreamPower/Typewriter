/* Procedural material rendering (original, no image assets): wood grain tiles and the finished print.
 * Fonts: system CJK serif only (Song/Ming style, the historical type style). No font is bundled; see docs/MOVABLE_TYPE.md. */
(function (root) {
  'use strict';
  const MT = root.MT;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const h2 = (x, y, s) => MT.hash((x * 374761393 + y * 668265263 + s * 2147483647) | 0);
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y, s) => 0.55 * vnoise(x, y, s) + 0.3 * vnoise(x * 2.1, y * 2.1, s + 1) + 0.15 * vnoise(x * 4.3, y * 4.3, s + 2);

  /** periodic value noise (lattice wraps at px,py) so tiles repeat without seams */
  function pnoise(x, y, px, py, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const m = (n, p) => ((n % p) + p) % p;
    const a = h2(m(xi, px), m(yi, py), s), b2 = h2(m(xi + 1, px), m(yi, py), s), c = h2(m(xi, px), m(yi + 1, py), s), d = h2(m(xi + 1, px), m(yi + 1, py), s);
    return a + (b2 - a) * u + (c - a) * v + (a - b2 - c + d) * u * v;
  }
  const pfbm = (u, v, px, py, s) => 0.55 * pnoise(u * px, v * py, px, py, s) + 0.3 * pnoise(u * px * 2, v * py * 2, px * 2, py * 2, s + 1) + 0.15 * pnoise(u * px * 4, v * py * 4, px * 4, py * 4, s + 2);

  /** Seamlessly tileable wood grain as a data URL. base/dark are [r,g,b]. Grain runs vertically (along the block's length). */
  function woodTile(base, dark, seed, size) {
    size = size || 192;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), img = g.createImageData(size, size), d = img.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const warp = pfbm(u, v, 4, 2, seed) * 7;
      const ring = Math.sin(6.2832 * 14 * u + warp * 3.2) * 0.5 + 0.5;
      const fine = pnoise(u * 160, v * 8, 160, 8, seed + 9);
      const t = clamp(ring * 0.5 + fine * 0.35 + pfbm(u, v, 10, 10, seed + 3) * 0.25, 0, 1);
      const i = (y * size + x) * 4;
      for (let k = 0; k < 3; k++) d[i + k] = base[k] + (dark[k] - base[k]) * t;
      d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }

  const SERIF = { s: '"Songti SC","STSong","Noto Serif CJK SC","Noto Serif SC","Source Han Serif SC","SimSun","Songti TC",serif', t: '"Songti TC","STSong","Noto Serif CJK TC","Noto Serif TC","Source Han Serif TC","PMingLiU","MingLiU","SimSun",serif' };
  const serifFor = (script) => SERIF[script === 't' ? 't' : 's'];

  /** Rice-paper surface on a canvas: warm base, soft mottling, bamboo-laid lines, scattered fibres. Deterministic. */
  function paperSurface(g, w, h, seed) {
    g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h);
    const lw = 48, lo = document.createElement('canvas'); lo.width = lo.height = lw;       // mottling at low resolution, upscaled smoothly
    const lg = lo.getContext('2d'), li = lg.createImageData(lw, lw);
    for (let y = 0; y < lw; y++) for (let x = 0; x < lw; x++) {
      const n = fbm(x / 9, y / 9, seed) - 0.5, i = (y * lw + x) * 4;
      if (n > 0) { li.data[i] = 255; li.data[i + 1] = 250; li.data[i + 2] = 236; li.data[i + 3] = n * 0.95 * 255; }
      else { li.data[i] = 148; li.data[i + 1] = 118; li.data[i + 2] = 68; li.data[i + 3] = -n * 0.5 * 255; }
    }
    lg.putImageData(li, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(lo, 0, 0, w, h);
    // Faint Xuanzhi bamboo-screen laid lines
    g.save();
    g.strokeStyle = 'rgba(130,100,60,0.04)'; g.lineWidth = Math.max(0.7, w / 900);
    const step = Math.max(4, Math.round(w / 110));
    for (let y = step; y < h; y += step) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(130,100,60,0.032)';
    for (let x = w / 8; x < w; x += w / 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.restore();
    g.lineWidth = 0.6;
    const nFib = Math.round(w * h / 820);
    for (let i = 0; i < nFib; i++) {
      const x = MT.hash(seed + i * 3) * w, y = MT.hash(seed + i * 3 + 1) * h, a = MT.hash(seed + i * 3 + 2) * Math.PI, len = 4 + MT.hash(seed + i) * 14;
      g.strokeStyle = MT.hash(seed + i * 5) > 0.5 ? 'rgba(255,252,240,0.58)' : 'rgba(140,110,70,0.17)';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + 2, y + Math.sin(a) * len * 0.5 - 2, x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
    }
    const vig = g.createRadialGradient(w * 0.5, h * 0.5, w * 0.34, w * 0.5, h * 0.5, w * 0.74);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(105,80,45,0.09)');
    g.fillStyle = vig; g.fillRect(0, 0, w, h);
  }

  /** Draw the finished print (reading orientation, upright glyphs). `plan` comes from MT.plan(); canvas is square. Returns the canvas. */
  function drawPrint(canvas, plan, opts) {
    const W = canvas.width, g = canvas.getContext('2d'), seed = opts.seed | 0;
    paperSurface(g, W, W, seed);
    const frame = W / 1.14, off = (W - frame) / 2, cell = frame / MT.SIDE;
    const off2 = document.createElement('canvas'); off2.width = off2.height = Math.ceil(cell * 1.4);
    const og = off2.getContext('2d');
    plan.forEach((p, i) => {
      if (!p.ch) return;
      const S = off2.width; og.clearRect(0, 0, S, S); og.globalCompositeOperation = 'source-over';
      og.save(); og.translate(S / 2 + p.dx * cell, S / 2 + p.dy * cell); og.rotate(p.rot);
      if (opts.dir === 'v' && (p.ch === '…' || p.ch === '—')) og.rotate(Math.PI / 2);
      og.font = `${Math.round(cell * 0.8)}px ${serifFor(opts.script)}`; og.textAlign = 'center'; og.textBaseline = 'middle';
      og.fillStyle = '#17120f'; og.shadowColor = 'rgba(23,18,15,0.58)'; og.shadowBlur = cell * 0.04;   // ink bleeds slightly into the fibres
      og.fillText(p.ch, 0, cell * 0.04); og.restore();
      // imperfect transfer: erase blotches and fibre-gaps, more where ink / pressure were low
      og.globalCompositeOperation = 'destination-out'; og.shadowBlur = 0;
      const holes = Math.round(18 + p.speck * 160);
      for (let k = 0; k < holes; k++) {
        const x = MT.hash(seed * 31 + i * 977 + k * 3) * S, y = MT.hash(seed * 37 + i * 971 + k * 3 + 1) * S, r = (0.4 + MT.hash(seed + i * 13 + k) * 1.6) * (W / 700 + 0.3) * (0.6 + p.speck);
        og.fillStyle = `rgba(0,0,0,${0.35 + MT.hash(seed + k + i) * 0.6})`; og.beginPath(); og.arc(x, y, r, 0, 6.283); og.fill();
      }
      og.fillStyle = `rgba(0,0,0,${(1 - p.density) * 0.9})`;                       // overall density
      og.globalCompositeOperation = 'destination-out'; og.fillRect(0, 0, S, S);
      og.globalCompositeOperation = 'source-over';
      g.save(); g.globalCompositeOperation = 'multiply';
      const cx = off + (p.col + 0.5) * cell, cy = off + (p.row + 0.5) * cell;
      g.drawImage(off2, cx - S / 2, cy - S / 2); g.restore();
    });
    // very faint grain over everything so the ink sits in the paper
    g.save(); g.globalAlpha = 0.05; g.fillStyle = '#6b5636';
    for (let i = 0; i < W * 0.6; i++) g.fillRect(MT.hash(seed + i) * W, MT.hash(seed + i + 7) * W, 1, 1);
    g.restore();
    return canvas;
  }

  /** Does the canvas contain any ink? (used by tests) */
  function inkPixels(canvas) {
    const g = canvas.getContext('2d'), d = g.getImageData(0, 0, canvas.width, canvas.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 90 && d[i + 1] < 90) n++;
    return n;
  }

  root.MTRender = { woodTile, drawPrint, paperSurface, serifFor, inkPixels };
})(window);
