import { Elevator, Trees } from 'lucide-react'
import { useMemo } from 'react'
import { type extent, clamp } from '../../src/corridor'
import { districts, nearestStop, roadPoint, type Atlas } from '../../src/district'
import type { Site, Visit } from '../../src/explore'
type Frame = ReturnType<typeof extent>
type Pin = { toX: number; toY: number; w: number; h: number }
type Props = {
  w: number
  h: number
  frame: Frame
  atlas: Atlas
  visit: Visit
  site: Site | null
  pins: Pin[]
  elevatorsOnly: boolean
  reserved: Box[]
}
type Box = { x: number; y: number; w: number; h: number }
export function overlaps(r: Box, boxes: Box[]) {
  return boxes.some(
    (a) => Math.abs(a.x - r.x) < (a.w + r.w) * 0.5 + 4 && Math.abs(a.y - r.y) < (a.h + r.h) * 0.5 + 4
  )
}

// Shapes are centered on the same coordinate system as the projected station
// pins. Reserve the control targets before placing either layer of buttons.
export function mapTools(w: number, h: number, site: Site | null, flat: boolean, nearest: boolean) {
  const compact = w <= 610
  const topLeft = flat ? 84 : site ? 262 : compact ? 124 : 153
  const tools: Box[] = [
    { x: w - 30, y: h / 2, w: compact ? 52 : 72, h: compact ? 152 : 184 },
    { x: topLeft / 2, y: 28, w: topLeft, h: compact ? 48 : 61 },
    { x: 82, y: h - 22, w: 164, h: 45 },
  ]
  if (flat) tools.push({ x: w - 110, y: h - 22, w: 220, h: 46 })
  if (site && w > 550 && districts[site.index].gates.some((g) => g.type === 'Elevator'))
    tools.push({ x: w - 86, y: 35, w: 172, h: 48 })
  if (nearest) tools.push({ x: w / 2, y: h - (compact ? 66 : 34), w: Math.min(w * 0.52, 242), h: 44 })
  return tools
}
function place({ w, h, frame, atlas, site, pins, elevatorsOnly, reserved }: Props) {
  const { x, z, scale } = frame
  const focus = nearestStop(frame)
  const cx = x * 500,
    cz = z * 500
  const cells = atlas.around(cx, cz, clamp((Math.hypot(w, h) * 370) / scale, 130, 1600))
  const occupied: Box[] = pins.map((p) => ({ x: p.toX, y: p.toY, w: p.w, h: p.h }))
  occupied.push(...reserved)
  const reserve = (r: Box) => {
    if (r.x < r.w / 2 + 5 || r.x > w - r.w / 2 - 5 || r.y < r.h / 2 + 6 || r.y > h - r.h / 2 - 6)
      return false
    if (overlaps(r, occupied)) return false
    occupied.push(r)
    return true
  }
  // Keep signs clear of the rail trace even when orbiting the map.
  const track = frame.pixels.slice(1).flatMap((b, i) => {
    const a = frame.pixels[i]
    if (
      Math.min(a.x, b.x) > w + 10 ||
      Math.min(a.y, b.y) > h + 10 ||
      Math.max(a.x, b.x) < -10 ||
      Math.max(a.y, b.y) < -10
    )
      return []
    const dx = b.x - a.x,
      dy = b.y - a.y
    return [{ x: a.x, y: a.y, dx, dy, ss: Math.max(0.001, dx * dx + dy * dy) }]
  })
  function touchesLine(p: { x: number; y: number }, angle: number, length: number) {
    for (let d = -length / 2; d <= length / 2; d += 10) {
      const u = p.x + d * Math.cos(angle),
        v = p.y + d * Math.sin(angle)
      for (const a of track) {
        const t = clamp(((u - a.x) * a.dx + (v - a.y) * a.dy) / a.ss, 0, 1)
        if ((u - a.x - t * a.dx) ** 2 + (v - a.y - t * a.dy) ** 2 < 210) return true
      }
    }
    return false
  }
  const gates = [],
    labels = []
  for (const s of [
    districts[site?.index ?? focus],
    ...districts.filter((q) => q.index !== (site?.index ?? focus)),
  ]) {
    if (scale < 280) break
    for (const g of [...s.gates].sort(
      (a, b) => Number(b.type === 'Elevator') - Number(a.type === 'Elevator')
    )) {
      if (elevatorsOnly && g.type !== 'Elevator') continue
      const p = frame.toScreen(g)
      if (!reserve({ ...p, w: 24, h: 24 })) continue
      gates.push({ ...p, g, index: s.index })
    }
  }
  const taken = new Set<string>()
  for (const park of cells.flatMap((c) => c.parks).sort((a, b) => b.size - a.size)) {
    if (
      taken.has(park.name) ||
      park.size * (scale / 500) ** 2 < 1550 ||
      park.name === 'Park' ||
      park.name.length > 31
    )
      continue
    const p = frame.toScreen({ x: park.x / 500, z: park.z / 500 })
    if (touchesLine(p, 0, park.name.length * 6.3 + 20)) continue
    if (reserve({ ...p, w: park.name.length * 6.3 + 20, h: 17 })) {
      labels.push({ ...p, angle: 0, name: park.name, park: true })
      taken.add(park.name)
    }
  }
  const candidates = cells
    .flatMap((c) => c.roads)
    .filter((v) => (v.length * scale) / 500 > 57 && v.name.length < 25)
  const score = (c: (typeof candidates)[number]) =>
    Math.hypot(c.x - cx, c.z - cz) - 3.5 * c.width - Math.min(c.length, 180) * 0.23
  candidates.sort((a, b) => score(a) - score(b))
  for (const road of candidates) {
    if (labels.length > Math.max(5, Math.min(23, (w * h) / 27500))) break
    if (taken.has(road.name) || road.name.length < 2) continue
    const { x, z, angle } = roadPoint(road, road.length * 0.5)
    const p = frame.toScreen({ x: x / 500, z: z / 500 }),
      b = frame.toScreen({ x: (x + Math.cos(angle)) / 500, z: (z + Math.sin(angle)) / 500 })
    let tilt = Math.atan2(b.y - p.y, b.x - p.x)
    if (Math.abs(tilt) > Math.PI / 2) tilt -= Math.sign(tilt) * Math.PI
    const length = 7 * road.name.length + 18
    if (length > (road.length * scale) / 500 + 21) continue
    if (touchesLine(p, tilt, length)) continue
    const a = Math.abs(Math.cos(tilt)),
      v = Math.abs(Math.sin(tilt))
    if (!reserve({ ...p, w: length * a + v * 18 + 22, h: length * v + a * 18 + 20 })) continue
    labels.push({ ...p, angle: tilt, name: road.name, park: false })
    taken.add(road.name)
  }
  return { gates, labels }
}
export function MapLabels(props: Props) {
  const { visit } = props
  const { gates, labels } = place(props)
  return (
    <>
      {labels.map((l) => (
        <span
          key={l.name}
          className={'carto-label' + (l.park ? ' green' : '')}
          style={{ left: l.x, top: l.y, transform: `translate(-50%,-50%) rotate(${l.angle}rad)` }}
        >
          {l.park && <Trees size={13} />}
          {l.name}
        </span>
      ))}
      {gates.map(({ x, y, index, g }) => {
        const lift = g.type === 'Elevator'
        const caption = `${districts[index].name} · ${g.type} near ${g.street} · ${g.number}`
        return (
          <button
            key={index + '-' + g.number}
            type="button"
            className={'door-pin' + (lift ? ' lift-pin' : '')}
            style={{ left: x, top: y }}
            title={caption}
            aria-label={caption}
            onClick={() => visit({ index, space: 'street', gate: g.number - 1 })}
          >
            {lift ? <Elevator size={15} /> : g.number}
          </button>
        )
      })}
    </>
  )
}

