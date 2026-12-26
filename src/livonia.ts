import { clamp } from './corridor'
import { assetLink } from './sources'

// An isolated, hypothetical path test. It never mutates the live outage
// list or the 14 St maintenance solver. MTA's access study and inventory
// disagree about directions, so we name the two landings by geometry.
export const livoniaEvidence = [
  {
    href: 'https://future.mta.info/documents/Improve_Accessibility_ADA_CaseStudy.pdf#page=2',
    label: 'MTA case study',
  },
  { href: assetLink('EL771'), label: 'EL771 record' },
  { href: assetLink('EL772'), label: 'EL772 record' },
]
export const trialOptions = ['Open', 'EL771', 'EL772'] as const
export type Trial = (typeof trialOptions)[number]
export function accessTest(closed: Trial) {
  const street = closed !== 'EL771',
    other = street && closed !== 'EL772'
  const outcome = !street
    ? 'No step-free entry from the street. Both platforms lose this path.'
    : !other
      ? 'The first platform is reachable. The path stops at the far lift.'
      : 'Both platforms are reachable in this model. Try closing one lift.'
  return { street, other, outcome }
}

export const linkDeck = { x: 11.78, z: 6.518, platform: 1.247, walk: 6.728, street: -9.663 }
const ease = (v: number) => {
  const t = clamp(v, 0, 1)
  return t * t * (3 - 2 * t)
}
// Lift positions use the local rail level as datum. The second car can
// move only when its passenger can cross the passageway from the first.
export function liftRide(clock: number, closed: Trial) {
  const status = accessTest(closed)
  const { street, platform, walk } = linkDeck
  const t = ((clock % 22) + 22) % 22
  const first = ease((t - 0.32) / 6.17) * (1 - ease((t - 15.11) / 6.66))
  const second = ease((t - 11.69) / 3.25) * (1 - ease((t - 16.27) / 3.76))
  return {
    a: street + (walk - street) * (status.street ? first : 0),
    b: walk + (platform - walk) * (status.other ? second : 0),
    crossing: status.street && t >= 6.49 && t <= 11.69 ? ease((t - 6.49) / 5.2) : null,
  }
}
