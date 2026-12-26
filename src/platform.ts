import type { District } from './district'
import { trainMotion } from './train'
import { clamp } from './corridor'

export type CameraMode = 'wide' | 'platform' | 'trackside'
export type CameraOffset = { yaw: number; pitch: number; zoom: number }
export const centered: CameraOffset = { yaw: 0, pitch: 0, zoom: 1 }
type Profile = {
  structure: 'hall' | 'arch' | 'steel' | 'vault' | 'roof' | 'fan' | 'shed' | 'field'
  art: 'skyline' | 'steps' | 'weave' | 'clock' | 'wave' | 'leaves' | 'stars' | 'diamonds'
  tile: string
  trim: string
  width: number
  crowd: number
  rise: number
}
// These are original, station-specific design choices. The API for
// factual station properties lives in district.ts, separate from the art.
const profiles: Record<string, Profile> = {
  L01: {
    structure: 'hall',
    art: 'skyline',
    tile: '#cee5ee',
    trim: '#254f81',
    width: 6.5,
    crowd: 26,
    rise: 5.23,
  },
  L02: {
    structure: 'steel',
    art: 'steps',
    tile: '#b1d6c7',
    trim: '#2c7669',
    width: 5.6,
    crowd: 29,
    rise: 4.85,
  },
  L03: {
    structure: 'arch',
    art: 'clock',
    tile: '#efe2c1',
    trim: '#20624f',
    width: 6.4,
    crowd: 42,
    rise: 5.66,
  },
  L05: {
    structure: 'steel',
    art: 'diamonds',
    tile: '#ebd1a4',
    trim: '#8d3929',
    width: 4.4,
    crowd: 14,
    rise: 4.1,
  },
  L06: {
    structure: 'vault',
    art: 'wave',
    tile: '#dce5ec',
    trim: '#345987',
    width: 5.5,
    crowd: 17,
    rise: 4.6,
  },
  L08: {
    structure: 'vault',
    art: 'weave',
    tile: '#f1dcad',
    trim: '#a84821',
    width: 5.83,
    crowd: 29,
    rise: 4.84,
  },
  L10: {
    structure: 'hall',
    art: 'leaves',
    tile: '#e2efc9',
    trim: '#225f47',
    width: 5.74,
    crowd: 26,
    rise: 5.33,
  },
  L11: {
    structure: 'arch',
    art: 'stars',
    tile: '#f0d8d3',
    trim: '#983f63',
    width: 4.55,
    crowd: 13,
    rise: 4.66,
  },
  L12: {
    structure: 'steel',
    art: 'skyline',
    tile: '#e1d9ea',
    trim: '#603d7a',
    width: 5.26,
    crowd: 18,
    rise: 4.92,
  },
  L13: {
    structure: 'vault',
    art: 'steps',
    tile: '#f0e4c5',
    trim: '#936229',
    width: 4.065,
    crowd: 14,
    rise: 4.32,
  },
  L14: {
    structure: 'steel',
    art: 'weave',
    tile: '#adccd1',
    trim: '#216176',
    width: 5.61,
    crowd: 12,
    rise: 5.24,
  },
  L15: {
    structure: 'arch',
    art: 'wave',
    tile: '#e5c3b4',
    trim: '#99333d',
    width: 4.87,
    crowd: 17,
    rise: 5.11,
  },
  L16: {
    structure: 'hall',
    art: 'diamonds',
    tile: '#dccedd',
    trim: '#78364f',
    width: 5.01,
    crowd: 19,
    rise: 4.74,
  },
  L17: {
    structure: 'hall',
    art: 'stars',
    tile: '#f3d5ad',
    trim: '#913e1c',
    width: 6.28,
    crowd: 23,
    rise: 5.22,
  },
  L19: {
    structure: 'vault',
    art: 'stars',
    tile: '#cef1ef',
    trim: '#326a87',
    width: 4.62,
    crowd: 12,
    rise: 4.43,
  },
  L20: {
    structure: 'arch',
    art: 'leaves',
    tile: '#d9e3bc',
    trim: '#3d673a',
    width: 4.82,
    crowd: 11,
    rise: 4.74,
  },
  L21: {
    structure: 'steel',
    art: 'steps',
    tile: '#e5dec3',
    trim: '#8c5c2e',
    width: 4.56,
    crowd: 10,
    rise: 4.45,
  },
  L22: {
    structure: 'roof',
    art: 'skyline',
    tile: '#b6cdda',
    trim: '#964536',
    width: 4.85,
    crowd: 26,
    rise: 4.53,
  },
  L24: {
    structure: 'shed',
    art: 'weave',
    tile: '#cbdbe4',
    trim: '#2c5774',
    width: 6.57,
    crowd: 12,
    rise: 4.58,
  },
  L25: {
    structure: 'fan',
    art: 'steps',
    tile: '#e7d9b7',
    trim: '#865035',
    width: 4.25,
    crowd: 9,
    rise: 3.91,
  },
  L26: {
    structure: 'shed',
    art: 'diamonds',
    tile: '#aecfca',
    trim: '#1b654d',
    width: 5.06,
    crowd: 13,
    rise: 4.71,
  },
  L27: {
    structure: 'roof',
    art: 'stars',
    tile: '#d4cbe9',
    trim: '#63397a',
    width: 4.14,
    crowd: 11,
    rise: 4.17,
  },
  L28: {
    structure: 'field',
    art: 'leaves',
    tile: '#adc5b1',
    trim: '#326340',
    width: 5.49,
    crowd: 9,
    rise: 3.8,
  },
  L29: {
    structure: 'fan',
    art: 'wave',
    tile: '#9cc9d6',
    trim: '#19547b',
    width: 6.87,
    crowd: 22,
    rise: 4.37,
  },
}
export function platformDesign(st: District) {
  const p = profiles[st.id]
  const island = st.platform === 'Island',
    paired = st.platform === 'Side platforms'
  const outdoor = st.type !== 'Subway',
    raised = st.type === 'Elevated'
  const end = st.index === 0 || st.index === 23
  return { ...p, island, paired, outdoor, raised, end, st }
}
export type Design = ReturnType<typeof platformDesign>
export const cycleSeconds = 20
export const stationIn = 5.65
export const loopTime = (t: number) => ((t % cycleSeconds) + cycleSeconds) % cycleSeconds
export function platformMotion(st: District, seconds: number, west = st.index !== 23) {
  const t = loopTime(seconds)
  const motion = trainMotion(0, null, { at: stationIn * 1000, west }, t * 1000)
  if (!motion) return null
  const terminal = st.index === 0 || st.index === 23
  const reverse = terminal && motion.k > 6.4
  return { ...motion, x: reverse ? -motion.x : motion.x }
}
export function phase(t: number) {
  const k = loopTime(t) - stationIn
  return k < 0
    ? 'Arriving'
    : k < 0.93
      ? 'Opening doors'
      : k < 5.2
        ? 'At platform'
        : k < 6.4
          ? 'Closing doors'
          : k < 11.25
            ? 'Departing'
            : 'Between trains'
}
export type Lens = { x: number; y: number; z: number; span: number; yaw: number; pitch: number }
export function lens(design: Design, mode: CameraMode, aspect: number, shift: CameraOffset): Lens {
  const compact = aspect < 1
  const { raised, outdoor, paired, island, st } = design
  const wide = mode === 'wide'
  const close = mode === 'platform'
  const span = wide ? (raised ? 18.4 : outdoor ? 15.1 : paired ? 13.2 : 11.78) : close ? 7.12 : 6.84
  const widthMeters = wide
    ? compact
      ? 23
      : 36.6
    : close
      ? compact
        ? 10.45
        : 13.85
      : compact
        ? 7.7
        : 10.14
  const base = wide ? (st.index % 3 === 0 ? -0.32 : 0.38) : close ? -0.16 : 1.414
  const pitch = wide ? (raised ? 0.364 : island ? 0.407 : 0.415) : close ? 0.29 : 0.092
  return {
    x: wide ? 0 : close ? -0.5 : 1.6,
    y: wide ? (raised ? -0.44 : 1.42) : 1.52,
    z: wide ? (paired ? -4.1 : -0.48) : close ? -0.339 : -1.56,
    span: Math.max(span, widthMeters / aspect) / shift.zoom,
    yaw: clamp(base + shift.yaw, -1.52, 1.52),
    pitch: clamp(pitch + shift.pitch, 0.053, 1.39),
  }
}