export function FlatStreets({
  atlas,
  frame,
  w,
  h,
}: {
  atlas: Atlas
  frame: Frame
  w: number
  h: number
}) {
  const paths = useMemo(() => {
    const cells = atlas.around(
      frame.x * 500,
      frame.z * 500,
      clamp((Math.hypot(w, h) * 480) / frame.scale, 200, 2400)
    )
    const path = (p: Int16Array) => {
      let value = ''
      for (let j = 0; j < p.length; j += 2) {
        const q = frame.toScreen({ x: p[j] / 1000, z: p[j + 1] / 1000 })
        value += (j === 0 ? 'M' : 'L') + q.x.toFixed(1) + ' ' + q.y.toFixed(1)
      }
      return value
    }
    return [
      cells
        .flatMap((c) => c.parks)
        .map((p) => path(p.points) + 'z')
        .join(''),
      frame.scale > 220
        ? cells
            .slice(0, 38)
            .flatMap((c) => c.buildings)
            .map((b) => path(b.points) + 'z')
            .join('')
        : '',
      cells
        .flatMap((c) => c.roads)
        .map((p) => path(p.points))
        .join(''),
    ]
  }, [atlas, frame, w, h])
  return (
    <svg width={w} height={h} className="street-backup" aria-hidden="true">
      <path d={paths[0]} fill="#19554b" />
      <path d={paths[1]} fill="#293d53" stroke="#3f5167" strokeWidth=".7" />
      <path d={paths[2]} strokeWidth={clamp(frame.scale * 0.009, 0.7, 9)} stroke="#4b6379" fill="none" />
    </svg>
  )
}
