// Observatory sky viewer: an interactive celestial sphere seen from the inside.
// Drag to look around, scroll / pinch / + - to zoom. Data comes from sky-data.js.
(function skyViewer() {
  const data = window.SKY_DATA;
  const dialog = document.getElementById("observatory-dialog");
  const canvas = document.getElementById("sky-canvas");
  if (!data || !dialog || !canvas) return;

  const ctx = canvas.getContext("2d");
  const info = document.getElementById("sky-info");
  const RAD = Math.PI / 180;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const START = { ra: 84, dec: 2, fov: 80 }; // starts in Orion
  const FOV_MIN = 4;
  const FOV_MAX = 120;
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

  const view = { ...START };      // centre of the view (degrees) and field of view
  let targetFov = START.fov;      // zoom eases towards this
  let width = 0, height = 0, scale = 1;
  let dRa = 0, dDec = 0, lastMove = 0; // last drag step
  let vRa = 0, vDec = 0;               // coasting after a flick
  let queued = false;
  const show = { grid: true, lines: true, names: true, photos: true };
  let fly = null;           // glide target when a photo is opened
  let selected = null;      // photo currently open
  let travel = 0, clickable = false; // tells a click from a drag
  const markers = [];       // photo markers drawn in the last frame

  // ---------- Prepare the data (unit vectors on the sphere) ----------
  function toVec(raDeg, decDeg) {
    const a = raDeg * RAD, d = decDeg * RAD, c = Math.cos(d);
    return [c * Math.cos(a), c * Math.sin(a), Math.sin(d)];
  }

  // Star colour from the B-V index: blue-white -> yellow -> orange
  const STOPS = [[-0.3, 155, 176, 255], [0, 195, 210, 255], [0.4, 255, 247, 238],
                 [0.8, 255, 228, 184], [1.4, 255, 190, 125], [2, 255, 160, 100]];
  function bvColor(bv) {
    bv = clamp(bv, -0.3, 2);
    for (let i = 1; i < STOPS.length; i++) {
      if (bv <= STOPS[i][0]) {
        const a = STOPS[i - 1], b = STOPS[i], t = (bv - a[0]) / (b[0] - a[0]);
        const mix = (k) => Math.round(a[k] + (b[k] - a[k]) * t);
        return "rgb(" + mix(1) + "," + mix(2) + "," + mix(3) + ")";
      }
    }
  }

  const N = data.stars.length;
  const sv = new Float32Array(N * 3);
  const sm = new Float32Array(N);
  const sc = new Array(N);
  data.stars.forEach(([ra, dec, mag, bv], i) => {
    sv.set(toVec(ra, dec), i * 3);
    sm[i] = mag;
    sc[i] = bvColor(bv);
  });

  const lines = data.lines.map((flat) => {
    const pts = [];
    for (let i = 0; i < flat.length; i += 2) pts.push(toVec(flat[i], flat[i + 1]));
    return pts;
  });

  const grid = []; // RA/Dec grid every 30 degrees
  for (let ra = 0; ra < 360; ra += 30) {
    const m = [];
    for (let dec = -90; dec <= 90; dec += 5) m.push(toVec(ra, dec));
    grid.push(m);
  }
  for (let dec = -60; dec <= 60; dec += 30) {
    const p = [];
    for (let ra = 0; ra <= 360; ra += 5) p.push(toVec(ra, dec));
    grid.push(p);
  }

  const conNames = data.constellations.map(([name, ra, dec]) => ({ name: name.toUpperCase(), v: toVec(ra, dec) }));
  const starNames = data.names.map(([ra, dec, name, mag]) => ({ name, mag, v: toVec(ra, dec) }));

  // ---------- Your telescope photos (photos/photos.js) ----------
  // Coordinates may be degrees (83.82) or text ("05h 35m 17s", "-05 23 28", "-05:23:28").
  function parseCoord(value, isRa) {
    if (typeof value === "number") return value; // degrees
    const s = String(value).trim();
    const parts = s.replace(/^[-+\u2212\u2013]/, "").match(/\d+(?:\.\d+)?/g);
    if (!parts) return NaN;
    const [a, b = 0, c = 0] = parts.map(Number);
    let v = a + b / 60 + c / 3600;
    if (isRa && (/[h:]/i.test(s) || parts.length > 1)) v *= 15; // hours -> degrees
    return /^[-\u2212\u2013]/.test(s) ? -v : v;
  }

  const pad = (n) => String(n).padStart(2, "0");
  function fmtRa(deg) {
    const t = Math.round(deg / 15 * 3600);
    return pad(Math.floor(t / 3600) % 24) + "h " + pad(Math.floor(t % 3600 / 60)) + "m " + pad(t % 60) + "s";
  }
  function fmtDec(deg) {
    const t = Math.round(Math.abs(deg) * 3600);
    return (deg < 0 ? "\u2212" : "+") + pad(Math.floor(t / 3600)) + "\u00b0 " +
      pad(Math.floor(t % 3600 / 60)) + "\u2032 " + pad(t % 60) + "\u2033";
  }

  const photos = (window.SKY_PHOTOS || []).map((p) => {
    const ra = ((parseCoord(p.ra, true) % 360) + 360) % 360;
    const dec = parseCoord(p.dec, false);
    return { ...p, ra, dec, v: toVec(ra, dec) };
  }).filter((p) => {
    const ok = Number.isFinite(p.ra) && Number.isFinite(p.dec) && Math.abs(p.dec) <= 90;
    if (!ok) console.warn("Sky viewer: unreadable coordinates, photo skipped:", p.name);
    return ok;
  });

  // With photos, the view opens on the first one in photos.js
  if (photos.length) {
    START.ra = photos[0].ra;
    START.dec = photos[0].dec;
    START.fov = 40;
    Object.assign(view, START);
    targetFov = START.fov;
  }

  // ---------- Camera and stereographic projection ----------
  let fx, fy, fz, ex, ey, nx, ny, nz, px, py;

  function setCamera() {
    const a = view.ra * RAD, d = view.dec * RAD;
    const sa = Math.sin(a), ca = Math.cos(a), sd = Math.sin(d), cd = Math.cos(d);
    fx = cd * ca; fy = cd * sa; fz = sd;      // looking direction
    ex = -sa; ey = ca;                        // east
    nx = -sd * ca; ny = -sd * sa; nz = cd;    // north
    scale = (Math.min(width, height) / 2) / (2 * Math.tan(view.fov * RAD / 4));
  }

  // Sets px/py (screen position); returns false if the point is behind us
  function project(x, y, z) {
    const pf = x * fx + y * fy + z * fz;
    if (pf < -0.35) return false;
    const k = scale * 2 / (1 + pf);
    px = width / 2 - k * (x * ex + y * ey);          // east is to the left
    py = height / 2 - k * (x * nx + y * ny + z * nz); // north is up
    return true;
  }

  const onScreen = () => px > -40 && px < width + 40 && py > -20 && py < height + 20;

  function polyline(pts) {
    let drawing = false;
    for (const p of pts) {
      if (project(p[0], p[1], p[2])) {
        if (drawing) ctx.lineTo(px, py);
        else { ctx.moveTo(px, py); drawing = true; }
      } else {
        drawing = false;
      }
    }
  }

  // ---------- Drawing ----------
  function drawStars() {
    const zf = clamp(Math.pow(90 / view.fov, 0.4), 0.8, 2.2);
    for (let i = 0; i < N; i++) {
      if (!project(sv[i * 3], sv[i * 3 + 1], sv[i * 3 + 2]) || !onScreen()) continue;
      const m = sm[i];
      const r = (0.5 + (6.5 - m) * 0.34) * zf;
      ctx.fillStyle = sc[i];
      if (m < 2.2) { // soft halo for the bright ones
        ctx.globalAlpha = 0.14;
        ctx.beginPath();
        ctx.arc(px, py, r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = Math.min(1, 0.4 + (6.5 - m) * 0.2);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawLabels() {
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.fillStyle = "rgba(160, 185, 255, 0.75)";
    for (const c of conNames) {
      if (project(c.v[0], c.v[1], c.v[2]) && onScreen()) ctx.fillText(c.name, px, py);
    }

    // The closer we zoom, the fainter the named stars we label
    const limit = view.fov > 80 ? 1.6 : view.fov > 45 ? 2.6 : view.fov > 20 ? 3.6 : 6.5;
    ctx.textAlign = "left";
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillStyle = "rgba(232, 236, 255, 0.9)";
    for (const s of starNames) {
      if (s.mag > limit) continue;
      if (project(s.v[0], s.v[1], s.v[2]) && onScreen()) ctx.fillText(s.name, px + 8, py - 8);
    }
  }

  function drawPhotos() {
    markers.length = 0;
    if (!show.photos || !photos.length) return;
    for (const p of photos) {
      if (!project(p.v[0], p.v[1], p.v[2]) || !onScreen()) continue;
      markers.push({ p, x: px, y: py });
      ctx.strokeStyle = ctx.fillStyle = "#ffc46b";
      if (p === selected) {
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(px, py, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = p === selected ? 2.6 : 2;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Labels, skipping any that would overlap one already drawn
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#000";
    ctx.shadowBlur = 4;
    ctx.fillStyle = "#ffd9a0";
    const used = [];
    for (const m of markers) {
      const x0 = m.x + 16, x1 = x0 + ctx.measureText(m.p.name).width, y0 = m.y - 8, y1 = m.y + 8;
      if (used.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1])) continue;
      used.push([x0, y0, x1, y1]);
      ctx.fillText(m.p.name, x0, m.y);
    }
    ctx.shadowBlur = 0;
  }

  function updateInfo() {
    if (!info) return;
    const hours = view.ra / 15;
    let hh = Math.floor(hours), mm = Math.round((hours - hh) * 60);
    if (mm === 60) { hh += 1; mm = 0; }
    const dec = Math.round(view.dec);
    info.textContent = "RA " + (hh % 24) + "h " + String(mm).padStart(2, "0") + "m · Dec " +
      (dec >= 0 ? "+" : "\u2212") + Math.abs(dec) + "° · FOV " + Math.round(view.fov) + "°";
  }

  function draw() {
    setCamera();
    const bg = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) * 0.7);
    bg.addColorStop(0, "#0b1233");
    bg.addColorStop(1, "#02040c");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    if (show.grid) {
      ctx.strokeStyle = "rgba(122, 162, 255, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      grid.forEach((g) => polyline(g));
      ctx.stroke();
    }
    if (show.lines) {
      ctx.strokeStyle = "rgba(122, 162, 255, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      lines.forEach((l) => polyline(l));
      ctx.stroke();
    }
    drawStars();
    if (show.names) drawLabels();
    drawPhotos();
    updateInfo();
  }

  // Draw only when something changed (and keep going while easing / coasting)
  function requestDraw() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(frame);
    }
  }

  function frame() {
    queued = false;
    if (!dialog.open || !width) return;
    let moving = false;

    if (Math.abs(vRa) + Math.abs(vDec) > 0.005) {
      view.ra = (view.ra + vRa + 360) % 360;
      view.dec = clamp(view.dec + vDec, -90, 90);
      vRa *= 0.93;
      vDec *= 0.93;
      moving = true;
    } else {
      vRa = vDec = 0;
    }

    if (fly) {
      const k = reduceMotion ? 1 : 0.14;
      const dr = ((fly.ra - view.ra + 540) % 360) - 180; // shortest way round
      const dd = fly.dec - view.dec;
      view.ra = (view.ra + dr * k + 360) % 360;
      view.dec = clamp(view.dec + dd * k, -90, 90);
      if (Math.abs(dr) + Math.abs(dd) < 0.05) {
        view.ra = fly.ra;
        view.dec = fly.dec;
        fly = null;
      }
      moving = true;
    }

    if (Math.abs(targetFov - view.fov) > 0.01) {
      view.fov += (targetFov - view.fov) * (reduceMotion ? 1 : 0.18);
      moving = true;
    } else {
      view.fov = targetFov;
    }

    draw();
    if (moving) requestDraw();
  }

  // ---------- Interaction ----------
  function look(deltaRa, deltaDec) {
    view.ra = (view.ra + deltaRa + 360) % 360;
    view.dec = clamp(view.dec + deltaDec, -90, 90);
  }

  function zoomBy(factor, instant) {
    targetFov = clamp(targetFov * factor, FOV_MIN, FOV_MAX);
    if (instant) view.fov = targetFov;
    requestDraw();
  }

  const pointers = new Map();
  let lastPinch = 0;
  const pinchDistance = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    vRa = vDec = 0;
    fly = null;
    travel = 0;
    clickable = pointers.size === 1;
    if (pointers.size === 2) lastPinch = pinchDistance();
    canvas.classList.add("dragging");
  });

  canvas.addEventListener("pointermove", (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) { hover(e); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    travel += Math.abs(dx) + Math.abs(dy);
    p.x = e.clientX;
    p.y = e.clientY;

    if (pointers.size === 1) {
      const degPerPx = 1 / (scale * RAD);
      dRa = dx * degPerPx / Math.max(Math.cos(view.dec * RAD), 0.2); // the sky follows your finger
      dDec = dy * degPerPx;
      lastMove = performance.now();
      look(dRa, dDec);
      requestDraw();
    } else if (pointers.size === 2) {
      const d = pinchDistance();
      if (lastPinch) zoomBy(lastPinch / d, true);
      lastPinch = d;
    }
  });

  function release(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinch = 0;
    if (pointers.size === 0) {
      canvas.classList.remove("dragging");
      if (clickable && travel < 6 && e.type === "pointerup") {
        clickable = false;
        const hit = pick(e);
        if (hit) { openPhoto(hit); return; }
      }
      // A quick flick keeps coasting for a moment
      if (!reduceMotion && performance.now() - lastMove < 80) {
        vRa = dRa;
        vDec = dDec;
        requestDraw();
      }
    }
  }
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoomBy(Math.exp(clamp(e.deltaY, -300, 300) * 0.0012));
  }, { passive: false });

  canvas.addEventListener("keydown", (e) => {
    const step = view.fov / 12;
    const cosDec = Math.max(Math.cos(view.dec * RAD), 0.2);
    const keys = {
      ArrowLeft: () => look(step / cosDec, 0),
      ArrowRight: () => look(-step / cosDec, 0),
      ArrowUp: () => look(0, step),
      ArrowDown: () => look(0, -step),
      "+": () => zoomBy(0.7),
      "=": () => zoomBy(0.7),
      "-": () => zoomBy(1 / 0.7),
    };
    if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
      requestDraw();
    }
  });

  dialog.querySelectorAll("[data-zoom]").forEach((btn) => {
    btn.addEventListener("click", () => zoomBy(btn.dataset.zoom === "in" ? 0.65 : 1 / 0.65));
  });

  dialog.querySelectorAll("[data-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.toggle;
      show[key] = !show[key];
      btn.setAttribute("aria-pressed", String(show[key]));
      requestDraw();
    });
  });

  const resetBtn = dialog.querySelector("[data-sky-reset]");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      view.ra = START.ra;
      view.dec = START.dec;
      targetFov = START.fov;
      vRa = vDec = 0;
      requestDraw();
    });
  }

  // ---------- Photo markers: clicking, hovering and the photo card ----------
  function pick(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    let best = null, bestDist = e.pointerType === "touch" ? 26 : 14;
    for (const m of markers) {
      const d = Math.hypot(m.x - x, m.y - y);
      if (d < bestDist) { best = m.p; bestDist = d; }
    }
    return best;
  }

  let hovering = false;
  function hover(e) {
    const over = e.pointerType === "mouse" && !!pick(e);
    if (over !== hovering) {
      hovering = over;
      canvas.classList.toggle("over-marker", over);
    }
  }

  const card = document.getElementById("sky-photo");
  const cardImg = document.getElementById("sky-photo-img");
  const cardLink = document.getElementById("sky-photo-link");
  const cardTitle = document.getElementById("sky-photo-title");
  const cardMeta = document.getElementById("sky-photo-meta");
  const cardNotes = document.getElementById("sky-photo-notes");

  function openPhoto(p) {
    if (!card) return;
    selected = p;
    const src = p.file ? "photos/" + encodeURI(p.file) : "";
    card.classList.toggle("no-image", !src);
    cardImg.alt = p.name;
    if (src) { cardImg.src = src; cardLink.href = src; }
    cardTitle.textContent = p.name;
    cardMeta.textContent = "RA " + fmtRa(p.ra) + " \u00b7 Dec " + fmtDec(p.dec) + (p.date ? " \u00b7 " + p.date : "");
    cardNotes.textContent = p.notes || "";
    card.hidden = false;
    fly = { ra: p.ra, dec: p.dec };   // glide the view onto the object
    targetFov = Math.min(targetFov, 30);
    vRa = vDec = 0;
    requestDraw();
  }

  function closePhoto() {
    if (!card) return;
    card.hidden = true;
    selected = null;
    requestDraw();
  }

  if (card) {
    cardImg.addEventListener("error", () => card.classList.add("no-image"));
    card.querySelector("[data-photo-close]").addEventListener("click", closePhoto);
    dialog.addEventListener("close", closePhoto);
  }

  // "Photos" drop-down: jump to any photo (also works without a mouse)
  const select = document.getElementById("sky-photo-select");
  const photoToggle = dialog.querySelector('[data-toggle="photos"]');
  if (!photos.length) {
    if (select) select.hidden = true;
    if (photoToggle) photoToggle.hidden = true;
  } else if (select) {
    [...photos].sort((a, b) => a.name.localeCompare(b.name)).forEach((p) => {
      const opt = document.createElement("option");
      opt.textContent = p.name;
      opt.value = photos.indexOf(p);
      select.append(opt);
    });
    select.addEventListener("change", () => {
      const p = photos[select.value];
      select.selectedIndex = 0;
      if (p) openPhoto(p);
    });
  }

  // Size the canvas to its box (fires when the window opens, too)
  new ResizeObserver(() => {
    const dpr = window.devicePixelRatio || 1;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    requestDraw();
  }).observe(canvas);
})();
