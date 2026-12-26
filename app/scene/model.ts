import * as T from 'three'

export const rightAngle = Math.PI / 2
export const sides = [-1, 1] as const
export const steel = '#68839a',
  rail = '#becdd3',
  iron = '#263b51',
  navy = '#102038',
  coal = '#081421',
  light = '#fff4d3',
  brass = '#ffbd40'
export const cool = '#b2e8ff',
  warm = '#ffcf84'
export const red = '#ff594b',
  mint = '#4bffbf',
  slate = '#94acca'
export const full = 2 * Math.PI
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function mix(a: number, b: number, t: number) {
  return a + (b - a) * t
}
export type Material = 'lit' | 'flat' | 'litMetal' | 'glass' | 'shade' | 'glow' | 'text' | 'mist'
type Shape = 'box' | 'pole' | 'berry' | 'leaf' | 'quad' | 'ring' | 'disk' | 'wedge' | 'hex' | 'cap'
type Tile = [number, number, number, number]
export type Part = { m: T.Matrix4; c: T.Color; anchor: Rig; tile?: Tile; on: boolean }
type Grouping = {
  shape: Shape
  material: Material
  pieces: Part[]
  batch?: T.InstancedMesh
  animated: Part[]
  first: number
}
const upright = new T.Vector3(0, 1, 0)
const zero = new T.Matrix4().makeScale(0, 0, 0)
const tileWidth = 384,
  tileHeight = 96,
  cols = 4
const colorSamples = new Map<string, T.Color>()
const shade = (s: string) => {
  if (!colorSamples.has(s)) colorSamples.set(s, new T.Color(s))
  return colorSamples.get(s)!.clone()
}
function geometry(shape: Shape) {
  switch (shape) {
    case 'box':
      return new T.BoxGeometry()
    case 'pole':
      return new T.CylinderGeometry(0.5, 0.5, 1, 10)
    case 'disk':
      return new T.CylinderGeometry(0.5, 0.5, 1, 24)
    case 'hex':
      return new T.CylinderGeometry(0.5, 0.5, 1, 6)
    case 'wedge':
      return new T.CylinderGeometry(0.06, 0.5, 1, 12)
    case 'quad':
      return new T.PlaneGeometry()
    case 'ring':
      return new T.TorusGeometry(0.46, 0.04, 6, 22)
    case 'berry':
      return new T.SphereGeometry(0.5, 10, 7)
    case 'cap':
      return new T.SphereGeometry(0.5, 12, 5, 0, Math.PI * 2, 0, Math.PI * 0.55)
    case 'leaf':
      return new T.IcosahedronGeometry(0.53, 0)
  }
}

function gradient() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [pos, alpha] of [
    [0, 1],
    [0.16, 0.78],
    [0.36, 0.44],
    [0.64, 0.12],
    [0.85, 0.03],
    [1, 0],
  ])
    g.addColorStop(pos, 'rgba(255,255,255,' + alpha + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(canvas)
}
function atlas(rows = 24) {
  const canvas = document.createElement('canvas')
  canvas.width = cols * tileWidth
  canvas.height = rows * tileHeight
  const ctx = canvas.getContext('2d')!
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const cache = new Map<string, Tile>()
  function add(text: string, bg: string, fg: string) {
    const key = [text, bg, fg].join('|')
    const prev = cache.get(key)
    if (prev) return prev
    const i = cache.size
    if (i >= rows * cols) throw Error('Station sign capacity reached')
    const x = (i % cols) * tileWidth,
      y = Math.floor(i / cols) * tileHeight
    ctx.fillStyle = bg
    ctx.fillRect(x, y, tileWidth, tileHeight)
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 69px Arial, sans-serif'
    // Route bullets occupy square panels in a 4:1 tile. Compensate for
    // the horizontal squeeze when mapping a single glyph back to the disk.
    if (text.trim().length === 1) {
      ctx.save()
      ctx.translate(x + tileWidth / 2, y + tileHeight * 0.53)
      ctx.scale(tileWidth / tileHeight, 1)
      ctx.fillText(text.trim(), 0, 0, tileHeight - 12)
      ctx.restore()
    } else ctx.fillText(text, x + tileWidth / 2, y + tileHeight * 0.55, tileWidth - 30)
    const cell: Tile = [
      (x + 3) / canvas.width,
      1 - (y + tileHeight - 3) / canvas.height,
      (tileWidth - 6) / canvas.width,
      (tileHeight - 6) / canvas.height,
    ]
    cache.set(key, cell)
    return cell
  }
  return { add, tex }
}

