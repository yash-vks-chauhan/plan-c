import * as T from 'three'
import type { CityUniforms } from './blocks'
import { point, type Location } from '../../src/places'

const vertex = `
  attribute vec3 tile;
  varying vec3 panel;
  varying vec3 world;
  varying vec3 face;
  void main(){
    world=position;face=normal;panel=tile;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const fragment = `
  varying vec3 panel;
  varying vec3 world;
  varying vec3 face;
  uniform float sun;
  uniform float dusk;
  uniform float cinema;
  uniform vec3 compass;
  uniform vec3 skyColor;
  uniform float visibility;
  uniform vec2 focus;
  float seed(vec2 a){
    vec3 p=fract(a.xyx*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float band(float q,float r,float edge){return 1.-smoothstep(r-edge,r+edge,abs(q));}
  void main(){
    vec3 n=normalize(face);
    vec3 v=normalize(cameraPosition*500.-world);
    vec3 refl=reflect(-v,n);
    float direct=max(0.,dot(compass,n));
    float glint=pow(max(0.,dot(refl,compass)),113.);
    float h=smoothstep(20.,324.,world.y);
    float kind=floor(panel.z);
    bool glass=kind==1.;
    bool crown=kind==2.;
    bool limestone=kind==3.;
    bool roof=kind==4.;
    bool gilt=kind==5.;
    vec2 size=glass?vec2(1.62,3.94):limestone?vec2(2.316,3.8342):vec2(2.146,3.65);
    vec2 grid=panel.xy/size;
    if(limestone)grid.y-=18.944/size.y;
    vec2 cell=fract(grid)-.5;
    vec2 deriv=clamp(fwidth(grid)*.475,vec2(.005),vec2(.372));
    float fade=1.-smoothstep(.511,1.451,max(fwidth(grid).x,fwidth(grid).y));
    float q=seed(floor(grid));
    float group=seed(floor(grid*vec2(.23,1.)));
    float level=seed(vec2(floor(grid.y),86.1));
    float lum=smoothstep(.544,.734,q*.238+group*.411+level*.381)*mix(.23,.948,fade);
    vec3 glow=mix(vec3(.619,.786,.886),vec3(.976,.791,.532),step(.493,fract(group*14.33)));
    float skyline=seed(vec2(floor(atan(refl.z,refl.x)*129.),41.));
    float cloud=sin(52.*refl.y+4.3*refl.z+cos(14.*refl.x)*1.24);
    vec3 sheen=mix(vec3(.052,.123,.192),vec3(.218,.367,.477),sun);
    sheen+=skyColor*(.251+.052*cloud+.233*h);
    sheen*=.37+.63*smoothstep(-.2,.036,refl.y+skyline*.12);
    sheen+=vec3(.95,.396,.164)*pow(max(0.,dot(compass,refl)),5.8)*dusk*.693;
    vec3 light=vec3(.981,.842,.642)*(sun*.537+.123)+vec3(.847,.234,.056)*dusk*.638;
    vec3 shadow=vec3(.257,.333,.478)+vec3(.246,.219,.173)*sun;
    vec3 base=limestone?vec3(.998,.93,.813):gilt?vec3(.853,.518,.209):vec3(.944,.852,.73);
    vec3 stone=base*(shadow+light*direct)*(.68+.32*h)*(.966+.047*q);
    stone+=.046*lum*(1.-sun);
    if(glass||crown)stone=sheen*.616+vec3(.112,.128,.136)+.262*direct;
    vec3 windowColor=mix(sheen,glow*(.768+q*.286),lum*(1.-.894*sun));
    if(!glass)windowColor*=.816;
    if(glass)windowColor*=.91+.123*group;
    float ux=glass?.471:.288,uy=glass?.41:.322;
    float mask=band(cell.x,ux,deriv.x)*band(cell.y,uy,deriv.y);
    if(!glass){
      mask*=.296+.704*smoothstep(-.48,-.224,cell.y);
      stone+=vec3(.091,.079,.061)*band(cell.x,.412,deriv.x)*fade;
      float rib=band(fract(grid.x*.25)-.5,.047,deriv.x*.26);
      stone*=1.-rib*.28*fade;
    }
    if(limestone){
      float field=world.y>18.94&&world.y<68.87?1.:.0;
      float arch=band(length(vec2(cell.x,max(.0,cell.y-.106)*1.532)),.293,max(deriv.x,deriv.y));
      float recess=arch*band(cell.y+.04,.351,deriv.y);
      mask=mix(recess,mask,field);
      float lintel=band(cell.y+.343,.021,deriv.y)+band(cell.y-.338,.023,deriv.y);
      float reveal=band(cell.x,.322,deriv.x)*band(cell.y,.361,deriv.y);
      stone*=1.+.22*lintel*fade-.23*reveal*fade;
      stone*=1.132+.133*band(cell.x,.412,deriv.x);
      float joint=band(fract(panel.y*2.085)-.5,.03,deriv.y*4.);
      stone*=1.-joint*.161*fade;
      float mullion=band(cell.x,.019,deriv.x)+band(cell.y-.044,.022,deriv.y);
      windowColor=mix(windowColor,vec3(.088,.122,.137),min(.68,mullion*.46)*fade);
    }
    vec3 color=mix(stone,windowColor,mix(glass?.864:.37,mask,fade));
    if(glass){
      float strip=band(fract(grid.y*.2)-.5,.027,deriv.y*.2);
      color*=1.-strip*.216;
    }
    color+=glint*mix(.19,.91,sun+dusk)*vec3(1.,.869,.646);
    if(crown)color=mix(stone,vec3(.71,.79,.862),.29+.31*h)+glint*.438;
    if(kind==6.){
      float row=floor(panel.y*2.022);
      vec2 block=vec2(panel.x*.75+mod(row,2.)*.5,panel.y*2.022);
      float tint=seed(floor(block));
      float grout=band(fract(block.y)-.5,.454,deriv.y*2.)*band(fract(block.x)-.5,.481,deriv.x*1.53);
      color=vec3(.759,.69,.567)*(shadow+light*direct)*(.849+tint*.204)*(.754+grout*.246);
      color+=vec3(.144,.083,.042)*dusk;
    }
    if(kind==7.||kind==8.){
      vec2 uv=world.xz;
      vec2 q=uv*vec2(.818,1.52);
      vec2 edge=clamp(fwidth(q)*.6,vec2(.008),vec2(.28));
      float mask=band(fract(q.x)-.5,.476,edge.x)*band(fract(q.y)-.5,.453,edge.y);
      float tile=seed(floor(q));
      vec3 walk=vec3(.829,.796,.723)*(.848+tile*.139)*(.836+.164*mask);
      float row=.957+.055*sin(uv.x*1.221+uv.y*.757);
      vec3 grass=mix(vec3(.254,.389,.152),vec3(.481,.558,.212),.292*tile+.382)*row;
      color=(kind==7.?grass:walk)*(shadow+light*max(.276,abs(compass.y)));
    }
    if(roof){
      color=mix(vec3(.157,.236,.321),vec3(.72,.71,.664),sun)*(.89+.178*group);
      color+=vec3(.296,.137,.054)*dusk;
    }
    float dist=distance(cameraPosition*500.,world);
    float mist=cinema>.5?1.-exp(-max(0.,dist-40.)/visibility):.113;
    color=mix(color,skyColor,clamp(mist*.812,0.,.866));
    if(cinema>.5)color=pow(max(color,vec3(.001)),vec3(2.2));
    gl_FragColor=vec4(color,1.);
  }`
type Point = [number, number, number]
export const WALL = 0,
  GLASS = 1,
  STEEL = 2,
  LIMESTONE = 3,
  ROOF = 4,
  BRONZE = 5,
  MASONRY = 6,
  LAWN = 7,
  WALK = 8
export class Architecture {
  positions: number[] = []
  normals: number[] = []
  panels: number[] = []
  section(at: Location, yaw = 0) {
    const xyz = ([x, y, z]: Point) => {
      const q = point(at, x, y, z, yaw)
      return new T.Vector3(q.x, q.y, q.z)
    }
    const face = (points: Point[], kind: number) => {
      const pts = points.map(xyz)
      const norm = new T.Triangle(pts[0], pts[1], pts[2]).getNormal(new T.Vector3())
      const axis = pts[1].clone().sub(pts[0]).setY(0).normalize()
      const span = pts[1].distanceTo(pts[0])
      const spacing = kind === LIMESTONE && span > 5.3 ? (Math.round(span / 2.316) * 2.316) / span : 1
      const emit = (p: T.Vector3) => {
        this.positions.push(p.x, p.y, p.z)
        this.normals.push(norm.x, norm.y, norm.z)
        this.panels.push(p.clone().sub(pts[0]).dot(axis) * spacing, kind === ROOF ? p.z : p.y, kind)
      }
      for (let i = 1; i < pts.length - 1; i++) {
        emit(pts[0])
        emit(pts[i])
        emit(pts[i + 1])
      }
    }
    const extrude = (outline: number[][], base: number, h: number, kind: number, top?: number[][]) => {
      const lo = outline.map(([x, z]): Point => [x, base, z])
      const hi = (top ?? outline).map(([x, z]): Point => [x, h, z])
      for (let i = 0; i < outline.length; i++) {
        const j = (i + 1) % lo.length
        face([lo[i], lo[j], hi[j], hi[i]], kind)
      }
      face(hi, ROOF)
    }
    const box = (
      x: number,
      z: number,
      start: number,
      end: number,
      w: number,
      d: number,
      kind = WALL,
      tw = w,
      td = d
    ) => {
      const edges = (w: number, d: number) => [
        [x - w / 2, z + d / 2],
        [x + w / 2, z + d / 2],
        [x + w / 2, z - d / 2],
        [x - w / 2, z - d / 2],
      ]
      extrude(edges(w, d), start, end, kind, edges(tw, td))
    }
    return { face, box, extrude }
  }
  build(uniforms: CityUniforms) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('tile', new T.Float32BufferAttribute(this.panels, 3))
    g.computeBoundingSphere()
    const material = new T.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
      side: T.DoubleSide,
    })
    const mesh = new T.Mesh(g, material)
    mesh.layers.enable(1)
    return {
      mesh,
      dispose() {
        g.dispose()
        material.dispose()
      },
    }
  }
}
