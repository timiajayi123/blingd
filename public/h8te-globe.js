/* Rotating globe for Analytics > Visitors.
   Draws the world (and, once you zoom in, the states or provinces of the shop's home country) on a canvas. No libraries.
   It spins by itself, can be dragged or pinched, and tapping the home country flies in to its state map.
   The home countries come from globe-data.js (data.foci = [{ c, name, view? }], each state is [key, name, rings, country]); this file is kept identical on every site.
   Geometry: globe-data.js (window.H8GlobeData). Window API: H8GlobeView.mount(box, options) -> controller. */
(function () {
  'use strict';
  const D2R = Math.PI / 180, TAU = Math.PI * 2;
  const K_MAX = 14;
  let PREP = null;

  /* ---------------------------------------------------------------- geometry prep (once) */
  function prepFeature(code, name, polys) {
    const parts = polys.map(rings => {
      const rs = rings.map(r => {
        const n = r.length / 2, lon = new Float32Array(n), lat = new Float32Array(n), v = new Float32Array(n * 3);
        let x = 0, y = 0;
        for (let i = 0; i < n; i++) {
          x += r[2 * i]; y += r[2 * i + 1];
          const lo = x / 100, la = y / 100, cl = Math.cos(la * D2R);
          lon[i] = lo; lat[i] = la;
          v[3 * i] = cl * Math.cos(lo * D2R); v[3 * i + 1] = cl * Math.sin(lo * D2R); v[3 * i + 2] = Math.sin(la * D2R);
        }
        return { n, lon, lat, v };
      });
      const o = rs[0];
      let sx = 0, sy = 0, sz = 0, minLo = 999, maxLo = -999, minLa = 99, maxLa = -99, area = 0, cx = 0, cy = 0;
      for (let i = 0; i < o.n; i++) {
        sx += o.v[3 * i]; sy += o.v[3 * i + 1]; sz += o.v[3 * i + 2];
        minLo = Math.min(minLo, o.lon[i]); maxLo = Math.max(maxLo, o.lon[i]); minLa = Math.min(minLa, o.lat[i]); maxLa = Math.max(maxLa, o.lat[i]);
        const j = (i + 1) % o.n, f = o.lon[i] * o.lat[j] - o.lon[j] * o.lat[i];
        area += f; cx += (o.lon[i] + o.lon[j]) * f; cy += (o.lat[i] + o.lat[j]) * f;
      }
      const h = Math.hypot(sx, sy, sz) || 1; sx /= h; sy /= h; sz /= h;
      let ang = 0; for (let i = 0; i < o.n; i++) ang = Math.max(ang, Math.acos(Math.min(1, Math.max(-1, o.v[3 * i] * sx + o.v[3 * i + 1] * sy + o.v[3 * i + 2] * sz))));
      area = area / 2;
      const cen = Math.abs(area) > 1e-9 ? [cx / (6 * area), cy / (6 * area)] : [(minLo + maxLo) / 2, (minLa + maxLa) / 2];
      return { rings: rs, bb: [minLo, maxLo, minLa, maxLa], cap: [sx, sy, sz, ang], area: Math.abs(area), cen };
    });
    let big = parts[0]; parts.forEach(p => { if (p.area > big.area) big = p; });
    return { c: code, n: name, parts, cen: big.cen, area: big.area };
  }
  function prep(data) {
    if (PREP) return PREP;
    const focs = data.foci || (data.focus ? [data.focus] : [{ c: 'NG', name: 'Nigeria' }]);
    const countries = data.countries.map(c => prepFeature(c[0], c[1], c[2]));
    const states = data.states.map(s => { const f = prepFeature(s[0], s[1], s[2]); f.cc = s[3] || focs[0].c; return f; });
    /* per home country: the box around its states (used to tell a tap on it from a tap elsewhere) and the window the "fly in" button frames:
       the whole region, or a hand-picked window when the region has far-off islands (view: [lon, lat, spanLon, spanLat]) */
    const foci = focs.map(foc => {
      const bb = { minLo: 999, maxLo: -999, minLa: 99, maxLa: -99 };
      states.filter(s => s.cc === foc.c).forEach(s => s.parts.forEach(p => { bb.minLo = Math.min(bb.minLo, p.bb[0]); bb.maxLo = Math.max(bb.maxLo, p.bb[1]); bb.minLa = Math.min(bb.minLa, p.bb[2]); bb.maxLa = Math.max(bb.maxLa, p.bb[3]); }));
      const vw = foc.view;
      return { c: foc.c, name: foc.name, bb, view: vw ? { cen: [vw[0], vw[1]], w: vw[2], h: vw[3] } : { cen: [(bb.minLo + bb.maxLo) / 2, (bb.minLa + bb.maxLa) / 2], w: bb.maxLo - bb.minLo, h: bb.maxLa - bb.minLa } };
    });
    return (PREP = { countries, states, foci });
  }
  const inRing = (lon, lat, r) => {
    let c = false;
    for (let i = 0, j = r.n - 1; i < r.n; j = i++) {
      if ((r.lat[i] > lat) !== (r.lat[j] > lat) && lon < (r.lon[j] - r.lon[i]) * (lat - r.lat[i]) / (r.lat[j] - r.lat[i]) + r.lon[i]) c = !c;
    }
    return c;
  };
  const inFeature = (f, lon, lat) => f.parts.some(p => {
    if (lon < p.bb[0] || lon > p.bb[1] || lat < p.bb[2] || lat > p.bb[3]) return false;
    let n = 0; p.rings.forEach(r => { if (inRing(lon, lat, r)) n++; });
    return n % 2 === 1;
  });

  /* ---------------------------------------------------------------- colour helpers */
  function parseColor(s, fb) {
    s = String(s || '').trim(); let m;
    if ((m = /^#([0-9a-f]{3})$/i.exec(s))) return m[1].split('').map(h => parseInt(h + h, 16));
    if ((m = /^#([0-9a-f]{6})$/i.exec(s))) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
    if ((m = /^rgba?\(([^)]+)\)/i.exec(s))) { const p = m[1].split(',').map(x => parseFloat(x)); if (p.length >= 3) return p.slice(0, 3); }
    return fb;
  }
  const rgba = (c, a) => 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* ---------------------------------------------------------------- the view */
  function mount(box, opt) {
    const P = prep(opt.data), reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const cs = getComputedStyle(box), css = (n, fb) => parseColor(cs.getPropertyValue(n), fb);
    const ACC = css('--crimson-hi', [255, 90, 90]), LAND0 = css('--surface-3', [38, 38, 38]), TEXT = css('--text', [244, 244, 241]), INK = css('--ink', [11, 11, 11]);
    const LAND = mix(LAND0, TEXT, .05), OCEAN_HI = mix(INK, TEXT, .08), OCEAN_LO = mix(INK, [0, 0, 0], .5);

    const byC = {}, byS = {};
    (opt.countries || []).forEach(c => { byC[c.c] = c; });
    (opt.states || []).forEach(s => { byS[s.s] = s; });
    const maxC = Math.max(1, ...(opt.countries || []).map(c => c.v)), maxS = Math.max(1, ...(opt.states || []).map(s => s.v));

    const cv = document.createElement('canvas'); cv.className = 'an-globe'; cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', 'Rotating globe shaded by number of visitors. Use the ' + P.foci.map(f => f.name).join(' or ') + ' button for the state map.');
    box.insertBefore(cv, box.firstChild);
    const ctx = cv.getContext('2d');

    const V = { lon: 8, lat: 12, k: 1 };            /* the view: the point at the centre, and the zoom */
    let W = 0, H = 0, dpr = 1, R0 = 100, cx = 0, cy = 0, S = 100;
    let mode = 'globe', sel = null, dirty = true, visible = true, dead = false, raf = 0, lastTs = 0, lastDraw = 0;
    let tween = null, vLon = 0, lastTouch = performance.now() - 5000;
    const stars = []; for (let i = 0; i < 90; i++) { const a = Math.sin(i * 12.9898) * 43758.5453; stars.push([(a - Math.floor(a)), (Math.sin(i * 78.233) * 24634.6345) % 1, .25 + ((i * 37) % 10) / 14]); }

    function size() {
      const r = box.getBoundingClientRect(); W = Math.max(120, Math.round(r.width)); H = Math.max(120, Math.round(r.height));
      dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
      R0 = Math.min(W, H) * .46; cx = W / 2; cy = H / 2; dirty = true;
    }
    const focOf = c => P.foci.find(f => f.c === c);
    const fitFocus = fo => {
      const vw = fo.view, ppd = Math.min(.74 * W / vw.w, .74 * H / vw.h);
      return Math.max(2.4, Math.min(K_MAX, ppd * 180 / (Math.PI * R0)));
    };
    const FOC_CEN = fo => fo.view.cen;

    /* ---- projection: view basis */
    let ex0, ex1, ey0, ey1, ey2, ez0, ez1, ez2;
    function basis() {
      const l = V.lon * D2R, p = V.lat * D2R, sl = Math.sin(l), cl = Math.cos(l), sp = Math.sin(p), cp = Math.cos(p);
      ex0 = -sl; ex1 = cl;
      ey0 = -sp * cl; ey1 = -sp * sl; ey2 = cp;
      ez0 = cp * cl; ez1 = cp * sl; ez2 = sp;
      S = R0 * V.k;
    }
    const project = (lon, lat) => {
      const cl = Math.cos(lat * D2R), a = cl * Math.cos(lon * D2R), b = cl * Math.sin(lon * D2R), c = Math.sin(lat * D2R);
      return [a * ex0 + b * ex1, a * ey0 + b * ey1 + c * ey2, a * ez0 + b * ez1 + c * ez2];
    };
    /* a screen point back to longitude and latitude, or null when it is off the globe */
    function unproject(px, py) {
      const X = (px - cx) / S, Y = -(py - cy) / S, q = 1 - X * X - Y * Y; if (q < 0) return null;
      const Z = Math.sqrt(q), a = X * ex0 + Y * ey0 + Z * ez0, b = X * ex1 + Y * ey1 + Z * ez1, c = Y * ey2 + Z * ez2;
      return [Math.atan2(b, a) / D2R, Math.asin(Math.max(-1, Math.min(1, c))) / D2R];
    }

    /* ---- trace one polygon (all its rings) as a path, clipped to the visible half of the sphere */
    function trace(part) {
      const cap = part.cap;
      if (cap[0] * ez0 + cap[1] * ez1 + cap[2] * ez2 < -Math.sin(Math.min(Math.PI / 2, cap[3]))) return false;
      let any = false;
      for (let ri = 0; ri < part.rings.length; ri++) {
        const r = part.rings[ri], v = r.v, n = r.n; let pX = 0, pY = 0, pZ = 0, pVis = false;
        for (let i = 0; i < n; i++) {
          const a = v[3 * i], b = v[3 * i + 1], c = v[3 * i + 2];
          const X = a * ex0 + b * ex1, Y = a * ey0 + b * ey1 + c * ey2, Z = a * ez0 + b * ez1 + c * ez2, vis = Z >= 0;
          if (vis) any = true;
          if (i === 0) {
            if (vis) ctx.moveTo(cx + S * X, cy - S * Y); else { const h = Math.hypot(X, Y) || 1; ctx.moveTo(cx + S * X / h, cy - S * Y / h); }
          } else {
            if (vis !== pVis) { const t = pZ / (pZ - Z), qx = pX + t * (X - pX), qy = pY + t * (Y - pY), h = Math.hypot(qx, qy) || 1; ctx.lineTo(cx + S * qx / h, cy - S * qy / h); }
            if (vis) ctx.lineTo(cx + S * X, cy - S * Y); else { const h = Math.hypot(X, Y) || 1; ctx.lineTo(cx + S * X / h, cy - S * Y / h); }
          }
          pX = X; pY = Y; pZ = Z; pVis = vis;
        }
        ctx.closePath();
      }
      return any;
    }
    function paintFeature(f, fill, stroke, lw) {
      ctx.beginPath(); let any = false;
      for (let i = 0; i < f.parts.length; i++) if (trace(f.parts[i])) any = true;
      if (!any) return;
      if (fill) { ctx.fillStyle = fill; ctx.fill('evenodd'); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
    }
    function outline(f, color, lw, glow) {
      ctx.save(); ctx.beginPath(); let any = false; for (let i = 0; i < f.parts.length; i++) if (trace(f.parts[i])) any = true;
      if (any) { ctx.shadowColor = glow || color; ctx.shadowBlur = glow ? 12 : 0; ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
      ctx.restore();
    }

    /* ---- one frame */
    function draw(ts) {
      basis(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      /* stars (only seen around the globe) */
      if (S < Math.max(W, H)) { ctx.fillStyle = 'rgba(255,255,255,.55)'; stars.forEach(s => { const x = s[0] * W, y = Math.abs(s[1]) * H; if (Math.hypot(x - cx, y - cy) > S * 1.04) { ctx.globalAlpha = .12 + .3 * s[2] / 1.0; ctx.fillRect(x, y, s[2] > .8 ? 1.6 : 1.1, s[2] > .8 ? 1.6 : 1.1); } }); ctx.globalAlpha = 1; }
      /* glow around the globe */
      if (S < Math.max(W, H)) {
        const g = ctx.createRadialGradient(cx, cy, S * .96, cx, cy, S * 1.2); g.addColorStop(0, rgba(ACC, .34)); g.addColorStop(.35, rgba(ACC, .1)); g.addColorStop(1, rgba(ACC, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, S * 1.2, 0, TAU); ctx.fill();
      }
      /* the sphere */
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, S, 0, TAU); ctx.clip();
      const sg = ctx.createRadialGradient(cx - S * .38, cy - S * .42, S * .05, cx, cy, S * 1.05); sg.addColorStop(0, rgba(OCEAN_HI, 1)); sg.addColorStop(1, rgba(OCEAN_LO, 1));
      ctx.fillStyle = sg; ctx.fillRect(cx - S, cy - S, S * 2, S * 2);
      /* graticule */
      if (V.k < 3.2) {
        ctx.strokeStyle = 'rgba(255,255,255,.055)'; ctx.lineWidth = 1; ctx.beginPath();
        for (let lo = -180; lo < 180; lo += 30) { let open = false; for (let la = -90; la <= 90; la += 5) { const p = project(lo, la); if (p[2] > 0) { const x = cx + S * p[0], y = cy - S * p[1]; open ? ctx.lineTo(x, y) : ctx.moveTo(x, y); open = true; } else open = false; } }
        for (let la = -60; la <= 60; la += 30) { let open = false; for (let lo = -180; lo <= 180; lo += 5) { const p = project(lo, la); if (p[2] > 0) { const x = cx + S * p[0], y = cy - S * p[1]; open ? ctx.lineTo(x, y) : ctx.moveTo(x, y); open = true; } else open = false; } }
        ctx.stroke();
      }
      /* land */
      const zin = smooth(1.5, 3, V.k), border = rgba(mix(LAND, TEXT, .35), .5);
      P.countries.forEach(f => {
        const d = byC[f.c], a = d ? .3 + .7 * Math.sqrt(d.v / maxC) : 0;
        paintFeature(f, d ? rgba(ACC, a) : rgba(LAND, 1), border, .6);
      });
      P.states.forEach(f => {
        const ngC = byC[f.cc], aC = ngC ? .3 + .7 * Math.sqrt(ngC.v / maxC) : 0;
        const d = byS[f.c], aS = d ? .3 + .7 * Math.sqrt(d.v / maxS) : 0, a = aC * (1 - zin) + (ngC ? aS : 0) * zin;
        paintFeature(f, a > .02 ? rgba(ACC, a) : rgba(LAND, 1), zin > 0 ? rgba(mix(LAND, TEXT, .55), .12 + .5 * zin) : border, zin > 0 ? .5 + .6 * zin : .6);
      });
      if (sel) outline(sel.f, rgba(TEXT, .95), 1.8, rgba(ACC, .9));
      /* beacons: a pulse on every place that has visitors */
      beacons(ts);
      /* edge darkening and rim light */
      const vg = ctx.createRadialGradient(cx, cy, S * .55, cx, cy, S); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)');
      ctx.fillStyle = vg; ctx.fillRect(cx - S, cy - S, S * 2, S * 2);
      ctx.restore();
      ctx.beginPath(); ctx.arc(cx, cy, S, 0, TAU); ctx.strokeStyle = rgba(ACC, .55); ctx.lineWidth = 1.2; ctx.stroke();
    }
    function beacons(ts) {
      const t = reduce ? .4 : (ts / 1000);
      const dots = [];
      if (V.k < 3) {
        (opt.countries || []).filter(c => !focOf(c.c) || V.k < 2).sort((a, b) => b.v - a.v).slice(0, 14).forEach(c => { const f = P.countries.find(x => x.c === c.c) || (focOf(c.c) ? { cen: FOC_CEN(focOf(c.c)) } : null); if (f) dots.push({ lon: f.cen[0], lat: f.cen[1], r: 2.4 + 3 * Math.sqrt(c.v / maxC), v: c.v, name: c.name }); });
      }
      if (V.k >= 2) {
        (opt.states || []).forEach(s => { const f = P.states.find(x => x.c === s.s); if (f) dots.push({ lon: f.cen[0], lat: f.cen[1], r: 3 + 4 * Math.sqrt(s.v / maxS), v: s.v, name: s.name, st: true }); });
      }
      const labelIdx = new Set(dots.filter(d => d.st).sort((a, b) => b.v - a.v).slice(0, 12).map(d => d.name)), labels = [];
      dots.forEach((d, i) => {
        const p = project(d.lon, d.lat); if (p[2] < .08) return;
        const x = cx + S * p[0], y = cy - S * p[1], ph = reduce ? .4 : ((t * .7 + i * .37) % 1), fade = Math.min(1, p[2] * 3);
        ctx.beginPath(); ctx.arc(x, y, d.r + ph * (d.r * 3.2 + 5), 0, TAU); ctx.strokeStyle = rgba(TEXT, (1 - ph) * .6 * fade); ctx.lineWidth = 1.2; ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, d.r, 0, TAU); ctx.fillStyle = rgba(mix(ACC, TEXT, .55), .95 * fade); ctx.shadowColor = rgba(ACC, 1); ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0;
        if (d.st && V.k >= 3.2 && labelIdx.has(d.name)) labels.push({ x, y, r: d.r, v: d.v, text: d.name + ' ' + d.v });
      });
      /* state names: biggest first, each tried to the right, left, above then below; one that would cover another is left out */
      if (labels.length) {
        ctx.font = '600 11px ' + (cs.fontFamily || 'sans-serif'); ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
        const placed = [];
        labels.sort((a, b) => b.v - a.v).forEach(l => {
          const w = ctx.measureText(l.text).width, h = 13, g = l.r + 5;
          const tries = [[l.x + g, l.y - h / 2, 'left'], [l.x - g - w, l.y - h / 2, 'left'], [l.x - w / 2, l.y - g - h, 'left'], [l.x - w / 2, l.y + g, 'left']];
          for (let i = 0; i < tries.length; i++) {
            const bx = tries[i][0], by = tries[i][1];
            if (bx < 2 || bx + w > W - 2 || by < 2 || by + h > H - 2) continue;
            if (placed.some(q => bx < q[0] + q[2] + 2 && bx + w + 2 > q[0] && by < q[1] + q[3] && by + h > q[1])) continue;
            placed.push([bx, by, w, h]);
            ctx.strokeStyle = 'rgba(0,0,0,.78)'; ctx.fillStyle = rgba(TEXT, .96); ctx.strokeText(l.text, bx, by + h / 2); ctx.fillText(l.text, bx, by + h / 2);
            break;
          }
        });
      }
    }

    /* ---- motion */
    const spinning = () => !reduce && mode === 'globe' && V.k < 1.25 && !tween && !drag && performance.now() - lastTouch > 2600;
    function update(dt) {
      if (tween) {
        const t = Math.min(1, (performance.now() - tween.t0) / tween.ms), e = ease(t);
        V.lon = tween.lon0 + tween.dlon * e; V.lat = tween.lat0 + (tween.lat1 - tween.lat0) * e; V.k = Math.exp(Math.log(tween.k0) + (Math.log(tween.k1) - Math.log(tween.k0)) * e);
        if (t >= 1) tween = null; dirty = true;
      } else if (!drag && Math.abs(vLon) > .02) {
        V.lon -= vLon * dt; vLon *= Math.pow(.04, dt); dirty = true;
      } else if (spinning()) { V.lon -= 6 * dt; dirty = true; }
      V.lon = ((V.lon + 540) % 360) - 180; V.lat = Math.max(-80, Math.min(80, V.lat));
      box.classList.toggle('zoomed', V.k > 1.06);
    }
    function frame(ts) {
      raf = 0; if (dead) return;
      if (!box.isConnected) return destroy();
      const dt = Math.min(.06, (ts - lastTs) / 1000 || 0); lastTs = ts;
      if (!visible || document.hidden) return;
      update(dt);
      const live = !reduce || tween || drag;
      if (dirty || live) { if (ts - lastDraw >= 18) { lastDraw = ts; dirty = false; draw(ts); } }
      schedule();
    }
    function schedule() { if (!raf && !dead && visible && !document.hidden) raf = requestAnimationFrame(frame); }

    function fly(lon, lat, k, ms) {
      let dlon = lon - V.lon; dlon = ((dlon + 540) % 360) - 180;
      tween = { t0: performance.now(), ms: ms || 1100, lon0: V.lon, dlon, lat0: V.lat, lat1: lat, k0: V.k, k1: k }; vLon = 0; dirty = true; schedule();
    }
    function setMode(m) { if (mode === m) return; mode = m; if (opt.onMode) opt.onMode(m); }
    const ctrl = {
      go(where) {
        lastTouch = performance.now();
        const fo = where.indexOf('focus:') === 0 ? focOf(where.slice(6)) : null;
        if (fo) { const c = FOC_CEN(fo); fly(c[0], c[1], fitFocus(fo), 1200); setMode('focus:' + fo.c); }
        else { sel = null; fly(V.lon, 14, 1, 900); setMode('globe'); lastTouch = performance.now() - 2000; }
      },
      zoom(f) {
        lastTouch = performance.now(); tween = null;
        V.k = Math.max(1, Math.min(K_MAX, V.k * f)); if (V.k <= 1.06) setMode('globe'); dirty = true; schedule();
      },
      destroy
    };
    function destroy() { dead = true; if (raf) cancelAnimationFrame(raf); raf = 0; ro && ro.disconnect(); io && io.disconnect(); document.removeEventListener('visibilitychange', onVis); cv.remove(); }

    /* ---- pick what is under a tap */
    function pick(px, py) {
      const ll = unproject(px, py); if (!ll) return null;
      const lon = ll[0], lat = ll[1];
      for (const fo of P.foci) {
        const bb = fo.bb; if (!(lon >= bb.minLo && lon <= bb.maxLo && lat >= bb.minLa && lat <= bb.maxLa)) continue;
        const st = P.states.find(f => f.cc === fo.c && inFeature(f, lon, lat));
        if (st) return V.k >= 2.2 ? { kind: 's', f: st } : { kind: 'c', f: { c: fo.c, n: fo.name, parts: [] }, ng: fo };
      }
      const c = P.countries.find(f => inFeature(f, lon, lat)); return c ? { kind: 'c', f: c } : null;
    }
    function tap(px, py) {
      lastTouch = performance.now();
      const hit = pick(px, py);
      if (!hit) { sel = null; dirty = true; opt.onPick && opt.onPick(null); return; }
      if (hit.ng) { sel = null; opt.onPick && opt.onPick({ kind: 'c', code: hit.ng.c, name: hit.ng.name, data: byC[hit.ng.c] || null }); ctrl.go('focus:' + hit.ng.c); return; }
      sel = hit; dirty = true;
      if (hit.kind === 's') opt.onPick && opt.onPick({ kind: 's', code: hit.f.c, cc: hit.f.cc, name: hit.f.n, data: byS[hit.f.c] || null });
      else opt.onPick && opt.onPick({ kind: 'c', code: hit.f.c, name: (byC[hit.f.c] || {}).name || hit.f.n, data: byC[hit.f.c] || null });
    }

    /* ---- pointer: drag to spin, pinch or wheel to zoom, tap to pick */
    const ptrs = new Map(); let drag = false, moved = 0, pinch = 0, lastMove = 0;
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture && cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; drag = true; tween = null; vLon = 0; lastTouch = performance.now();
      if (ptrs.size === 2) { const [a, b] = Array.from(ptrs.values()); pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    });
    cv.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return; const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); lastTouch = performance.now();
      if (ptrs.size === 2) { const [a, b] = Array.from(ptrs.values()), d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) ctrl.zoom(d / pinch); pinch = d; moved = 99; return; }
      const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 4) return;
      basis(); const dl = dx / (S * Math.max(.3, Math.cos(V.lat * D2R))) / D2R;
      V.lon -= dl; if (V.k > 1.06) V.lat += dy / S / D2R;
      const now = performance.now(), dt = Math.max(8, now - lastMove) / 1000; lastMove = now; vLon = dl / dt * .6 + vLon * .4; dirty = true;
    });
    const up = e => {
      const had = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); pinch = 0; if (ptrs.size) return; drag = false; lastTouch = performance.now();
      if (had && e.type === 'pointerup' && moved <= 5) { const r = cv.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top); vLon = 0; }
      if (performance.now() - lastMove > 90) vLon = 0; vLon = Math.max(-120, Math.min(120, vLon));
      schedule();
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); ctrl.zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18); }, { passive: false });
    cv.addEventListener('keydown', e => { if (e.key === '+' || e.key === '=') ctrl.zoom(1.4); else if (e.key === '-') ctrl.zoom(1 / 1.4); else if (e.key === 'ArrowLeft') { V.lon += 8; dirty = true; } else if (e.key === 'ArrowRight') { V.lon -= 8; dirty = true; } });
    cv.tabIndex = 0;

    const onVis = () => { if (!document.hidden) { lastTs = performance.now(); dirty = true; schedule(); } };
    document.addEventListener('visibilitychange', onVis);
    const ro = window.ResizeObserver ? new ResizeObserver(() => { size(); schedule(); }) : null; ro && ro.observe(box);
    const io = window.IntersectionObserver ? new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; if (visible) { lastTs = performance.now(); dirty = true; schedule(); } }) : null; io && io.observe(box);

    size();
    /* start facing the home country, tilted a little, and let it turn from there */
    V.lon = P.foci[0].view.cen[0]; V.lat = 14; V.k = 1;
    draw(performance.now()); schedule();
    return ctrl;
  }
  window.H8GlobeView = { mount };
})();
