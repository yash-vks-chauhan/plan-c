import type { Design } from '../../src/platform'
import { type Rig, steel, rail, iron, coal, brass, light, random, rightAngle, sides } from './model'

// Original relief mosaics made of colored, instanced tiles. No station
// photographs, reproductions of transit art or third-party textures.
export function mural(g: Rig, d: Design, w: number, h: number) {
  const rng = random(d.st.index + 16)
  const cols = Math.ceil(w / 0.204),
    rows = Math.ceil(h / 0.204)
  const {
    tile,
    trim,
    st: { accent },
  } = d
  const colors = [tile, trim, accent, '#f9db86', '#fff8df', iron]
  const choice = (x: number, y: number) => {
    const u = (x + 0.5) / cols,
      v = (y + 0.5) / rows
    const ox = u - 0.5,
      oy = v - 0.5,
      a = Math.sin(u * 7 * Math.PI)
    switch (d.art) {
      case 'skyline': {
        const unit = Math.floor(u * 14)
        const top = 0.29 + 0.56 * Math.cos(unit * 137.08) ** 2
        return v > top
          ? v > 0.77 && u > 0.56 && u < 0.764
            ? 3
            : 2
          : (x + y) % 3 === 1
            ? 4
            : unit % 2 === 0
              ? 1
              : 5
      }
      case 'clock': {
        const distance = Math.hypot((ox * w) / h, oy)
        if (distance < 0.39) return 4
        if (distance < 0.52) return 3
        return (x + y) % 3 === 1 ? 2 : 1
      }
      case 'diamonds': {
        const k = Math.abs(((u * 3) % 1) - 0.5) + Math.abs(oy)
        return k < 0.22 ? 3 : k < 0.358 ? 1 : k < 0.48 ? 2 : k < 0.59 ? 5 : 4
      }
      case 'steps': {
        const n = Math.abs((x % 12) - 6)
        return (n + y) % 7 < 3 ? 1 : (n + y) % 7 === 3 ? 3 : 2
      }
      case 'wave': {
        const wave = v - 0.25 * Math.sin(3 * u * Math.PI) - a * 0.09
        return wave < 0.17
          ? 5
          : wave < 0.34
            ? 1
            : wave < 0.55
              ? 2
              : wave < 0.64
                ? 4
                : wave < 0.68
                  ? 1
                  : 3
      }
      case 'weave':
        return (x + y) % 6 < 2 ? (x % 4 < 2 ? 3 : 4) : (x - y + rows * 6) % 6 < 3 ? 1 : 2
      case 'leaves': {
        const n = Math.hypot(((u * 4) % 1) - 0.5, oy)
        return n > 0.345 ? (v > 0.5 ? 4 : 1) : Math.sin(23 * u) * oy > 0.038 ? 3 : 2
      }
      case 'stars': {
        const r = ((u * 3) % 1) - 0.5
        return Math.abs(r * oy) < 0.018
          ? Math.abs(oy) + Math.abs(r) < 0.35
            ? 4
            : 3
          : Math.abs(oy) + Math.abs(r) < 0.47
            ? 1
            : 5
      }
    }
  }
  g.box(0, 0, -0.05, w + 0.22, h + 0.21, 0.113, trim)
  for (let x = 0; x < cols; x++)
    for (let y = 0; y < rows; y++) {
      const color = choice(x, y)
      g.box(
        ((x + 0.5) / cols - 0.5) * w,
        ((y + 0.5) / rows - 0.5) * h,
        0.038 + rng() * 0.019,
        w / cols - 0.009,
        h / rows - 0.009,
        0.084,
        colors[color],
        color === 4 ? 'flat' : 'lit'
      )
    }
  if (d.art === 'clock') clock(g.at(0, 0, 0.146), h * 0.4)
}
function clock(g: Rig, r: number) {
  g.pole(0, 0, 0, r * 2, 0.095, brass, 'litMetal', rightAngle)
  g.pole(0, 0, 0.06, r * 1.87, 0.073, light, 'flat', rightAngle)
  for (let n = 0; n < 12; n++) {
    const a = (n * Math.PI) / 6
    g.box(
      r * Math.sin(a) * 0.79,
      r * Math.cos(a) * 0.79,
      0.104,
      0.04,
      0.15 * r,
      0.028,
      iron,
      'lit',
      0,
      0,
      -a
    )
  }
  g.between([0, 0, 0.128], [r * 0.52, r * 0.48, 0.128], 0.039, coal, 'flat', 'box')
  g.between([0, 0, 0.129], [-r * 0.34, r * 0.28, 0.129], 0.048, coal, 'flat', 'box')
  g.pole(0, 0, 0.144, r * 0.14, 0.086, brass, 'flat', rightAngle)
}
function arch(g: Rig, span: number, rise: number, color: string) {
  const point = (n: number) => [
    span * 0.5 * Math.cos((n * Math.PI) / 14),
    rise * Math.sin((n * Math.PI) / 14),
    0,
  ]
  for (let n = 0; n < 14; n++)
    g.between(point(n), point(n + 1), 0.157, n === 6 || n === 7 ? brass : color, 'lit', 'box')
}
export function backdrop(g: Rig, d: Design) {
  const {
    tile,
    trim,
    structure,
    st: { accent, name },
  } = d
  const h = d.rise + 0.746
  g.box(0, h * 0.5 - 0.48, -0.196, 37.4, h + 0.967, 0.4, iron)
  for (let row = 0; row < Math.floor(h / 0.334); row++) {
    g.box(
      0,
      row * 0.334 + 0.166,
      0.028,
      37.263,
      0.326,
      0.054,
      row < 2 ? trim : row === 7 || row === 10 ? accent : row === 8 || row === 9 ? trim : tile
    )
  }
  for (let q = -33; q <= 33; q++) g.box(q * 0.549, h * 0.5, 0.062, 0.012, h, 0.009, '#9a9ea1')
  g.box(0, h - 0.13, 0.143, 37.32, 0.313, 0.331, steel)
  for (let i = -2; i <= 2; i++) {
    const x = 7.342 * i
    if (i % 2 === 0) {
      g.box(x, 2.066, 0.116, 6.72, 1.64, 0.21, trim)
      g.box(x, 2.066, 0.259, 6.567, 1.486, 0.108, '#f9eac8')
      g.sign(x, 2.066, 0.326, 6.395, 1.303, name, trim)
    } else {
      mural(g.at(x, 2.086, 0.092), d, 5.63, 2.226)
    }
    if (structure === 'arch' || structure === 'vault') {
      arch(g.at(x, 3.584, 0.132), 7.14, h - 3.99, trim)
    }
    for (const s of sides) {
      const v = x + s * 3.54
      g.box(v, h * 0.5, 0.117, 0.156, h, 0.297, trim)
      g.box(v, 3.494, 0.221, 0.417, 0.258, 0.424, accent)
      g.box(v, 0.453, 0.209, 0.346, 0.906, 0.392, steel)
    }
  }
  g.box(0, 0.12, 0.316, 37.28, 0.24, 0.456, iron)
  if (structure === 'hall') for (const s of sides) clock(g.at(s * 6.96, 4.332, 0.182), 0.542)
}
export function colonnade(g: Rig, d: Design) {
  const {
    rise: h,
    structure,
    trim,
    st: { accent },
  } = d
  const type = structure === 'arch' || structure === 'vault'
  const stations = structure === 'hall' ? [-15, -7.5, 0, 7.5, 15] : [-17.5, -10.5, -3.5, 3.5, 10.5, 17.5]
  for (const [i, x] of stations.entries()) {
    g.shadow(x, 0.024, 0, 1.64, 1.4)
    if (type) {
      const r = structure === 'vault' ? 0.27 : 0.34
      g.pole(x, h * 0.5, 0, r, h, trim)
      for (const y of [0.1, 0.28, h - 1.15, h - 1.28]) g.pole(x, y, 0, r + 0.168, 0.126, rail)
      if (i) arch(g.at(x - 3.5, h - 1.203, 0), 7, 1.09, trim)
    } else if (structure === 'hall') {
      g.box(x, h * 0.5, 0, 0.593, h, 0.46, '#aeb9b9')
      for (let j = 0; j < 9; j++)
        g.box(x, 0.288 * j + 1, 0, 0.667, 0.263, 0.522, j === 0 || j === 8 ? accent : d.tile)
      g.box(x, h - 0.353, 0, 0.967, 0.58, 0.72, trim)
    } else {
      g.box(x, h * 0.5, 0, 0.138, h, 0.345, steel)
      for (const s of sides) {
        g.box(x, h * 0.5, s * 0.17, 0.298, h, 0.075, trim)
        g.between([x, h - 0.991, 0], [x + s * 0.81, h - 0.262, 0], 0.103, rail, 'lit', 'box')
        for (const y of [0.447, 0.571, h - 0.322, h - 0.442])
          g.box(x + s * 0.1, y, 0.221, 0.042, 0.042, 0.054, rail)
      }
    }
    for (const y of [0.129, h - 0.197]) g.box(x, y, 0, 0.503, 0.233, 0.47, iron)
    g.box(x, 1.68, 0.03, 0.39, 0.65, 0.412, trim)
    g.sign(x, 1.68, 0.247, 0.386, 0.532, 'L', coal, light)
    g.box(x, 2.067, 0.03, 0.402, 0.086, 0.433, accent, 'flat')
  }
  g.box(0, h - 0.116, 0, 37.284, 0.272, 0.41, trim)
  g.box(0, h - 0.269, 0.212, 37.273, 0.066, 0.089, accent, 'flat')
}
