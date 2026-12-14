/*
 * Procedural Tunisian limestone, zellige and flag for the wall of names.
 * Generator written for Athar (mur_des_martyrs_3d prototype); bake.mjs runs it
 * once in a browser and writes the maps to public/wall/gl/stone/, so the page
 * only downloads images and never generates anything at load.
 * Plain browser script: defines window.WallStone.
 */
(() => {
const StoneGen = (() => {
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

  // One octave of seamless (tileable) value noise added into `out`
  function addNoise(out, W, H, cx, cy, amp, rand) {
    const grid = new Float32Array(cx * cy);
    for (let i = 0; i < grid.length; i++) grid[i] = rand() * 2 - 1;
    const xi0 = new Int32Array(W), xi1 = new Int32Array(W), xf = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      const g = (x / W) * cx, i = Math.floor(g);
      xi0[x] = i % cx; xi1[x] = (i + 1) % cx; xf[x] = fade(g - i);
    }
    for (let y = 0; y < H; y++) {
      const g = (y / H) * cy, j = Math.floor(g), fy = fade(g - j);
      const r0 = (j % cy) * cx, r1 = ((j + 1) % cy) * cx, row = y * W;
      for (let x = 0; x < W; x++) {
        const u = xf[x];
        const a0 = grid[r0 + xi0[x]], b0 = grid[r0 + xi1[x]];
        const a1 = grid[r1 + xi0[x]], b1 = grid[r1 + xi1[x]];
        const t0 = a0 + (b0 - a0) * u, t1 = a1 + (b1 - a1) * u;
        out[row + x] += amp * (t0 + (t1 - t0) * fy);
      }
    }
  }

  // Fractal noise. cy0 = lattice cells across the height; sx > 1 stretches features horizontally
  function fbm(W, H, cy0, octaves, gain, rand, sx = 1) {
    const out = new Float32Array(W * H);
    const aspect = W / H;
    let amp = 1, cy = cy0, norm = 0;
    for (let o = 0; o < octaves; o++) {
      const cyi = Math.max(1, Math.round(cy));
      const cxi = Math.max(1, Math.round((cyi * aspect) / sx));
      if (cyi > H / 2 || cxi > W / 2) break;
      addNoise(out, W, H, cxi, cyi, amp, rand);
      norm += amp; amp *= gain; cy = cy * 2.03 + 1;
    }
    const inv = 1.6 / norm;
    for (let i = 0; i < out.length; i++) out[i] *= inv;
    return out;
  }

  // Separable box blur (wrap = seamless tile, otherwise clamped edges)
  function blur(src, W, H, r, passes, wrap) {
    const a = Float32Array.from(src), b = new Float32Array(src.length);
    const inv = 1 / (2 * r + 1);
    const ixW = new Int32Array(W + 2 * r + 2), ixH = new Int32Array(H + 2 * r + 2);
    for (let k = 0; k < ixW.length; k++) { const v = k - r - 1; ixW[k] = wrap ? ((v % W) + W) % W : Math.min(W - 1, Math.max(0, v)); }
    for (let k = 0; k < ixH.length; k++) { const v = k - r - 1; ixH[k] = wrap ? ((v % H) + H) % H : Math.min(H - 1, Math.max(0, v)); }
    const o = r + 1;
    for (let p = 0; p < passes; p++) {
      for (let y = 0; y < H; y++) {
        const row = y * W; let s = 0;
        for (let k = -r; k <= r; k++) s += a[row + ixW[k + o]];
        for (let x = 0; x < W; x++) {
          b[row + x] = s * inv;
          s += a[row + ixW[x + r + 1 + o]] - a[row + ixW[x - r + o]];
        }
      }
      const col = new Float32Array(H);
      for (let x = 0; x < W; x++) {
        for (let y = 0; y < H; y++) col[y] = b[y * W + x];
        let s = 0;
        for (let k = -r; k <= r; k++) s += col[ixH[k + o]];
        for (let y = 0; y < H; y++) {
          a[y * W + x] = s * inv;
          s += col[ixH[y + r + 1 + o]] - col[ixH[y - r + o]];
        }
      }
    }
    return a;
  }

  // Height field (mm) -> tangent-space normal map (OpenGL convention, canvas rows top->bottom)
  function heightToNormal(h, W, H, pxmm, strength, wrap) {
    const out = new Uint8ClampedArray(W * H * 4);
    const k = strength / (2 * pxmm) * 0.25;
    for (let y = 0; y < H; y++) {
      const ym = wrap ? (y - 1 + H) % H : Math.max(0, y - 1);
      const yp = wrap ? (y + 1) % H : Math.min(H - 1, y + 1);
      const rm = ym * W, r0 = y * W, rp = yp * W;
      for (let x = 0; x < W; x++) {
        const xm = wrap ? (x - 1 + W) % W : Math.max(0, x - 1);
        const xp = wrap ? (x + 1) % W : Math.min(W - 1, x + 1);
        const tl = h[rm + xm], tc = h[rm + x], tr = h[rm + xp];
        const ml = h[r0 + xm], mr = h[r0 + xp];
        const bl = h[rp + xm], bc = h[rp + x], br = h[rp + xp];
        const nx = -((tr + 2 * mr + br) - (tl + 2 * ml + bl)) * k;
        const ny = ((bl + 2 * bc + br) - (tl + 2 * tc + tr)) * k;
        const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        const o = (r0 + x) * 4;
        out[o] = (nx * inv * 0.5 + 0.5) * 255;
        out[o + 1] = (ny * inv * 0.5 + 0.5) * 255;
        out[o + 2] = (inv * 0.5 + 0.5) * 255;
        out[o + 3] = 255;
      }
    }
    return out;
  }

  // Tunisian limestone palette (sRGB 0..1): cream, buff, honey, grey-beige, near-white
  const LIMESTONE = [
    [0.835, 0.775, 0.665, 0.32],
    [0.820, 0.752, 0.632, 0.22],
    [0.828, 0.748, 0.612, 0.12],
    [0.800, 0.770, 0.705, 0.14],
    [0.852, 0.808, 0.720, 0.20]
  ];
  function pickColor(rand, palette) {
    let t = rand(), acc = 0;
    for (const c of palette) { acc += c[3]; if (t <= acc) return c; }
    return palette[0];
  }

  /**
   * Seamless ashlar limestone wall (or plain dressed stone when joints:false).
   * Tile = tileW x tileH metres. Returns RGBA byte arrays: albedo (sRGB), normal, orm (AO, rough, metal).
   */
  function ashlar(o) {
    const W = o.W, H = o.H, N = W * H;
    const ppm = W / o.tileW, pxmm = 1000 / ppm;
    const rand = mulberry32(o.seed || 1);
    const joints = o.joints !== false;
    const courses = o.courses || 5;
    const rowH = H / courses;
    const minLen = o.minLen || 0.6, maxLen = o.maxLen || 1.35;

    // ---------- Masonry layout (staggered joints, wraps seamlessly) ----------
    const rows = [];
    const blocks = [];
    for (let r = 0; r < courses; r++) {
      let chosen = null;
      for (let attempt = 0; attempt < 80; attempt++) {
        const lens = []; let sum = 0;
        while (sum < W) { const l = ppm * (minLen + rand() * (maxLen - minLen)); lens.push(l); sum += l; }
        const s = W / sum; let x = 0;
        const shift = rand() * W;
        const pos = lens.map(l => { const p = (x + shift) % W; x += l * s; return p; }).sort((a, b) => a - b);
        chosen = pos;
        const okWith = prev => !prev || pos.every(p => prev.every(q => { const d = Math.abs(p - q); return Math.min(d, W - d) > 0.24 * ppm; }));
        if (okWith(rows[r - 1] && rows[r - 1].pos) && (r < courses - 1 || okWith(rows[0].pos))) break;
      }
      const n = chosen.length;
      const blkX = new Int32Array(W), dX = new Float32Array(W), cX = new Float32Array(W);
      for (let x = 0; x < W; x++) {
        const px = x + 0.5;
        let k = n - 1;
        for (let j = 0; j < n; j++) { if (chosen[j] <= px) k = j; else break; }
        let left = chosen[k], right = k + 1 < n ? chosen[k + 1] : chosen[0] + W;
        if (px < chosen[0]) { left = chosen[n - 1] - W; right = chosen[0]; k = n - 1; }
        blkX[x] = k; dX[x] = Math.min(px - left, right - px); cX[x] = (left + right) / 2;
      }
      const base = blocks.length;
      for (let k = 0; k < n; k++) {
        const c = pickColor(rand, o.palette || LIMESTONE);
        const v = 0.97 + rand() * 0.06;
        blocks.push({
          r: c[0] * v, g: c[1] * v, b: c[2] * v,
          off: (rand() - 0.5) * 1.6,
          tx: (rand() - 0.5) * 2.2, ty: (rand() - 0.5) * 2.2,
          pores: Math.pow(rand(), 2.2),
          stain: rand() < 0.22 ? 0.4 + rand() * 0.6 : 0,
          rough: (rand() - 0.5) * 0.06,
          chippy: 0.5 + rand() * 0.9,
          seams: joints && rand() < 0.35 ? 0.5 + rand() * 0.5 : 0
        });
      }
      rows.push({ pos: chosen, blkX, dX, cX, base });
    }

    // ---------- Noise fields ----------
    const mottle = fbm(W, H, 5, 7, 0.58, rand);
    const cloud = fbm(W, H, 18, 5, 0.62, rand);
    const hue = fbm(W, H, 3, 4, 0.5, rand);
    const bedding = fbm(W, H, 36, 3, 0.5, rand, 9);
    const stylo = fbm(W, H, 6, 4, 0.5, rand, 5);
    const micro = fbm(W, H, 50, 4, 0.62, rand);
    const fine = fbm(W, H, 260, 2, 0.6, rand);
    const grain = fbm(W, H, 340, 2, 0.7, rand);
    const wobble = joints ? fbm(W, H, 40, 2, 0.5, rand) : null;
    const chip = joints ? fbm(W, H, 46, 3, 0.55, rand) : null;

    const h = new Float32Array(N);
    const R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N);
    const rough = new Float32Array(N);
    const zone = new Uint8Array(N); // 0 face, 1 arris, 2 mortar
    const mortarHalf = (o.jointMM || 6) / 2 / pxmm;
    const bev = 10 / pxmm;
    const blockOf = new Int32Array(N);

    for (let y = 0; y < H; y++) {
      const r = Math.min(courses - 1, Math.floor(y / rowH));
      const row = rows[r];
      const yl = y + 0.5 - r * rowH;
      const dY = Math.min(yl, rowH - yl);
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const bi = joints ? row.base + row.blkX[x] : 0;
        const b = blocks[bi];
        blockOf[i] = bi;
        const sp = rand();
        let face = (joints ? b.off + b.tx * (x - row.cX[x]) / ppm + b.ty * (yl - rowH / 2) / ppm : 0) + micro[i] * 0.75 + fine[i] * 0.28;
        // cloudy patches with soft but defined edges, fine sandy grain, faint bedding
        const patch = Math.max(0, cloud[i] - 0.12) * 0.16 - Math.max(0, -cloud[i] - 0.25) * 0.08;
        const seam = Math.pow(clamp01(1 - Math.abs(stylo[i]) * 9), 6) * b.seams;
        const v = 1 + mottle[i] * 0.06 - patch + bedding[i] * 0.03 + grain[i] * 0.05 + (sp - 0.5) * 0.04 - seam * 0.16;
        const warm = hue[i] * 0.04;
        let cr = b.r * v + warm * 0.55, cg = b.g * v + warm * 0.12, cb = b.b * v - warm * 0.5;
        if (b.stain > 0) {
          const s = clamp01((hue[i] - 0.18) * 3.5) * b.stain;
          cr += (0.70 - cr) * 0.22 * s; cg += (0.53 - cg) * 0.22 * s; cb += (0.36 - cb) * 0.22 * s;
        }
        if (sp < 0.0035) { cr *= 0.72; cg *= 0.70; cb *= 0.68; }
        else if (sp > 0.997) { cr = cr * 1.1 + 0.02; cg = cg * 1.1 + 0.02; cb = cb * 1.1 + 0.02; }
        let ro = 0.84 + b.rough + mottle[i] * 0.04 + fine[i] * 0.035;
        let hh = face, z = 0;

        if (joints) {
          const d0 = Math.min(row.dX[x], dY) + wobble[i] * 1.1;
          const bite = Math.max(0, chip[i] - 0.2) * 14 * b.chippy;
          const d = d0 - bite;
          if (d0 < mortarHalf) {
            z = 2;
            hh = -6.5 + micro[i] * 0.6 + (sp - 0.5) * 0.9;
            const mv = 0.93 + mottle[i] * 0.05 + (sp - 0.5) * 0.12;
            cr = 0.745 * mv; cg = 0.720 * mv; cb = 0.660 * mv;
            ro = 0.95;
          } else if (d < mortarHalf + bev) {
            z = 1;
            const t = clamp01((d - mortarHalf) / bev);
            const prof = Math.sqrt(1 - (1 - t) * (1 - t));
            hh = -4.5 + (face + 4.5) * prof + (bite > 0 ? (fine[i] - 0.2) * 0.8 : 0);
            const lift = bite > 0 ? 1.05 : 1.025;
            cr *= lift; cg *= lift; cb *= lift;
            ro -= 0.03;
          }
        }
        h[i] = hh; zone[i] = z;
        R[i] = cr; G[i] = cg; B[i] = cb; rough[i] = ro;
      }
    }

    // ---------- Pores / vugs (travertine-like, elongated along the bedding) ----------
    const poreCount = Math.round((W * H) / (ppm * ppm) * (o.poreDensity || 1400));
    for (let p = 0; p < poreCount; p++) {
      const px = rand() * W, py = rand() * H;
      const ii = (Math.floor(py) % H) * W + (Math.floor(px) % W);
      const bk = blocks[blockOf[ii]];
      if (rand() > 0.15 + bk.pores * 0.85) continue;
      const big = Math.pow(rand(), 4);
      const rx = (0.6 + big * 5.5) * (ppm / 512), ry = rx * (0.4 + rand() * 0.45);
      const depth = 0.6 + big * 3.0;
      const dark = 0.10 + big * 0.22 + rand() * 0.06;
      const ph1 = rand() * 6.28, ph2 = rand() * 6.28, w1 = 0.06 + rand() * 0.12, w2 = rand() * 0.1;
      const x0 = Math.floor(px - rx * 1.5 - 1), x1 = Math.ceil(px + rx * 1.5 + 1), y0 = Math.floor(py - ry * 1.5 - 1), y1 = Math.ceil(py + ry * 1.5 + 1);
      for (let yy = y0; yy <= y1; yy++) {
        const wy = ((yy % H) + H) % H;
        for (let xx = x0; xx <= x1; xx++) {
          const wx = ((xx % W) + W) % W;
          const dx = (xx + 0.5 - px) / rx, dy = (yy + 0.5 - py) / ry;
          const th = Math.atan2(dy, dx);
          const edge = 1 + w1 * Math.sin(2 * th + ph1) + w2 * Math.sin(4 * th + ph2);
          const f = 1 - Math.sqrt(dx * dx + dy * dy) / edge;
          if (f <= 0) continue;
          const k = wy * W + wx;
          if (zone[k] === 2) continue;
          const s = Math.sqrt(clamp01(f * 2));
          h[k] -= depth * s;
          const dk = 1 - dark * s;
          R[k] *= dk; G[k] *= dk * 0.99; B[k] *= dk * 0.975;
          rough[k] = Math.max(rough[k], 0.9);
        }
      }
    }

    // ---------- Fossil shell fragments (calcite arcs) ----------
    const fossils = Math.round((W * H) / (ppm * ppm) * (o.fossils || 40));
    for (let f = 0; f < fossils; f++) {
      const cx = rand() * W, cy = rand() * H, rad = (2 + rand() * 7) * (ppm / 512);
      const a0 = rand() * Math.PI * 2, span = 0.8 + rand() * 2.2;
      const steps = Math.ceil(rad * span * 2);
      for (let s = 0; s <= steps; s++) {
        const a = a0 + (span * s) / steps;
        const xx = Math.round(cx + Math.cos(a) * rad * 1.3), yy = Math.round(cy + Math.sin(a) * rad * 0.7);
        const k = (((yy % H) + H) % H) * W + (((xx % W) + W) % W);
        if (zone[k] === 2) continue;
        R[k] = R[k] * 0.9 + 0.1; G[k] = G[k] * 0.9 + 0.095; B[k] = B[k] * 0.9 + 0.085;
        h[k] += 0.25;
      }
    }

    // ---------- Cavity / ambient occlusion ----------
    const hA = blur(h, W, H, Math.max(2, Math.round(4 * ppm / 512)), 2, true);
    const hB = blur(h, W, H, Math.max(6, Math.round(20 * ppm / 512)), 2, true);
    const albedo = new Uint8ClampedArray(N * 4);
    const orm = new Uint8ClampedArray(N * 4);
    for (let i = 0; i < N; i++) {
      const cav = Math.max(0, hA[i] - h[i]) * 0.085 + Math.max(0, hB[i] - h[i]) * 0.03;
      const ao = Math.max(0.32, 1 - cav);
      const dirt = 0.6 + 0.4 * ao;
      const o4 = i * 4;
      albedo[o4] = clamp01(R[i] * dirt) * 255;
      albedo[o4 + 1] = clamp01(G[i] * dirt * 0.995) * 255;
      albedo[o4 + 2] = clamp01(B[i] * dirt * 0.985) * 255;
      albedo[o4 + 3] = 255;
      orm[o4] = ao * 255;
      orm[o4 + 1] = clamp01(rough[i]) * 255;
      orm[o4 + 2] = 0;
      orm[o4 + 3] = 255;
    }
    const normal = heightToNormal(h, W, H, pxmm, o.normalStrength || 1.7, true);
    return { W, H, albedo, normal, orm };
  }

  /**
   * Honed (smooth-polished) limestone slab base for the engraved steles & header plaque.
   * Returns float layers so engraving can be composited before encoding.
   */
  function honed(o) {
    const W = o.W, H = o.H, N = W * H;
    const rand = mulberry32(o.seed || 3);
    const mottle = fbm(W, H, 6, 7, 0.55, rand);
    const hue = fbm(W, H, 3, 4, 0.5, rand);
    const bedding = fbm(W, H, 60, 3, 0.5, rand, 10);
    const micro = fbm(W, H, 90, 4, 0.6, rand);
    const cloud = fbm(W, H, 14, 5, 0.6, rand);
    const base = o.color || [0.875, 0.825, 0.725];
    const R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N);
    const h = new Float32Array(N), rough = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const sp = rand();
      const v = 1 + mottle[i] * 0.05 + bedding[i] * 0.03 + cloud[i] * 0.014 + (sp - 0.5) * 0.03;
      const warm = hue[i] * 0.04;
      let r = base[0] * v + warm * 0.5, g = base[1] * v + warm * 0.12, b = base[2] * v - warm * 0.45;
      if (sp < 0.0025) { r *= 0.78; g *= 0.76; b *= 0.74; }
      else if (sp > 0.9975) { r += 0.04; g += 0.04; b += 0.035; }
      R[i] = r; G[i] = g; B[i] = b;
      h[i] = micro[i] * 0.16 + cloud[i] * 0.1;
      rough[i] = 0.5 + mottle[i] * 0.05 + micro[i] * 0.03;
    }
    // sparse tiny pores
    const pores = Math.round(N / 900);
    for (let p = 0; p < pores; p++) {
      const px = rand() * W, py = rand() * H, rx = 0.6 + Math.pow(rand(), 3) * 2.2, ry = rx * (0.5 + rand() * 0.4);
      for (let yy = Math.floor(py - ry - 1); yy <= Math.ceil(py + ry + 1); yy++) {
        if (yy < 0 || yy >= H) continue;
        for (let xx = Math.floor(px - rx - 1); xx <= Math.ceil(px + rx + 1); xx++) {
          if (xx < 0 || xx >= W) continue;
          const dx = (xx + 0.5 - px) / rx, dy = (yy + 0.5 - py) / ry, f = 1 - dx * dx - dy * dy;
          if (f <= 0) continue;
          const k = yy * W + xx, s = Math.sqrt(f);
          h[k] -= 0.7 * s; const d = 1 - 0.3 * s; R[k] *= d; G[k] *= d; B[k] *= d * 0.97; rough[k] = 0.85;
        }
      }
    }
    return { W, H, R, G, B, h, rough };
  }

  /**
   * Cuts V-groove letters & recessed panels into a honed slab.
   * groove/recess: Uint8 alpha masks (0..255) drawn with canvas text.
   */
  function engrave(base, groove, recess, o) {
    const { W, H } = base, N = W * H;
    const M = new Float32Array(N), Rm = new Float32Array(N);
    for (let i = 0; i < N; i++) { M[i] = groove[i] / 255; Rm[i] = recess ? recess[i] / 255 : 0; }
    const Bm = blur(M, W, H, o.grooveBlur || 2, 2, false);
    const Rb = recess ? blur(Rm, W, H, o.recessBlur || 3, 1, false) : Rm;
    const pxmm = o.pxmm;
    const h = new Float32Array(N);
    const depth = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const d = M[i] * (0.38 + 0.62 * clamp01((Bm[i] - 0.42) / 0.5));
      depth[i] = d;
      h[i] = base.h[i] - d * (o.grooveMM || 3.2) - Rb[i] * (o.recessMM || 2.2);
    }
    const normal = heightToNormal(h, W, H, pxmm, o.normalStrength || 1.5, false);
    const albedo = new Uint8ClampedArray(N * 4);
    const orm = new Uint8ClampedArray(N * 4);
    const fill = o.fill || [0.235, 0.18, 0.125];
    const fillAmt = o.fillAmt == null ? 0.86 : o.fillAmt;
    for (let i = 0; i < N; i++) {
      const d = depth[i], rb = Rb[i];
      let r = base.R[i], g = base.G[i], b = base.B[i];
      const rk = 1 - 0.05 * rb;
      r *= rk; g *= rk; b *= rk;
      // weathered dark patina inside the cut: follows the letter mask so names stay legible
      const t = (0.68 * M[i] + 0.32 * Math.pow(d, 0.6)) * fillAmt;
      r += (fill[0] - r) * t; g += (fill[1] - g) * t; b += (fill[2] - b) * t;
      const o4 = i * 4;
      albedo[o4] = clamp01(r) * 255; albedo[o4 + 1] = clamp01(g) * 255; albedo[o4 + 2] = clamp01(b) * 255; albedo[o4 + 3] = 255;
      orm[o4] = (1 - 0.5 * d - 0.12 * rb * (1 - rb) * 4) * 255;
      orm[o4 + 1] = clamp01(base.rough[i] + (0.86 - base.rough[i]) * d) * 255;
      orm[o4 + 2] = 0; orm[o4 + 3] = 255;
    }
    return { W, H, albedo, normal, orm };
  }

  return { ashlar, honed, engrave, mulberry32, fbm, blur, heightToNormal };
})();

