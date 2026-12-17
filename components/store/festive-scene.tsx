"use client";

import { useEffect, useRef } from "react";
import type { FestiveScene } from "@/lib/festive-themes";
import { cn } from "@/lib/utils";

const TAU = Math.PI * 2;
const MAX_PARTICLES = 650;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? [...h].map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function withAlpha(hex: string, a: number) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** Mixes a colour toward white (amount > 0) or black (amount < 0). */
export function shade(hex: string, amount: number) {
  const target = amount < 0 ? 0 : 255;
  const p = Math.abs(amount);
  return `#${rgb(hex)
    .map((c) => Math.round(c + (target - c) * p).toString(16).padStart(2, "0"))
    .join("")}`;
}

/** Very light colours vanish on the cream page, so deepen them slightly. */
function vivid(hex: string) {
  const [r, g, b] = rgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.82 ? shade(hex, -0.18) : hex;
}

type World = { w: number; h: number; t: number; colors: string[]; wind: number };
type Spawn = (p: Particle) => void;
interface Particle {
  /** Returns false once the particle is gone. */
  step(dt: number, world: World, spawn: Spawn): boolean;
  draw(g: CanvasRenderingContext2D, world: World): void;
}
type Engine = {
  /** New particles per second at full density on a 1280×800 screen. */
  rate: number;
  /** Particles already on screen when the scene starts. */
  prewarm: number;
  make(world: World, initial: boolean): Particle;
  /** One-time welcome effect; `n` scales particle counts. */
  burst(world: World, n: number): Particle[];
};

const sprites = new Map<string, HTMLCanvasElement>();
function sprite(key: string, size: number, paint: (g: CanvasRenderingContext2D, s: number) => void) {
  let c = sprites.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = size;
    paint(c.getContext("2d")!, size);
    sprites.set(key, c);
  }
  return c;
}

const glow = (color: string) =>
  sprite(`glow:${color}`, 64, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, withAlpha(color, 1));
    r.addColorStop(0.22, withAlpha(color, 0.6));
    r.addColorStop(1, withAlpha(color, 0));
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });

const blit = (g: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, size: number) => g.drawImage(img, x - size / 2, y - size / 2, size, size);

/* ---------- Snow: depth layers, sway and gusts ---------- */

