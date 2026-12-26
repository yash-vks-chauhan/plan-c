import {
  aisle,
  carAt,
  entranceZ,
  positions,
  rise,
  ease,
  type LiftId,
  type StationView,
  type Ride,
} from '../../src/ride'
import {
  brass,
  coal,
  iron,
  light,
  mint,
  rail,
  red,
  rightAngle,
  sides,
  slate,
  steel,
  type Part,
  type Rig,
} from './model'

export function elevator(model: Rig, id: LiftId) {
  const { x, floor } = positions[id]
  const g = model.at(x, floor * rise, entranceZ)
  const tint = g.at(0, 0, 0, 0, true)
  const fields: Part[] = []
  const metal = '#486074'
  const H = rise + 2.441
  const cabin = g.at(0, 0, 0, 0, true)
  const halfWidth = 1.093
  for (const s of sides) {
    for (const b of sides) {
      g.box(s * halfWidth, H / 2, b * 0.954, 0.127, H, 0.139, metal, 'litMetal')
      g.box(s * halfWidth, H / 2, b * 1.017, 0.081, H, 0.024, rail, 'litMetal')
      if (b === 1) {
        fields.push(tint.box(s * (halfWidth - 0.034), H / 2, 1.049, 0.082, H, 0.047, mint, 'flat'))
        fields.push(tint.flare(s * halfWidth, H / 2, 1.071, 0.67, H * 1.593, mint))
      }
    }
    g.box(0.889 * s, H / 2, -0.616, 0.051, H, 0.048, rail, 'litMetal')
    g.box(s * 1.046, H / 2, 0, 0.042, H, 1.942, '#56accc', 'glass')
    g.box(0.994 * s, H / 2, 0, 0.043, H, 0.052, metal, 'litMetal')
    g.box(0.688 * s, H / 2, -0.897, 0.075, H, 0.082, steel)
    for (const t of [0, 1, 2, 3]) {
      const h = (t * H) / 4
      g.box(s * 1.065, h + 0.083, 0, 0.071, 0.069, 1.875, rail)
      g.between([s * 1.038, h + 0.064, -0.937], [s * 1.038, h + H / 4, 0.914], 0.058, steel)
    }
  }
  g.box(0, H / 2, -0.947, 2.027, H, 0.031, '#41687e', 'glass')
  g.box(0, rise / 2 + 1.248, 0.998, 2.027, rise - 2.494, 0.024, '#6bbed4', 'glass')
  g.box(0, H + 0.041, 0, 2.413, 0.137, 2.212, iron)
  g.box(0, H + 0.154, 0, 2.251, 0.105, 2.016, steel, 'litMetal')
  g.box(0, H + 0.221, 0, 2.087, 0.047, 1.818, '#78929c')
  for (let i = 0; i < 4; i++) g.box(0, H + 0.252, -0.554 + i * 0.377, 1.885, 0.05, 0.041, '#93aebb')
  fields.push(tint.box(0, H + 0.055, 1.114, 2.378, 0.067, 0.022, mint, 'flat'))
  fields.push(tint.box(0, H + 0.259, 0, 1.765, 0.022, 0.142, mint, 'flat'))
  cabin.box(0, -0.032, 0, 1.977, 0.085, 1.968, '#afc4ce', 'litMetal')
  cabin.box(0, 1.102, -0.864, 1.924, 2.033, 0.052, '#91aeb6', 'litMetal')
  cabin.box(0, 1.002, -0.808, 1.751, 0.043, 0.092, rail, 'litMetal')
  cabin.box(0, 2.167, 0, 1.967, 0.164, 1.758, metal, 'litMetal')
  cabin.box(0, 2.083, 0, 1.757, 0.067, 1.543, light, 'flat')
  for (const s of sides) {
    cabin.box(s * 0.948, 1.111, 0, 0.055, 2.101, 1.697, '#aad0da', 'glass')
    cabin.box(s * 0.96, 0.871, 0, 0.072, 0.056, 1.685, rail)
    cabin.box(s * 0.895, 1.11, 0.814, 0.064, 2.136, 0.079, rail)
    fields.push(tint.box(s * 1.189, 2.192, 0.034, 0.041, 0.469, 1.964, mint, 'flat'))
  }
  const blocked = tint.at(0, 0, 0)
  const controls: { piece: Rig; side: number; upper: boolean; start: number }[] = []
  for (const h of [0, rise]) {
    for (const s of sides) {
      g.box(s * 0.89, h + 1.109, 1.045, 0.377, 2.159, 0.075, '#4e6879', 'litMetal')
      g.box(s * 0.739, h + 1.114, 1.091, 0.084, 2.187, 0.039, rail)
      // Paired telescoping leaves ride on parallel tracks. The inner
      // leaf travels twice as far and both park behind the same jamb.
      for (const i of [0, 1]) {
        const start = 0.172 + i * 0.344
        const door = tint.at(s * start, h + 0.006, 0.991 - i * 0.057)
        door.box(0, 1.093, 0, 0.339, 2.148, 0.035, '#7990a6', 'litMetal')
        door.box(0, 1.342, 0.022, 0.265, 1.183, 0.012, '#264559')
        door.box(0, 1.346, 0.032, 0.211, 1.098, 0.008, '#47758b', 'litMetal')
        door.box(0, 0.264, 0.026, 0.282, 0.058, 0.011, rail)
        door.box(-s * 0.146, 1.112, 0.025, 0.017, 2.073, 0.014, '#ccd5d8')
        controls.push({ piece: door, side: s, upper: h > 0, start })
      }
    }
    g.box(-0.893, h + 1.127, 1.119, 0.143, 0.415, 0.073, coal)
    g.box(-0.893, h + 1.134, 1.164, 0.078, 0.097, 0.021, light, 'flat')
    g.box(0, h + 2.285, 1.051, 2.348, 0.412, 0.175, iron)
    g.sign(0, h + 2.293, 1.152, 1.113, 0.319, 'EL' + id, '#101d29')
    fields.push(tint.box(0, h + 2.501, 1.091, 2.38, 0.093, 0.063, mint, 'flat'))
    fields.push(tint.flare(0, h + 2.511, 1.127, 3.823, 0.668, mint))
    for (const s of sides) {
      fields.push(tint.box(s * 0.908, h + 2.305, 1.147, 0.282, 0.194, 0.027, mint, 'flat'))
      g.box(s * 0.735, h + 0.035, 1.188, 0.135, 0.051, 0.257, steel)
      blocked.box(s * 0.784, h + 0.443, 1.315, 0.079, 0.853, 0.089, brass)
      blocked.box(s * 0.784, h + 0.072, 1.315, 0.287, 0.139, 0.409, iron)
    }
    blocked.box(0, h + 0.702, 1.318, 1.797, 0.249, 0.074, '#ee9c33')
    for (let i = -3; i <= 3; i++)
      blocked.box(i * 0.24, h + 0.703, 1.361, 0.099, 0.261, 0.019, iron, 'lit', 0, 0, -0.45)
    blocked.box(0, h + 1.456, 1.175, 0.583, 0.578, 0.057, '#e53627', 'flat')
    for (const s of sides)
      blocked.box(0, h + 1.456, 1.208, 0.421, 0.091, 0.023, '#fff3d6', 'flat', 0, 0, s * 0.785)
    g.shadow(0, h + 0.024, 1.42, 3.12, 1.327)
    fields.push(tint.pool(0, h + 0.032, 1.646, 3.838, 1.707, mint))
  }
  const ring = tint.at(0, 0, 0)
  for (const h of [0, rise]) {
    ring.piece('ring', 0, h + 0.052, 0.383, 3.61, 3.61, 0.156, brass, 'flat', -rightAngle)
    ring.pool(0, h + 0.063, 0.43, 5.602, 4.292, brass)
  }
  let paint = ''
  let seen = false
  return (
    view: StationView,
    time: number,
    ride: Ride | null,
    seconds: number | null,
    focus: number | null
  ) => {
    const down = view.down.includes(id)
    const color = view.unknown ? slate : down ? red : mint
    if (paint !== color) {
      paint = color
      for (const p of fields) p.c.set(color)
    }
    blocked.visible = down
    ring.visible = focus === id
    const frame = ride && seconds != null ? carAt(id, ride, seconds) : null
    const k = (time + id * 3.13) % 15
    const up =
      down || view.unknown || seconds != null ? (frame?.up ?? 0) : ease(k, 2, 5.1) - ease(k, 9.36, 12.46)
    cabin.position.y = up * rise
    for (const { piece, side, upper, start } of controls) {
      const open = frame
        ? upper
          ? frame.top
          : frame.bottom
        : down || view.unknown || seconds != null
          ? 0
          : upper
            ? ease(k, 5.2, 5.82) - ease(k, 8.56, 9.19)
            : 1 - ease(k, 0.98, 1.75) + ease(k, 12.66, 13.33)
      piece.position.x = side * (start + (0.865 - start) * open)
    }
    if (focus === id || seen) ring.scale.x = ring.scale.z = 1 + 0.04 * Math.sin(time * 4)
    seen = focus === id
  }
}

