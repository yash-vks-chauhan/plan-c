import type { Frame } from './render'
import { trainMotion } from '../../src/train'
import { sampleRide, unit } from '../../src/ride'

// Opt-in procedural foley. A few filtered noise bands follow the same
// playhead as the geometry. No samples, recordings or microphone access.
export function createRoom() {
  const context = new AudioContext()
  const out = context.createGain()
  out.gain.value = 0
  out.connect(context.destination)
  const data = context.createBuffer(1, Math.floor(context.sampleRate * 3.18), context.sampleRate)
  const noise = data.getChannelData(0)
  for (let j = 0; j < noise.length; j++) noise[j] = Math.random() * 2 - 1
  const source = context.createBufferSource()
  source.buffer = data
  source.loop = true
  function band(hz: number, q: number) {
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = q
    filter.frequency.value = hz
    const amount = context.createGain()
    amount.gain.value = 0
    source.connect(filter)
    filter.connect(amount)
    amount.connect(out)
    return (v: number, pitch = hz) => {
      amount.gain.setTargetAtTime(v, context.currentTime, 0.042)
      filter.frequency.setTargetAtTime(pitch, context.currentTime, 0.054)
    }
  }
  const street = band(315, 0.72),
    traction = band(91, 1.6),
    iron = band(640, 3.02),
    doors = band(2400, 0.83),
    motor = band(159, 4.62),
    air = band(88, 0.67)
  source.start()
  let muted = true,
    disposed = false
  const pause = () => {
    if (!muted && !disposed) out.gain.setTargetAtTime(0, context.currentTime, 0.029)
    muted = true
  }
  function update(f: Frame, clock: number, now: number) {
    if (disposed || document.hidden) {
      pause()
      return
    }
    if (muted) {
      out.gain.setTargetAtTime(0.24, context.currentTime, 0.151)
      muted = false
    }
    const t = f.seconds ?? clock
    const train = trainMotion(clock, f.seconds, f.eta, now)
    const k = train?.k ?? -20
    const distance = unit(1 - Math.abs(train?.x ?? 40) / 36)
    const wagons = unit(Math.abs(k < 0 ? k : Math.max(0, k - 6.4)) * 0.25)
    const ride = f.travel && f.seconds != null ? sampleRide(f.travel, t) : null
    const floor =
      ride?.floor ??
      (f.level === 'platform' ? 0 : f.level === 'concourse' ? 1 : f.level === 'street' ? 2 : 1)
    const depth = 1 - floor * 0.39
    const lift = ride ? Math.abs(Math.sin(Math.PI * ride.floor)) : 0
    const hiss = (a: number, b: number) => unit(Math.min(8 * (t - a), 6 * (b - t)))
    const panel = ride
      ? Math.max(
          hiss(3.68, 4.34) * Number(f.travel?.barrier !== f.travel?.lifts[0]),
          hiss(5.55, 6) * Number(!!ride.cabin),
          hiss(8.22, 8.75),
          hiss(12.02, 12.72) * Number(!f.travel?.barrier),
          hiss(13.96, 14.42),
          hiss(16.81, 17.35),
          hiss(18.6, 19.16)
        )
      : 0
    const slide = train?.opened ?? 0
    const clatter = 0.86 + 0.13 * Math.sin(t * wagons * 19)
    street(0.029 + floor * 0.02 * (1 + Math.sin(t * 0.397) * 0.56))
    traction(depth * (0.085 + distance * (0.12 + 1.27 * wagons) * clatter), 73 + 156 * wagons)
    iron(depth * distance * wagons * 0.193, 503 + 657 * wagons)
    doors(0.113 * panel + depth * distance * 0.166 * 4 * slide * (1 - slide))
    motor(0.48 * lift, 148 + lift * 43)
    air(0.14 + depth * 0.079)
  }
  return {
    resume: () => context.resume(),
    update,
    pause,
    close: () => {
      if (disposed) return
      disposed = true
      source.stop()
      source.disconnect()
      out.disconnect()
      void context.close()
    },
  }
}
export type Room = ReturnType<typeof createRoom>
