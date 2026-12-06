const toggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");

if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open navigation");
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      nav.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open navigation");
    }
  });
}

const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

// Smooth Obsidian & Strawberry-Pink Ambient Motion Backdrop
const canvas = document.getElementById("hero-canvas");
if (canvas && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const ctx = canvas.getContext("2d");
  let w = 0;
  let h = 0;
  let t = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resize();
  window.addEventListener("resize", resize);

  const orbs = [
    { x: 0.22, y: 0.35, r: 340, color: "rgba(255, 77, 141, 0.14)", speed: 0.0007, phase: 0 },
    { x: 0.78, y: 0.55, r: 380, color: "rgba(255, 143, 181, 0.12)", speed: 0.0005, phase: 2.1 },
    { x: 0.52, y: 0.20, r: 280, color: "rgba(155, 44, 91, 0.16)", speed: 0.0009, phase: 4.2 }
  ];

  function draw() {
    t += 1;
    ctx.clearRect(0, 0, w, h);

    // Subtle drifting light orbs
    for (const o of orbs) {
      const cx = w * o.x + Math.sin(t * o.speed + o.phase) * 70;
      const cy = h * o.y + Math.cos(t * o.speed * 1.2 + o.phase) * 45;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, o.r);
      grad.addColorStop(0, o.color);
      grad.addColorStop(1, "rgba(9, 9, 14, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, o.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flowing studio ribbon waves
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.strokeStyle = i === 0 ? "rgba(255, 77, 141, 0.14)" : "rgba(255, 143, 181, 0.08)";
      ctx.lineWidth = 1.2;
      for (let x = 0; x <= w; x += 24) {
        const y =
          h * (0.42 + i * 0.12) +
          Math.sin(x * 0.004 + t * 0.012 + i * 1.4) * 34 +
          Math.cos(x * 0.002 - t * 0.008) * 20;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
}


// Top Scroll Progress Bar
const progressEl = document.getElementById("scroll-progress");
if (progressEl) {
  const updateProgress = () => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
    progressEl.style.width = pct.toFixed(2) + "%";
  };
  updateProgress();
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
}

// Smooth Scroll-Reveal Entrance Animations
const revealTargets = document.querySelectorAll(".service-card, .work-card, .process-step, .pricing-inner, .about-section, .faq-list details, .contact-inner");
if (revealTargets.length) {
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    revealTargets.forEach((el, idx) => {
      el.classList.add("reveal");
      el.style.transitionDelay = ((idx % 4) * 70) + "ms";
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    revealTargets.forEach((el) => io.observe(el));
  }
}
