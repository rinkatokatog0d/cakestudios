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

// Corner Muted-by-Default BGM Synthesizer (Web Audio API ambient studio pad)
const bgmBtn = document.getElementById("bgm-toggle");
const bgmLabel = document.getElementById("bgm-label");
const bgmState = { ctx: null, playing: false, timer: null };

function playAmbientChord(ctx) {
  const now = ctx.currentTime;
  const notes = [220.0, 277.18, 329.63, 415.3];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx % 2 === 0 ? "sine" : "triangle";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.015, now + 1.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 4.3);
  });
}

if (bgmBtn) {
  bgmBtn.addEventListener("click", () => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!bgmState.playing) {
      if (!bgmState.ctx) bgmState.ctx = new AudioCtx();
      if (bgmState.ctx.state === "suspended") bgmState.ctx.resume();
      bgmState.playing = true;
      playAmbientChord(bgmState.ctx);
      bgmState.timer = setInterval(() => {
        if (bgmState.playing && bgmState.ctx) playAmbientChord(bgmState.ctx);
      }, 4400);
      bgmBtn.classList.add("playing");
      bgmBtn.setAttribute("aria-pressed", "true");
      if (bgmLabel) bgmLabel.textContent = "BGM: ON";
    } else {
      bgmState.playing = false;
      if (bgmState.timer) {
        clearInterval(bgmState.timer);
        bgmState.timer = null;
      }
      bgmBtn.classList.remove("playing");
      bgmBtn.setAttribute("aria-pressed", "false");
      if (bgmLabel) bgmLabel.textContent = "BGM: MUTED";
    }
  });
}