const snowflake = () =>
  sprite("snow", 48, (g, s) => {
    const c = s / 2;
    const r = g.createRadialGradient(c, c, 0, c, c, c);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.35, "rgba(255,255,255,0.95)");
    r.addColorStop(0.55, "rgba(214,226,240,0.55)");
    r.addColorStop(1, "rgba(200,215,232,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });

class Snow implements Particle {
  z = Math.random() ** 1.7;
  r = 1.4 + this.z * 5;
  x: number;
  y: number;
  vy = 16 + this.z * 50;
  phase = rand(0, TAU);
  sway = rand(8, 26) * (0.4 + this.z);
  constructor(w: World, y: number) {
    this.x = rand(0, w.w);
    this.y = y;
  }
  step(dt: number, w: World) {
    this.phase += dt * (0.5 + this.z);
    this.y += this.vy * dt;
    this.x += (Math.sin(this.phase) * this.sway + w.wind * (0.4 + this.z)) * dt;
    if (this.x < -12) this.x += w.w + 24;
    else if (this.x > w.w + 12) this.x -= w.w + 24;
    return this.y < w.h + 20;
  }
  draw(g: CanvasRenderingContext2D) {
    g.globalAlpha = 0.6 + this.z * 0.4;
    blit(g, snowflake(), this.x, this.y, this.r * 4);
  }
}

/* ---------- Rain: streaks with splash ripples ---------- */

class Ripple implements Particle {
  age = 0;
  constructor(
    private x: number,
    private y: number,
    private z: number,
  ) {}
  step(dt: number) {
    this.age += dt;
    return this.age < 0.5;
  }
  draw(g: CanvasRenderingContext2D) {
    const p = this.age / 0.5;
    const r = 2 + p * 10 * this.z;
    g.globalAlpha = (1 - p) * 0.55 * this.z;
    g.strokeStyle = "#4b7fae";
    g.lineWidth = 0.8;
    g.beginPath();
    g.ellipse(this.x, this.y, r, r * 0.3, 0, 0, TAU);
    g.stroke();
  }
}

class Rain implements Particle {
  z = rand(0.3, 1);
  len = 10 + this.z * 18;
  vy = 650 + this.z * 450;
  x: number;
  y: number;
  endY: number;
  constructor(w: World, initial: boolean) {
    this.x = rand(-60, w.w + 20);
    this.y = initial ? rand(-w.h, w.h) : rand(-120, -20);
    this.endY = rand(w.h * 0.3, w.h * 1.05);
  }
  step(dt: number, w: World, spawn: Spawn) {
    this.y += this.vy * dt;
    this.x += this.vy * 0.12 * dt;
    if (this.y < this.endY) return true;
    if (this.endY < w.h) spawn(new Ripple(this.x, this.endY, this.z));
    return false;
  }
  draw(g: CanvasRenderingContext2D) {
    g.globalAlpha = 0.35 + this.z * 0.4;
    g.strokeStyle = "#3a6f9e";
    g.lineWidth = 0.8 + this.z * 0.9;
    g.beginPath();
    g.moveTo(this.x, this.y);
    g.lineTo(this.x - this.len * 0.12, this.y - this.len);
    g.stroke();
  }
}

/* ---------- Petals, marigolds and leaves: flutter and tumble ---------- */

const MARIGOLD = ["#f97316", "#fb923c", "#facc15", "#ea580c", "#f59e0b"];
const LEAVES = ["#15803d", "#4d7c0f", "#65a30d", "#166534"];

const rosePetal = (color: string) =>
  sprite(`petal:${color}`, 64, (g, s) => {
    const c = s / 2;
    g.beginPath();
    g.moveTo(c, s * 0.95);
    g.bezierCurveTo(s * 0.12, s * 0.75, s * 0.04, s * 0.26, s * 0.34, s * 0.08);
    g.quadraticCurveTo(c, s * 0.2, s * 0.66, s * 0.08);
    g.bezierCurveTo(s * 0.96, s * 0.26, s * 0.88, s * 0.75, c, s * 0.95);
    const r = g.createRadialGradient(c * 0.9, s * 0.32, 1, c, s * 0.5, s * 0.55);
    r.addColorStop(0, shade(color, 0.3));
    r.addColorStop(0.55, color);
    r.addColorStop(1, shade(color, -0.38));
    g.fillStyle = r;
    g.fill();
    g.strokeStyle = withAlpha("#ffffff", 0.25);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(c, s * 0.9);
    g.quadraticCurveTo(c * 0.94, s * 0.5, c, s * 0.2);
    g.stroke();
  });

const marigoldPetal = (color: string) =>
  sprite(`mpetal:${color}`, 48, (g, s) => {
    const c = s / 2;
    g.beginPath();
    g.moveTo(c, s * 0.92);
    g.lineTo(s * 0.16, s * 0.32);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const x0 = s * 0.16 + (s * 0.68 * i) / n;
      const x1 = s * 0.16 + (s * 0.68 * (i + 1)) / n;
      g.quadraticCurveTo((x0 + x1) / 2, i % 2 ? s * 0.18 : s * 0.08, x1, s * 0.3);
    }
    g.closePath();
    const l = g.createLinearGradient(0, s, 0, 0);
    l.addColorStop(0, shade(color, -0.3));
    l.addColorStop(0.6, color);
    l.addColorStop(1, shade(color, 0.25));
    g.fillStyle = l;
    g.fill();
  });

const marigoldFlower = (color: string) =>
  sprite(`mflower:${color}`, 96, (g, s) => {
    const c = s / 2;
    for (let ring = 0; ring < 4; ring++) {
      const radius = s * (0.36 - ring * 0.08);
      const count = 22 - ring * 4;
      for (let i = 0; i < count; i++) {
        const a = (TAU * i) / count + ring * 0.4;
        g.save();
        g.translate(c + Math.cos(a) * radius * 0.55, c + Math.sin(a) * radius * 0.55);
        g.rotate(a + Math.PI / 2);
        g.fillStyle = shade(color, -0.08 * ring + (i % 3 === 0 ? 0.15 : 0));
        g.beginPath();
        g.ellipse(0, 0, radius * 0.32, radius * 0.5, 0, 0, TAU);
        g.fill();
        g.strokeStyle = withAlpha("#7c2d12", 0.25);
        g.lineWidth = 0.6;
        g.stroke();
        g.restore();
      }
    }
    g.fillStyle = shade(color, -0.35);
    g.beginPath();
    g.arc(c, c, s * 0.06, 0, TAU);
    g.fill();
  });

const leafSprite = (color: string) =>
  sprite(`leaf:${color}`, 64, (g, s) => {
    const c = s / 2;
    g.beginPath();
    g.moveTo(c, s * 0.03);
    g.bezierCurveTo(s * 0.18, s * 0.25, s * 0.2, s * 0.7, c, s * 0.97);
    g.bezierCurveTo(s * 0.8, s * 0.7, s * 0.82, s * 0.25, c, s * 0.03);
    const l = g.createLinearGradient(s * 0.25, 0, s * 0.75, 0);
    l.addColorStop(0, shade(color, -0.25));
    l.addColorStop(0.5, color);
    l.addColorStop(1, shade(color, 0.25));
    g.fillStyle = l;
    g.fill();
    g.strokeStyle = withAlpha("#ecfccb", 0.6);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(c, s * 0.06);
    g.lineTo(c, s * 0.94);
    for (let i = 1; i < 6; i++) {
      const y = s * (0.12 + i * 0.13);
      g.moveTo(c, y);
      g.lineTo(c - s * 0.15, y - s * 0.08);
      g.moveTo(c, y);
      g.lineTo(c + s * 0.15, y - s * 0.08);
    }
    g.stroke();
  });

class Flutter implements Particle {
  z = rand(0.45, 1);
  x: number;
  y: number;
  t = 0;
  vy: number;
  freq = rand(0.7, 1.5);
  phase = rand(0, TAU);
  flip = rand(0, TAU);
  vflip = rand(1.5, 4);
  rot0 = rand(0, TAU);
  spin = rand(-0.6, 0.6);
  size: number;
  constructor(
    w: World,
    y: number,
    private img: HTMLCanvasElement,
    size: number,
    private swing = 0.6,
    private swayAmp = rand(20, 55),
    fast = false,
  ) {
    this.x = rand(-20, w.w + 20);
    this.y = y;
    this.size = size * this.z;
    this.vy = rand(26, 50) * (0.6 + this.z * 0.6) * (fast ? 1.8 : 1);
  }
  step(dt: number, w: World) {
    this.t += dt;
    const s = Math.sin(this.t * this.freq + this.phase);
    this.y += this.vy * dt * (0.75 + 0.25 * Math.abs(s));
    this.x += (Math.cos(this.t * this.freq + this.phase) * this.swayAmp + w.wind * 0.7) * dt;
    this.flip += this.vflip * dt;
    return this.y < w.h + 30;
  }
  draw(g: CanvasRenderingContext2D) {
    const f = Math.cos(this.flip);
    g.save();
    g.translate(this.x, this.y);
    g.rotate(this.rot0 + this.spin * this.t + Math.sin(this.t * this.freq + this.phase) * this.swing);
    g.scale(1, 0.2 + 0.8 * Math.abs(f));
    g.globalAlpha = 0.72 + 0.28 * Math.abs(f);
    g.drawImage(this.img, -this.size / 2, -this.size / 2, this.size, this.size);
    g.restore();
  }
}

const rose = (w: World, y: number, fast = false) => new Flutter(w, y, rosePetal(pick(w.colors)), rand(18, 30), 0.6, rand(20, 55), fast);
const marigold = (w: World, y: number, fast = false) =>
  Math.random() < 0.14
    ? new Flutter(w, y, marigoldFlower(pick(MARIGOLD)), rand(22, 32), 0.3, rand(10, 25), fast)
    : new Flutter(w, y, marigoldPetal(pick(MARIGOLD)), rand(13, 20), 0.7, rand(20, 50), fast);
const leaf = (w: World, y: number, fast = false) => new Flutter(w, y, leafSprite(pick(LEAVES)), rand(18, 30), 1.1, rand(40, 80), fast);

/* ---------- Confetti: cannons, air drag and paper tumble ---------- */

class Confetti implements Particle {
  age = 0;
  w = rand(5, 9);
  h = rand(8, 14);
  shape = Math.random() < 0.18 ? 1 : Math.random() < 0.2 ? 2 : 0;
  rot = rand(0, TAU);
  vr = rand(-4, 4);
  flip = rand(0, TAU);
  vflip = rand(5, 11);
  wob = rand(2, 4);
  phase = rand(0, TAU);
  light: string;
  dark: string;
  constructor(
    private x: number,
    private y: number,
    private vx: number,
    private vy: number,
    color: string,
    private drag = 1.6,
  ) {
    this.light = shade(color, 0.12);
    this.dark = shade(color, -0.28);
    if (this.shape === 2) {
      this.w = 3;
      this.h = rand(14, 20);
    }
  }
  step(dt: number, w: World) {
    this.age += dt;
    this.vy += 320 * dt;
    const k = Math.exp(-this.drag * dt);
    this.vx *= k;
    this.vy *= k;
    const flutter = Math.sin(this.age * this.wob + this.phase) * 30 * clamp(1 - Math.hypot(this.vx, this.vy) / 400, 0, 1);
    this.x += (this.vx + flutter + w.wind * 0.5) * dt;
    this.y += this.vy * dt;
    this.rot += this.vr * dt;
    this.flip += this.vflip * dt;
    return this.y < w.h + 20 && this.age < 16;
  }
  draw(g: CanvasRenderingContext2D) {
    const f = Math.cos(this.flip);
    g.save();
    g.translate(this.x, this.y);
    g.rotate(this.rot);
    g.scale(1, f);
    g.fillStyle = f > 0 ? this.light : this.dark;
    if (this.shape === 1) {
      g.beginPath();
      g.arc(0, 0, this.w * 0.55, 0, TAU);
      g.fill();
    } else g.fillRect(-this.w / 2, -this.h / 2, this.w, this.h);
    g.restore();
  }
}

function cannons(w: World, n: number) {
  const out: Particle[] = [];
  const count = Math.round(80 * n);
  for (const side of [0, 1]) {
    for (let i = 0; i < count; i++) {
      const angle = (rand(52, 82) * Math.PI) / 180;
      const speed = rand(0.85, 1.45) * Math.max(w.h, 500) * 1.35;
      const dir = side ? -1 : 1;
      const vx = Math.min(Math.cos(angle) * speed, w.w * rand(0.5, 1.3));
      out.push(new Confetti(side ? w.w + 5 : -5, w.h + 5, vx * dir, -Math.sin(angle) * speed, pick(w.colors)));
    }
  }
  return out;
}

/* ---------- Fireworks: rockets, shells, glitter and flashes ---------- */

const GRAVITY = 260;
const FIREWORK_COLORS = ["#ef4444", "#22c55e", "#3b82f6", "#a855f7", "#eab308", "#ec4899", "#06b6d4"];

class Spark implements Particle {
  age = 0;
  trail: number[] = [];
  constructor(
    private x: number,
    private y: number,
    private vx: number,
    private vy: number,
    private color: string,
    private life: number,
    private drag: number,
    private grav: number,
    private glitter: boolean,
    private width = 1.7,
  ) {}
  step(dt: number) {
    this.age += dt;
    const k = Math.exp(-this.drag * dt);
    this.vx *= k;
    this.vy = this.vy * k + this.grav * dt;
    this.trail.push(this.x, this.y);
    if (this.trail.length > 12) this.trail.splice(0, 2);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    return this.age < this.life;
  }
  draw(g: CanvasRenderingContext2D) {
    const p = this.age / this.life;
    let a = (1 - p) ** 1.3;
    if (this.glitter && p > 0.55) a *= Math.random() < 0.5 ? 1 : 0.15;
    g.globalAlpha = a;
    g.strokeStyle = this.color;
    g.lineWidth = this.width * (1 - p * 0.5);
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(this.trail[0] ?? this.x, this.trail[1] ?? this.y);
    for (let i = 2; i < this.trail.length; i += 2) g.lineTo(this.trail[i], this.trail[i + 1]);
    g.lineTo(this.x, this.y);
    g.stroke();
    blit(g, glow(this.color), this.x, this.y, 10 + this.width * 3);
  }
}

class Flash implements Particle {
  age = 0;
  constructor(
    private x: number,
    private y: number,
    private color: string,
    private size: number,
  ) {}
  step(dt: number) {
    this.age += dt;
    return this.age < 0.35;
  }
  draw(g: CanvasRenderingContext2D) {
    g.globalAlpha = (1 - this.age / 0.35) * 0.45;
    blit(g, glow(this.color), this.x, this.y, this.size);
  }
}

function explode(x: number, y: number, w: World, spawn: Spawn) {
  const type = pick(["peony", "peony", "ring", "willow", "glitter", "two-tone"] as const);
  const scale = clamp(Math.min(w.w, w.h) / 700, 0.55, 1.2);
  const shells = [...w.colors, ...FIREWORK_COLORS];
  const color = Math.random() < 0.5 ? pick(w.colors) : pick(FIREWORK_COLORS);
  const second = pick(shells);
  const n = type === "ring" ? 46 : type === "willow" ? 64 : 84;
  const speed = rand(150, 230) * scale;
  for (let i = 0; i < n; i++) {
    const a = type === "ring" ? (TAU * i) / n : rand(0, TAU);
    const u = rand(-1, 1);
    const sp = type === "ring" ? speed * rand(0.96, 1.04) : speed * Math.sqrt(1 - u * u) * rand(0.85, 1.05);
    const willow = type === "willow";
    spawn(
      new Spark(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        willow ? "#d97706" : type === "two-tone" && i % 2 ? second : color,
        willow ? rand(2.4, 3.2) : rand(1.1, 1.8),
        willow ? 1.7 : 1.15,
        willow ? 55 : 85,
        willow || type === "glitter",
        willow ? 1.3 : 1.7,
      ),
    );
  }
  spawn(new Flash(x, y, color, 160 * scale));
}

class Rocket implements Particle {
  x: number;
  y: number;
  vx = rand(-25, 25);
  vy: number;
  constructor(
    w: World,
    private delay = 0,
  ) {
    this.x = rand(w.w * 0.12, w.w * 0.88);
    this.y = w.h + 10;
    this.vy = -Math.sqrt(2 * GRAVITY * (this.y - rand(w.h * 0.2, w.h * 0.5)));
  }
  step(dt: number, w: World, spawn: Spawn) {
    if (this.delay > 0) return (this.delay -= dt), true;
    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (Math.random() < 0.7) spawn(new Spark(this.x, this.y, rand(-15, 15), rand(10, 40), "#f59e0b", rand(0.3, 0.6), 2, 120, true, 1));
    if (this.vy < -25) return true;
    explode(this.x, this.y, w, spawn);
    return false;
  }
  draw(g: CanvasRenderingContext2D) {
    if (this.delay > 0) return;
    g.globalAlpha = 1;
    g.strokeStyle = "#f59e0b";
    g.lineWidth = 1.8;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(this.x, this.y);
    g.lineTo(this.x - this.vx * 0.1, this.y - this.vy * 0.1);
    g.stroke();
    blit(g, glow("#fbbf24"), this.x, this.y, 18);
  }
}

/* ---------- Holi: colour powder clouds (multiplied like real pigment) ---------- */

const powder = (color: string) =>
  sprite(`gulal:${color}`, 128, (g, s) => {
    const blobs = 8;
    for (let i = 0; i <= blobs; i++) {
      const a = (TAU * i) / blobs + Math.random();
      const d = i === blobs ? 0 : s * rand(0.1, 0.2);
      const x = s / 2 + Math.cos(a) * d;
      const y = s / 2 + Math.sin(a) * d;
      const r = g.createRadialGradient(x, y, 0, x, y, s * rand(0.22, 0.32));
      r.addColorStop(0, withAlpha(color, 0.5));
      r.addColorStop(1, withAlpha(color, 0));
      g.fillStyle = r;
      g.fillRect(0, 0, s, s);
    }
  });

class Grain implements Particle {
  age = 0;
  constructor(
    private x: number,
    private y: number,
    private vx: number,
    private vy: number,
    private color: string,
    private life: number,
    private r: number,
  ) {}
  step(dt: number, w: World) {
    this.age += dt;
    const k = Math.exp(-2.2 * dt);
    this.vx *= k;
    this.vy = this.vy * k + 60 * dt;
    this.x += (this.vx + w.wind * 0.3) * dt;
    this.y += this.vy * dt;
    return this.age < this.life;
  }
  draw(g: CanvasRenderingContext2D) {
    g.globalCompositeOperation = "multiply";
    g.globalAlpha = 0.8 * (1 - this.age / this.life);
    g.fillStyle = this.color;
    g.beginPath();
    g.arc(this.x, this.y, this.r, 0, TAU);
    g.fill();
  }
}

class Puff implements Particle {
  age = 0;
  r0 = rand(24, 50);
  r1 = this.r0 * rand(2.4, 3.4);
  life = rand(2.6, 3.6);
  rot = rand(0, TAU);
  color: string;
  thrown = false;
  constructor(
    w: World,
    private x: number,
    private y: number,
    private delay = 0,
  ) {
    this.color = pick(w.colors);
  }
  step(dt: number, w: World, spawn: Spawn) {
    if (this.delay > 0) return (this.delay -= dt), true;
    if (!this.thrown) {
      this.thrown = true;
      for (let i = 0; i < 26; i++) {
        const a = rand(0, TAU);
        const sp = rand(60, 260);
        spawn(new Grain(this.x, this.y, Math.cos(a) * sp, Math.sin(a) * sp - 40, this.color, rand(0.8, 1.6), rand(0.8, 2.4)));
      }
    }
    this.age += dt;
    this.y -= 8 * dt;
    this.x += w.wind * 0.4 * dt;
    return this.age < this.life;
  }
  draw(g: CanvasRenderingContext2D) {
    if (this.delay > 0) return;
    const p = this.age / this.life;
    const r = this.r0 + (this.r1 - this.r0) * (1 - (1 - p) ** 3);
    g.globalCompositeOperation = "multiply";
    g.globalAlpha = (p < 0.08 ? p / 0.08 : 1) * 0.85 * (1 - p) ** 1.2;
    g.save();
    g.translate(this.x, this.y);
    g.rotate(this.rot + p * 0.4);
    g.drawImage(powder(this.color), -r, -r, r * 2, r * 2);
    g.restore();
  }
}

/* ---------- Sky lanterns, embers ---------- */

const skyLantern = (paper: string) =>
  sprite(`lantern:${paper}`, 64, (g, s) => {
    const top = s * 0.14;
    const bottom = s * 0.78;
    g.beginPath();
    g.moveTo(s * 0.24, top + 4);
    g.quadraticCurveTo(s * 0.5, top - 4, s * 0.76, top + 4);
    g.lineTo(s * 0.68, bottom);
    g.quadraticCurveTo(s * 0.5, bottom + 4, s * 0.32, bottom);
    g.closePath();
    const l = g.createLinearGradient(0, top, 0, bottom);
    l.addColorStop(0, shade(paper, -0.15));
    l.addColorStop(0.55, shade(paper, 0.25));
    l.addColorStop(1, "#fff4cc");
    g.fillStyle = l;
    g.fill();
    g.strokeStyle = withAlpha("#7c2d12", 0.18);
    g.lineWidth = 0.8;
    for (const x of [0.4, 0.5, 0.6]) {
      g.beginPath();
      g.moveTo(s * x, top + 2);
      g.lineTo(s * (0.5 + (x - 0.5) * 0.8), bottom);
      g.stroke();
    }
    const flame = g.createRadialGradient(s / 2, bottom + 3, 0, s / 2, bottom + 3, s * 0.08);
    flame.addColorStop(0, "#fffbe6");
    flame.addColorStop(0.5, "#fbbf24");
    flame.addColorStop(1, "rgba(234,88,12,0)");
    g.fillStyle = flame;
    g.fillRect(0, 0, s, s);
  });

class SkyLantern implements Particle {
  z = rand(0.35, 1);
  x: number;
  y: number;
  vy = -(12 + this.z * 26);
  phase = rand(0, TAU);
  t = 0;
  paper: string;
  constructor(w: World, y: number) {
    this.x = rand(w.w * 0.04, w.w * 0.96);
    this.y = y;
    this.paper = pick(["#f97316", "#fb923c", "#f59e0b", "#ef4444", vivid(w.colors[0])]);
  }
  step(dt: number, w: World) {
    this.t += dt;
    this.y += this.vy * dt;
    this.x += (Math.sin(this.t * 0.5 + this.phase) * 9 + w.wind * 0.35) * dt;
    return this.y > -60;
  }
  draw(g: CanvasRenderingContext2D, w: World) {
    const size = 18 + this.z * 26;
    const flicker = 0.78 + 0.22 * (0.5 * Math.sin(this.t * 13 + this.phase) + 0.5 * Math.sin(this.t * 7.3 + this.phase * 2));
    const fade = clamp(this.y / (w.h * 0.18), 0, 1) * clamp(this.t / 1.5, 0, 1);
    g.globalAlpha = 0.5 * flicker * fade * (0.5 + this.z * 0.5);
    blit(g, glow("#ffae42"), this.x, this.y + size * 0.15, size * 3);
    g.globalAlpha = fade * (0.6 + this.z * 0.4);
    g.save();
    g.translate(this.x, this.y);
    g.rotate(Math.sin(this.t * 0.8 + this.phase) * 0.06);
    g.drawImage(skyLantern(this.paper), -size / 2, -size / 2, size, size);
    g.restore();
  }
}

const EMBERS = ["#ff9a1f", "#ffb53c", "#ff6a00", "#f59e0b"];

class Ember implements Particle {
  age = 0;
  life = rand(2.5, 5.5);
  size = rand(1, 2.6);
  vx = rand(-20, 20);
  vy: number;
  phase = rand(0, TAU);
  color = pick(EMBERS);
  constructor(
    private x: number,
    private y: number,
    fast = false,
  ) {
    this.vy = -rand(30, 80) * (fast ? 2.2 : 1);
  }
  step(dt: number, w: World) {
    this.age += dt;
    this.vx += Math.sin(this.age * 3 + this.phase) * 50 * dt;
    this.vx *= Math.exp(-dt);
    this.vy *= Math.exp(-0.2 * dt);
    this.x += (this.vx + w.wind * 0.4) * dt;
    this.y += this.vy * dt;
    return this.age < this.life;
  }
  draw(g: CanvasRenderingContext2D) {
    const p = this.age / this.life;
    const a = (p < 0.1 ? p * 10 : 1 - p) * (0.65 + 0.35 * Math.sin(this.age * 22 + this.phase));
    g.globalAlpha = a * 0.7;
    blit(g, glow(this.color), this.x, this.y, this.size * 7);
    g.globalAlpha = a;
    g.fillStyle = "#fff1d0";
    g.beginPath();
    g.arc(this.x, this.y, this.size * 0.55, 0, TAU);
    g.fill();
  }
}

/* ---------- Hearts and balloons ---------- */

function heartPath(g: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.3);
  g.bezierCurveTo(cx - s * 0.05, cy + s * 0.25, cx - s * 0.5, cy - s * 0.02, cx - s * 0.5, cy - s * 0.2);
  g.bezierCurveTo(cx - s * 0.5, cy - s * 0.42, cx - s * 0.1, cy - s * 0.5, cx, cy - s * 0.25);
  g.bezierCurveTo(cx + s * 0.1, cy - s * 0.5, cx + s * 0.5, cy - s * 0.42, cx + s * 0.5, cy - s * 0.2);
  g.bezierCurveTo(cx + s * 0.5, cy - s * 0.02, cx + s * 0.05, cy + s * 0.25, cx, cy + s * 0.3);
}

