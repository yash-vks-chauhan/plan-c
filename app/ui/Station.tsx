import { useId, useLayoutEffect, useRef } from 'react'
import { trainMotion, type Estimate } from '../../src/train'
import type { RidePoint } from '../../src/ride'
import { line } from 'd3-shape'
import { Check, X } from 'lucide-react'
import { busy, checkNight, cases, type Fault, type Schedule, label } from '../../src/engine'

type Point = [number, number]
type Vec = [number, number, number]
const p = (x: number, y: number, z: number): Point => [380 + x - 0.62 * y, 105 + 0.14 * x + 0.34 * y + z]
const at = (x: number, y: number, z: number) => 'translate(' + p(x, y, z).join(' ') + ')'
const flat = (z: number) => 'matrix(1 .14 -.62 .34 380 ' + (105 + z) + ')'
const wall = (x: number, y: number, z: number) => 'matrix(1 .14 0 1 ' + p(x, y, z).join(' ') + ')'
const points = (...coords: Vec[]) => coords.map((a) => p(...a).join(',')).join(' ')
const path = line<Point>()
const many = (n: number) => Array.from({ length: n }, (_, i) => i)
const grid = '#7895b5'
const liftCoords: Record<number, [number, number, number, number]> = {
  611: [-146, 25, 0, 139],
  612: [156, 25, 0, 139],
  609: [-84, 19, 139, 275],
  610: [94, 19, 139, 275],
}

type BoxProps = {
  x: number
  y: number
  z: number
  w: number
  d: number
  h: number
  colors: [string, string, string]
  stroke?: string
}
function Box({ x, y, z, w, d, h, colors, stroke = 'none' }: BoxProps) {
  const r = x + w,
    b = y + d
  return (
    <g stroke={stroke} strokeWidth=".7" strokeLinejoin="round">
      <polygon points={points([x, b, z], [r, b, z], [r, b, z + h], [x, b, z + h])} fill={colors[1]} />
      <polygon points={points([r, b, z], [r, y, z], [r, y, z + h], [r, b, z + h])} fill={colors[2]} />
      <polygon points={points([x, y, z], [r, y, z], [r, b, z], [x, b, z])} fill={colors[0]} />
    </g>
  )
}