export function wayfinding(parent: Rig) {
  const g = parent.at(0, 0, 0, 0, true)
  const lights = sides.map((s, index) => {
    const low = index === 0 ? 609 : 610,
      high = index === 0 ? 611 : 612
    const a = positions[low].x,
      b = positions[high].x
    const branch = g.at(0, 0, 0)
    const line = (start: number, end: number, y: number, from: boolean) => {
      const p = branch.at(0, y + 0.044, 0)
      const group: Part[] = []
      const len = Math.abs(end - start)
      const dir = Math.sign(end - start)
      if (from) group.push(p.box(start, 0, 2.61, 0.115, 0.026, 1.15, mint, 'flat'))
      group.push(p.box(end, 0, 2.616, 0.115, 0.026, 1.143, mint, 'flat'))
      for (let i = 0; i < 10; i++)
        group.push(
          p.box(
            start + (end - start) * (0.05 + i * 0.1),
            0,
            aisle,
            len * 0.078,
            0.023,
            0.133,
            mint,
            'flat'
          )
        )
      for (const x of [start, end])
        group.push(p.piece('disk', x, 0.001, aisle, 0.232, 0.026, 0.232, mint, 'flat'))
      group.push(p.pool(mix2(start, end), -0.003, aisle, len * 1.346, 0.647, mint))
      const dot = p.at(0, 0.02, aisle)
      dot.bean(0, 0, 0, 0.193, 0.095, 0.193, '#faffed', 'flat')
      dot.pool(0, 0, 0, 0.953, 1.056, mint)
      let last = ''
      return (ok: boolean, time: number, on: boolean) => {
        const next = ok ? mint : '#ec614e'
        if (last !== next) {
          last = next
          for (const pt of group) pt.c.set(next)
        }
        dot.visible = ok && on
        dot.position.x = start + dir * len * ((time * 0.53) % 1)
      }
    }
    const platform = line(0, a, 0, false)
    const bridge = line(a, b, rise, true)
    const sidewalk = line(b, b - s * 3.25, rise * 2, true)
    return (view: StationView, time: number, selected: Ride | null) => {
      const good = view.clear.some((p) => p.includes(low))
      branch.visible = !view.unknown && (!selected || selected.side === s)
      platform(!view.down.includes(low), time, good)
      bridge(!view.down.includes(high) && !view.down.includes(low), time, good)
      sidewalk(good, time, good)
    }
  })
  return (view: StationView, time: number, selected: Ride | null) => {
    for (const light of lights) light(view, time, selected)
  }
}
function mix2(a: number, b: number) {
  return (a + b) * 0.5
}