const heartSprite = (color: string) =>
  sprite(`heart:${color}`, 64, (g, s) => {
    g.shadowColor = withAlpha(shade(color, -0.5), 0.35);
    g.shadowBlur = 4;
    g.shadowOffsetY = 2;
    heartPath(g, s / 2, s * 0.52, s * 0.84);
    const r = g.createRadialGradient(s * 0.36, s * 0.32, 1, s / 2, s / 2, s * 0.5);
    r.addColorStop(0, shade(color, 0.5));
    r.addColorStop(0.5, color);
    r.addColorStop(1, shade(color, -0.35));
    g.fillStyle = r;
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "rgba(255,255,255,0.55)";
    g.beginPath();
    g.ellipse(s * 0.32, s * 0.3, s * 0.08, s * 0.045, -0.7, 0, TAU);
    g.fill();
  });

class FloatHeart implements Particle {
  z = rand(0.4, 1);
  t = 0;
  x: number;
  vy: number;
  phase = rand(0, TAU);
  color: string;
  constructor(
    w: World,
    private y: number,
    fast = false,
  ) {
    this.x = rand(w.w * 0.03, w.w * 0.97);
    this.vy = -rand(28, 55) * (0.6 + this.z * 0.5) * (fast ? 3.5 : 1);
    this.color = pick(w.colors);
  }
  step(dt: number, w: World) {
    this.t += dt;
    this.vy = Math.min(this.vy + 60 * dt, -22 * this.z);
    this.y += this.vy * dt;
    this.x += (Math.sin(this.t * 1.3 + this.phase) * 22 + w.wind * 0.3) * dt;
    return this.y > -40;
  }
  draw(g: CanvasRenderingContext2D, w: World) {
    const pop = this.t < 0.45 ? 1 + Math.sin((this.t / 0.45) * Math.PI) * 0.25 - (1 - this.t / 0.45) * 0.6 : 1;
    const size = (12 + this.z * 18) * pop;
    g.globalAlpha = clamp(this.y / (w.h * 0.15), 0, 1) * (0.6 + this.z * 0.4);
    g.save();
    g.translate(this.x, this.y);
    g.rotate(Math.sin(this.t * 1.3 + this.phase) * 0.22);
    g.drawImage(heartSprite(this.color), -size / 2, -size / 2, size, size);
    g.restore();
  }
}