function createZelligeSet() {
  const S = 2, LW = 1024, LH = 128, w = LW * S, h = LH * S;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.scale(S, S);

  ctx.fillStyle = "#efe4cf";
  ctx.fillRect(0, 0, LW, LH);
  ctx.fillStyle = "#163a6c";
  ctx.fillRect(0, 0, LW, 14);
  ctx.fillRect(0, LH - 14, LW, 14);
  ctx.fillStyle = "#c98a2c";
  ctx.fillRect(0, 16, LW, 5);
  ctx.fillRect(0, LH - 21, LW, 5);

  const step = 64;
  for (let x = 0; x <= LW; x += step) {
    const cx = x + step / 2, cy = LH / 2;
    ctx.save();
    ctx.translate(cx, cy);
    for (let rot = 0; rot < 2; rot++) {
      ctx.save();
      ctx.rotate((rot * Math.PI) / 4);
      ctx.fillStyle = rot === 0 ? "#1b4d89" : "#247ba0";
      ctx.fillRect(-19, -19, 38, 38);
      ctx.restore();
    }
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#d99226";
    ctx.fillRect(-9, -9, 18, 18);
    ctx.fillStyle = "#faf5eb";
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#163a6c";
    ctx.beginPath();
    ctx.moveTo(x, cy - 14); ctx.lineTo(x + 10, cy); ctx.lineTo(x, cy + 14); ctx.lineTo(x - 10, cy);
    ctx.closePath(); ctx.fill();
  }
  // vertical cuts between the cream field tiles
  const img = ctx.getImageData(0, 0, w, h).data;
  const N = w * h;
  const edge = new Float32Array(N);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, o = i * 4;
      const xr = (x + 1) % w, yd = Math.min(h - 1, y + 1);
      const o2 = (y * w + xr) * 4, o3 = (yd * w + x) * 4;
      const d1 = Math.abs(img[o] - img[o2]) + Math.abs(img[o + 1] - img[o2 + 1]) + Math.abs(img[o + 2] - img[o2 + 2]);
      const d2 = Math.abs(img[o] - img[o3]) + Math.abs(img[o + 1] - img[o3 + 1]) + Math.abs(img[o + 2] - img[o3 + 2]);
      if (d1 > 90 || d2 > 90) edge[i] = 1;
    }
    // square field tiles every 32 logical px
    for (let x = 0; x < w; x += 32 * S) edge[y * w + x] = Math.max(edge[y * w + x], 0.8);
  }
  const grout = StoneGen.blur(edge, w, h, 1, 1, true);
  const rand = StoneGen.mulberry32(41);
  const wave = StoneGen.fbm(w, h, 6, 4, 0.55, rand);
  const glazeVar = StoneGen.fbm(w, h, 20, 3, 0.5, rand);
  const hgt = new Float32Array(N);
  const albedo = new Uint8ClampedArray(N * 4), orm = new Uint8ClampedArray(N * 4);
  for (let i = 0; i < N; i++) {
    const g = Math.min(1, grout[i] * 2.2);
    hgt[i] = (1.3 + wave[i] * 0.45) * (1 - g) - 0.8 * g;
    const o = i * 4;
    const gv = 1 + glazeVar[i] * 0.05;
    const gr = 0.78 + glazeVar[i] * 0.03;
    albedo[o] = (img[o] / 255 * gv * (1 - g) + gr * g) * 255;
    albedo[o + 1] = (img[o + 1] / 255 * gv * (1 - g) + gr * 0.97 * g) * 255;
    albedo[o + 2] = (img[o + 2] / 255 * gv * (1 - g) + gr * 0.91 * g) * 255;
    albedo[o + 3] = 255;
    orm[o] = (1 - 0.45 * g) * 255;
    orm[o + 1] = (0.1 + Math.abs(wave[i]) * 0.08 + g * 0.82) * 255;
    orm[o + 2] = 0; orm[o + 3] = 255;
  }
  const hs = StoneGen.blur(hgt, w, h, 1, 1, true);
  const pxmm = (LW / LH * 0.62 * 1000) / w;
  return { W: w, H: h, albedo, orm, normal: StoneGen.heightToNormal(hs, w, h, pxmm, 1.0, true) };
}

