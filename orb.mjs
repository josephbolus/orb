// Terminal orb painter (neo RenderObject `sc.paintNeo`).
// Glyph sphere with OpenSimplex surface noise, moving Lambert light, rim, crescent, specular.

import { makeNoise2D } from "./noise2d.mjs";

export const PALETTE_SIZE = 64;
export const CELL_ASPECT = 0.5;
export const RADIUS_PULSE = 0.055;
export const GLOW_RADIUS_SCALE = 1.06;
export const GLOW_FALLOFF = GLOW_RADIUS_SCALE - 1;
export const FIELD_RADIUS_DIV = (1 + RADIUS_PULSE) * GLOW_RADIUS_SCALE;
export const NOISE_SCALE = 20;

export const CLICK_IMPULSE_DURATION = 0.82;
export const CLICK_BLOOM_DURATION = 0.96;
export const CLICK_SPARK_DURATION = 0.34;
export const SHOCKWAVE_DURATION = 1;
export const SHOCKWAVE_SPEED = 30;
export const SHOCKWAVE_WIDTH = 3;

export const GLYPHS = {
  dotField: [" ", ".", "·", "·", ":", ":", "•", "•", "●", "●"],
  ascii: [" ", ".", ":", "-", "=", "+", "*", "#", "%", "@"],
};

export const DEFAULT_COLORS = {
  primary: { r: 0, g: 55, b: 0 },
  secondary: { r: 0, g: 255, b: 136 },
};

// Agent-mode `uiHints` palettes + the speed used in `paintNeo`.
export const MODES = {
  low: {
    primary: { r: 128, g: 51, b: 0 },
    secondary: { r: 255, g: 215, b: 0 },
    speed: 3.4,
  },
  medium: {
    primary: { r: 0, g: 55, b: 20 },
    secondary: { r: 61, g: 255, b: 166 },
    speed: 1.45,
  },
  high: {
    primary: { r: 26, g: 0, b: 77 },
    secondary: { r: 61, g: 212, b: 255 },
    speed: 0.9,
  },
  ultra: {
    primary: { r: 26, g: 0, b: 77 },
    secondary: { r: 216, g: 179, b: 255 },
    speed: 0.9,
  },
  smart: {
    primary: { r: 0, g: 55, b: 20 },
    secondary: { r: 0, g: 255, b: 136 },
    speed: 1.45,
  },
  puck: {
    primary: { r: 26, g: 0, b: 77 },
    secondary: { r: 102, g: 153, b: 255 },
    speed: 1.45,
  },
  large: {
    primary: { r: 42, g: 26, b: 77 },
    secondary: { r: 153, g: 102, b: 255 },
    speed: 1.45,
  },
  rush: {
    primary: { r: 128, g: 51, b: 0 },
    secondary: { r: 255, g: 215, b: 0 },
    speed: 3.4,
  },
};

export function lerpColor(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  };
}

export function makePalette(primary, secondary) {
  return Array.from({ length: PALETTE_SIZE }, (_, i) =>
    lerpColor(primary, secondary, i / (PALETTE_SIZE - 1)),
  );
}

export class Glow {
  constructor(seed = Date.now()) {
    this.seed = seed;
    this.noise2D = makeNoise2D(seed);
  }

  sample(x, y, t, speed = 1) {
    return (this.noise2D(x / NOISE_SCALE, y / NOISE_SCALE + t * speed) + 1) * 0.5;
  }
}

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

export function shockwaveIntensity(shockwaves, effectTime, x, y, radiusNorm, invAspect) {
  let peak = 0;
  let sum = 0;
  let n = 0;
  for (const wave of shockwaves) {
    const age = effectTime - wave.startTime;
    if (age < 0 || age > SHOCKWAVE_DURATION) continue;
    const dx = x - wave.x;
    const dy = (y - wave.y) * invAspect;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const ring = age * SHOCKWAVE_SPEED;
    const off = Math.abs(dist - ring);
    if (off >= SHOCKWAVE_WIDTH) continue;
    const fade = 1 - age / SHOCKWAVE_DURATION;
    const band = (1 - off / SHOCKWAVE_WIDTH) ** 1.35;
    const size = Math.max(0.35, 1 - radiusNorm * 0.25);
    const e = band * fade * size;
    peak = Math.max(peak, e);
    sum += e;
    n++;
  }
  if (n <= 1) return peak;
  return Math.min(1, peak + Math.max(0, sum - peak) * 0.42);
}

export function clickImpulse(shockwaves, effectTime) {
  let h = 0;
  for (const wave of shockwaves) {
    const age = effectTime - wave.startTime;
    if (age < 0 || age > CLICK_IMPULSE_DURATION) continue;
    const u = age / CLICK_IMPULSE_DURATION;
    const d = Math.exp(-u * 4.2);
    const t = Math.sin(u * Math.PI * 3.1) * Math.exp(-u * 2.4);
    h = Math.max(h, Math.max(0, d * 0.95 + t * 0.35));
  }
  return h;
}