const balloonSprite = (color: string) =>
  sprite(`balloon:${color}`, 96, (g, s) => {
    const cx = s / 2;
    g.beginPath();
    g.moveTo(cx, s * 0.78);
    g.bezierCurveTo(s * 0.18, s * 0.66, s * 0.16, s * 0.08, cx, s * 0.06);
    g.bezierCurveTo(s * 0.84, s * 0.08, s * 0.82, s * 0.66, cx, s * 0.78);
    const r = g.createRadialGradient(s * 0.4, s * 0.28, 2, cx, s * 0.42, s * 0.42);
    r.addColorStop(0, shade(color, 0.55));
    r.addColorStop(0.35, color);
    r.addColorStop(1, shade(color, -0.4));
    g.fillStyle = r;
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.6)";
    g.beginPath();
    g.ellipse(s * 0.38, s * 0.24, s * 0.05, s * 0.1, -0.5, 0, TAU);
    g.fill();
    g.fillStyle = shade(color, -0.25);
    g.beginPath();
    g.moveTo(cx, s * 0.77);
    g.lineTo(cx - s * 0.04, s * 0.83);
    g.lineTo(cx + s * 0.04, s * 0.83);
    g.closePath();
    g.fill();
  });

class Balloon implements Particle {
  z = rand(0.5, 1);
  t = 0;
  x: number;
  vy: number;
  phase = rand(0, TAU);
  color: string;
  constructor(
    w: World,
    private y: number,
    fast = false,
  ) {
    this.x = rand(w.w * 0.05, w.w * 0.95);
    this.vy = -rand(40, 65) * this.z * (fast ? 2.2 : 1);
    this.color = pick(w.colors);
  }
  step(dt: number, w: World) {
    this.t += dt;
    this.y += this.vy * dt;
    this.x += (Math.sin(this.t * 0.7 + this.phase) * 16 + w.wind * 0.5) * dt;
    return this.y > -140;
  }
  draw(g: CanvasRenderingContext2D) {
    const size = 34 + this.z * 30;
    const tilt = Math.sin(this.t * 0.7 + this.phase) * 0.1;
    g.globalAlpha = 0.75 + this.z * 0.25;
    g.save();
    g.translate(this.x, this.y);
    g.rotate(tilt);
    g.strokeStyle = "rgba(87,83,78,0.55)";
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(0, size * 0.33);
    const wiggle = Math.sin(this.t * 2.2 + this.phase) * 6;
    g.bezierCurveTo(wiggle, size * 0.6, -wiggle, size * 0.85, wiggle * 0.6, size * 1.1);
    g.stroke();
    g.drawImage(balloonSprite(this.color), -size / 2, -size / 2, size, size);
    g.restore();
  }
}

