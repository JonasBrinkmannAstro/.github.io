// Cat Chase: cats follow you around. Throw fish at them - a cat only stops
// following you when a fish actually hits it. Misses change nothing.
// The cats slowly close in - if one touches you, the game is over.
// Move: WASD / arrow keys (on-screen stick on touch screens). Throw: click / tap.
(function catGame() {
  const dialog = document.getElementById("cats-dialog");
  const openBtn = document.getElementById("cats-btn");
  const canvas = document.getElementById("cats-canvas");
  if (!dialog || !openBtn || !canvas || typeof dialog.showModal !== "function") return;

  const ctx = canvas.getContext("2d");
  const hud = document.getElementById("cats-hud");
  const stick = document.getElementById("cats-stick");
  const knob = stick.firstElementChild;

  // ---------- Tweak the game here ----------
  const PLAYER_SPEED = 210;  // px per second
  const FISH_SPEED = 560;    // px per second
  const FISH_LIFE = 0.9;     // seconds a fish flies (range = speed * life)
  const COOLDOWN = 0.25;     // seconds between throws
  const HIT_RADIUS = 26;     // how close a fish must get to a cat
  const START_CATS = 3;      // cats in round 1 (+1 each round)
  const MAX_CATS = 12;
  const TOUCH_RADIUS = 34;   // a following cat this close to you ends the game
  const CLOSE_IN = 9;        // px per second the circling cats creep closer to you
  const CAT_SIZE = 50;       // diameter of a cat on screen, in px

  // Your cat. If the file is missing the game falls back to emoji cats.
  const catImg = new Image();
  catImg.src = "peppels.jpg";

  const MOVE_KEYS = ["w", "a", "s", "d", "arrowup", "arrowleft", "arrowdown", "arrowright"];
  const keys = {};
  let move = { x: 0, y: 0 };   // on-screen stick
  let aim = null;              // mouse position, for the aim line
  let w = 0, h = 0, raf = 0, last = 0, hudText = "";
  let game;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

  // ---------- Game state ----------
  function newGame() {
    game = { round: 0, throws: 0, hits: 0, cooldown: 0, banner: 0, over: false, overT: 0,
             player: { x: w / 2, y: h / 2 }, cats: [], fish: [], hearts: [] };
    nextRound();
  }

  function nextRound() {
    game.round++;
    game.banner = 0;
    game.fish.length = 0;
    const count = Math.min(START_CATS + game.round - 1, MAX_CATS);
    game.cats = Array.from({ length: count }, () => {
      const side = Math.floor(Math.random() * 4);   // spawn just outside an edge
      const x = side < 2 ? rand(0, w) : side === 2 ? -20 : w + 20;
      const y = side >= 2 ? rand(0, h) : side === 0 ? -20 : h + 20;
      return { x, y, state: "follow", t: rand(0, 6), tx: x, ty: y,
               angle: rand(0, Math.PI * 2),           // where it circles around you
               dir: Math.random() < 0.5 ? -1 : 1,
               orbit: rand(0.8, 2),                   // circling speed
               radius: rand(70, 150),                 // circling distance
               speed: Math.min(rand(120, 180) + game.round * 6, 200) };
    });
  }

  function throwFish(x, y) {
    const p = game.player;
    const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
    if (game.cooldown > 0 || d < 8) return;
    game.fish.push({ x: p.x, y: p.y, vx: (dx / d) * FISH_SPEED, vy: (dy / d) * FISH_SPEED, life: FISH_LIFE });
    game.throws++;
    game.cooldown = COOLDOWN;
  }

  function feed(cat) {
    cat.state = "eating";
    cat.t = 0;
    game.hits++;
    for (let i = 0; i < 3; i++) {
      game.hearts.push({ x: cat.x + rand(-14, 14), y: cat.y - 10, life: 1 + i * 0.15 });
    }
  }

  // ---------- Update ----------
  function update(dt) {
    if (game.over) { game.overT += dt; return; }
    const p = game.player;
    game.cooldown -= dt;

    // Player movement (keyboard + on-screen stick)
    let dx = move.x + ((keys.d || keys.arrowright) ? 1 : 0) - ((keys.a || keys.arrowleft) ? 1 : 0);
    let dy = move.y + ((keys.s || keys.arrowdown) ? 1 : 0) - ((keys.w || keys.arrowup) ? 1 : 0);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    p.x = clamp(p.x + dx * PLAYER_SPEED * dt, 16, Math.max(16, w - 16));
    p.y = clamp(p.y + dy * PLAYER_SPEED * dt, 16, Math.max(16, h - 16));

    // Cats
    for (const c of game.cats) {
      c.t += dt;
      let speed = 0;
      if (c.state === "follow") {
        // Chase a point that circles around you, so the cats keep weaving
        c.angle += c.dir * c.orbit * dt;
        c.radius = Math.max(0, c.radius - CLOSE_IN * dt);   // creeping closer
        const r = Math.max(0, c.radius + 25 * Math.sin(c.t * 2));
        c.tx = clamp(p.x + Math.cos(c.angle) * r, 10, w - 10);
        c.ty = clamp(p.y + Math.sin(c.angle) * r, 10, h - 10);
        speed = c.speed;
      } else if (c.state === "eating") {
        if (c.t > 1.6) { c.state = "wander"; c.t = 0; c.tx = c.x; c.ty = c.y; }
      } else {
        // Fed cats lose interest in you and stroll around
        if (c.t > 3 || Math.hypot(c.tx - c.x, c.ty - c.y) < 6) {
          c.t = 0;
          c.tx = rand(20, Math.max(21, w - 20));
          c.ty = rand(20, Math.max(21, h - 20));
        }
        speed = 45;
      }
      const tx = c.tx - c.x, ty = c.ty - c.y, d = Math.hypot(tx, ty);
      if (d > 1 && speed) {
        const s = Math.min(speed, d * 4);
        c.x += (tx / d) * s * dt;
        c.y += (ty / d) * s * dt;
      }
    }

    // Fish: only cats that are still following can be hit
    game.fish = game.fish.filter((f) => {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.life -= dt;
      for (const c of game.cats) {
        if (c.state === "follow" && Math.hypot(c.x - f.x, c.y - f.y) < HIT_RADIUS) {
          feed(c);
          return false;
        }
      }
      return f.life > 0 && f.x > -30 && f.x < w + 30 && f.y > -30 && f.y < h + 30;
    });

    game.hearts = game.hearts.filter((hr) => (hr.y -= 32 * dt, hr.life -= dt) > 0);

    // A cat that reaches you ends the game
    if (game.cats.some((c) => c.state === "follow" && Math.hypot(c.x - p.x, c.y - p.y) < TOUCH_RADIUS)) {
      game.over = true;
      game.overT = 0;
      return;
    }

    // Round cleared once nobody follows you any more
    if (game.banner > 0) {
      game.banner -= dt;
      if (game.banner <= 0) nextRound();
    } else if (!game.cats.some((c) => c.state === "follow")) {
      game.banner = 1.8;
    }
  }

  // ---------- Draw ----------
  function emoji(ch, x, y, size, rot) {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.font = size + "px serif";
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  }

  // A cat is the photo in a circle: white ring while it follows you, green once it is fed
  function drawCat(c) {
    const following = c.state === "follow";
    if (!catImg.complete || !catImg.naturalWidth) {
      emoji(following ? "🐱" : "😻", c.x, c.y, 30);
      return;
    }
    const r = CAT_SIZE / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = following ? 1 : 0.7;
    ctx.drawImage(catImg, c.x - r, c.y - r, CAT_SIZE, CAT_SIZE);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = following ? "rgba(255, 255, 255, 0.85)" : "#7dffb0";
    ctx.stroke();
  }

  function draw(now) {
    ctx.fillStyle = "#0a1a14";
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const p = game.player;
    if (aim) {
      const d = Math.hypot(aim.x - p.x, aim.y - p.y);
      if (d > 8) {
        const k = Math.min(90, d) / d;
        ctx.strokeStyle = "rgba(122, 162, 255, 0.5)";
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + (aim.x - p.x) * k, p.y + (aim.y - p.y) * k);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    for (const c of game.cats) drawCat(c);
    for (const f of game.fish) emoji("🐟", f.x, f.y, 22, now / 60);
    emoji("🧑‍🚀", p.x, p.y, 34);

    for (const hr of game.hearts) {
      ctx.globalAlpha = clamp(hr.life, 0, 1);
      emoji("❤️", hr.x, hr.y, 16);
    }
    ctx.globalAlpha = 1;

    if (game.banner > 0) {
      ctx.fillStyle = "#e8ecff";
      ctx.font = "600 28px system-ui, sans-serif";
      ctx.fillText("Round " + game.round + " cleared!", w / 2, h / 2 - 60);
    }

    if (game.over) {
      ctx.fillStyle = "rgba(2, 4, 12, 0.7)";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#e8ecff";
      ctx.font = "600 32px system-ui, sans-serif";
      ctx.fillText("A cat got you!", w / 2, h / 2 - 40);
      ctx.font = "18px system-ui, sans-serif";
      ctx.fillText("Rounds cleared: " + (game.round - 1) + " · hits " + game.hits + "/" + game.throws, w / 2, h / 2);
      if (game.overT > 0.6) {   // short pause so frantic clicking doesn't skip the screen
        ctx.fillStyle = "#9aa4cf";
        ctx.fillText("Click, tap or press Enter to try again", w / 2, h / 2 + 36);
      }
    }

    const following = game.cats.filter((c) => c.state === "follow").length;
    const text = "Round " + game.round + " · " + following + (following === 1 ? " cat" : " cats") +
                 " still following · hits " + game.hits + "/" + game.throws;
    if (text !== hudText) { hudText = text; hud.textContent = text; }
  }

  // ---------- Loop & sizing ----------
  function fit() {
    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (cw === w && ch === h && canvas.width === Math.round(cw * dpr)) return;
    w = cw;
    h = ch;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    fit();
    update(dt);
    draw(now);
    raf = requestAnimationFrame(loop);
  }

  function start() {
    cancelAnimationFrame(raf);
    fit();
    newGame();
    canvas.focus({ preventScroll: true });
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  // ---------- Controls ----------
  openBtn.addEventListener("click", () => { dialog.showModal(); start(); });

  dialog.addEventListener("close", () => {
    cancelAnimationFrame(raf);
    for (const k in keys) delete keys[k];
    move = { x: 0, y: 0 };
    aim = null;
  });

  dialog.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => dialog.close());
  });
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

  dialog.querySelector("[data-cats-new]").addEventListener("click", start);

  window.addEventListener("keydown", (e) => {
    if (!dialog.open) return;
    const k = e.key.toLowerCase();
    if (MOVE_KEYS.includes(k)) { keys[k] = true; e.preventDefault(); }
    if (game && game.over && game.overT > 0.6 && (k === "enter" || k === " ")) { start(); e.preventDefault(); }
  });
  window.addEventListener("keyup", (e) => { delete keys[e.key.toLowerCase()]; });

  function pointerPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const pos = pointerPos(e);
    if (e.pointerType === "mouse") aim = pos;
    if (game.over) {
      if (game.overT > 0.6) start();
      return;
    }
    throwFish(pos.x, pos.y);
  });
  canvas.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") aim = pointerPos(e); });
  canvas.addEventListener("pointerleave", () => { aim = null; });

  // On-screen stick (only shown on touch screens, see style.css)
  function moveStick(e) {
    const r = stick.getBoundingClientRect();
    const radius = r.width / 2;
    let x = (e.clientX - (r.left + radius)) / radius;
    let y = (e.clientY - (r.top + radius)) / radius;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    move = { x, y };
    knob.style.transform = "translate(" + x * radius * 0.6 + "px, " + y * radius * 0.6 + "px)";
  }
  function releaseStick() {
    move = { x: 0, y: 0 };
    knob.style.transform = "";
  }
  stick.addEventListener("pointerdown", (e) => { stick.setPointerCapture(e.pointerId); moveStick(e); });
  stick.addEventListener("pointermove", (e) => { if (stick.hasPointerCapture(e.pointerId)) moveStick(e); });
  stick.addEventListener("pointerup", releaseStick);
  stick.addEventListener("pointercancel", releaseStick);
})();
