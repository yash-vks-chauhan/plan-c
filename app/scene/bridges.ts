import { decks, railOffset, railwaySpans, type Deck } from '../../src/crossings'
import { bb, mb, wb, qb, spanCenter, spanAngle, gantry } from '../../src/places'
import { type Rig, sides, light, rail, iron, brass, steel, coal } from './model'

function bridgePier(g: Rig, h: number, w: number, stone: boolean) {
  const brick = stone ? '#bba084' : '#607483'
  const side = stone ? '#745c4c' : '#425466'
  const cap = stone ? '#dec5a1' : '#89a4b2'
  g.box(0, h * 0.22, 0, 17, h * 0.46, w + 7.8, brick)
  for (const y of [0.7, 3.9, h * 0.426]) g.box(0, y, 0, 19.8, 1.78, w + 10.1, side)
  for (const k of [-1, 0, 1]) {
    const z = k * w * 0.467
    if (!stone && !k) continue
    g.box(0, h * 0.715, z, stone ? 11.7 : 7.79, h * 0.633, stone ? 5.93 : 4.56, brick)
    for (const s of sides) {
      g.box(5.56 * s, h * 0.787, z, 1.27, h * 0.467, 4.841, cap)
      if (!stone)
        for (let i = 0; i < 6; i++) {
          const y = h * (0.489 + i * 0.082)
          g.between([5.6 * s, y, z], [4 * s, y + h * 0.078, z], 1.08, side, 'lit', 'box')
          g.box(0, y + 1, z, 12, 0.67, 5, side)
        }
      if (stone)
        for (let i = 0; i < 11; i++) {
          const y = h * (0.466 + i * 0.052)
          g.box(6.251 * s, y, z, 0.173, 0.194, 5.134, side)
        }
    }
    g.box(0, h + 1.98, z, 13.51, 3.13, 7.556, cap)
    g.box(0, h + 3.91, z, 12.13, 0.867, 6.587, side)
    g.pole(0, h + 5.02, z, 0.924, 2.664, steel)
    g.bean(0, h + 6.46, z, 1.145, 0.9, 1.145, '#ff684a', 'flat')
    g.flare(0, h + 6.48, z, 9.14, 8.93, '#ff6a44')
  }
  if (stone) {
    for (const s of sides) {
      const mid = w * 0.2335 * s
      // Gothic, pointed openings. The lintel is filled above the arch
      // so the towers remain legible in profile and in silhouette.
      for (const q of sides) {
        const half = w * 0.2335 - 2.751
        const arc = (v: number) => [0, h * (0.703 + 0.175 * Math.sqrt(v)), mid + (1 - v) * half * q]
        for (let i = 0; i < 10; i++) {
          const a = arc(i / 10),
            b = arc((i + 1) / 10),
            c = arc((i + 0.5) / 10)
          const top = h * 0.969
          g.box(0, (c[1] + top) / 2, c[2], 11.832, top - c[1] + 0.04, half * 0.105, brick)
          for (const k of sides)
            g.between([k * 6, a[1], a[2]], [k * 6, b[1], b[2]], 1.043, cap, 'lit', 'box')
        }
      }
    }
    g.box(0, h * 0.969, 0, 12.68, h * 0.068, w + 4.178, brick)
    g.box(0, h * 0.966, 0, 13.053, 0.684, w + 4.253, cap)
    g.box(0, h * 0.914, 0, 12.387, 0.862, w + 4.638, side)
    g.pole(0, h + 7.35, 0, 0.41, 13.794, steel)
    for (let i = 0; i < 7; i++)
      g.box(2.2, h + 13.9 - i * 0.291, 0, 4.4, 0.31, 0.061, i % 2 === 0 ? '#bf4541' : light)
    g.box(0.915, h + 13.54, 0.05, 1.843, 1.116, 0.148, '#29446c')
  } else {
    for (let j = 0; j < 3; j++) {
      const y = h * (0.628 + 0.122 * j)
      g.box(0, y, 0, 7.984, h * 0.026, w, side)
      for (const s of sides)
        g.between([0, y, -w * 0.456 * s], [0, y + h * 0.122, w * 0.456 * s], 1.42, brick, 'lit', 'box')
    }
    g.box(0, h, 0, 9.17, 3.33, w + 4.849, brick)
  }
}
function crossing(root: Rig, deck: Deck) {
  const { p: points, height: h, road, width: w, center: m, angle: a, span, half } = deck
  const g = root.at(m.x, 0, m.z, -a)
  const side = half - span * 0.5
  const length = 2 * half
  const color = points === wb ? '#ab5c57' : points === bb ? '#cbad8c' : '#728ea8'
  const stone = points === bb
  g.box(0, road - 1.074, 0, length, 2.125, w, '#424d5b')
  if (points !== wb)
    g.box(0, road + 0.963, 0, length, 0.773, stone ? 5.14 : 1.22, stone ? '#9f7153' : '#24354b')
  if (!stone) {
    const tracks = points === wb ? [0] : [railwaySpans.north.lateral, railwaySpans.south.lateral]
    for (const z of tracks) {
      g.box(0, road + 0.065, z, length, 0.133, 7.693, '#263541')
      for (const s of sides) {
        g.box(0, road + 0.409, z + s * 3.82, length, 0.866, 0.263, iron)
        for (const q of sides)
          g.box(0, road + 0.213, z + s * railOffset + q * 0.716, length, 0.128, 0.147, rail)
      }
      const count = Math.ceil(length / 1.423)
      for (let i = 0; i < count; i++) {
        g.box(((i + 0.5) / count - 0.5) * length, road + 0.16, z, 0.269, 0.091, 7.316, '#524237')
      }
    }
  }
  for (const s of sides) {
    const tower = g.at(s * span * 0.5, 0, 0)
    bridgePier(tower, h, w, stone)
    // Dashed lane stripes and shoulders stay on the motor lanes.
    for (let i = 0; i < deck.lanes.length - 1; i++) {
      const lane = (deck.lanes[i] + deck.lanes[i + 1]) * 0.5 * s
      const n = Math.floor(length / 10.11)
      for (let j = 0; j < n; j++)
        g.box(((j + 0.5) / n - 0.5) * length, road + 0.034, lane, 3.98, 0.053, 0.141, '#d8dbd1')
    }
    g.box(0, road + 0.045, s * (deck.lanes.at(-1)! + 1.541), length, 0.036, 0.137, '#dfdaad')
    g.box(0, road + 0.046, s * (deck.lanes[0] - 1.427), length, 0.038, 0.144, '#f2b143')
    for (const k of sides) {
      g.box(0, road - 0.154, s * w * 0.5, length, 0.619, 1.374, color)
      g.box(0, road - 4.587, s * w * 0.397, length, 0.762, 0.758, iron)
      if (k === -1) continue
      for (let j = 0; j < 84; j++) {
        const start = (j / 84 - 0.5) * length,
          end = ((j + 1) / 84 - 0.5) * length,
          z = s * w * 0.397
        g.between([start, road - 0.713, z], [end, road - 4.77, z], 0.38, steel, 'lit', 'box')
        g.between([start, road - 4.77, z], [end, road - 0.713, z], 0.367, steel, 'lit', 'box')
      }
    }
    // Parallel main suspension cables and rows of vertical hangers.
    for (const outer of [true, false]) {
      const z = (outer ? 0.463 : points === wb ? 0.129 : points === mb ? 0.174 : 0.081) * w * s
      for (let i = -1; i <= 1; i++) {
        const parts = i === 0 ? 62 : 26
        const sample = (k: number) => {
          const v = k / parts
          const x = i === 0 ? (v - 0.5) * span : i * (span * 0.5 + side * v)
          const y =
            i === 0
              ? h - 4 * v * (1 - v) * (h - road - 7.781)
              : road + 2.82 + (h - road - 2.82) * (1 - v) ** 1.48
          return [x, y, z]
        }
        for (let j = 0; j < parts; j++) {
          const p = sample(j),
            q = sample(j + 1)
          g.between(p, q, 0.836, color, 'lit', 'box')
          g.between([p[0], road + 0.46, z], p, 0.193, color, 'lit', 'box')
          if (outer && j % 2 === 0) {
            g.bean(p[0], p[1], p[2], 1.14, 1.08, 1.09, light, 'flat')
            g.flare(p[0], p[1], p[2], 4.8, 4.8, '#ec9945', Math.PI * 0.5)
          }
        }
      }
    }
    if (stone)
      for (const k of sides)
        for (const z of [-1, 1]) {
          for (let j = 0; j < 14; j++) {
            g.between(
              [s * span * 0.5, h * 0.982, z * w * 0.48],
              [s * span * 0.5 + (15 + j * 7.42) * k, road + 0.817, z * w * 0.48],
              0.253,
              '#a48a6a',
              'lit',
              'box'
            )
          }
        }
    for (let j = 1; j <= 4; j++) {
      const x = (span * 0.5 + side * 0.227 * j) * s
      g.box(x, road * 0.48, 0, 6.886, road * 0.98, w * 0.843, stone ? '#978578' : '#536372')
      g.box(x, road - 4.194, 0, 9.16, 4.23, w * 0.91, '#5b5b61')
    }
    for (let i = 0; i < 42; i++) {
      const x = (i / 42 - 0.5) * length
      g.pole(x, road + 3.31, s * w * (points === mb ? 0.49 : 0.418), 0.266, 6.92, iron)
      g.box(x, road + 6.917, s * w * (points === mb ? 0.49 : 0.418), 0.91, 0.41, 1.362, light, 'flat')
      g.pool(x, road + 0.122, s * w * 0.343, 16.4, 9.375, '#ae6438')
      g.flare(x, road + 6.91, s * w * (points === mb ? 0.49 : 0.418), 4.22, 4.22, '#e99949')
    }
  }
}
function queensboro(g: Rig) {
  const mid = spanCenter(qb)
  const deck = g.at(mid.x, 0, mid.z, -spanAngle(qb))
  const length = Math.hypot(qb.b.x - qb.a.x, qb.b.z - qb.a.z)
  for (const y of [34, 44]) deck.box(0, y, 0, length, 2.89, 25, '#697278')
  for (const k of sides) {
    for (const u of [0.073, 0.38]) {
      const x = k * length * u
      deck.box(x, 16.9, 0, 16.531, 35.71, 33.26, '#94857b')
      for (const s of sides) {
        deck.box(x, 67.46, s * 11.537, 5.361, 68, 4.391, '#827859')
        for (const q of sides) {
          const path = (i: number) => [
            x + i * length * 0.0122 * q,
            53 + 47 * (1 - i / 11) ** 2,
            s * 11.53,
          ]
          for (let i = 0; i < 11; i++) {
            const a = path(i),
              b = path(i + 1)
            deck.between(a, b, 1.91, '#957b56', 'lit', 'box')
            deck.between(a, [b[0], 44, b[2]], 1.03, '#94774a', 'lit', 'box')
            deck.between([a[0], 44, a[2]], b, 1.19, '#776e58', 'lit', 'box')
          }
        }
      }
    }
  }
}
export function bridges(root: Rig) {
  crossing(root, decks.brooklyn)
  crossing(root, decks.manhattan)
  crossing(root, decks.williamsburg)
  queensboro(root)
}
export function waterfront(root: Rig) {
  const g = root.at(gantry.x, 0, gantry.z, 0.226)
  const rust = '#874b37'
  g.box(5, 0.23, 0, 24, 0.73, 105, '#70564b')
  for (const k of sides) {
    const pier = g.at(-21, 0.643, k * 17.356)
    pier.box(0, -0.319, 0, 64, 0.673, 14.221, '#8f7663')
    for (let j = -15; j <= 15; j++) {
      pier.box(j * 2, 0.052, 0, 1.953, 0.129, 14.085, '#b69c76')
      for (const s of sides) pier.pole(j * 2, -1.431, s * 6.825, 0.679, 3.28, iron)
    }
    for (const s of sides) {
      const frame = pier.at(-4.41, 0, s * 5.935)
      for (const u of sides) {
        frame.box(7.93 * u, 11.07, 0, 1.16, 22.144, 1.229, rust)
        frame.box(7.93 * u, 0.885, 0, 2.68, 1.77, 2.923, steel)
        for (let j = 0; j < 3; j++)
          frame.between(
            [7.93 * u, 6.25 * j, 0],
            [-7.93 * u, 6.25 * (j + 1), 0],
            0.467,
            rust,
            'lit',
            'box'
          )
      }
      for (const y of [6.25, 12.5, 18.75, 21.4]) frame.box(0, y, 0, 18.575, 0.682, 1.26, rust)
      frame.box(-0.54, 22.41, 0, 21.13, 1.245, 2.478, iron)
      for (const y of [1.03, 1.486]) frame.box(0, y, s, 63.177, 0.091, 0.117, rail)
    }
    for (const u of sides) {
      pier.box(-4.41 + 7.93 * u, 20.969, 0, 1.689, 2.373, 14.232, rust)
      pier.box(-4.41 + 7.93 * u, 18.82, 0, 1.294, 0.58, 13.371, rust)
      pier.pole(-4.41 + 7.93 * u, 19.633, 0, 0.581, 12.784, iron, 'lit', Math.PI / 2)
      pier.box(-4.41 + 7.93 * u, 20.1, 0, 1.846, 0.274, 12.61, light, 'flat')
    }
    pier.box(-12.63, 16.55, 0, 0.692, 4.19, 13.22, coal)
    pier.sign(-13.021, 16.551, 0, 12.97, 3.84, 'LONG ISLAND', coal, light, -Math.PI / 2)
    pier.sign(-12.261, 16.551, 0, 12.97, 3.84, 'LONG ISLAND', coal, light, Math.PI / 2)
  }
}
