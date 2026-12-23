/** Motion on the home page. The HTML is already in its final state, so all of this is optional. */

const root = document.documentElement;
const byId = (id: string) => document.getElementById(id);
const motion = root.classList.contains("motion");
root.dataset.ready = "1";

const hero = byId("hero");
const phone = byId("phone");
const toggle = byId("switch");
const line = byId("decode");

/** The wipe grows from the switch, on the page and inside the phone alike. */
function aimWipe() {
  if (!hero || !phone || !toggle) return;
  const s = toggle.getBoundingClientRect();
  for (const el of [hero, phone]) {
    const r = el.getBoundingClientRect();
    el.style.setProperty("--x", `${s.left + s.width / 2 - r.left}px`);
    el.style.setProperty("--y", `${s.top + s.height / 2 - r.top}px`);
    el.style.setProperty("--r", `${Math.hypot(r.width, r.height) + 80}px`);
  }
}

let decodeRun = 0;
function decode() {
  const text = line?.dataset.text;
  if (!line || !text || !motion) return;
  const run = ++decodeRun;
  const noise = "#%&?/=+<>x";
  const began = performance.now();
  const frame = (now: number) => {
    if (run !== decodeRun) return;
    const done = Math.floor(Math.max(0, (now - began) / 450) * text.length);
    line.textContent = [...text]
      .map((c, i) =>
        i < done || c === " "
          ? c
          : noise[Math.floor(Math.random() * noise.length)],
      )
      .join("");
    if (done < text.length) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function setFixed(fixed: boolean) {
  aimWipe();
  if (motion) root.classList.add("flipped");
  root.classList.toggle("broken", !fixed);
  toggle?.setAttribute("aria-checked", String(fixed));
  if (!fixed) decode();
}

let intro = 0;
toggle?.addEventListener("click", () => {
  clearTimeout(intro);
  watcher?.disconnect();
  setFixed(root.classList.contains("broken"));
});
addEventListener("resize", aimWipe);
aimWipe();

/** Runs once, the first time enough of an element is on screen. */
function onSeen(el: Element | null, share: number, run: () => void) {
  if (!el) return;
  const o = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      o.disconnect();
      run();
    },
    { threshold: share },
  );
  o.observe(el);
  return o;
}

let watcher: IntersectionObserver | undefined;
if (motion) {
  toggle?.setAttribute("aria-checked", "false");
  // Phones show only a strip of the example before scrolling, so a strip is enough.
  watcher = onSeen(phone, 0.1, () => {
    decode();
    intro = window.setTimeout(() => setFixed(true), 750);
  });
  onSeen(byId("tags"), 0.3, () => byId("tags")?.classList.add("out"));
  onSeen(byId("offer"), 0.35, () => byId("offer")?.classList.add("rolled"));
}

/* The button's face leans to the mouse. The link itself stays put. */
if (motion && matchMedia("(hover: hover) and (pointer: fine)").matches) {
  for (const cta of document.querySelectorAll<HTMLElement>(".cta")) {
    const face = cta.firstElementChild as HTMLElement;
    cta.addEventListener("pointermove", (e) => {
      const r = cta.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * 12;
      const y = ((e.clientY - r.top) / r.height - 0.5) * 12;
      face.style.transform = `translate(${x}px, ${y}px)`;
    });
    cta.addEventListener("pointerleave", () => {
      face.style.transform = "";
    });
  }
}

/* Carousel: a normal sideways scroller; this only adds depth and the two buttons. */
const deck = byId("deck");
if (deck) {
  const items = [...deck.children] as HTMLElement[];
  const middle = () => deck.scrollLeft + deck.clientWidth / 2;
  const offset = (el: HTMLElement) =>
    (el.offsetLeft + el.offsetWidth / 2 - middle()) / el.offsetWidth;
  const current = () =>
    items.reduce(
      (best, el, i) =>
        Math.abs(offset(el)) < Math.abs(offset(items[best])) ? i : best,
      0,
    );
  const prev = byId("prev") as HTMLButtonElement | null;
  const next = byId("next") as HTMLButtonElement | null;
  const draw = () => {
    if (motion) {
      for (const el of items) {
        const d = Math.max(-1, Math.min(1, offset(el)));
        const card = el.firstElementChild as HTMLElement;
        card.style.transform = `perspective(1100px) translateX(${d * -9}%) rotateY(${d * -28}deg) scale(${1 - Math.abs(d) * 0.14})`;
      }
    }
    const i = current();
    if (prev) prev.disabled = i === 0;
    if (next) next.disabled = i === items.length - 1;
  };
  const go = (step: number) => {
    const el = items[current() + step];
    if (!el) return;
    deck.scrollTo({
      left: el.offsetLeft + el.offsetWidth / 2 - deck.clientWidth / 2,
      behavior: motion ? "smooth" : "auto",
    });
  };
  prev?.addEventListener("click", () => go(-1));
  next?.addEventListener("click", () => go(1));
  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      draw();
    });
  };
  deck.addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  draw();
}

/* The bottom button shows after the first one has gone, and goes before the form arrives. */
const bar = byId("sticky");
const first = byId("hero-button");
const start = byId("start");
if (bar && first && start) {
  const update = () =>
    bar.classList.toggle(
      "shown",
      first.getBoundingClientRect().bottom < 0 &&
        start.getBoundingClientRect().top > innerHeight,
    );
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  update();
}
