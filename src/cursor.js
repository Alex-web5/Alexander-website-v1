import gsap from "gsap";

/* =====================================================================
   Smart cursor  (the normal system pointer stays; this is added on top)

   - A ring trails behind the pointer with a soft lag.
   - A tapered teal line follows the ring, and only exists while you move.
   - The ring reshapes by what is under it, so the page explains itself:

       stamp  = rotating text around the pointer. Means "click here" and
                says what will happen. It is a ring of words, not a pill,
                so it cannot be mistaken for another button. The centre is
                left open so the real button stays visible.
       tag    = small label beside the ring. Information only.
       link   = ring grows. A plain link or button.
       text   = ring shrinks to a dot so it does not cover what you read.

   Edit RULES to change the copy. First match wins.
   HTML shortcuts:
     data-cursor-text="Hello"                         -> tag
     data-cursor-text="Open it" data-cursor="stamp"   -> rotating stamp
   ===================================================================== */

const RULES = [
  // project rows (already in your HTML, nothing to edit)
  { sel: ".project-row[data-case]",  mode: "stamp", text: "Read case study" },
  { sel: "a.project-row",            mode: "stamp", text: "Visit live site ↗" },
  { sel: ".project-row.is-static",   mode: "tag",   text: "In progress" },

  // navigation stays quiet: the ring just grows
  { sel: "#site-nav a, #mobile-menu a, #menu-btn, footer a", mode: "link" },

  // calls to action: say what happens next
  { sel: 'a[href*="wa.me"]',         mode: "stamp", text: "Chat on WhatsApp ↗" },
  { sel: "a[download]",              mode: "stamp", text: "Take my CV ↓" },
  { sel: 'a[href*="github.com"]',    mode: "stamp", text: "Browse my code ↗" },
  { sel: 'a[href*="linkedin.com"]',  mode: "stamp", text: "Let's connect ↗" },
  { sel: 'a[href="#contact"]',       mode: "stamp", text: "Let's talk →" },
  { sel: 'a[href="#portfolio"]',     mode: "stamp", text: "See the work ↓" },

  // playful hint on the hero roles
  { sel: "[data-swap]",              mode: "tag",   text: "Pick a class 🎮" },

  // anything else clickable
  { sel: "a, button, summary, [role='button']", mode: "link" },

  // reading text: shrink so the cursor stays out of the way
  { sel: "p, li, h1, h2, h3, h4, blockquote", mode: "text" },
];

const SIZE = { default: 30, link: 54, text: 10, tag: 40 };
const MODES = ["default", "link", "text", "stamp", "tag"];
const TRAIL_ALPHA = { default: 1, link: 1, tag: 1, text: 0.3, stamp: 0.5 };
const SEP = "  •  ";

