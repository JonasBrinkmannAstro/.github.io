// ---------- Footer year ----------
const yearEl = document.getElementById("year");
if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

// ---------- Mobile navigation ----------
const navToggle = document.getElementById("nav-toggle");
const nav = document.getElementById("nav");

if (navToggle && nav) {
  navToggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });

  // Close the menu after clicking a link
  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });
}

// ---------- Twinkling starfield ----------
(function starfield() {
  const canvas = document.getElementById("stars");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let width = 0;
  let height = 0;
  let stars = [];

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Roughly one star per 6000 px^2
    const count = Math.round((width * height) / 6000);
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.4 + 0.2,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 1.5 + 0.3, // twinkle speed in rad/s
    }));
  }

  function draw(time) {
    ctx.clearRect(0, 0, width, height);

    for (const star of stars) {
      const twinkle = 0.5 + 0.5 * Math.sin(star.phase + (time / 1000) * star.speed);
      const alpha = reduceMotion ? 0.7 : 0.35 + 0.65 * twinkle;

      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, " + alpha.toFixed(3) + ")";
      ctx.fill();
    }

    if (!reduceMotion) {
      requestAnimationFrame(draw);
    }
  }

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      if (reduceMotion) draw(0);
    }, 150);
  });

  resize();
  requestAnimationFrame(draw);
})();

// ---------- Flowing background (image drifts as you scroll) ----------
(function flowingBackground() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Modern browsers move the background with a CSS scroll timeline (see style.css),
  // which is smoother than anything done in JavaScript. Only older ones need this.
  if (window.CSS && CSS.supports("animation-timeline: scroll()")) return;

  const root = document.documentElement;
  let ticking = false;

  function update() {
    const maxScroll = root.scrollHeight - window.innerHeight;
    const progress = maxScroll > 0 ? Math.min(Math.max(window.scrollY / maxScroll, 0), 1) : 0;
    // 0 at the top of the page, 1 at the bottom – the CSS turns this into movement
    root.style.setProperty("--bg-progress", progress.toFixed(4));
    ticking = false;
  }

  function requestUpdate() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", requestUpdate);
  update();
})();

// ---------- Observatory window ----------
(function observatoryWindow() {
  const openBtn = document.getElementById("observatory-btn");
  const dialog = document.getElementById("observatory-dialog");
  if (!openBtn || !dialog || typeof dialog.showModal !== "function") return;

  // Open from the icon, or from any button marked data-open-sky (e.g. the "Virtual observatory" card)
  openBtn.addEventListener("click", () => dialog.showModal());
  document.querySelectorAll("[data-open-sky]").forEach((btn) => {
    btn.addEventListener("click", () => dialog.showModal());
  });

  // Close with the X button (Esc works automatically)
  dialog.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => dialog.close());
  });

  // Close when clicking the dark area outside the window
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
})();