// Lightweight articulated groups. All primitive instances, including
// passengers, are batched by geometry and surface, not one draw per part.
export class Rig {
  local = new T.Matrix4()
  world = new T.Matrix4()
  position = new T.Vector3()
  scale = new T.Vector3(1, 1, 1)
  rotation = new T.Euler()
  q = new T.Quaternion()
  visible = true
  drawn = true
  moving: boolean
  constructor(
    readonly model: Model,
    readonly parent: Rig | null,
    animated = false
  ) {
    this.moving = animated || !!parent?.moving
    model.rigs.push(this)
  }
  at(x: number, y: number, z: number, angle = 0, moving = false) {
    const child = new Rig(this.model, this, moving)
    child.position.set(x, y, z)
    child.rotation.y = angle
    return child
  }
  update() {
    this.drawn = this.visible && (!this.parent || this.parent.drawn)
    if (!this.drawn) return
    this.local.compose(this.position, this.q.setFromEuler(this.rotation), this.scale)
    if (this.parent) this.world.multiplyMatrices(this.parent.world, this.local)
    else this.world.copy(this.local)
  }
  piece(
    shape: Shape,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    material: Material = 'lit',
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz))
    m.scale(new T.Vector3(w, h, d)).setPosition(x, y, z)
    const p: Part = { anchor: this, m, c: shade(color), on: true }
    this.model.add(shape, material, p)
    return p
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: string,
    mat: Material = 'lit',
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    return this.piece('box', x, y, z, w, h, d, col, mat, rx, ry, rz)
  }
  pole(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    col: string,
    mat: Material = 'lit',
    rx = 0,
    rz = 0
  ) {
    return this.piece('pole', x, y, z, w, h, w, col, mat, rx, 0, rz)
  }
  bean(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: string,
    mat: Material = 'lit',
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    return this.piece('berry', x, y, z, w, h, d, col, mat, rx, ry, rz)
  }
  between(
    a: number[],
    b: number[],
    width: number,
    color: string,
    mat: Material = 'lit',
    shape: Shape = 'pole'
  ) {
    const start = new T.Vector3().fromArray(a),
      end = new T.Vector3().fromArray(b)
    const center = start.clone().lerp(end, 0.5)
    const axis = end.sub(start)
    const length = axis.length()
    const p = this.piece(shape, 0, 0, 0, 1, 1, 1, color, mat)
    p.m.compose(
      center,
      new T.Quaternion().setFromUnitVectors(upright, axis.normalize()),
      new T.Vector3(width, length, width)
    )
    return p
  }
  sign(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    text: string,
    bg = coal,
    fg = '#f5f7eb',
    angle = 0
  ) {
    const p = this.piece('quad', x, y, z, w, h, 1, '#ffffff', 'text', 0, angle)
    p.tile = this.model.sheet.add(text, bg, fg)
    return p
  }
  shadow(x: number, y: number, z: number, w: number, d: number) {
    return this.piece('quad', x, y, z, w, d, 1, '#040a15', 'shade', -rightAngle)
  }
  pool(x: number, y: number, z: number, w: number, d: number, col: string) {
    return this.piece('quad', x, y, z, w, d, 1, col, 'glow', -rightAngle)
  }
  flare(x: number, y: number, z: number, w: number, h: number, col: string, angle = 0) {
    return this.piece('quad', x, y, z, w, h, 1, col, 'glow', 0, angle)
  }
}
export class Model {
  rigs: Rig[] = []
  groups = new Map<string, Grouping>()
  root = new Rig(this, null)
  sheet: ReturnType<typeof atlas>
  falloff = gradient()
  materials: Record<Material, T.Material>
  mat = new T.Matrix4()
  constructor(signRows = 24) {
    this.sheet = atlas(signRows)
    const text = new T.MeshBasicMaterial({ map: this.sheet.tex })
    text.onBeforeCompile = (s) => {
      s.vertexShader =
        'attribute vec4 cell;\n' +
        s.vertexShader.replace(
          '#include <uv_vertex>',
          '#include <uv_vertex>\n vMapUv = vMapUv * cell.zw + cell.xy;'
        )
    }
    const pool = { map: this.falloff, depthWrite: false, transparent: true, side: T.DoubleSide }
    this.materials = {
      lit: new T.MeshLambertMaterial(),
      litMetal: new T.MeshStandardMaterial({ roughness: 0.51, metalness: 0.18 }),
      flat: new T.MeshBasicMaterial({ side: T.DoubleSide }),
      text,
      glass: new T.MeshBasicMaterial({
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.19,
        depthWrite: false,
        forceSinglePass: true,
      }),
      shade: new T.MeshBasicMaterial({ ...pool, opacity: 0.76, forceSinglePass: true }),
      glow: new T.MeshBasicMaterial({
        ...pool,
        blending: T.AdditiveBlending,
        opacity: 0.56,
        forceSinglePass: true,
      }),
      mist: new T.MeshBasicMaterial({ ...pool, opacity: 0.2, forceSinglePass: true }),
    }
  }
  add(shape: Shape, material: Material, p: Part) {
    const key = shape + '-' + material
    let set = this.groups.get(key)
    if (!set) {
      set = { shape, material, pieces: [], animated: [], first: 0 }
      this.groups.set(key, set)
    }
    set.pieces.push(p)
  }
  mount(scene: T.Object3D, cast = false) {
    for (const set of this.groups.values()) {
      const geo = geometry(set.shape)
      const parts = set.pieces
      parts.sort((a, b) => Number(a.anchor.moving) - Number(b.anchor.moving))
      set.first = parts.findIndex((p) => p.anchor.moving)
      set.animated = set.first < 0 ? [] : parts.slice(set.first)
      if (set.material === 'text') {
        geo.setAttribute(
          'cell',
          new T.InstancedBufferAttribute(new Float32Array(parts.flatMap((p) => p.tile!)), 4)
        )
      }
      const mesh = new T.InstancedMesh(geo, this.materials[set.material], parts.length)
      if (cast && !mesh.material.transparent) mesh.layers.enable(1)
      set.batch = mesh
      mesh.frustumCulled = false
      mesh.name = set.shape + '-' + set.material
      if (set.material === 'glow') mesh.renderOrder = 3
      if (set.material === 'glass') mesh.renderOrder = 2
      if (set.animated.length) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      scene.add(mesh)
    }
    this.write(true)
  }
  write(all = false) {
    for (const a of this.rigs) if (all || a.moving) a.update()
    for (const set of this.groups.values()) {
      const mesh = set.batch!
      const parts = all ? set.pieces : set.animated
      if (!parts.length) continue
      const start = all ? 0 : set.first
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i]
        mesh.setMatrixAt(
          start + i,
          p.on && p.anchor.drawn ? this.mat.multiplyMatrices(p.anchor.world, p.m) : zero
        )
        mesh.setColorAt(start + i, p.c)
      }
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(start * 16, parts.length * 16)
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.clearUpdateRanges()
      mesh.instanceColor!.addUpdateRange(start * 3, parts.length * 3)
      mesh.instanceColor!.needsUpdate = true
    }
  }
  dispose() {
    for (const set of this.groups.values()) {
      set.batch?.geometry.dispose()
      set.batch?.dispose()
    }
    for (const m of Object.values(this.materials)) m.dispose()
    this.falloff.dispose()
    this.sheet.tex.dispose()
  }
}
