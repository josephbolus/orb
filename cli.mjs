#!/usr/bin/env node
import { Glow, MODES, paintOrb, cellsToAnsi, GLYPHS } from "./orb.mjs";

const MODE_KEYS = Object.keys(MODES);
const GLYPH_KEYS = Object.keys(GLYPHS);

function parseArgs(argv) {
  const opts = {
    mode: "medium",
    glyphs: "dotField",
    seed: 42,
    fps: 30,
    once: false,
    time: 0,
    width: 0,
    height: 0,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = argv[i + 1];
    if (a === "--once") opts.once = true;
    else if (a === "--mode" && next) opts.mode = argv[++i];
    else if (a === "--glyphs" && next) opts.glyphs = argv[++i];
    else if (a === "--seed" && next) opts.seed = Number(argv[++i]);
    else if (a === "--fps" && next) opts.fps = Number(argv[++i]);
    else if (a === "--time" && next) opts.time = Number(argv[++i]);
    else if (a === "--width" && next) opts.width = Number(argv[++i]);
    else if (a === "--height" && next) opts.height = Number(argv[++i]);
    else if (a === "--help" || a === "-h") opts.help = true;
  }
  return opts;
}

function help() {
  return `Orb — sphere + OpenSimplex glow

Usage: node cli.mjs [options]

  --mode low|medium|high|ultra|smart|puck|large|rush   (default: medium)
  --glyphs dotField|ascii                              (default: dotField)
  --seed <n>                                           (default: 42)
  --fps <n>                                            (default: 30)
  --once                                               print one frame and exit
  --time <seconds>                                     time for --once
  --width <cols> --height <rows>

Keys (interactive):
  1-8   modes        g  glyphs        space  pause
  click shockwave    q  quit
`;
}

function termSize() {
  return {
    width: process.stdout.columns || 80,
    height: process.stdout.rows || 24,
  };
}

function render(opts, glow, t, shockwaves) {
  const size = termSize();
  const width = opts.width || size.width;
  const height = Math.max(8, (opts.height || size.height) - (opts.once ? 0 : 1));
  const cells = paintOrb({
    width,
    height,
    time: t,
    effectTime: t,
    agentMode: opts.mode,
    glyphSet: opts.glyphs,
    glow,
    shockwaves,
  });
  return { ansi: cellsToAnsi(cells), width, height };
}

const opts = parseArgs(process.argv.slice(2));
if (opts.help) {
  process.stdout.write(help());
  process.exit(0);
}
if (!MODES[opts.mode]) {
  process.stderr.write(`unknown mode ${opts.mode}\n`);
  process.exit(1);
}

const glow = new Glow(opts.seed);

if (opts.once) {
  const { ansi } = render(opts, glow, opts.time, []);
  process.stdout.write(ansi);
  process.exit(0);
}

if (!process.stdout.isTTY) {
  process.stderr.write("need a TTY (or pass --once)\n");
  process.exit(1);
}

let t = 0;
let paused = false;
let shockwaves = [];
const stdin = process.stdin;
stdin.setRawMode(true);
stdin.resume();
stdin.setEncoding("utf8");

process.stdout.write("\x1b[?1049h\x1b[?25l\x1b[?1000h\x1b[?1006h\x1b[?1003h");

function cleanup() {
  process.stdout.write("\x1b[?1003l\x1b[?1006l\x1b[?1000l\x1b[?25h\x1b[?1049l");
  stdin.setRawMode(false);
}

function tick() {
  shockwaves = shockwaves.filter((s) => t - s.startTime < 1.1);
  const { ansi, height } = render(opts, glow, t, shockwaves);
  const status = ` mode:${opts.mode}  glyphs:${opts.glyphs}  seed:${opts.seed}  t:${t.toFixed(1)}s   1-8 mode  g glyphs  click  space  q `;
  process.stdout.write(`\x1b[H${ansi}\x1b[${height + 1};1H\x1b[0m\x1b[2K${status}`);
}

const dt = 1 / opts.fps;
const timer = setInterval(() => {
  if (!paused) t += dt;
  tick();
}, 1000 / opts.fps);
timer.unref?.();

function parseMouse(buf) {
  // SGR: \x1b[<b;x;yM  or m
  const m = buf.match(/\x1b\[<(\d+);(\d+);(\d+)([Mm])/);
  if (!m) return null;
  return { btn: Number(m[1]), x: Number(m[2]) - 1, y: Number(m[3]) - 1, down: m[4] === "M" };
}

stdin.on("data", (chunk) => {
  if (chunk === "\x03" || chunk === "q" || chunk === "Q") {
    cleanup();
    process.exit(0);
  }
  if (chunk === " ") {
    paused = !paused;
    return;
  }
  if (chunk === "g" || chunk === "G") {
    const i = GLYPH_KEYS.indexOf(opts.glyphs);
    opts.glyphs = GLYPH_KEYS[(i + 1) % GLYPH_KEYS.length];
    return;
  }
  const modeIdx = "12345678".indexOf(chunk);
  if (modeIdx >= 0 && MODE_KEYS[modeIdx]) {
    opts.mode = MODE_KEYS[modeIdx];
    return;
  }
  const mouse = parseMouse(chunk);
  if (mouse?.down && mouse.btn === 0) {
    shockwaves.push({ x: mouse.x, y: mouse.y, startTime: t });
  }
});

process.on("SIGINT", () => {
  cleanup();
  process.exit(0);
});
process.on("exit", cleanup);

tick();
