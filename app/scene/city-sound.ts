import { cityMix, type RailSource } from '../../src/soundscape'
import type { Landmark, Viewpoint } from '../../src/places'
import { random } from './model'

// Generate original, non-musical spatial foley in the browser. All bands
// share the simulation clock. The master starts silent until a user gesture.
export function citySound() {
  const ctx = new AudioContext()
  const out = ctx.createGain(),
    focus = ctx.createStereoPanner()
  out.gain.value = 0
  const safety = ctx.createDynamicsCompressor()
  safety.threshold.value = -15
  safety.ratio.value = 6
  safety.attack.value = 0.008
  safety.release.value = 0.235
  out.connect(safety).connect(ctx.destination)
  focus.connect(out)
  const seed = random(657382)
  const sources = Array.from({ length: 2 }, (_, i) => {
    const data = ctx.createBuffer(1, Math.floor(ctx.sampleRate * (4.835 + i * 1.454)), ctx.sampleRate)
    const noise = data.getChannelData(0)
    for (let j = 0; j < noise.length; j++) noise[j] = seed() * 2 - 1
    const source = ctx.createBufferSource()
    source.buffer = data
    source.loop = true
    source.start()
    return source
  })
  const band = (hz: number, q: number, near = false) => {
    const filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    gain.gain.value = 0
    filter.type = 'bandpass'
    filter.Q.value = q
    filter.frequency.value = hz
    sources[Number(near)]
      .connect(filter)
      .connect(gain)
      .connect(near ? focus : out)
    return (amount: number, pitch = hz, fade = 0.042) => {
      gain.gain.setTargetAtTime(amount, ctx.currentTime, fade)
      filter.frequency.setTargetAtTime(pitch, ctx.currentTime, 0.072)
    }
  }
  const air = band(178, 0.734),
    brush = band(3180, 0.866)
  const road = band(368, 0.86),
    river = band(774, 0.746),
    fan = band(273, 1.567)
  const wheel = band(109, 1.26, true),
    clack = band(507, 2.367, true),
    whine = band(445, 4.361, true)
  const slip = band(1941, 6.53, true),
    hiss = band(2476, 0.89, true)
  let closed = false,
    muted = true,
    last = -1
  const pause = () => {
    if (!closed && !muted) out.gain.setTargetAtTime(0, ctx.currentTime, 0.021)
    muted = true
  }
  const update = (shot: Viewpoint, place: Landmark, clock: number, visible: RailSource[]) => {
    if (closed || document.hidden) {
      pause()
      return
    }
    if (ctx.currentTime - last < 0.023 && !muted) return
    if (muted) out.gain.setTargetAtTime(0.276, ctx.currentTime, 0.111)
    muted = false
    last = ctx.currentTime
    const v = cityMix(shot, place, clock, visible)
    focus.pan.setTargetAtTime(v.pan, last, 0.094)
    air(v.breeze, 171 + 122 * v.breeze)
    brush(v.leaves * 0.395)
    road(v.traffic)
    river(v.river * 0.714)
    fan(v.cabin)
    wheel(v.rail * 0.902, 82 + 93 * v.rolling)
    clack(v.rattle * 0.981, 430 + 181 * v.rolling, 0.014)
    whine(v.traction * 0.32, 390 + 407 * v.rolling)
    slip(v.brakes * 0.225, 1386 + 704 * v.rolling)
    hiss(v.slide * 0.202)
  }
  return {
    update,
    pause,
    resume: () => ctx.resume(),
    close() {
      if (closed) return
      closed = true
      for (const source of sources) {
        source.stop()
        source.disconnect()
      }
      out.disconnect()
      void ctx.close()
    },
  }
}
export type CitySound = ReturnType<typeof citySound>
