# Orb

A terminal orb: a glyph-rendered 3D sphere with OpenSimplex glow, a moving light, and click shockwaves.

Needs Node 18+ (or Bun) and a truecolor terminal.

## Run

```bash
node cli.mjs
# or
npm start
```

One still frame:

```bash
node cli.mjs --once --width 72 --height 28 --mode high
npm run once
```

```bash
node cli.mjs --help
```

## Keys

| Key | Action |
| --- | --- |
| `1`–`8` | Switch agent mode (see table below) |
| `g` | Toggle `dotField` / `ascii` glyphs |
| click | Spawn a shockwave at the cursor |
| space | Pause / resume |
| `q` / Ctrl-C | Quit |

Mouse tracking is enabled in interactive mode. Use a terminal that reports clicks (most do).

## Flags

| Flag | Default | Meaning |
| --- | --- | --- |
| `--mode <name>` | `medium` | Palette and spin speed |
| `--glyphs <set>` | `dotField` | `dotField` or `ascii` |
| `--seed <n>` | `42` | OpenSimplex seed (the splash orb uses 42) |
| `--fps <n>` | `30` | Interactive frame rate |
| `--once` | off | Print one frame to stdout and exit |
| `--time <seconds>` | `0` | Animation time used with `--once` |
| `--width <cols>` | terminal width | Cell width |
| `--height <rows>` | terminal height | Cell height (status line takes one row in interactive mode) |

`--once` does not need a TTY, so you can redirect or pipe it.

## Modes

Number keys follow this order:

| Key | Mode | Colors | Speed |
| --- | --- | --- | --- |
| `1` | `low` | amber | 3.4 (fast) |
| `2` | `medium` | green | 1.45 |
| `3` | `high` | purple → cyan | 0.9 (slow) |
| `4` | `ultra` | purple | 0.9 |
| `5` | `smart` | green | 1.45 |
| `6` | `puck` | indigo → blue | 1.45 |
| `7` | `large` | violet | 1.45 |
| `8` | `rush` | amber | 3.4 |

Examples:

```bash
node cli.mjs --mode high --glyphs ascii
node cli.mjs --once --time 1.2 --seed 13 --width 48 --height 20
```

## Library

`orb.mjs` is the painter. `noise2d.mjs` is the seeded OpenSimplex2D generator.

```js
import { Glow, paintOrb, cellsToAnsi } from "./orb.mjs";

const glow = new Glow(42);
const cells = paintOrb({
  width: 72,
  height: 28,
  time: 1.2,
  agentMode: "medium",
  glyphSet: "dotField",
  glow,
  shockwaves: [], // optional [{ x, y, startTime }]
});

process.stdout.write(cellsToAnsi(cells));
```

`paintOrb` returns a `height × width` grid of `{ char, fg, bold }` cells. `fg` is `{ r, g, b }` or `null` for empty space.

## Files

| File | What it is |
| --- | --- |
| `cli.mjs` | Interactive / `--once` front-end |
| `orb.mjs` | Sphere lighting, glyphs, palettes, shockwaves |
| `noise2d.mjs` | Seeded OpenSimplex2D (`makeNoise2D`) |

This is a self-contained paint-math implementation of the neo `paintNeo` path, not a TUI framework.