export function clickDent(shockwaves, effectTime, x, y, radiusNorm, invAspect) {
  let d = 0;
  for (const wave of shockwaves) {
    const age = effectTime - wave.startTime;
    if (age < 0 || age > CLICK_IMPULSE_DURATION) continue;
    const u = age / CLICK_IMPULSE_DURATION;
    const dx = x - wave.x;
    const dy = (y - wave.y) * invAspect;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const fall = Math.exp(-(dist * dist) / 34);
    const size = Math.max(0.25, radiusNorm) ** 0.55;
    const pulse = Math.sin(Math.min(1, u * 1.45) * Math.PI);
    d = Math.max(d, fall * size * pulse * (1 - u) ** 0.65);
  }
  return d;
}

export function clickBloom(shockwaves, effectTime, x, y, radiusNorm, invAspect) {
  let d = 0;
  for (const wave of shockwaves) {
    const age = effectTime - wave.startTime;
    if (age < 0 || age > CLICK_BLOOM_DURATION) continue;
    const u = age / CLICK_BLOOM_DURATION;
    const dx = x - wave.x;
    const dy = (y - wave.y) * invAspect;
    const dist2 = dx * dx + dy * dy;
    const fall = Math.exp(-dist2 / 18);
    const size = Math.max(0.22, 1 - radiusNorm * 0.18);
    const pulse = Math.sin(Math.min(1, u * 1.65) * Math.PI);
    const core = fall * size * (0.25 + pulse * 0.75) * (1 - u) ** 0.78;
    const sparkT = Math.min(1, age / CLICK_SPARK_DURATION);
    const spark =
      age < CLICK_SPARK_DURATION
        ? fall * size * Math.max(0, Math.sin(x * 2.7 + y * 4.4 + effectTime * 58)) ** 4 * (1 - sparkT) ** 1.25
        : 0;
    d = Math.max(d, Math.min(1, core + spark * 0.55));
  }
  return d;
}

