import { Quaternion, Vector3 } from 'three'
import { brass, coal, full, iron, light, rail, rightAngle, sides, type Rig } from './model'
import type { RidePoint } from '../../src/ride'
import { climb } from '../../src/stairs'

const skin = ['#945739', '#e6a47c', '#b56c4b', '#e7af8c', '#70412f', '#d48a5b']
const coats = [
  '#d58947',
  '#b83947',
  '#2c546c',
  '#608799',
  '#697e55',
  '#6471a4',
  '#7e513e',
  '#5eb19c',
  '#d9bf88',
]
const hair = ['#251b22', '#713e28', '#120f18', '#50291c', '#201722']
function head(p: Rig, y: number, n: number, hat = false, detailed = false) {
  const tone = skin[n % skin.length],
    cap = hair[n % hair.length]
  p.pole(0, y - 0.14, 0, 0.134, 0.184, tone)
  p.bean(0, y, 0.01, 0.233, 0.288, 0.252, tone)
  p.bean(0, y + 0.054, -0.031, 0.257, 0.234, 0.244, cap)
  p.bean(0, y - 0.015, 0.126, 0.04, 0.052, 0.033, tone)
  for (const s of sides) {
    p.bean(s * 0.112, y - 0.005, -0.012, 0.04, 0.068, 0.04, tone)
    p.bean(s * 0.046, y + 0.003, 0.123, 0.012, 0.017, 0.011, '#301f25')
  }
  if (detailed) {
    const frame = '#252934'
    p.bean(0, y - 0.058, 0.117, 0.065, 0.009, 0.012, '#884636')
    p.bean(0, y - 0.061, 0.116, 0.043, 0.007, 0.011, '#d39072')
    for (const s of sides) {
      p.bean(s * 0.047, y + 0.029, 0.121, 0.048, 0.011, 0.009, cap, 'lit', 0, -s * 0.39, -s * 0.046)
      p.bean(s * 0.047, y + 0.004, 0.131, 0.006, 0.006, 0.006, '#b1bfbb')
      p.bean(s * 0.126, y - 0.007, 0.019, 0.009, 0.028, 0.014, '#9d6554')
      if (n % 2 !== 0) {
        p.piece('ring', s * 0.053, y + 0.003, 0.141, 0.097, 0.084, 0.041, frame, 'lit', 0, s * 0.21)
        p.pole(s * 0.053, y + 0.003, 0.14, 0.086, 0.011, '#7393a0', 'glass', rightAngle)
        p.between([s * 0.094, y + 0.011, 0.129], [s * 0.122, y + 0.019, 0], 0.009, frame)
      }
    }
    if (n % 2 !== 0) p.bean(0, y + 0.007, 0.152, 0.036, 0.012, 0.013, frame)
    if (!hat) {
      for (let j = -3; j <= 3; j++) {
        p.bean(
          0.029 * j,
          y + 0.113 - 0.004 * j * j,
          0.072 - j * j * 0.004,
          0.088,
          0.09,
          0.11,
          cap,
          'lit',
          0.18,
          0,
          -0.243
        )
      }
      for (const s of sides) p.bean(s * 0.103, y + 0.041, 0.037, 0.029, 0.103, 0.078, cap)
    }
  }
  if (hat) {
    p.piece('cap', 0, y + 0.063, -0.003, 0.294, 0.265, 0.306, brass)
    p.pole(0, y + 0.055, 0, 0.3, 0.067, '#e8892d')
    p.bean(0, y + 0.184, -0.006, 0.082, 0.085, 0.082, brass)
  } else if (n % 3 === 0) {
    p.bean(0, y + 0.05, -0.13, 0.142, 0.142, 0.15, cap)
  }
}
function torso(p: Rig, y: number, coat: string, number: number, detailed = false) {
  p.bean(0, y, 0, 0.412, 0.57, 0.27, coat)
  if (detailed) {
    // Quilted silhouette with a folded collar and stitched front pockets.
    const trim = number % 2 === 0 ? '#2b3743' : '#293449'
    for (let i = 0; i < 5; i++)
      p.bean(0, y - 0.21 + i * 0.089, 0, 0.407 + 0.031 * Math.cos(i * 1.469), 0.184, 0.287, coat)
    p.bean(0, y - 0.265, 0, 0.426, 0.088, 0.272, trim)
    p.bean(0, y + 0.224, -0.028, 0.318, 0.123, 0.281, trim)
    p.bean(0, y + 0.163, -0.091, 0.397, 0.19, 0.236, coat)
    p.box(0, y - 0.025, 0.145, 0.011, 0.451, 0.009, trim)
    p.box(0, y + 0.091, 0.156, 0.017, 0.038, 0.01, rail)
    for (const s of sides) {
      p.bean(s * 0.126, y - 0.123, 0.116, 0.026, 0.139, 0.023, trim, 'lit', 0.128, -0.214 * s, 0.492 * s)
      p.bean(s * 0.182, y + 0.117, 0.07, 0.047, 0.282, 0.087, trim, 'lit', 0.457, 0.389 * s, 0.11 * s)
    }
  } else p.box(0, y - 0.04, 0, 0.364, 0.352, 0.229, coat)
  p.bean(0, y + 0.163, 0, 0.446, 0.218, 0.262, coat)
  p.box(0, y, 0.133, 0.014, 0.387, 0.012, iron)
  p.pole(0, y + 0.211, 0.016, 0.241, 0.065, number % 2 === 0 ? '#d5a660' : '#293850')
  head(p, y + 0.387, number, coat === '#ff943e' || number % 5 === 0, detailed)
}
export function walker(
  parent: Rig,
  n: number,
  x: number,
  y: number,
  z: number,
  angle: number,
  walking = false,
  detailed = false
) {
  const p = parent.at(x, y, z, angle, walking)
  p.scale.setScalar(0.89 + 0.036 * (n % 5))
  const coat = coats[n % coats.length],
    tone = skin[n % skin.length]
  const cloth = n % 3 === 0 ? '#465467' : '#263149'
  p.shadow(0, 0.019, 0, 1.05, 0.69)
  const hip = p.at(0, 0.822, 0)
  hip.bean(0, 0.016, 0, 0.35, 0.24, 0.218, cloth)
  torso(hip, 0.282, coat, n, detailed)
  if (n % 2) {
    hip.bean(0, 0.276, -0.16, 0.329, 0.391, 0.185, '#363a4b')
    if (detailed) {
      hip.bean(0, 0.213, -0.212, 0.309, 0.246, 0.131, '#435063')
      hip.bean(0, 0.387, -0.17, 0.312, 0.146, 0.154, '#4e5966')
      hip.box(0, 0.276, -0.275, 0.182, 0.011, 0.012, '#29323e')
      hip.box(0.067, 0.264, -0.284, 0.013, 0.033, 0.006, rail)
      hip.box(0, 0.39, -0.242, 0.079, 0.041, 0.013, '#b98754')
      for (const s of sides)
        hip.bean(s * 0.162, 0.31, -0.078, 0.066, 0.412, 0.09, '#344259', 'lit', 0.75)
    } else hip.box(0, 0.2, -0.205, 0.283, 0.23, 0.091, '#44495b')
  }
  const limbs = sides.map((s) => {
    const thigh = hip.at(s * 0.093, 0, 0)
    thigh.pole(0, -0.185, 0, 0.145, 0.38, cloth)
    const knee = thigh.at(0, -0.385, 0)
    knee.bean(0, 0, 0, 0.14, 0.13, 0.144, cloth)
    knee.pole(0, -0.172, 0, 0.127, 0.351, cloth)
    const foot = knee.at(0, -0.343, 0.008)
    foot.box(0, -0.036, 0.043, 0.145, 0.09, 0.262, n % 3 ? '#151c2c' : '#c9c5bd')
    foot.box(0, -0.081, 0.043, 0.149, 0.024, 0.273, '#bfbcaf')
    const arm = hip.at(s * 0.198, 0.431, 0)
    arm.rotation.z = s * 0.093
    arm.pole(0, -0.146, 0, 0.128, 0.298, coat)
    arm.bean(0, 0.005, 0, 0.133, 0.151, 0.137, coat)
    const elbow = arm.at(0, -0.28, 0)
    elbow.bean(0, 0, 0, 0.12, 0.126, 0.127, coat)
    elbow.pole(0, -0.124, 0, 0.112, 0.261, coat)
    elbow.bean(0, -0.29, 0, 0.091, 0.135, 0.101, tone)
    if (detailed) {
      thigh.bean(0, -0.172, 0, 0.166, 0.441, 0.173, cloth)
      knee.bean(0, -0.155, -0.014, 0.132, 0.31, 0.159, cloth)
      foot.bean(0, -0.011, 0.053, 0.144, 0.116, 0.233, cloth)
      for (let j = 0; j < 3; j++)
        foot.box(0, 0.033 - j * 0.011, 0.051 + j * 0.021, 0.086, 0.01, 0.008, rail)
      arm.bean(0, 0, 0, 0.163, 0.212, 0.172, coat)
      arm.bean(0, -0.139, 0, 0.16, 0.359, 0.165, coat)
      elbow.bean(0, -0.095, 0, 0.145, 0.327, 0.15, coat)
      elbow.pole(0, -0.23, 0, 0.113, 0.048, '#323d54')
      elbow.bean(-s * 0.016, -0.276, 0.052, 0.043, 0.086, 0.046, tone, 'lit', -0.44)
    }
    if (!walking) {
      elbow.rotation.x = -0.29
      arm.rotation.x = 0.18 + s * 0.071
      thigh.rotation.z = s * 0.05
    }
    return { s, thigh, knee, foot, arm, elbow }
  })
  function bend({ thigh, knee, foot }: (typeof limbs)[number], h: number, z: number, toe: number) {
    const bent = Math.acos(
      Math.max(-1, Math.min(1, (h * h + z * z - 0.385 ** 2 - 0.343 ** 2) / (2 * 0.385 * 0.343)))
    )
    thigh.rotation.x =
      -Math.atan2(z, h) - Math.atan2(0.343 * Math.sin(bent), 0.385 + 0.343 * Math.cos(bent))
    knee.rotation.x = bent
    foot.rotation.x = -thigh.rotation.x - bent + toe
  }
  function step(distance: number, stride = 1) {
    const phase = (distance * full) / 1.25 + n * 2
    hip.position.y = 0.819 - stride * (0.034 - 0.023 * Math.cos(phase * 2))
    hip.rotation.y = stride * Math.cos(phase) * 0.058
    for (const leg of limbs) {
      const { s, arm, elbow } = leg
      const a = phase + (s === 1 ? 0 : Math.PI),
        swing = stride * Math.max(0, Math.sin(a))
      const z = -0.292 * stride * Math.cos(a),
        h = hip.position.y - 0.092 - 0.142 * swing * swing
      bend(leg, h, z, 0.23 * swing)
      arm.rotation.x = 0.16 - 0.34 * stride * Math.cos(a)
      elbow.rotation.x = -0.38 - 0.095 * stride * Math.sin(a)
    }
  }
  function stairs(progress: number, direction: 1 | -1, lane: number) {
    const pose = climb(progress, direction)
    p.position.set(pose.x, pose.y, lane)
    p.scale.setScalar(1)
    p.rotation.y = -direction * rightAngle
    hip.position.y = pose.hip
    hip.rotation.y = Math.cos(progress * Math.PI) * 0.043 * pose.relax
    for (const [i, leg] of limbs.entries()) {
      const { z, h, swing } = pose.feet[i]
      bend(leg, h, z, 0.093 * swing)
      leg.arm.rotation.x = 0.119 + 1.28 * z
      leg.elbow.rotation.x = -0.46 - 0.16 * swing
    }
  }
  return { p, step, stairs }
}