function Train({
  prefix,
  eta,
  seconds,
  preview,
}: {
  prefix: string
  eta?: Estimate | null
  seconds?: number
  preview: boolean
}) {
  const cars = useRef<SVGGElement>(null)
  const target = eta?.at,
    west = eta?.west
  useLayoutEffect(() => {
    let handle = 0
    const train = cars.current!
    function draw() {
      const pose = trainMotion(2, seconds ?? null, eta, Date.now())
      train.style.visibility = pose ? 'visible' : 'hidden'
      const x = 13.5 * (pose?.x ?? 0)
      train.setAttribute('transform', 'translate(' + x + ' ' + x * 0.14 + ')')
      if (preview && target && seconds == null) handle = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(handle)
  }, [target, west, eta === null, seconds, preview])
  return (
    <>
      <g transform={flat(278)}>
        <rect x="-218" y="-82" width="436" height="61" fill="#182e48" />
        {many(35).map((i) => (
          <rect key={i} x={-214 + i * 12.45} y="-80" width="5" height="57" fill="#425a74" />
        ))}
        {[-69, -34].map((y) => (
          <rect key={y} x="-218" y={y} width="436" height="3.8" rx="1" fill="#b3c7d4" />
        ))}
      </g>
      <clipPath id={prefix + 'track'}>
        <rect x="-216" y="172" width="432" height="148" transform={wall(0, -52, 0)} />
      </clipPath>
      <g clipPath={'url(#' + prefix + 'track)'}>
        <g ref={cars}>
          {[-193, -18].map((x, k) => (
            <g key={k}>
              <Box
                x={x + 5}
                y={-72}
                z={257}
                w={167}
                d={40}
                h={14}
                colors={['#445674', '#37475c', '#142837']}
              />
              <Box
                x={x}
                y={-79}
                z={206}
                w={171}
                d={50}
                h={52}
                colors={['#c3d4e1', 'url(#' + prefix + 'steel)', '#8297ae']}
                stroke="#496787"
              />
              <g transform={flat(205)}>
                {many(4).map((i) => (
                  <rect key={i} x={x + 4} y={-76 + i * 14.7} width="162" height="1.4" fill="#92a9bd" />
                ))}
                {[30, 120].map((dx) => (
                  <rect
                    key={dx}
                    x={x + dx}
                    y="-67"
                    width="31"
                    height="19"
                    rx="3"
                    fill="#a0b3c3"
                    stroke="#d2e3ed"
                  />
                ))}
              </g>
              <g transform={wall(x, -28, 206)}>
                <rect x="0" width="171" y="2" height="4" fill="#eaf5fc" />
                <rect y="8" width="171" height="21" fill="#2d445f" />
                {many(4).map((i) => (
                  <rect key={i} x="1" width="169" y={34 + i * 5} height="1.25" fill="#778da4" />
                ))}
                {[6, 69, 132].map((dx, i) => (
                  <g key={i} transform={'translate(' + dx + ' 0)'}>
                    <rect
                      y="5"
                      width="33"
                      height="46"
                      rx="1.5"
                      fill="#a6bccd"
                      stroke="#496888"
                      strokeWidth="1.3"
                    />
                    <rect x="3" y="10" width="12" height="19" rx="1.6" fill="#264461" />
                    <rect x="18" y="10" width="12" height="19" rx="1.6" fill="#213d58" />
                    <path d="M5 11h8v3H5zm15 0h8v3h-8z" fill="#ffedb0" />
                    <path d="M16.5 6V51" stroke="#536a85" strokeWidth="1.5" />
                  </g>
                ))}
                {[43, 106].map((dx, i) => (
                  <g key={i}>
                    <rect
                      x={dx}
                      y="11"
                      width="22"
                      height="14"
                      rx="2"
                      fill={'url(#' + prefix + 'windowLight)'}
                    />
                    <path d={'M' + (dx + 12) + ' 11v14'} stroke="#526880" strokeWidth="2" />
                  </g>
                ))}
                <text x="55" y="33" textAnchor="middle" fontSize="4.5" fill="#203d57" fontWeight="800">
                  6 AV
                </text>
              </g>
              {k === 1 && (
                <g transform={'matrix(.62 -.34 0 1 ' + p(x + 171, -29, 206).join(' ') + ')'}>
                  <rect
                    x="0"
                    y="0"
                    width="50"
                    height="47"
                    rx="4"
                    fill="#1b3450"
                    stroke="#9ab6ce"
                    strokeWidth="2"
                  />
                  <rect x="3" y="8" width="13" height="22" rx="2" fill="#5d829c" />
                  <rect x="34" y="8" width="13" height="22" rx="2" fill="#5d829c" />
                  <rect x="18" y="3" width="14" height="42" rx="2" stroke="#7a96b1" fill="none" />
                  <rect x="20" y="7" width="10" height="16" rx="2" fill="#5d829c" />
                  <path d="M21 8v8l7-8Z" fill="#81a7c6" />
                  {[7, 42].map((dx) => (
                    <g key={dx}>
                      <circle cx={dx} cy="38" r="5" fill="#ffe991" opacity=".35" />
                      <circle cx={dx} cy="38" r="3" fill="#fff4bc" />
                    </g>
                  ))}
                </g>
              )}
            </g>
          ))}
        </g>
      </g>
    </>
  )
}
function Person({ x, y, z, tone }: { x: number; y: number; z: number; tone: string }) {
  return (
    <g transform={at(x, y, z)}>
      <ellipse rx="6" ry="2" cx="1" fill="#13243d" opacity=".28" />
      <path d="M-2 -10 -3 0 M2 -10 3 0" stroke="#263653" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M-4 -10 -3 -17Q0 -21 3 -17L4 -10Z" fill={tone} />
      <circle cy="-20" r="3.2" fill="#e2b494" />
      <path d="M-3 -20Q-4 -25 0 -24Q4 -24 3 -20L0 -21Z" fill="#25344b" />
    </g>
  )
}
function Cab({ x, y, cab }: { x: number; y: number; cab?: boolean }) {
  const orange = cab ? '#ffbf35' : '#cfdeef'
  return (
    <>
      <g transform={at(x, y, 0)}>
        <ellipse rx="38" ry="10" transform="rotate(7)" fill="#0d1e34" opacity=".36" />
      </g>
      <Box
        x={x - 29}
        y={y - 13}
        z={-14}
        w={58}
        d={25}
        h={10}
        colors={[orange, cab ? '#f5a509' : '#95aec4', cab ? '#e78902' : '#718ea6']}
      />
      <Box x={x - 18} y={y - 10} z={-24} w={32} d={19} h={10} colors={[orange, '#264561', '#42647b']} />
      <polygon
        fill="#4b708e"
        points={points(
          [x + 14, y - 10, -24],
          [x + 14, y + 9, -24],
          [x + 21, y + 10, -14],
          [x + 21, y - 11, -14]
        )}
      />
      <g transform={wall(x, y + 12, -14)}>
        <path d="M-1 -10v10 M-16 -10l-5 10 M14 -10l5 10" stroke={orange} strokeWidth="2.2" />
        {[-19, 18].map((i) => (
          <g key={i}>
            <circle cx={i} cy="10" r="5" fill="#1c2a41" />
            <circle cx={i} cy="10" r="2.5" fill="#94abc1" />
          </g>
        ))}
        {cab && <circle cy="4.5" r="3" fill="#302c29" />}
        <rect x="24" width="5" height="3" y="1" fill="#fffbdb" />
      </g>
      {cab && (
        <Box x={x - 7} y={y - 3} z={-29} w={11} d={6} h={5} colors={['#ffdc70', '#ffedc2', '#ecaf19']} />
      )}
    </>
  )
}
function Tree({ x, y, h = 1 }: { x: number; y: number; h?: number }) {
  return (
    <g transform={at(x, y, 0)}>
      <g transform={'scale(' + h + ')'}>
        <ellipse rx="14" ry="5" cx="-4" fill="#364f61" opacity=".44" />
        <path d="M0 -25V0" stroke="#54493d" strokeWidth="4" />
        <circle cy="-26" r="14" fill="#137461" />
        <circle cy="-24" r="10.5" cx="-8" fill="#319475" />
        <circle cy="-34" r="11" cx="-3" fill="#51ae7e" />
        <circle cy="-36" r="8" cx="1" fill="#80c787" />
      </g>
    </g>
  )
}
function Street() {
  return (
    <>
      <Box
        x={-223}
        y={-74}
        z={0}
        w={446}
        d={144}
        h={13}
        colors={['#7d93ac', '#576f89', '#3e5874']}
        stroke="#90a5bb"
      />
      <g transform={flat(0)}>
        <rect x="-222" y="-56" width="444" height="75" fill="#3d536b" />
        <path d="M-222 -53H222 M-222 15H222" stroke="#e6eaf0" strokeWidth="1.2" opacity=".75" />
        {[-20, -16].map((y) => (
          <path
            d={'M-220 ' + y + 'H-101 M-55 ' + y + 'H205'}
            key={y}
            stroke="#ffcb54"
            strokeWidth="1.8"
          />
        ))}
        {[-98, 178].map((x) => (
          <g key={x}>
            {many(9).map((i) => (
              <rect
                key={i}
                x={x}
                y={-52 + i * 7.6}
                width="32"
                height="4.8"
                fill="#f2f6f8"
                opacity=".89"
              />
            ))}
            <path d={'M' + (x - 4) + ' -54v70m41 0v-70'} stroke="#e7eff5" strokeWidth="1" />
          </g>
        ))}
        <path
          d="M-161 -4h30m-9 -6 10 6 -10 6 M131 -36H97m9 -6 -10 6 10 6"
          fill="none"
          stroke="#d1dfed"
          strokeWidth="3"
        />
        <text x="-5" y="6" fill="#cad9e6" fontSize="13" fontWeight="700" letterSpacing="1.7">
          14 ST
        </text>
      </g>
      {[-74, 19].map((y, i) => (
        <g key={y}>
          <Box
            x={-223}
            y={y}
            z={-3}
            w={446}
            d={i ? 51 : 18}
            h={4}
            colors={['#c3d0da', '#92aabd', '#788fa6']}
          />
          <g transform={flat(-3)}>
            {many(15).map((k) => (
              <rect
                key={k}
                x={-222 + k * 29.6}
                y={y + 0.5}
                width="29.2"
                height={i ? 49.8 : 17}
                stroke="#9eb1c2"
                strokeWidth=".75"
                fill="none"
              />
            ))}
          </g>
        </g>
      ))}
      {[-178, -45, 143].map((x, i) => (
        <Tree x={x} y={-66} h={0.8 + i * 0.12} key={x} />
      ))}
      {[-116, 164].map((x) => (
        <g key={x} transform={at(x, -56, -2)}>
          <path d="M0 0V-44q0-5 5-4l17 2" stroke="#708aa3" strokeWidth="3" fill="none" />
          <path d="M13 -47l11 1.5" stroke="#fff2bb" strokeWidth="2.4" />
          <rect x="-3.5" y="-29" width="7" height="16" rx="1" fill="#e98e27" />
          {[0, 1, 2].map((j) => (
            <circle key={j} cx=".5" cy={-26 + j * 5} r="1.8" fill={j === 0 ? '#ff4c3c' : '#66403d'} />
          ))}
        </g>
      ))}
      <Cab x={-3} y={-37} />
      <Cab x={91} y={-3} cab />
      <Tree x={-183} y={49} h={0.88} />
      <Tree x={206} y={43} h={0.9} />
      <Person x={-69} y={38} z={-3} tone="#ee7544" />
      <Person x={-49} y={49} z={-3} tone="#31589c" />
      <Person x={107} y={53} z={-3} tone="#29957f" />
      {[-105, 88].map((x) => (
        <g key={x} transform={at(x, 38, -3)}>
          <path d="M0 0v-30" stroke="#334a56" strokeWidth="3" />
          <circle cy="-33" r="5" fill="#47c790" stroke="#236352" strokeWidth="1.5" />
          <path d="M-5 -32h10" stroke="#fff" strokeWidth="2.4" />
        </g>
      ))}
      <g transform={wall(-35, 52, -25)}>
        <path d="M0 20V0h68v20" fill="none" stroke="#253c48" strokeWidth="3" />
        <rect x="-3" y="-6" width="74" height="17" rx="1.6" fill="#162736" />
        <text x="5" y="6" fontSize="10" fill="white" fontWeight="700">
          Subway
        </text>
        <path d="M60 -2v9m-4 -4 4 4 4-4" stroke="#c4ecff" strokeWidth="2" fill="none" />
      </g>
    </>
  )
}
function Deck({ level }: { level: 1 | 2 }) {
  const mid = level === 1,
    z = mid ? 139 : 275
  const sections = mid
    ? [
        [-209, 187],
        [22, 187],
      ]
    : [[-218, 436]]
  return (
    <>
      {sections.map(([x, w]) => (
        <g key={x}>
          <Box
            x={x}
            y={mid ? -48 : -83}
            z={z + 9}
            w={w}
            d={mid ? 107 : 146}
            h={8}
            colors={['#45647f', '#39516a', '#243c59']}
          />
          <Box
            x={x}
            y={mid ? -48 : -83}
            z={z}
            w={w}
            d={mid ? 107 : 146}
            h={10}
            colors={['#a8bdcf', '#7f98af', '#526b85']}
            stroke="#b5cedc"
          />
          <g transform={flat(z)}>
            {many(mid ? 9 : 21).map((i) => (
              <path
                key={i}
                d={'M' + (x + 10 + 21 * i) + ' -45v103'}
                stroke="#8aa3b8"
                strokeWidth=".85"
              />
            ))}
            {many(6).map((i) => (
              <rect x={x} y={-42 + 18 * i} width={w} height=".85" fill="#8aa3b8" key={i} />
            ))}
            <rect x={x} y={mid ? 56 : 58} width={w} height="3" fill="#d9e5ef" />
            {!mid && (
              <>
                <rect x={x} y="-27" width={w} height="8" fill="#ffcd4f" />
                <path d="M-218 -23H218" stroke="#dd9a23" strokeDasharray="2 3" />
              </>
            )}
          </g>
          {mid && (
            <g transform={wall(x + 2, -44, z)}>
              <path d={'M0 0v-19H' + (w - 5) + 'v19'} fill="none" stroke="#7592b0" strokeWidth="3" />
              <path d={'M0 -11H' + (w - 5)} fill="none" stroke="#86a9c4" strokeWidth="1.5" />
              {many(11).map((i) => (
                <path d={'M' + i * 18 + ' 0v-19'} stroke="#7895ac" key={i} strokeWidth="1.4" />
              ))}
            </g>
          )}
          <g transform={wall(x + 3, mid ? 59 : 63, z + 11)}>
            {many(mid ? 7 : 17).map((i) => (
              <rect
                key={i}
                x={4 + i * 25}
                y="0"
                width="9"
                height="2"
                rx="1"
                fill="#abd6ec"
                opacity=".72"
              />
            ))}
          </g>
        </g>
      ))}
      {mid ? (
        <>
          <Person x={-43} y={31} z={z} tone="#2c5c90" />
          <Person x={189} y={37} z={z} tone="#f5a225" />
        </>
      ) : (
        <>
          <g transform={wall(-30, 63, z - 2)}>
            <rect width="60" height="19" rx="1" fill="#192b40" />
            <text x="30" y="13" textAnchor="middle" fill="white" fontSize="10" fontWeight="700">
              L platform
            </text>
          </g>
        </>
      )}
    </>
  )
}
function Lift({
  id,
  down,
  open,
  top = false,
  hover,
}: {
  id: number
  down: boolean
  open: boolean
  top?: boolean
  hover: boolean
}) {
  const [x, y, z, b] = liftCoords[id]
  const tint = down ? '#ff806b' : open ? '#31edbc' : '#7de7df'
  const depth = down ? '#c84f44' : '#149084'
  const light = down ? '#ffd6c7' : '#b9fff0'
  const structure: [string, string, string] = [light, tint, depth]
  if (top)
    return (
      <g>
        <Box
          x={x - 16}
          y={y - 3}
          z={z - 29}
          w={32}
          d={28}
          h={26}
          colors={['#cce0ec', '#4f6b85', '#304d68']}
          stroke="#a7cadd"
        />
        <g transform={wall(x - 16, y + 25, z - 28)}>
          <rect x="3" y="4" width="26" height="21" fill="#263c53" />
          <rect x="6" y="6" width="9" height="19" fill={tint} opacity=".8" />
          <rect x="17" y="6" width="9" height="19" fill={tint} opacity=".72" />
          <rect x="11" y=".5" width="10" height="2.5" rx="1" fill={light} />
        </g>
        <Box x={x - 18} y={y - 5} z={z - 33} w={36} d={32} h={4} colors={structure} />
      </g>
    )
  return (
    <g>
      <Box x={x - 21} y={y - 18} z={b - 4} w={42} d={36} h={5} colors={structure} stroke={light} />
      <g opacity={hover ? 0.64 : 0.37}>
        <Box x={x - 17} y={y - 14} z={z + 10} w={34} d={28} h={b - z - 14} colors={structure} />
      </g>
      {[-1, 1].map((k) => (
        <g key={k}>
          {[-1, 1].map((l) => (
            <g key={l} transform={at(x + k * 17, y + l * 14, z + 9)}>
              <rect x="-2" width="4" height={b - z - 9} fill={depth} />
              <rect x="-.7" width="1.8" height={b - z - 9} fill={tint} />
            </g>
          ))}
        </g>
      ))}
      {[0.23, 0.52, 0.77].map((t) => (
        <g key={t} transform={flat(z + (b - z) * t)}>
          <rect
            x={x - 17}
            y={y - 14}
            width="34"
            height="28"
            fill="none"
            stroke={tint}
            strokeWidth="1.1"
            opacity=".65"
          />
        </g>
      ))}
      <Box x={x - 14} y={y - 11} z={b - 38} w={28} d={23} h={32} colors={structure} />
      <g transform={wall(x - 13, y + 12, b - 37)}>
        <rect x="2" y="3" width="22" height="28" fill="#193b52" opacity=".7" />
        <rect x="4" y="6" width="8" height="24" fill={light} opacity=".59" />
        <rect x="14" y="6" width="8" height="24" fill={light} opacity=".56" />
        <rect x="9" y="1" width="8" height="2" fill={tint} />
      </g>
    </g>
  )
}
export function Station({
  schedule,
  night,
  faults,
  inspect,
  focus,
  setFocus,
  position,
  eta,
  preview = false,
  seconds,
  breaking,
  passive,
}: {
  position?: RidePoint | null
  eta?: Estimate | null
  seconds?: number
  preview?: boolean
  breaking?: boolean
  passive?: boolean
  schedule: Schedule
  night: number
  faults: Fault[]
  inspect: (id: number) => void
  focus: number | null
  setFocus: (id: number | null) => void
}) {
  const marker = position
    ? p(
        5 +
          position.x *
            (Math.abs(position.x) > 4.8 ? 18.54 - (Math.abs(position.x) - 4.8) * 0.596 : 18.54),
        22 + (position.z - 1) * 8,
        269 - position.floor * 137
      )
    : null
  const prefix = useId().replace(/\W/g, '')
  const check = checkNight(cases.challenge, schedule, night, faults)[0]
  const down = (id: number) => busy(schedule, id, night, faults)
  const open = (id: number) => check.clear.some((path) => path.includes(id))
  const lift = (id: number, top = false) => (
    <Lift
      key={String(id) + String(top)}
      id={id}
      top={top}
      hover={focus === id}
      down={down(id)}
      open={open(id)}
    />
  )
  const joins = (mid: boolean) =>
    check.paths.map(([a, b]) => {
      const [ax, ay, az, ab] = liftCoords[a],
        [bx, by, _, bb] = liftCoords[b]
      const color = open(a) ? '#00d9a0' : '#f4705f'
      const pts: Point[] = mid
        ? [p(ax, ay, az - 1), p(ax, by, az - 1), p(bx, by, bb - 1)]
        : [p(0, 30, ab - 1), p(ax, 30, ab - 1), p(ax, ay, ab - 1)]
      const d = path(pts) ?? ''
      return (
        <g key={a}>
          <path d={d} fill="none" stroke="#233c56" strokeWidth="9" strokeLinejoin="round" opacity=".8" />
          <path
            d={d}
            fill="none"
            stroke={color}
            strokeWidth="5.5"
            strokeDasharray={open(a) ? undefined : '7 4'}
            strokeLinejoin="round"
          />
          {open(a) && (
            <path
              d={d}
              fill="none"
              stroke="#eafff6"
              strokeWidth="2.4"
              strokeDasharray="3 14"
              className="march"
            />
          )}
          {pts
            .filter((_, i) => i !== 1)
            .map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="5" fill="white" stroke={color} strokeWidth="3" />
            ))}
        </g>
      )
    })
  return (
    <div className="station-art">
      <svg
        viewBox="0 0 760 450"
        role="img"
        aria-label={
          'Illustration of both elevator pairs between street, mezzanine and L platform. ' +
          (check.clear.length
            ? check.clear.map((r) => r.map(label).join(' and ')).join(', ') + ' outside maintenance.'
            : 'Both pairs affected.')
        }
      >
        <defs>
          <linearGradient id={prefix + 'steel'} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#d8e5ef" />
            <stop offset="1" stopColor="#869eb4" />
          </linearGradient>
          <linearGradient id={prefix + 'windowLight'} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#fff8ce" />
            <stop offset="1" stopColor="#c5bd94" />
          </linearGradient>
          <radialGradient id={prefix + 'lit'}>
            <stop stopColor="#143c64" stopOpacity=".44" />
            <stop offset="1" stopColor="#0a1428" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="380" cy="215" rx="341" ry="234" fill={'url(#' + prefix + 'lit)'} />
        <g fill="none" stroke={grid} strokeWidth="1" strokeDasharray="4 6" opacity=".35">
          {[-215, 215].map((x) =>
            [-53, 65].map((y) => <path key={x + ',' + y} d={path([p(x, y, 0), p(x, y, 294)]) || ''} />)
          )}
        </g>
        <Deck level={2} />
        <Train prefix={prefix} eta={eta} seconds={seconds} preview={preview} />
        <Person x={-135} y={16} z={275} tone="#e5a324" />
        <Person x={155} y={9} z={275} tone="#2e638d" />
        {joins(false)}
        {lift(609)}
        {lift(610)}
        <Deck level={1} />
        {joins(true)}
        {lift(611)}
        {lift(612)}
        <Street />
        {lift(611, true)}
        {lift(612, true)}
        {[611, 612, 609, 610].map((id) => {
          const [x, y, z, base] = liftCoords[id],
            left = x < 0,
            py = (base + z) / 2 + 4,
            [lx, ly] = p(x, y, py)
          const start = left ? 116 : 644,
            shift = left ? -1 : 1
          const tint = down(id) ? '#ff927d' : '#5fe7c6'
          return (
            <g key={id}>
              <path
                d={
                  path([
                    [start, ly],
                    [lx + shift * 43, ly],
                    [lx, ly],
                  ]) || ''
                }
                stroke={tint}
                strokeWidth={focus === id ? 2.8 : 1.4}
                fill="none"
                strokeOpacity=".86"
              />
              <circle cx={lx} cy={ly} r={focus === id ? 19 : 15} fill={tint} opacity=".23" />
              <circle
                cx={lx}
                cy={ly}
                r="11"
                fill={down(id) ? '#e55546' : '#00af88'}
                stroke={down(id) ? '#ffcbbd' : '#b0ffed'}
                strokeWidth="1.6"
              />
              <path
                transform={'translate(' + lx + ' ' + ly + ')'}
                d={down(id) ? 'M-4 -4 4 4 M4 -4 -4 4' : 'M-5 0 -1 4 5 -4'}
                fill="none"
                stroke="#fff"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )
        })}
        {marker && (
          <g transform={'translate(' + marker.join(' ') + ')'} aria-hidden>
            <circle r={21} fill="#ffce55" opacity=".3" />
            <circle r={14} fill="#121e30" stroke="#ffcf49" strokeWidth={3} />
            <circle r={6.5} fill="#ffcf49" />
          </g>
        )}
      </svg>
      {!passive &&
        [611, 612, 609, 610].map((id) => {
          const [x, y, z, b] = liftCoords[id],
            left = x < 0
          const Icon = down(id) ? X : Check
          return (
            <button
              key={id}
              type="button"
              className={
                'asset-callout ' + (down(id) ? 'down' : 'up') + (focus === id ? ' highlighted' : '')
              }
              style={{
                top: p(x, y, (b + z) / 2 + 4)[1] / 4.5 + '%',
                ...(left ? { left: '3.5%' } : { right: '3.5%' }),
              }}
              onClick={() => inspect(id)}
              onMouseEnter={() => setFocus(id)}
              onMouseLeave={() => setFocus(null)}
              onFocus={() => setFocus(id)}
              onBlur={() => setFocus(null)}
              aria-label={
                (breaking
                  ? faults.some((f) => f.id === id && f.night === night)
                    ? 'Restore EL'
                    : 'Fail EL'
                  : 'Inspect EL') +
                id +
                ', ' +
                (down(id) ? 'affected' : 'outside work')
              }
            >
              <Icon size={14} strokeWidth={2.7} />
              {label(id)}
            </button>
          )
        })}
    </div>
  )
}
