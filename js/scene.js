// Falling snow, the snow globe and the wrapped gift.
import { h } from "./ui.js";

export function startSnow(canvas) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ctx = canvas.getContext("2d");
  let flakes = [], w = 0, hgt = 0, last = 0;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; hgt = innerHeight;
    canvas.width = w * dpr; canvas.height = hgt * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(110, Math.round(w * hgt / 7500));
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * hgt, r: 0.8 + Math.random() * 2.2, p: Math.random() * 6.3,
    }));
  };
  const frame = (t) => {
    const dt = Math.min(50, t - last) / 1000; last = t;
    ctx.clearRect(0, 0, w, hgt);
    ctx.fillStyle = "#ffffffb0";
    ctx.beginPath();
    for (const f of flakes) {
      f.y += (14 + f.r * 16) * dt;
      f.x += Math.sin(t / 1600 + f.p) * 9 * dt;
      if (f.y > hgt + 4) { f.y = -4; f.x = Math.random() * w; }
      ctx.moveTo(f.x + f.r, f.y); ctx.arc(f.x, f.y, f.r, 0, 6.3);
    }
    ctx.fill();
    requestAnimationFrame(frame);
  };
  resize();
  addEventListener("resize", resize);
  requestAnimationFrame(frame);
}

const cabin = `<svg viewBox="0 0 100 70" aria-hidden="true"><path d="M8 66l13-44 13 44z" fill="#1d5a4b"/><path d="M38 66V36l22-20 22 20v30z" fill="#7a3a2c"/><path d="M32 40l28-26 28 26-5 4-23-21-23 21z" fill="#fff"/><path d="M53 48h14v18H53z" fill="#ffce73"/></svg>`;

export function globe(names) {
  const shown = names.slice(0, 10);
  const ball = h("div", { class: "ball" });
  ball.innerHTML = cabin;
  shown.forEach((name, i) => {
    const o = h("div", { class: "orbit" }, h("span", {}, name));
    const t = 3.2 + (i % 3) * 0.9;
    o.style.cssText = `--t:${t}s;--d:${(-t * i / shown.length).toFixed(2)}s;--a:${360 * i / shown.length}deg;--r:${8 + (i % 3) * 11}%`;
    ball.append(o);
  });
  for (let i = 0; i < 34; i++) {
    const f = h("i", { class: "flake" });
    const r = (n) => Math.round((Math.random() - 0.5) * n);
    f.style.cssText = `left:${Math.random() * 94}%;top:${Math.random() * 90}%;--x:${r(160)}px;--y:${r(160)}px;--t:${0.7 + Math.random()}s;--d:-${Math.random()}s`;
    ball.append(f);
  }
  return h("div", { class: "overlay", role: "status" },
    h("div", { class: "globe" }, ball, h("div", { class: "base" })),
    h("h2", {}, "Shaking up the names…"));
}

const giftSvg = `<svg viewBox="0 0 220 210" aria-hidden="true"><rect x="28" y="88" width="164" height="112" rx="8" fill="#c8343c"/><path d="M96 88h28v112H96z" fill="#f3c766"/><g class="lid"><rect x="16" y="60" width="188" height="36" rx="7" fill="#dd4a4f"/><path d="M96 60h28v36H96z" fill="#ffdc8c"/><path d="M110 60C70 62 48 12 80 10c22-1 30 28 30 50 0-22 8-51 30-50 32 2 10 52-30 50z" fill="none" stroke="#f3c766" stroke-width="11" stroke-linejoin="round"/></g></svg>`;

/** A gift that opens on tap to show who you're buying for. */
export function gift(match) {
  const wrap = h("div", { class: "stack" });
  const show = () => {
    const btn = h("button", { class: "gift", "aria-label": "Open your gift" });
    btn.innerHTML = giftSvg;
    btn.onclick = () => {
      btn.classList.add("open"); btn.disabled = true;
      setTimeout(() => wrap.replaceChildren(
        h("div", { class: "tag", role: "status" },
          h("p", {}, "You're buying a gift for"),
          h("p", { class: "name" }, match.name),
          h("p", { class: "wants" }, match.interests || "They didn't list any interests.")),
        h("button", { onclick: show }, "Wrap it back up")), 550);
    };
    wrap.replaceChildren(btn, h("p", { class: "center" }, "Tap the gift to see who you got. Keep it secret!"));
  };
  show();
  return wrap;
}