/* ---------- Kites with tails and strings ---------- */

class Kite implements Particle {
  t = 0;
  dir: number;
  x: number;
  baseY: number;
  size = rand(16, 26);
  speed = rand(22, 40);
  phase = rand(0, TAU);
  c1: string;
  c2: string;
  constructor(w: World, initial: boolean) {
    this.dir = Math.random() < 0.5 ? 1 : -1;
    this.x = initial ? rand(w.w * 0.1, w.w * 0.9) : this.dir > 0 ? -40 : w.w + 40;
    this.baseY = rand(w.h * 0.1, w.h * 0.42);
    this.c1 = pick(w.colors);
    this.c2 = pick(w.colors.filter((c) => c !== this.c1).concat("#ffffff"));
  }
  get y() {
    return this.baseY + Math.sin(this.t * 0.9 + this.phase) * 16 + Math.sin(this.t * 2.3) * 4;
  }
  step(dt: number, w: World) {
    this.t += dt;
    this.x += (this.dir * this.speed + w.wind * 0.6) * dt;
    return this.x > -80 && this.x < w.w + 80;
  }
  draw(g: CanvasRenderingContext2D, w: World) {
    const s = this.size;
    const y = this.y;
    g.globalAlpha = 0.95;
    g.strokeStyle = "rgba(87,83,78,0.35)";
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(this.x, y + s * 0.4);
    g.quadraticCurveTo(this.x - this.dir * 40, y + (w.h - y) * 0.6, this.x - this.dir * w.w * 0.25, w.h + 10);
    g.stroke();
    g.save();
    g.translate(this.x, y);
    g.rotate(Math.sin(this.t * 1.1 + this.phase) * 0.22 + this.dir * 0.12);
    const pts: [number, number][] = [
      [0, -s],
      [s * 0.72, -s * 0.1],
      [0, s * 1.2],
      [-s * 0.72, -s * 0.1],
    ];
    const quad = (a: number, b: number, color: string) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(...pts[a]);
      g.lineTo(...pts[b]);
      g.closePath();
      g.fill();
    };
    quad(0, 1, shade(this.c1, 0.12));
    quad(1, 2, shade(this.c2, -0.1));
    quad(2, 3, shade(this.c1, -0.15));
    quad(3, 0, this.c2);
    g.strokeStyle = "rgba(68,64,60,0.55)";
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(...pts[0]);
    g.lineTo(...pts[2]);
    g.moveTo(...pts[3]);
    g.quadraticCurveTo(0, -s * 0.35, ...pts[1]);
    g.stroke();
    g.beginPath();
    g.moveTo(0, s * 1.2);
    for (let k = 1; k <= 7; k++) g.lineTo(Math.sin(this.t * 3 - k * 0.8) * k * 1.6, s * 1.2 + k * s * 0.42);
    g.stroke();
    for (const k of [2, 4, 6]) {
      g.fillStyle = k % 4 ? this.c1 : this.c2;
      const bx = Math.sin(this.t * 3 - k * 0.8) * k * 1.6;
      const by = s * 1.2 + k * s * 0.42;
      g.beginPath();
      g.moveTo(bx, by);
      g.lineTo(bx - 4, by - 2.5);
      g.lineTo(bx - 4, by + 2.5);
      g.lineTo(bx + 4, by - 2.5);
      g.lineTo(bx + 4, by + 2.5);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
}

/* ---------- Sparkles and bokeh ---------- */

class Glint implements Particle {
  age: number;
  life = rand(1.2, 2.6);
  size = rand(6, 14);
  rot = rand(0, TAU);
  color: string;
  constructor(
    w: World,
    private x: number,
    private y: number,
    delay = 0,
  ) {
    this.age = -delay;
    this.color = pick([...w.colors, "#f59e0b", "#fbbf24"]);
  }
  step(dt: number) {
    this.age += dt;
    this.rot += dt * 0.6;
    return this.age < this.life;
  }
  draw(g: CanvasRenderingContext2D) {
    if (this.age < 0) return;
    const k = Math.sin((this.age / this.life) * Math.PI);
    const s = this.size * k;
    g.globalAlpha = k * 0.55;
    blit(g, glow(this.color), this.x, this.y, s * 3);
    g.globalAlpha = k;
    g.save();
    g.translate(this.x, this.y);
    g.rotate(this.rot);
    g.fillStyle = shade(this.color, 0.15);
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      g.lineTo(Math.cos(a) * s, Math.sin(a) * s);
      g.quadraticCurveTo(0, 0, Math.cos(a + Math.PI / 2) * s, Math.sin(a + Math.PI / 2) * s);
    }
    g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(0, 0, s * 0.14, 0, TAU);
    g.fill();
    g.restore();
  }
}

