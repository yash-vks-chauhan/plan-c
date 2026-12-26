import * as T from 'three'
import {
  boardingClock,
  boardingCalls,
  exchange,
  carWidth,
  carCenter,
  doorCenters,
  carsIn,
  windowCar,
  windowDoor,
} from '../../src/railcars'
import { atTrack, islandAt, timetable, type Elevated } from '../../src/service'
import { elevated, gauge } from '../../src/rail-geometry'
import { walker } from './people'
import { Model, sides } from './model'

// Coordinates below are local to the stopped car, positive x toward its
// front. A single instance batch covers all stations on one rail segment.
export function boarding(line: Elevated) {
  const kit = new Model(1),
    group = new T.Group()
  const route = elevated[line].badge
  const doors = doorCenters(route),
    count = carsIn(route)
  const platforms = elevated[line].stops.flatMap((stop) =>
    sides.flatMap((sign) => {
      const calls = boardingCalls(line, stop, sign)
      if (!calls.length) return []
      const at = timetable[line].metres[stop],
        track = atTrack(line, at, sign * gauge(line, at))
      const landing = kit.root.at(
        track.x,
        track.y + 1.296,
        track.z,
        -track.heading + (sign < 0 ? Math.PI : 0),
        true
      )
      const side = islandAt(line, stop) ? -1 : 1
      const slots = [0, Math.floor(count * 0.32), windowCar(route), count - 1]
      const people = slots.flatMap((i, slot) => {
        const j = slot === 0 ? doors.length - 1 : slot === 1 ? 0 : slot === 2 ? windowDoor(route) : 0
        const x = carCenter(route, i) + doors[j]
        return sides.map((which) => {
          const id = stop * 83 + slot * 17 + (which + 1) * 3 + 11
          const person = walker(landing, id, x, 0, 0, 0, true, slot === 2)
          return { which, x, person, slot }
        })
      })
      return [{ at, landing, calls, people, side, last: -2, near: false }]
    })
  )
  kit.mount(group)
  return {
    group,
    update(t: number, d: number) {
      let dirty = false
      for (const p of platforms) {
        const active = Math.abs(d - p.at) < 283
        const enter = active !== p.near
        p.near = active
        p.landing.visible = active
        if (enter) dirty = true
        if (!active) continue
        const { side, age } = boardingClock(p.calls, t)
        if (!enter && age > 9.52 && side === p.last) continue
        p.last = age > 9.52 ? side : 0
        dirty = true
        for (const { which, x, person, slot } of p.people) {
          const leaving = which === side
          const q = exchange(age, slot, leaving)
          const a = person.p
          a.visible = q.active
          if (!a.visible) continue
          a.position.x = x + q.x * (q.aisle ? 1 : which)
          a.position.z = p.side * (carWidth(route) * 0.5 - 0.33 + q.z)
          const travel =
            (q.aisle
              ? Math.atan2(-2 * q.x, p.side * (-q.z || 1))
              : Math.atan2(which * q.x, p.side * q.z)) + (leaving ? 0 : Math.PI)
          const wait = p.side === 1 ? Math.PI : 0
          const turn = Math.atan2(Math.sin(travel - wait), Math.cos(travel - wait))
          a.rotation.y = wait + turn * q.pace
          person.step(leaving ? q.travel : -q.travel, q.pace)
        }
      }
      if (dirty) kit.write()
    },
    dispose() {
      kit.dispose()
      group.clear()
    },
  }
}
