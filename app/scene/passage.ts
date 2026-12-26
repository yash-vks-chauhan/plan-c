import * as T from 'three'
import { flight, treadX, treadY } from '../../src/stairs'
import { type Rig, steel, brass, iron, sides, light } from './model'
import { walker } from './people'

export type Passage = {
  x: number
  z: number
  a: number
  incoming: boolean
  outgoing: boolean
  seed: number
}

// Each opening clips the same rectangle from the detailed sidewalk,
// schematic underlay and water plane. The geometry below it has real depth.
export const slots = 6
export const stairMask = `
  uniform vec4 openings[${slots}];
  bool stairwell(vec2 p) {
    for(int i=0;i<${slots};i++){
      vec4 l=openings[i];
      vec2 q=p-l.xy;
      if(dot(q,q)>9.||dot(l.zw,l.zw)<.5)continue;
      vec2 local=abs(vec2(dot(q,l.zw),dot(q,vec2(-l.w,l.z))));
      if(local.x<2.492&&local.y<1.073)return true;
    }
    return false;
  }
`

function flightModel(g: Rig) {
  const floor = treadY(flight.steps)
  g.box(-5.96, floor / 2, 0, 0.144, -floor, 2.31, '#132331')
  g.box(-1.697, floor - 0.052, 0, 8.562, 0.105, 2.235, iron)
  g.box(-4.269, -0.197, 0, 3.567, 0.132, 2.27, iron)
  g.box(-4.418, -0.268, 0, 0.204, 0.066, 1.571, '#f8e2bf', 'flat')
  for (const s of sides) g.box(-4.258, floor / 2, s * 1.073, 3.58, -floor, 0.118, '#637377')
  g.sign(-5.864, -0.83, 0, 1.934, 0.479, 'L  Trains', iron, light, Math.PI / 2)
  for (let j = 1; j <= flight.steps; j++) {
    const x = treadX(j),
      y = treadY(j)
    g.box(x, y - 0.088, 0, flight.run + 0.004, 0.176, 2.129, j % 2 ? '#465661' : '#58636d')
    g.box(x - 0.139, y + 0.002, 0, 0.042, 0.012, 2.121, j === 1 ? brass : '#b9bdaf')
  }
  for (const s of sides) {
    const side = g.at(0, 0, s * 1.074)
    side.box(0, floor / 2, 0, 5.128, -floor + 0.132, 0.096, '#a8ac9f')
    for (let i = 0; i < 7; i++)
      side.box(0, -0.114 - 0.284 * i, -s * 0.052, 5.07, 0.023, 0.019, i === 0 ? '#23614d' : '#596a71')
    for (let i = 0; i < 12; i++) side.box(i * 0.436 - 2.439, -1, -s * 0.052, 0.011, 2, 0.019, '#5b6766')
    side.between([-2.4, floor + 0.89, -s * 0.16], [2.435, 0.92, -s * 0.16], 0.058, steel)
    for (let i = 0; i < 4; i++) {
      const x = 2.38 - i * 1.557
      side.pole(x, 0.477 - i * 0.749, -s * 0.16, 0.045, 0.857, steel)
    }
    side.box(-1.618, -0.314, -s * 0.08, 1.363, 0.109, 0.111, light, 'flat')
    side.flare(-1.618, -0.435, -s * 0.16, 1.89, 0.917, '#ffc260', s < 0 ? 0 : Math.PI)
  }
}

// Incoming and outgoing riders use opposite sides. Their first step
// is tied to each entrance appearing, independent of the live feed.
export function underground(root: Rig, openings: T.Vector4[], locations: Passage[]) {
  const pool = openings.map((_, i) => {
    const group = root.at(0, 0, 0, 0, true)
    flightModel(group)
    const up = walker(group, 5 + i * 3, 0, 0, 0, 0, true, i < 2)
    const down = walker(group, 2 + i * 4, 0, 0, 0, 0, true, i < 2)
    return { group, up, down, place: undefined as Passage | undefined, since: 0 }
  })
  let x = Infinity,
    z = Infinity
  return (cx: number, cz: number, clock: number) => {
    if (Math.hypot(cx - x, cz - z) > 6) {
      x = cx
      z = cz
      const d = (p: Passage) => (p.x - x) ** 2 + (p.z - z) ** 2
      const near = locations
        .filter((p) => d(p) < 61 * 61)
        .sort((a, b) => d(a) - d(b))
        .slice(0, slots)
      // Preserve actor identity and phase when the nearest entrance changes.
      const free = near.filter((p) => !pool.some((v) => v.place === p))
      for (const [i, v] of pool.entries()) {
        if (v.place && near.includes(v.place)) continue
        const p = free.shift()
        v.place = p
        v.since = clock
        v.group.visible = !!p
        if (p) {
          v.group.position.set(p.x, 0.149, p.z)
          v.group.rotation.y = -p.a
          openings[i].set(p.x, p.z, Math.cos(p.a), Math.sin(p.a))
        } else openings[i].set(0, 0, 0, 0)
      }
    }
    for (const v of pool) {
      const p = v.place
      if (!p) continue
      const elapsed = Math.max(0, clock - v.since)
      const arriving = Math.max(-4.27, 9.53 + (p.seed % 6) - elapsed * 2.134)
      const leaving = Math.min(23.6, -4.28 + Math.max(0, elapsed - 0.71 - (p.seed % 5) * 0.57) * 2.229)
      v.up.p.visible = p.outgoing
      v.down.p.visible = p.incoming && leaving < 23.6
      if (v.up.p.visible) {
        v.up.stairs(arriving, -1, 0.463)
        v.up.p.rotation.y -= 0.815 * Math.min(1, Math.max(0, -arriving - 3.27))
      }
      if (v.down.p.visible) v.down.stairs(leaving, 1, -0.463)
    }
  }
}