const bokehSprite = (color: string) =>
  sprite(`bokeh:${color}`, 96, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, withAlpha(color, 0.32));
    r.addColorStop(0.62, withAlpha(color, 0.38));
    r.addColorStop(0.8, withAlpha(shade(color, 0.25), 0.45));
    r.addColorStop(1, withAlpha(color, 0));
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });

class Bokeh implements Particle {
  age = 0;
  life = rand(6, 10);
  r: number;
  color: string;
  constructor(
    w: World,
    private x: number,
    private y: number,
  ) {
    this.color = pick(w.colors);
    this.r = rand(0.04, 0.1) * Math.min(w.h, 700);
  }
  step(dt: number, w: World) {
    this.age += dt;
    this.y -= 6 * dt;
    this.x += w.wind * 0.2 * dt;
    return this.age < this.life;
  }
  draw(g: CanvasRenderingContext2D) {
    g.globalAlpha = Math.sin((this.age / this.life) * Math.PI) * 0.55;
    blit(g, bokehSprite(this.color), this.x, this.y, this.r * 2);
  }
}

/* ---------- Bats ---------- */

class Bat implements Particle {
  t = 0;
  size = rand(10, 18);
  speed = rand(70, 120);
  flap = rand(9, 13);
  phase = rand(0, TAU);
  constructor(
    w: World,
    private x: number,
    private baseY: number,
    private dir: number,
  ) {}
  step(dt: number, w: World) {
    this.t += dt;
    this.x += this.dir * this.speed * dt;
    return this.x > -60 && this.x < w.w + 60;
  }
  draw(g: CanvasRenderingContext2D) {
    const s = this.size;
    const f = Math.sin(this.t * this.flap + this.phase);
    g.globalAlpha = 0.85;
    g.fillStyle = "#1c1424";
    g.save();
    g.translate(this.x, this.baseY + Math.sin(this.t * 1.8 + this.phase) * 22);
    for (const side of [1, -1]) {
      g.save();
      g.scale(side, 1);
      g.beginPath();
      g.moveTo(1, -1);
      g.quadraticCurveTo(s * 0.5, -s * 0.2 - f * s * 0.55, s, -f * s * 0.5);
      g.quadraticCurveTo(s * 0.82, s * 0.05, s * 0.75, s * 0.22 - f * s * 0.1);
      g.quadraticCurveTo(s * 0.6, s * 0.08, s * 0.48, s * 0.24 - f * s * 0.05);
      g.quadraticCurveTo(s * 0.35, s * 0.1, s * 0.22, s * 0.25);
      g.quadraticCurveTo(s * 0.12, s * 0.12, 1, s * 0.2);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.beginPath();
    g.ellipse(0, s * 0.08, s * 0.14, s * 0.24, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(-s * 0.1, -s * 0.12);
    g.lineTo(-s * 0.12, -s * 0.3);
    g.lineTo(-s * 0.02, -s * 0.16);
    g.lineTo(s * 0.02, -s * 0.16);
    g.lineTo(s * 0.12, -s * 0.3);
    g.lineTo(s * 0.1, -s * 0.12);
    g.fill();
    g.restore();
  }
}

/* ---------- Engines ---------- */

const repeat = <T,>(n: number, make: (i: number) => T) => Array.from({ length: Math.max(1, Math.round(n)) }, (_, i) => make(i));

const ENGINES: Record<FestiveScene, Engine> = {
  snow: {
    rate: 6,
    prewarm: 130,
    make: (w, initial) => new Snow(w, initial ? rand(-20, w.h) : -10),
    burst: (w, n) => repeat(110 * n, () => new Snow(w, rand(-w.h * 0.7, -10))),
  },
  rain: {
    rate: 95,
    prewarm: 90,
    make: (w, initial) => new Rain(w, initial),
    burst: (w, n) => repeat(80 * n, () => new Rain(w, false)),
  },
  petals: {
    rate: 1.8,
    prewarm: 26,
    make: (w, initial) => rose(w, initial ? rand(-20, w.h) : -20),
    burst: (w, n) => repeat(70 * n, () => rose(w, rand(-w.h * 0.6, -10), true)),
  },
  marigold: {
    rate: 2,
    prewarm: 28,
    make: (w, initial) => marigold(w, initial ? rand(-20, w.h) : -20),
    burst: (w, n) => repeat(80 * n, () => marigold(w, rand(-w.h * 0.6, -10), true)),
  },
  leaves: {
    rate: 0.6,
    prewarm: 8,
    make: (w, initial) => leaf(w, initial ? rand(-20, w.h) : -30),
    burst: (w, n) => repeat(24 * n, () => leaf(w, rand(-w.h * 0.5, -10), true)),
  },
  confetti: {
    rate: 2.2,
    prewarm: 25,
    make: (w, initial) => new Confetti(rand(0, w.w), initial ? rand(-20, w.h) : -10, rand(-20, 20), rand(20, 60), pick(w.colors), 4),
    burst: cannons,
  },
  fireworks: {
    rate: 0.22,
    prewarm: 1,
    make: (w) => new Rocket(w),
    burst: (w, n) => repeat(8 * Math.sqrt(n), (i) => new Rocket(w, i * 0.38 + rand(0, 0.2))),
  },
  gulal: {
    rate: 0.45,
    prewarm: 2,
    make: (w) => new Puff(w, rand(0, w.w), rand(w.h * 0.1, w.h * 0.9)),
    burst: (w, n) => repeat(9 * Math.sqrt(n), (i) => new Puff(w, rand(w.w * 0.05, w.w * 0.95), rand(w.h * 0.1, w.h * 0.85), i * 0.25)),
  },
  lanterns: {
    rate: 0.35,
    prewarm: 8,
    make: (w, initial) => new SkyLantern(w, initial ? rand(w.h * 0.15, w.h) : w.h + 40),
    burst: (w, n) => repeat(12 * n, () => new SkyLantern(w, w.h + rand(20, 260))),
  },
  embers: {
    rate: 7,
    prewarm: 20,
    make: (w) => new Ember(rand(0, w.w), rand(w.h * 0.35, w.h + 10)),
    burst: (w, n) => repeat(70 * n, () => new Ember(rand(0, w.w), w.h + rand(0, 40), true)),
  },
  hearts: {
    rate: 0.7,
    prewarm: 10,
    make: (w, initial) => new FloatHeart(w, initial ? rand(w.h * 0.2, w.h) : w.h + 30),
    burst: (w, n) => repeat(34 * n, () => new FloatHeart(w, w.h + rand(10, 120), true)),
  },
  balloons: {
    rate: 0.2,
    prewarm: 3,
    make: (w, initial) => new Balloon(w, initial ? rand(w.h * 0.3, w.h) : w.h + 60),
    burst: (w, n) => repeat(12 * n, () => new Balloon(w, w.h + rand(40, 300), true)),
  },
  kites: {
    rate: 0.06,
    prewarm: 2,
    make: (w, initial) => new Kite(w, initial),
    burst: (w, n) => repeat(4 * n, () => new Kite(w, true)),
  },
  sparkles: {
    rate: 3.5,
    prewarm: 6,
    make: (w) => (Math.random() < 0.25 ? new Bokeh(w, rand(0, w.w), rand(0, w.h)) : new Glint(w, rand(0, w.w), rand(0, w.h))),
    burst: (w, n) => repeat(45 * n, () => new Glint(w, rand(0, w.w), rand(0, w.h), rand(0, 2.5))),
  },
  bats: {
    rate: 0.12,
    prewarm: 1,
    make: (w) => (Math.random() < 0.5 ? new Bat(w, -40, rand(w.h * 0.08, w.h * 0.45), 1) : new Bat(w, w.w + 40, rand(w.h * 0.08, w.h * 0.45), -1)),
    burst: (w, n) => {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const y = rand(w.h * 0.15, w.h * 0.35);
      return repeat(9 * n, (i) => new Bat(w, dir > 0 ? -40 - i * rand(20, 40) : w.w + 40 + i * rand(20, 40), y + rand(-60, 60), dir));
    },
  },
};

/** Scenes that still read well inside a short banner. */
export const BANNER_SCENES = new Set<FestiveScene>(["snow", "rain", "petals", "marigold", "confetti", "embers", "hearts", "sparkles", "gulal", "leaves"]);

const ONCE_SPAWN_SECONDS = 4;
const ONCE_MAX_SECONDS = 22;

export function FestiveCanvas({
  scenes,
  burst,
  colors,
  contained = false,
  density = 1,
  once = false,
  className,
}: {
  scenes: FestiveScene[];
  /** One-time welcome effect. */
  burst?: FestiveScene | null;
  colors: string[];
  /** Fill the parent element instead of the viewport. */
  contained?: boolean;
  density?: number;
  /** Play a single wave from the top/bottom edges, then stop once everything has left the screen. */
  once?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sceneKey = scenes.join(",");
  const colorKey = colors.join(",");

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const kinds = sceneKey ? (sceneKey.split(",") as FestiveScene[]) : [];
    const world: World = { w: 0, h: 0, t: 0, wind: 0, colors: colorKey.split(",").map(vivid) };
    let particles: Particle[] = [];
    let born: Particle[] = [];
    const spawn: Spawn = (p) => {
      if (particles.length + born.length < MAX_PARTICLES) born.push(p);
    };

    const resize = () => {
      const box = contained ? canvas.parentElement!.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
      const dpr = Math.min(window.devicePixelRatio || 1, contained ? 2 : 1.5);
      world.w = box.width;
      world.h = box.height;
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    let quality = 1;
    const amount = () => quality * density * clamp((world.w * world.h) / (1280 * 800), 0.55, 1.4) * (world.w < 640 ? 0.85 : 1);

    if (once) {
      for (const k of new Set([...kinds, ...(burst ? [burst] : [])])) for (const p of ENGINES[k].burst(world, clamp(amount(), 0.5, 1.1))) spawn(p);
    } else {
      for (const k of kinds) for (let i = 0; i < Math.round(ENGINES[k].prewarm * amount()); i++) spawn(ENGINES[k].make(world, true));
      if (burst) for (const p of ENGINES[burst].burst(world, clamp(amount(), 0.6, 1.2))) spawn(p);
    }

    const owed = kinds.map(() => 0);
    let last = performance.now();
    let raf = 0;
    let visible = true;
    let slow = 0;
    let done = false;
    const frame = (now: number) => {
      const elapsed = (now - last) / 1000;
      const dt = Math.min(elapsed, 0.05);
      last = now;
      slow = elapsed > 0.028 ? slow + elapsed : Math.max(0, slow - elapsed);
      if (slow > 2 && quality > 0.25) {
        quality /= 2;
        slow = 0;
        particles = particles.filter((_, i) => i % 2 === 0);
      }
      world.t += dt;
      world.wind = Math.sin(world.t * 0.13) * 16 + Math.sin(world.t * 0.47) * 7;
      if (!once || world.t < ONCE_SPAWN_SECONDS) {
        kinds.forEach((k, i) => {
          owed[i] += ENGINES[k].rate * amount() * dt;
          for (; owed[i] >= 1; owed[i]--) spawn(ENGINES[k].make(world, false));
        });
      }
      const fade = once ? clamp(1 - (world.t - ONCE_MAX_SECONDS) / 2, 0, 1) : 1;
      if (once) canvas.style.opacity = String(fade);
      particles = particles.concat(born);
      born = [];
      g.clearRect(0, 0, world.w, world.h);
      const alive: Particle[] = [];
      for (const p of particles) {
        if (!p.step(dt, world, spawn)) continue;
        alive.push(p);
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
        p.draw(g, world);
      }
      particles = alive;
      if (once && (fade === 0 || (world.t > 1 && !particles.length && !born.length))) {
        done = true;
        g.clearRect(0, 0, world.w, world.h);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (done || document.hidden || !visible) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const onScreen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      onVisibility();
    });
    onScreen.observe(canvas);
    const observer = contained ? new ResizeObserver(resize) : null;
    if (observer) observer.observe(canvas.parentElement!);
    else window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      onScreen.disconnect();
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [sceneKey, colorKey, burst, contained, density, once]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={cn("pointer-events-none", contained ? "absolute inset-0 size-full" : "fixed inset-0 z-30 h-full w-full", className)}
    />
  );
}
