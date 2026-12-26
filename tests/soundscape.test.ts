import { describe, expect, it } from 'vitest'
import { chapters, windowShot } from '../src/director'
import { cityMix } from '../src/soundscape'
import type { Viewpoint } from '../src/places'

const livonia = chapters.find((p) => p.id === 'livonia')!
const view: Viewpoint = { eye: { x: 0, y: 2, z: 0 }, target: { x: 0, y: 2, z: -12 }, fov: 56 }

describe('Train and city sound', () => {
  it('shares the boarding, door and departure clock with the interior camera', () => {
    const ride = (t: number) => {
      const shot = windowShot(livonia, t, 16 / 9)!
      const train = shot.aboard!.train
      return cityMix(shot, livonia.id, t, [{ train, cars: [shot.eye] }])
    }
    expect(ride(4).slide).toBeGreaterThan(0.9)
    expect(ride(7).slide).toBe(0)
    expect(ride(7).rolling).toBe(0)
    expect(ride(15).slide).toBeGreaterThan(0)
    expect(ride(23).rolling).toBeGreaterThan(0)
    expect(ride(23).slide).toBe(0)
    expect(ride(23).cabin).toBeGreaterThan(ride(7).cabin)
    expect(ride(23).pan).toBe(0)
  })

  it('pans toward the nearest rendered car, attenuating and then dropping distant traffic', () => {
    const train = windowShot(livonia, 23, 16 / 9)!.aboard!.train
    const at = (...xs: number[]) =>
      cityMix(view, livonia.id, 23, [{ train, cars: xs.map((x) => ({ x, y: 0, z: -5 })) }])
    expect(at(-12, 6).pan).toBeGreaterThan(0)
    expect(at(-6, 12).pan).toBeLessThan(0)
    expect(at(6).rail).toBeGreaterThan(at(75).rail)
    expect(at(300).rail).toBe(0)
    expect(at().rail).toBe(0)
  })

  it('has quiet intervals between gusts and keeps the harbor out of the park', () => {
    const park = (t: number) => cityMix(view, 'union-square', t, [])
    const leaves = Array.from({ length: 180 }, (_, i) => park(i / 3).leaves)
    expect(Math.max(...leaves)).toBeGreaterThan(10 * Math.min(...leaves))
    expect(park(6)).toEqual(park(6))
    expect(park(6).river).toBe(0)
    const harbor = cityMix(view, 'liberty', 6, [])
    expect(harbor.leaves).toBe(0)
    expect(harbor.river).toBeGreaterThan(0)
  })
})