function initCursor() {
  const root = document.documentElement;

  // ---------- build the elements ----------
  const trail = document.createElement("canvas");
  trail.className = "cursor-trail";
  trail.setAttribute("aria-hidden", "true");

  const ring = document.createElement("div");
  ring.className = "cursor is-default";
  ring.setAttribute("aria-hidden", "true");
  ring.innerHTML = `
    <svg class="cursor__stamp" viewBox="0 0 120 120" aria-hidden="true">
      <defs><path id="cursor-circle" d="M0 0"/></defs>
      <text class="cursor__text cursor__measure"></text>
      <text class="cursor__text"><textPath href="#cursor-circle"></textPath></text>
    </svg>
    <span class="cursor__tag"></span>`;
  document.body.append(trail, ring);

  const svg = ring.querySelector(".cursor__stamp");
  const path = ring.querySelector("#cursor-circle");
  const measure = ring.querySelector(".cursor__measure");
  const textPath = ring.querySelector("textPath");
  const tag = ring.querySelector(".cursor__tag");

  gsap.set(ring, { xPercent: -50, yPercent: -50 });
  gsap.set(tag, { yPercent: -50 });
  gsap.set(svg, { opacity: 0 });

  const rx = gsap.quickTo(ring, "x", { duration: 0.5, ease: "power3" });
  const ry = gsap.quickTo(ring, "y", { duration: 0.5, ease: "power3" });

  const spin = gsap.to(svg, {
    rotation: 360, duration: 16, ease: "none", repeat: -1, paused: true, transformOrigin: "50% 50%",
  });

  // the stamp text needs its font before we can measure it
  let fontReady = false;
  document.fonts.load('500 10.5px "Fira Code"').then(() => { fontReady = true; current = ""; });

  // tech icons: turn the native tooltip into a cursor tag (keeps screen readers happy)
  document.querySelectorAll('[aria-label="Technologies"] [title]').forEach((el) => {
    const name = el.getAttribute("title");
    el.dataset.cursorText = name;
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", name);
    el.removeAttribute("title");
  });

  // ---------- trail (a tapered line that follows the ring) ----------
  const ctx = trail.getContext("2d");
  let vw = 0, vh = 0;
  const fit = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth; vh = window.innerHeight;
    trail.width = vw * dpr; trail.height = vh * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  fit();
  window.addEventListener("resize", fit);

  const pts = [];
  const MAX_POINTS = 26;
  let trailAlpha = 1, trailTarget = 1, drawn = false;

  const ribbon = (width, alpha) => {
    const n = pts.length;
    const L = [], R = [];
    for (let i = 0; i < n; i++) {
      const prev = pts[Math.max(i - 1, 0)], next = pts[Math.min(i + 1, n - 1)];
      const dx = prev.x - next.x, dy = prev.y - next.y;
      const d = Math.hypot(dx, dy) || 1;
      const w = (1 - i / (n - 1)) * (width / 2);   // thick at the head, a point at the tail
      L.push([pts[i].x - (dy / d) * w, pts[i].y + (dx / d) * w]);
      R.push([pts[i].x + (dy / d) * w, pts[i].y - (dx / d) * w]);
    }
    ctx.beginPath();
    ctx.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1]);
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
    ctx.closePath();
    const g = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[n - 1].x, pts[n - 1].y);
    g.addColorStop(0, `rgba(100,255,218,${alpha * trailAlpha})`);
    g.addColorStop(1, "rgba(100,255,218,0)");
    ctx.fillStyle = g;
    ctx.fill();
  };

  const clearTrail = () => { if (drawn) { ctx.clearRect(0, 0, vw, vh); drawn = false; } };

  gsap.ticker.add(() => {
    if (!shown) { pts.length = 0; clearTrail(); return; }
    pts.unshift({ x: gsap.getProperty(ring, "x"), y: gsap.getProperty(ring, "y") });
    if (pts.length > MAX_POINTS) pts.pop();
    trailAlpha += (trailTarget - trailAlpha) * 0.12;

    const head = pts[0], tail = pts[pts.length - 1];
    if (pts.length < 3 || Math.hypot(head.x - tail.x, head.y - tail.y) < 1.5) { clearTrail(); return; }

    ctx.clearRect(0, 0, vw, vh);
    ribbon(14, 0.14);   // soft glow
    ribbon(4.5, 0.9);   // bright core
    drawn = true;
  });

  // ---------- decide what the cursor should look like ----------
  const resolve = (target) => {
    if (!target || !target.closest) return { mode: "default" };
    const own = target.closest("[data-cursor-text]");
    if (own) {
      const m = own.dataset.cursor === "label" ? "stamp" : own.dataset.cursor;
      return { mode: m || "tag", text: own.dataset.cursorText };
    }
    for (const r of RULES) if (target.closest(r.sel)) return r;
    return { mode: "default" };
  };

  // lay the words around a circle that is exactly long enough for two repeats
  const buildStamp = (text) => {
    const phrase = text.toUpperCase() + SEP;
    measure.textContent = phrase;
    const circ = measure.getComputedTextLength() * 2;
    const r = circ / (2 * Math.PI);
    const size = Math.ceil(2 * (r + 8 + 7));       // text band + breathing room
    const c = size / 2;
    svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
    path.setAttribute("d", `M ${c} ${c - r} A ${r} ${r} 0 1 1 ${c} ${c + r} A ${r} ${r} 0 1 1 ${c} ${c - r}`);
    textPath.textContent = phrase + phrase;
    textPath.setAttribute("textLength", circ);
    textPath.setAttribute("lengthAdjust", "spacing");
    ring.style.setProperty("--hole", `${(((r - 9) / c) * 100).toFixed(1)}%`);
    return size;
  };

  let current = "";
  const apply = ({ mode, text = "" }) => {
    const key = `${mode}|${text}|${fontReady}`;
    if (key === current) return;
    current = key;

    MODES.forEach((m) => ring.classList.toggle(`is-${m}`, m === mode));
    trailTarget = TRAIL_ALPHA[mode] ?? 1;

    let size = SIZE[mode] ?? SIZE.default;
    if (mode === "stamp") size = buildStamp(text);
    if (mode === "tag") tag.textContent = text;

    gsap.to(ring, {
      width: size, height: size, duration: 0.55,
      ease: mode === "default" || mode === "text" ? "power3.out" : "back.out(1.5)",
      overwrite: "auto",
    });

    if (mode === "stamp") {
      spin.play();
      gsap.to(svg, { opacity: 1, duration: 0.35, delay: 0.12, overwrite: "auto" });
    } else {
      gsap.to(svg, { opacity: 0, duration: 0.15, overwrite: "auto", onComplete: () => spin.pause() });
    }

    if (mode === "tag") {
      gsap.fromTo(tag, { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: 0.35, delay: 0.08, ease: "power2.out", overwrite: true });
    } else {
      gsap.to(tag, { opacity: 0, duration: 0.15, overwrite: true });
    }
  };

  // ---------- show / hide ----------
  let shown = false;
  const blocked = () => root.classList.contains("modal-open"); // the popup sits above everything
  const show = (v) => {
    if (v === shown) return;
    shown = v;
    gsap.to(ring, { opacity: v ? 1 : 0, duration: 0.25, overwrite: "auto" });
  };

  // ---------- events ----------
  let last = { x: 0, y: 0 };
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    last = { x: e.clientX, y: e.clientY };
    if (blocked()) { show(false); return; }
    if (!shown) {
      gsap.set(ring, { x: e.clientX, y: e.clientY });
      pts.length = 0;
      apply(resolve(e.target));
      show(true);
    }
    rx(e.clientX); ry(e.clientY);
  }, { passive: true });

  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "mouse" && shown) apply(resolve(e.target));
  }, { passive: true });

  // content moves under a still pointer when scrolling, so re-check what is there
  let queued = false;
  window.addEventListener("scroll", () => {
    if (queued || !shown) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      apply(resolve(document.elementFromPoint(last.x, last.y)));
    });
  }, { passive: true });

  // press feedback
  document.addEventListener("pointerdown", () => gsap.to(ring, { scale: 0.9, duration: 0.15, overwrite: "auto" }));
  document.addEventListener("pointerup", () => gsap.to(ring, { scale: 1, duration: 0.5, ease: "back.out(3)", overwrite: "auto" }));

  // safety nets
  root.addEventListener("pointerleave", () => show(false));
  document.addEventListener("mouseout", (e) => { if (!e.relatedTarget) show(false); });
  window.addEventListener("blur", () => show(false));
  new MutationObserver(() => { if (blocked()) show(false); })
    .observe(root, { attributes: true, attributeFilter: ["class"] });
}

// Only for real mice, and not for people who asked for less motion
if (
  window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches
) {
  initCursor();
}