// Adult rider, seated, with push rims, front casters and articulated elbows.
// Rotation follows actual rolling distance in either direction.
export function rider(parent: Rig) {
  const p = parent.at(0, 0, 0, 0, true)
  const coat = '#ff943e',
    tone = skin[1],
    denim = '#25416a'
  p.shadow(0, 0.024, 0, 1.6, 1.5)
  p.box(0, 0.482, -0.011, 0.488, 0.084, 0.477, '#142433')
  p.box(0, 0.681, -0.239, 0.483, 0.372, 0.086, '#213754', 'lit', -0.115)
  p.box(0, 0.4, -0.067, 0.604, 0.047, 0.074, rail, 'litMetal')
  const body = p.at(0, 0.533, 0.008)
  torso(body, 0.237, coat, 1)
  body.bean(0, 0.037, 0.017, 0.383, 0.18, 0.322, denim)
  p.box(0, 0.724, -0.32, 0.317, 0.32, 0.164, '#20354d', 'lit', -0.09)
  p.box(0, 0.679, -0.408, 0.245, 0.119, 0.03, '#52728d')
  p.box(0, 0.756, -0.419, 0.108, 0.022, 0.014, brass, 'flat')
  const parts = sides.map((s) => {
    p.between([s * 0.23, 0.32, -0.103], [s * 0.23, 0.76, -0.263], 0.038, steelBlue, 'litMetal')
    p.between([s * 0.23, 0.34, -0.15], [s * 0.23, 0.34, 0.327], 0.039, steelBlue)
    p.between([s * 0.23, 0.51, 0.194], [s * 0.23, 0.144, 0.459], 0.048, steelBlue)
    p.between([s * 0.23, 0.79, -0.248], [s * 0.23, 0.891, -0.325], 0.036, iron)
    p.box(s * 0.23, 0.884, -0.344, 0.046, 0.046, 0.099, '#151a28')
    const wheel = p.at(s * 0.329, 0.34, -0.066)
    wheel.rotation.z = -s * 0.046
    const roll = wheel.at(0, 0, 0)
    for (const [x, d, c] of [
      [0, 0.68, coal],
      [0.015, 0.594, rail],
      [0.049, 0.522, '#8abce7'],
    ] as const) {
      roll.piece('ring', x * s, 0, 0, d, d, d * 0.83, c, 'litMetal', 0, rightAngle)
    }
    roll.pole(0, 0, 0, 0.104, 0.096, '#325e88', 'litMetal', 0, rightAngle)
    for (let a = 0; a < 8; a++)
      roll.between(
        [0, 0, 0],
        [0, 0.284 * Math.sin((a * full) / 8), 0.284 * Math.cos((a * full) / 8)],
        0.0084,
        '#94afbe'
      )
    p.between([s * 0.238, 0.329, 0.303], [s * 0.253, 0.097, 0.322], 0.041, rail)
    p.pole(s * 0.255, 0.089, 0.335, 0.179, 0.049, '#0e1725', 'lit', 0, rightAngle)
    p.pole(s * 0.255, 0.089, 0.335, 0.089, 0.058, rail, 'lit', 0, rightAngle)
    p.between([s * 0.094, 0.562, 0.031], [s * 0.106, 0.531, 0.418], 0.167, denim)
    p.bean(s * 0.105, 0.521, 0.397, 0.17, 0.171, 0.151, denim)
    p.between([s * 0.104, 0.528, 0.401], [s * 0.117, 0.187, 0.489], 0.137, denim)
    p.box(s * 0.123, 0.172, 0.523, 0.16, 0.108, 0.252, light)
    p.box(s * 0.123, 0.095, 0.49, 0.206, 0.04, 0.241, iron)
    const arm = p.at(0, 0, 0)
    arm.bean(0, 0, 0, 0.15, 0.16, 0.169, coat)
    arm.pole(0, -0.154, 0, 0.144, 0.308, coat)
    const forearm = p.at(0, 0, 0)
    forearm.bean(0, 0, 0, 0.133, 0.139, 0.144, coat)
    forearm.pole(0, -0.141, 0, 0.118, 0.284, coat)
    forearm.bean(0, -0.291, 0, 0.103, 0.116, 0.109, tone)
    return { roll, arm, forearm, s }
  })
  p.piece('ring', 0, 0.042, 0, 1.63, 1.63, 0.11, brass, 'flat', -rightAngle)
  p.pool(0, 0.029, 0, 2.65, 2.65, '#cd8721')
  const down = new Vector3(0, -1, 0)
  const direction = new Vector3(),
    bend = new Vector3(),
    hand = new Vector3(),
    segment = new Vector3()
  const rotation = new Quaternion()
  function align(bone: Rig, end: Vector3) {
    segment.subVectors(end, bone.position).normalize()
    bone.rotation.setFromQuaternion(rotation.setFromUnitVectors(down, segment))
  }
  function pose(pt: RidePoint) {
    p.position.set(pt.x, pt.y + 0.009, pt.z)
    p.rotation.y = pt.yaw
    const lean = 0.063 + 0.047 * Math.sin((pt.travel * full) / 1.58)
    body.rotation.x = lean
    for (const { roll, arm, forearm, s } of parts) {
      // The wheels cover different distances when turning. Each push
      // follows its own rim. The return arc lifts the hand off the rim.
      const distance = pt.travel - s * 0.329 * pt.yaw
      roll.rotation.x = distance / 0.34
      const stroke = (distance * full) / 1.58
      const recovery = Math.max(0, -Math.cos(stroke))
      const grip = 0.626 * Math.sin(stroke) + 0.058
      const radius = 0.251 + 0.054 * recovery
      hand.set(
        s * (0.368 + 0.036 * recovery),
        0.34 + Math.cos(grip) * radius,
        -0.066 + Math.sin(grip) * radius
      )
      arm.position.set(s * 0.19, 0.533 + 0.386 * Math.cos(lean), 0.008 + 0.386 * Math.sin(lean))
      // Two-bone inverse kinematics in the plane from the shoulder to
      // the hand, with the elbow bending behind and slightly outward.
      direction.subVectors(hand, arm.position)
      const d = direction.length()
      direction.divideScalar(d)
      bend.set(s * 0.316, 0, -1)
      bend.addScaledVector(direction, -direction.dot(bend)).normalize()
      const along = (d * d + 0.308 ** 2 - 0.291 ** 2) / (2 * d)
      forearm.position
        .copy(arm.position)
        .addScaledVector(direction, along)
        .addScaledVector(bend, Math.sqrt(Math.max(0, 0.308 ** 2 - along ** 2)))
      align(arm, forearm.position)
      align(forearm, hand)
    }
  }
  return { p, pose }
}
const steelBlue = '#549fdc'