function createTunisianFlagTexture() {
  const L = 1536, Wd = 1024;               // horizontal design, length x width
  const c = document.createElement("canvas");
  c.width = Wd; c.height = L;              // portrait canvas (vertical flag)
  const ctx = c.getContext("2d");
  const RED = "#e70013";
  ctx.fillStyle = RED;
  ctx.fillRect(0, 0, Wd, L);
  ctx.save();
  ctx.translate(Wd / 2, L / 2);
  ctx.rotate(Math.PI / 2);                 // hoist side ends up at the top
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(0, 0, L / 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.arc(0, 0, L / 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(L / 33, 0, L / 10, 0, Math.PI * 2); ctx.fill();
  const sx = L / 30, R = 0.075 * L, r = R * 0.382;
  ctx.fillStyle = RED;
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = Math.PI + (k * Math.PI) / 5;   // one point toward the crescent
    const rad = k % 2 === 0 ? R : r;
    const x = sx + Math.cos(a) * rad, y = Math.sin(a) * rad;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // woven-fabric grain so the cloth doesn't read as plastic
  const img = ctx.getImageData(0, 0, Wd, L), d = img.data;
  const rand = StoneGen.mulberry32(7);
  for (let y = 0; y < L; y++) {
    for (let x = 0; x < Wd; x++) {
      const o = (y * Wd + x) * 4;
      const n = (((x >> 1) + (y >> 1)) & 1 ? 0.985 : 1.0) * (0.985 + rand() * 0.03);
      d[o] *= n; d[o + 1] *= n; d[o + 2] *= n;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/*
 * A honed (smooth-dressed) slab as tileable PBR maps: the stone of the name
 * panels. Its tonal variation is kept to `calm` of the generator's, so no name
 * sits on a darker patch than another.
 */
function honedSet(W, seed, color, calm = 0.4) {
  const H = W;
  const b = StoneGen.honed({ W, H, seed, color });
  const N = W * H;
  const albedo = new Uint8ClampedArray(N * 4), orm = new Uint8ClampedArray(N * 4);
  const c = (v) => (v < 0 ? 0 : v > 1 ? 1 : v) * 255;
  let mr = 0, mg = 0, mb = 0;
  for (let i = 0; i < N; i++) { mr += b.R[i]; mg += b.G[i]; mb += b.B[i]; }
  mr /= N; mg /= N; mb /= N;
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    albedo[o] = c(mr + (b.R[i] - mr) * calm); albedo[o + 1] = c(mg + (b.G[i] - mg) * calm); albedo[o + 2] = c(mb + (b.B[i] - mb) * calm); albedo[o + 3] = 255;
    orm[o] = 255; orm[o + 1] = c(b.rough[i]); orm[o + 2] = 0; orm[o + 3] = 255;
  }
  // 1024 px across 2.22 m, as the prototype's stelae
  const normal = StoneGen.heightToNormal(b.h, W, H, 2220 / W, 1.5, true);
  return { W, H, albedo, normal, orm };
}

window.WallStone = {
  StoneGen,
  wall: () => StoneGen.ashlar({ W: 2048, H: 1024, tileW: 4.0, tileH: 2.0, courses: 5, seed: 11 }),
  trim: () => StoneGen.ashlar({ W: 2048, H: 1024, tileW: 4.0, tileH: 2.0, seed: 29, joints: false, poreDensity: 650, fossils: 25, palette: [[0.850, 0.800, 0.705, 1]] }),
  honed: () => honedSet(1024, 5, [0.94, 0.905, 0.83]), // lighter than the prototype: dark text on it keeps a wide contrast margin
  zellige: createZelligeSet,
  flag: createTunisianFlagTexture,
};
})();