export function paintOrb({
  width,
  height,
  time,
  effectTime = time,
  agentMode = "medium",
  glyphSet = "dotField",
  primary,
  secondary,
  glow,
  shockwaves = [],
  clickCharge = 0,
  sizeScale = 1,
  colorMode = "intensity",
}) {
  const mode = MODES[agentMode] ?? MODES.medium;
  const pal = makePalette(primary ?? mode.primary, secondary ?? mode.secondary);
  const glyphs = GLYPHS[glyphSet] ?? GLYPHS.dotField;
  const cells = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => ({ char: " ", fg: null, bold: false })),
  );

  const cx = width / 2;
  const cy = height / 2;
  const rx = Math.max(1, width / 2 - 1);
  const ry = Math.max(1, height / (2 * CELL_ASPECT) - 1);
  const baseRadius = Math.max(1, (Math.min(rx, ry) / FIELD_RADIUS_DIV) * sizeScale);
  const speed = mode.speed;
  const hasShock = shockwaves.length > 0;
  const impulse = hasShock ? clickImpulse(shockwaves, effectTime) : 0;
  const charge = clamp01(clickCharge);
  const chargeFlicker = charge > 0 ? (Math.sin(effectTime * 31) * 0.5 + 0.5) * charge : 0;
  const chargeAmt = charge * (0.7 + chargeFlicker * 0.3);
  const breathe = Math.sin(time * 1.35 * speed);
  const breathe01sq = (breathe * 0.5 + 0.5) ** 2;
  const radius = baseRadius * (1 + breathe * RADIUS_PULSE + impulse * 0.038 + charge * 0.018);
  const invR2 = 1 / (radius * radius);
  const invAspect = 1 / CELL_ASPECT;
  const brightness = 0.96 + breathe01sq * 0.16 + impulse * 0.18 + chargeAmt * 0.18;

  const lightPhase = (time + impulse * 0.22 + chargeFlicker * 0.12) * 0.45 * speed;
  const lx = -0.56 + Math.sin(lightPhase) * 0.16;
  const ly = -0.66 + Math.cos(lightPhase * 0.7) * 0.1;
  const lz = 0.6;
  const specX = Math.cos(time * 1.55 * speed) * 0.38 - 0.18;
  const specY = Math.sin(time * 1.15 * speed) * 0.25 - 0.26;
  const glowR = radius * GLOW_RADIUS_SCALE;
  const glowR2 = glowR * glowR;

  for (let row = 0; row < height; row++) {
    const ny = (row - cy) * invAspect;
    const ny2 = ny * ny;
    if (ny2 >= glowR2) continue;
    const halfW = Math.sqrt(glowR2 - ny2);
    const col0 = Math.max(0, Math.floor(cx - halfW));
    const col1 = Math.min(width - 1, Math.ceil(cx + halfW));
    for (let col = col0; col <= col1; col++) {
      const nx = col - cx;
      const dist2 = nx * nx + ny2;
      if (dist2 >= glowR2) continue;
      const J = Math.sqrt(dist2 * invR2);
      const outside = J > 1;
      const shockI = hasShock ? shockwaveIntensity(shockwaves, effectTime, col, row, J, invAspect) : 0;
      const dent = hasShock ? clickDent(shockwaves, effectTime, col, row, J, invAspect) : 0;
      const bloom = hasShock ? clickBloom(shockwaves, effectTime, col, row, J, invAspect) : 0;
      const spark =
        charge > 0.45
          ? Math.max(0, Math.sin(col * 1.7 + row * 2.9 + effectTime * 38)) ** 10 * charge
          : 0;

      if (outside) {
        const n1 = glow.sample(
          col * 1.35 + Math.sin(time * 1.3 * speed + impulse) * 8,
          row * 1.1 - time * 7 * speed,
          time * 1.6,
          speed,
        );
        const falloff = Math.max(0, 1 - (J - 1) / GLOW_FALLOFF);
        const lightBias = Math.max(0, 0.25 + (nx / radius) * 0.85 - (ny / radius) * 0.18 + dent * 0.45);
        let intensity =
          falloff * falloff * (0.045 + n1 * 0.04 + lightBias * 0.12) * brightness +
          shockI * (0.1 + falloff * 0.14) +
          dent * falloff * 0.08 +
          bloom * falloff * 0.12 +
          chargeAmt * falloff * falloff * (0.045 + spark * 0.18);
        if (intensity < 0.055) continue;
        const palIdx = Math.min(
          PALETTE_SIZE - 1,
          Math.floor((intensity + shockI * 0.45 + chargeAmt * 0.18 + spark * 0.4) * PALETTE_SIZE * 1.8),
        );
        const ring =
          chargeAmt > 0.35
            ? Math.max(0, Math.sin(Math.atan2(ny, nx) * 5 - effectTime * 7)) ** 8 * falloff * chargeAmt
            : 0;
        const hot = chargeAmt > 0.62 && falloff > 0.76;
        const gi =
          shockI > 0.35 || spark > 0.32 || bloom > 0.62
            ? glyphs.length - 1
            : intensity > 0.14 || hot || ring > 0.18
              ? 2
              : 1;
        cells[row][col] = {
          char: glyphs[gi] ?? " ",
          fg: pal[palIdx] || pal[0],
          bold: shockI > 0.25 || spark > 0.18 || bloom > 0.35,
        };
        continue;
      }

      const ux = nx / radius;
      const uy = ny / radius;
      const uz = Math.sqrt(Math.max(0, 1 - J * J));
      const clickWarp = chargeAmt * Math.max(0, J - 0.35);
      const warp = dent * (0.6 + J * 0.45) + clickWarp * 0.12 + bloom * 0.16;
      const rot =
        (time + impulse * 0.18) * 1.35 * speed +
        uz * 3.2 +
        Math.sin(uy * 4.4 + time * 0.85 * speed + warp * 2.4) * 0.7 +
        warp * 0.9 +
        chargeAmt * 0.35;
      const sr = Math.sin(rot);
      const cr = Math.cos(rot);
      const rxp = ux * cr - uy * sr;
      const ryp = ux * sr + uy * cr;

      const nA = glow.sample(
        rxp * radius * 1.35 + uz * 7 + Math.sin(time * 1.3 * speed) * 8,
        ryp * radius * 1.1 - time * 7 * speed - warp * 3,
        time * 1.6,
        speed,
      );
      const nB = glow.sample(
        rxp * radius * 0.58 - time * 9 * speed,
        ryp * radius * 1.65 + Math.cos(time * 1.05 * speed) * 6,
        time * 1.1,
        speed * 0.7,
      );

      const bump =
        Math.sin(rxp * 3.8 + ryp * 2.6 + time * 1.4 * speed) * 0.15 +
        Math.sin(ryp * 6.2 - time * 0.9 * speed) * 0.055;
      const ndotl = ux * lx + uy * ly + uz * lz + bump + dent * 0.18;
      const lambert = clamp01((ndotl + 0.08) / 1.06);
      const lambertS = lambert * lambert * (3 - lambert * 2);
      const lambertP = lambertS ** 0.82;
      const shadow = Math.max(0, 1 - lambertS) ** 1.45;
      const rim = Math.max(0, 1 - uz) ** 2.45;
      const rimLight = Math.max(0, 0.32 + ux * 1.05 - uy * 0.18) ** 1.25;
      const rimTerm = rim * rimLight;
      const chargeRing =
        chargeAmt > 0.35
          ? Math.max(0, Math.sin(Math.atan2(uy, ux) * 5 - effectTime * 7)) ** 8 *
            Math.max(0, J - 0.34) *
            chargeAmt
          : 0;
      const sparkEdge = spark * Math.max(0, J - 0.48) ** 0.65;
      const crescent =
        Math.exp(-((ux - 0.74) * (ux - 0.74) * 34 + (uy + 0.02) * (uy + 0.02) * 2.8)) * rimTerm;
      const specular = Math.exp(
        -((ux - specX) * (ux - specX) * 58 + (uy - specY) * (uy - specY) * 130),
      );
      const nMix = nA * 0.64 + nB * 0.36;
      const nPeak = Math.max(0, (nMix - 0.58) / 0.42) ** 1.7;
      const swirl1 = Math.sin(ryp * 11 + rxp * 3.5 + uz * 5 + time * 4.6 * speed);
      const swirl2 = Math.sin(rxp * 8.5 - ryp * 4.5 + uz * 7 - time * 3.6 * speed);
      const nDetail =
        (nMix - 0.5) * 0.12 +
        nPeak * 0.09 +
        Math.max(0, swirl1 * 0.5 + 0.5) ** 4 * 0.12 +
        Math.max(0, swirl2 * 0.5 + 0.5) ** 5 * 0.14;
      const floorI = 0.105 + (1 - J) * 0.035 + nA * 0.012;
      let intensity =
        (0.045 + lambertP * 0.72 + uz * 0.055 - shadow * 0.105) * (0.88 + nDetail) +
        rimTerm * 0.26 +
        crescent * 0.95 +
        specular * (0.38 + lambertP) * 1.28;
      intensity *= brightness;
      intensity = Math.max(intensity, floorI);
      if (shockI > 0) intensity = Math.min(1, intensity + shockI * (0.46 + Math.max(0, J - 0.58) * 0.55));
      if (dent > 0) {
        intensity = Math.min(
          1,
          intensity + dent * (0.12 + Math.max(0, J - 0.42) * 0.5) - warp * 0.045,
        );
      }
      if (chargeAmt > 0) {
        intensity = Math.min(
          1,
          intensity + chargeAmt * (rimTerm * 0.2 + nPeak * 0.045) + sparkEdge * 0.35 + chargeRing * 0.22,
        );
      }
      if (bloom > 0) intensity = Math.min(1, intensity + bloom * (0.22 + uz * 0.1));
      intensity = clamp01(intensity);

      const gi = Math.max(
        1,
        Math.min(
          glyphs.length - 1,
          Math.floor(intensity * glyphs.length) +
            Math.floor(shockI * 3) +
            Math.floor(sparkEdge * 3) +
            Math.floor(chargeRing * 2) +
            Math.floor(bloom * 2),
        ),
      );
      const palT = clamp01(
        intensity * 0.58 +
          lambertP * 0.3 +
          rimTerm * 0.12 +
          shockI * 0.32 +
          chargeAmt * 0.12 +
          sparkEdge * 0.3 +
          chargeRing * 0.18 +
          bloom * 0.28,
      );
      const palIdx =
        colorMode === "vertical"
          ? Math.min(PALETTE_SIZE - 1, Math.floor(clamp01(0.5 - ny / (2 * radius)) * PALETTE_SIZE))
          : Math.min(PALETTE_SIZE - 1, Math.floor(palT * PALETTE_SIZE));
      cells[row][col] = {
        char: glyphs[gi] || " ",
        fg: pal[palIdx] || pal[PALETTE_SIZE - 1],
        bold: shockI > 0.24 || sparkEdge > 0.18 || bloom > 0.32,
      };
    }
  }

  return cells;
}

export function cellsToAnsi(cells, { background = { r: 0, g: 0, b: 0 } } = {}) {
  const bg = `\x1b[48;2;${background.r};${background.g};${background.b}m`;
  let out = bg;
  let last = "";
  for (const row of cells) {
    for (const cell of row) {
      if (!cell.fg) {
        const key = "empty";
        if (key !== last) {
          out += `\x1b[0m${bg}`;
          last = key;
        }
        out += " ";
        continue;
      }
      const { r, g, b } = cell.fg;
      const key = `${r},${g},${b},${cell.bold ? 1 : 0}`;
      if (key !== last) {
        out += `\x1b[38;2;${r};${g};${b}m${cell.bold ? "\x1b[1m" : "\x1b[22m"}`;
        last = key;
      }
      out += cell.char;
    }
    out += "\n";
  }
  return out + "\x1b[0m";
}
