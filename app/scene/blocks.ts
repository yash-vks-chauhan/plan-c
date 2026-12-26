import * as T from 'three'
import { clamp } from '../../src/corridor'
import { districts, type Atlas, type Cell } from '../../src/district'
import { doorway } from '../../src/explore'
import { overWater } from '../../src/crossings'
import { onViaduct, pedestrianBridge, visibleLot } from '../../src/rail-geometry'
import { random } from './model'
import { parkland } from './grove'
import { slots, stairMask } from './passage'
import { customRoof, times, grid, point, union, livonia, liberty } from '../../src/places'

/** Compact, unlit surfaces with a shared local daylight model. Positions
 * are in meters. Channel z holds a material number plus a per-lot variation.
 * x,y are metre UVs. The fourth channel stores light or street width. */
export function cityUniforms() {
  return {
    sun: { value: 0 },
    dusk: { value: 0 },
    wet: { value: 0 },
    cinema: { value: 0 },
    mirror: { value: 0 },
    skyColor: { value: new T.Vector3(0.14, 0.225, 0.342) },
    compass: { value: new T.Vector3(-0.711, 0.19, -0.594).normalize() },
    visibility: { value: 1320 },
    reflection: { value: null as T.Texture | null },
    screen: { value: new T.Vector2(1, 1) },
    radius: { value: 0 },
    focus: { value: new T.Vector2() },
    street: { value: 0 },
    clock: { value: 0 },
    density: { value: 0 },
    occluders: { value: null as T.DepthTexture | null },
    canopyDepth: { value: null as T.DepthTexture | null },
    sunMatrix: { value: new T.Matrix4() },
    spill: { value: Array.from({ length: 12 }, () => new T.Vector4(0, 0, 0, 0)) },
    openings: { value: Array.from({ length: slots }, () => new T.Vector4(0, 0, 0, 0)) },
  }
}
export type CityUniforms = ReturnType<typeof cityUniforms>
const vertexShader = `
  attribute vec4 detail;
  attribute vec3 lot;
  varying float height;
  varying vec4 code;
  varying vec3 xyz;
  uniform vec2 focus;
  uniform float radius;
  void main(){
    code=detail;
    xyz=position;
    height=lot.z;
    if(height>.5){
      float d=length(lot.xy-focus);
      // Keep each entire lot rigid as its detail changes.
      float factor=height>57.5?1.-smoothstep(radius*.87,radius*.94+1.,d):1.-smoothstep(radius*.75,radius+1.,d);
      xyz.y=xyz.y*factor-(1.-factor)*.28;
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(xyz,1.);
  }`
const fragmentShader = `
  varying float height;
  varying vec4 code;
  varying vec3 xyz;
  uniform float sun;
  uniform float street;
  uniform float density;
  uniform float cinema;
  uniform float mirror;
  uniform float dusk;
  uniform float wet;
  uniform vec3 skyColor;
  uniform vec3 compass;
  uniform float visibility;
  uniform sampler2D reflection;
  uniform vec2 screen;
  uniform float clock;
  uniform vec2 focus;
  uniform sampler2D occluders;
  uniform sampler2D canopyDepth;
  uniform mat4 sunMatrix;
  uniform vec4 spill[12];
  ${stairMask}
  float seed(vec2 p) {
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise2(vec2 p){
    vec2 q=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(seed(q),seed(q+vec2(1.,0.)),f.x),mix(seed(q+vec2(0.,1.)),seed(q+1.),f.x),f.y);
  }
  vec3 tint(vec3 night,vec3 day){return mix(night,day,sun);}
  float stripe(float v,float w,float edge) {
    return 1.-smoothstep(w-edge,w+edge,abs(v));
  }
  float softMask(sampler2D depths,vec3 q,float bias){
    vec2 tile=vec2(textureSize(depths,0)), f=fract(q.xy*tile-.5);
    vec2 a=q.xy-f/tile,b=a+1./tile;
    vec4 z=vec4(texture2D(depths,a).r,texture2D(depths,vec2(b.x,a.y)).r,
        texture2D(depths,vec2(a.x,b.y)).r,texture2D(depths,b).r);
    vec4 mask=step(z,vec4(q.z-bias));
    return mix(mix(mask.r,mask.g,f.x),mix(mask.b,mask.a,f.x),f.y);
  }
  float shadowAt(vec3 p){
    vec3 q=(sunMatrix*vec4(p,1.)).xyz*.5+.5;
    vec2 edge=abs(q.xy-.5);
    float fade=1.-smoothstep(.363,.499,max(edge.x,edge.y));
    if(fade<=0.)return 0.;
    float roof=softMask(occluders,q,.000409);
    float shade=softMask(canopyDepth,q,.000259)*.773;
    return fade*(roof+shade*(1.-roof));
  }
  // Short pools of light from nearby entrances, lamps and shop windows.
  // The positions are shared with the geometry so the light stays anchored
  // to the ground while the camera and wet reflections move around it.
  vec3 sidewalkLight(vec3 p){
    vec3 glow=vec3(0.);
    for(int i=0;i<12;i++){
      vec4 lamp=spill[i];
      vec2 offset=lamp.xy-p.xz;
      float falloff=max(0.,1.-(dot(offset,offset)+p.y*p.y*1.57)*lamp.z);
      vec3 hue=lamp.w<0.?vec3(.054,.216,.202):vec3(.291,.179,.073);
      glow+=hue*(abs(lamp.w)*falloff*falloff);
    }
    return min(glow,vec3(.387,.284,.231));
  }
  void main(){
    vec2 uv=code.xy;
    float s=fract(code.z);
    float k=floor(code.z);
    if(mirror>.5 && xyz.y<.3) discard;
    float lit=code.w;
    float curb=abs(uv.y);
    float dx=max(fwidth(uv.x),.005),dy=max(fwidth(uv.y),.005);
    float px=max(dx,dy);
    vec3 normal=normalize(cross(dFdx(xyz),dFdy(xyz)));
    float alignment=max(0.,dot(compass,normal));
    float shade=0.;
    if(street>.5 || density>165.) shade=shadowAt(xyz);
    vec3 c;
    if(k==0.){
      // Tar membranes, light roof coatings, drainage runs and access hatches.
      float albedo=fract(s*3.851);
      c=tint(mix(vec3(.105,.139,.206),vec3(.327,.37,.431),albedo),
             mix(vec3(.358,.355,.341),vec3(.877,.851,.772),albedo));
      vec2 tile=vec2(.772*uv.x+.636*uv.y,.772*uv.y-.636*uv.x);
      vec2 box=abs(fract(tile*.096+vec2(s))-.5);
      float spec=1.-smoothstep(.2,2.6,px);
      float pipe=stripe(box.y-.194,.016,px*.041)+stripe(box.x-.063,.009,px*.041);
      c*=1.-spec*.14*pipe;
      c*=.93+.123*seed(floor(tile*vec2(.467,.15)));
      c*=mix(.63,1.02,lit);
    }else if(k==1.){
      bool high=height>54.;
      bool stone=s<.39;
      bool glass=high?s>.39:s>.84;
      float lot=fract(s*31.118);
      vec3 brick=stone?mix(vec3(.619,.546,.476),vec3(.877,.826,.726),lot)
                      :mix(vec3(.443,.269,.203),vec3(.745,.472,.352),lot);
      vec3 blue=stone?vec3(.237,.283,.357):vec3(.278,.222,.245);
      float rise=smoothstep(0.,126.,xyz.y);
      c=tint(blue,brick)*(.88+.191*fract(s*7.13))*(.727+.176*smoothstep(0.,28.,xyz.y)+.123*rise);
      c*=mix(lit,.787+.278*alignment,cinema)*(1.-shade*.335*sun);
      if(!glass&&px<.33){
        vec2 mortar=vec2(uv.x*2.25+floor(uv.y*5.9)*.5,uv.y*5.9);
        c*=1.+(seed(floor(mortar))*.138-.069)*(1.-smoothstep(.11,.32,px));
        c+=.039*max(step(.935,fract(mortar.x)),step(.91,fract(mortar.y)))*(1.-smoothstep(.01,.106,px));
      }
      vec2 size=glass?vec2(1.62+lot*.44,3.81):vec2(2.29+lot*.77,high?3.57:3.26);
      vec2 cells=uv/size;
      vec2 q=fract(cells);
      vec2 id=floor(cells)+s*vec2(47.,96.);
      float unit=seed(id);
      float suite=seed(floor(cells*vec2(.184,1.))+s*63.);
      float floorSeed=seed(vec2(floor(cells.y),s*41.9));
      float fade=1.-smoothstep(.43,1.62,max(dx/size.x,dy/size.y));
      float u=glass?.461:.267+lot*.073,v=glass?.404:.304;
      vec2 aa=clamp(vec2(dx,dy)/size*.531,vec2(.007),vec2(.41));
      float windowBox=stripe(q.x-.5,u,aa.x)*stripe(q.y-.528,v,aa.y);
      float occupancy=high?unit*.23+suite*.423+floorSeed*.356:unit*.56+suite*.268+floorSeed*.186;
      float bright=smoothstep(.562,.69,occupancy);
      vec3 warm=vec3(1.,.796,.519),cool=vec3(.624,.789,.866);
      vec3 luminous=mix(cool,warm,step(glass?.71:.36,fract(3.617*suite+floorSeed*.38)));
      vec3 eye=normalize(xyz-cameraPosition*500.);
      vec3 ray=reflect(eye,normal);
      float score=clamp(dot(ray,compass),0.,1.);
      float skyMask=smoothstep(-.211,.19,ray.y+.14*rise);
      float clouds=sin(ray.y*28.+2.7*sin(ray.x*19.))*.057;
      vec3 reflected=mix(vec3(.093,.158,.221),vec3(.21,.32,.397),sun)+skyColor*(.185+skyMask*(.31+clouds)+.166*rise);
      reflected+=vec3(1.,.472,.215)*dusk*(.427*pow(score,9.)+.427*pow(score,124.));
      reflected*=.79+.23*lot+.081*floorSeed;
      vec3 dull=tint(vec3(.086,.134,.178),vec3(.191,.244,.277)+unit*.097);
      vec3 windowHue=mix(dull,reflected,glass?.937:.374);
      if(glass){
        c=mix(vec3(.129,.173,.224),vec3(.382,.412,.418),sun)*(.71+.639*lot+.228*rise);
        c+=reflected*.26;
      }
      float gleam=bright*(1.-sun*.92)*mix(.21,1.,fade);
      vec3 emission=luminous*(.701+.198*unit+.165*suite);
      // Interior depth. A grazing ray sees curtains and the side wall
      // before the back wall. Blinds and shades vary by room.
      float closePane=(1.-smoothstep(.044,.283,px))*cinema;
      if(closePane>.001&&windowBox>.02){
        vec3 tangent=vec3(-normal.z,0.,normal.x);
        vec2 direction=vec2(dot(eye,tangent),eye.y)/max(.244,abs(dot(eye,normal)));
        vec2 inside=(q-vec2(.5,.528))/vec2(u,v);
        vec2 back=inside+direction*vec2(.618,.517);
        float blind=step(.73,fract(unit*71.89))*step(.83-.941*unit,inside.y);
        float slat=stripe(fract(uv.y*9.12)-.5,.146,min(.45,dy*5.));
        float wall=smoothstep(.96,1.027,max(abs(back.x),abs(back.y)));
        float panel=stripe(abs(back.x)-.59,.076,aa.x*.615)*step(.68,unit);
        float lamp=stripe(back.y-.696,.044,aa.y)*stripe(back.x,.497,aa.x);
        float room=(.879-.297*wall-.164*panel+.295*lamp)*(.976-.182*blind*(.53+slat));
        emission*=mix(1.,room,closePane);
        windowHue*=1.-closePane*(.123*wall+.1*panel);
      }
      windowHue=mix(windowHue,emission,gleam*.939);
      float mullion=stripe(q.x-.5,.014,dx*.2)+stripe(q.y-.59,.015,dy*.16);
      windowHue*=1.-min(.48,mullion*.41)*(1.-smoothstep(.042,.21,px));
      c=mix(c,windowHue,mix(glass?.791:.343,windowBox,fade));
      float band=stripe(fract(cells.y*.16667)-.5,.025,aa.y*.19);
      if(lot>.653)c=mix(c,c*.489+.059,band*(1.-smoothstep(1.8,5.3,dy))*.684);
      if(glass&&lot<.355)c*=.84+.16*stripe(fract(cells.x*.25)-.5,.446,aa.x*.25);
      if(!glass)c+=(.028+.024*sun)*stripe(q.y,.045,aa.y)*fade;
      c*=1.-.156*(1.-smoothstep(.021,.463,height-xyz.y));
      if(xyz.y<3.24&&s>.45){
        float within=stripe(q.x-.527,.439,aa.x);
        float rail=stripe(xyz.y-1.113,.033,max(.008,dy*.48))+stripe(xyz.y-2.41,.037,max(.008,dy*.48));
        float rack=stripe(xyz.y-1.216,.432,dy);
        float bay=seed(floor(vec2(uv.x*4.14,uv.y*4.1)));
        vec3 warmRoom=mix(vec3(.55,.781,.851),vec3(1.,.774,.526),step(.261,fract(s*7.46)));
        vec3 shop=tint(warmRoom*(.641+.324*suite),reflected*.71+warmRoom*.327);
        float goods=(.24+.34*bay)*rack*step(.372,unit)*closePane;
        shop*=1.05-goods-.107*step(.6,q.x)-.28*stripe(q.x-.527,.008,aa.x);
        shop+=vec3(.267,.231,.176)*stripe(xyz.y-2.558,.049,dy);
        shop*=1.-.763*min(1.,rail);
        c=mix(c,shop,within*stripe(xyz.y-1.655,1.034,dy*.712)*fade);
        vec3 tile=tint(vec3(.081,.14,.183),vec3(.139,.271,.265))*(1.41-s*.54);
        c=mix(c,tile,stripe(xyz.y-2.941,.245,dy)*fade);
        c+=.143*stripe(xyz.y-3.203,.027,dy)*fade;
      }
      c*=mix(.76,1.,smoothstep(0.,1.,xyz.y));
    }else if(k==14.){
      // Ballast and gravel beyond the platforms.
      vec2 p=xyz.xz;
      float rock=seed(floor(p*19.34));
      c=tint(vec3(.126,.175,.211),vec3(.414,.383,.327));
      c*=1.+.324*(noise2(p*.13)-.5)+.242*(noise2(p*1.171)-.5)
          +.455*(rock-.5)*(1.-smoothstep(.11,.456,px));
    }else if(k==13.){
      // Mechanical penthouses, vents and small water towers.
      vec3 metal=mix(vec3(.149,.21,.266),vec3(.585,.612,.617),sun);
      c=metal*(.49+.523*lit+.41*s);
      if(s>.65){
        c=tint(vec3(.225,.154,.122),vec3(.461,.282,.184))*(.74+lit*.416);
        c*=1.-.369*stripe(fract(uv.y*1.55)-.5,.046,clamp(.72*dy,.003,.212))*(1.-smoothstep(.25,1.,px));
      }else if(s>.33){
        c*=.718+.291*stripe(fract(uv.y*4.)-.5,.331,min(.3,dy*2.));
      }
    }else if(k==2.){
      float w=abs(lit),dd=clamp(dy*.55,.005,.3);
      c=tint(vec3(.105,.152,.212),vec3(.318,.352,.38));
      c*=1.+.03*seed(floor(uv*3.));
      float side=stripe(curb-w+.5,.075,dd);
      float line=lit>0. ? stripe(curb-.118,.06,dd) : step(.48,fract(uv.x*.165))*stripe(curb,.08,dd);
      float z=step(9.,uv.x);
      float stripes=step(6.2,uv.x)*step(uv.x,9.1)*stripe(fract(uv.y*1.05)-.5,.29,dd)*step(curb,w-.23);
      float intensity=1.-smoothstep(.32,1.6,px);
      c=mix(c,mix(vec3(.57,.69,.78),vec3(.91,.86,.74),sun),max(side*.64,stripes*.87)*intensity);
      c=mix(c,lit>0.?vec3(.99,.73,.26):vec3(.73,.83,.89),z*line*intensity*.85);
      c+=.073*pow(min(1.,curb/w),5.);
      c*=1.-.17*stripe(curb-w,.175,dd);
      float fade=1.-smoothstep(.087,.459,px);
      vec2 p=xyz.xz;
      float gravel=seed(floor(p*51.));
      c*=1.+fade*(.126*(gravel-.5)+.183*(noise2(p*2.819)-.48))
           +.136*(noise2(p*.352)-.5);
      float tracks=.868+.132*smoothstep(.0,.568,abs(mod(curb-.649,1.776)-.864));
      c*=mix(1.,tracks,intensity);
      // Cast-iron manhole cover with a raised rim and diamond tread.
      vec2 local=vec2(mod(uv.x+3.52,34.)-17.,uv.y-.871);
      float lid=length(local);
      if(lid<.56&&px<.371){
        vec2 metal=fract(vec2(local.x-local.y,local.x+local.y)*11.);
        float rim=stripe(lid-.366,.021,max(.009,px*.6));
        float tread=(step(.67,metal.x)+step(.67,metal.y))*(1.-smoothstep(.02,.091,px));
        vec3 iron=tint(vec3(.086,.126,.167),vec3(.181,.177,.159))*(.819+.361*tread+rim*1.023+.18*gravel);
        c=mix(c,iron,stripe(lid,.424,max(.018,px)));
      }
      float drain=step(17.,mod(uv.x+.2,17.74))*stripe(curb-w+.381,.269,dd)*fade;
      c=mix(c,c*(.33+.419*step(.636,fract(uv.x*9.14))),drain);

    }else if(k==3.){
      c=tint(vec3(.29,.365,.431),vec3(.73,.697,.618));
      vec2 joint=vec2(uv.x*.49,(curb-lit)*.64);
      c*=.94+.084*seed(floor(joint));
      c-=.069*max(step(.979,fract(joint.x)),step(.969,fract(joint.y)))*(1.-smoothstep(.1,.7,px));
      c+=.062*stripe(curb-lit-.17,.148,max(.012,dy*.5));
    }else if(k==4.){
      // Patches of sun-scorched grass and cooler soil beneath the crown.
      // Break up the lawn at three scales, blending to one at altitude.
      vec2 p=xyz.xz;
      float lo=noise2(p*.169);
      float mid=noise2(p*1.297);
      float tufts=noise2(p*8.23);
      float closeUp=1.-smoothstep(.035,.263,px);
      float textureFade=1.-smoothstep(.47,2.87,px);
      float dry=smoothstep(.39,.803,.68*lo+.32*mid);
      vec3 turf=mix(vec3(.294,.489,.233),vec3(.561,.583,.284),dry*textureFade);
      c=tint(vec3(.073,.203,.169)*(1.+.16*lo),turf);
      c*=1.+.169*(mid-.47)*textureFade
          +.315*(tufts-.47)*closeUp+.176*(seed(floor(p*52.))-.5)*closeUp;
      c*=1.-.21*shade;

    }else if(k==5.){
      c=tint(mix(vec3(.058,.241,.227),vec3(.146,.484,.32),s),
             mix(vec3(.19,.437,.213),vec3(.61,.75,.22),s))*lit;
    }else if(k==6.){
      c=tint(vec3(.125,.132,.148),vec3(.32,.25,.19));
    }else if(k==7.){
      c=tint(vec3(.08,.115,.17),vec3(.305,.315,.324));
    }else if(k==8.){
      // Rows of bays and occasional parked vehicles. Only the outside
      // perimeter and dominant orientation of a lot are geographic.
      float cs=cos(lit),sn=sin(lit);
      vec2 rows=mat2(cs,-sn,sn,cs)*uv/vec2(2.77,15.8);
      vec2 q=fract(rows);
      float r=abs(q.y-.5);
      float fade=1.-smoothstep(1.1,3.9,px);
      c=tint(vec3(.146,.198,.277),vec3(.456,.469,.475));
      float mark=max(stripe(q.x-.5,.024,min(.13,px*.13))*step(.18,r),stripe(r-.49,.009,min(.05,px*.022)));
      c+=.288*mark*fade;
      vec2 uv2=abs(vec2(fract(q.x+.5)-.5,r-.335));
      float n=seed(floor(rows+vec2(.5,0.))+step(.5,q.y)*137.);
      float car=stripe(uv2.x,.327,min(.12,px*.18))*stripe(uv2.y,.131,min(.04,px*.045))*step(.47,n);
      vec3 body=mix(vec3(.18,.25,.31),vec3(.84,.82,.81),fract(n*16.));
      if(n>.936)body=vec3(.79,.28,.21);
      if(uv2.y>.047&&uv2.y<.091)body*=.47;
      c=mix(c,body*(.52+.48*sun),car*fade);
    }else if(k==9.){
      vec2 p=uv*.855;
      c=tint(vec3(.34,.348,.406),vec3(.754,.698,.631))*(.908+.104*seed(floor(p)));
      c-=.08*step(.948,max(fract(p.x),fract(p.y)))*(1.-smoothstep(.1,.41,px));
    }else if(k==12.) {
      vec2 slabs = floor(uv*vec2(.611,.76));
      vec2 joints = fract(uv*vec2(.611,.76));
      c=tint(vec3(.291,.348,.407),vec3(.715,.693,.626))*(.924+.089*seed(slabs));
      c-=.088*max(step(.976,joints.x),step(.979,joints.y))*(1.-smoothstep(.09,.52,px));
    }else{
      c=tint(vec3(.167,.179,.213),vec3(.423,.381,.353));
      float stone=seed(floor(xyz.xz*17.));
      c*=1.+.396*(stone-.5)*(1.-smoothstep(.11,.633,px))+.176*(noise2(uv*.69)-.52);
      float tie=stripe(fract(uv.x*1.526)-.5,.167,min(.2,dx*.55))*step(curb,1.26);
      c*=1.-.51*tie*(1.-smoothstep(.16,.75,px));
      float rail=stripe(curb-.72,.099,min(.197,dy*.51));
      c=mix(c,tint(vec3(.44,.51,.57),vec3(.82,.81,.75)),rail*(1.-smoothstep(.6,1.55,dy)));
      c*=1.-.248*step(1.44,curb);
    }
    if(k==3.||k==9.||k==12.){
      vec2 p=xyz.xz;
      float aggregate=seed(floor(p*51.23));
      float weather=noise2(p*.813);
      float detail=1.-smoothstep(.061,.314,px);
      c*=1.+.122*(weather-.5)+.089*(aggregate-.5)*detail;
      c*=1.-.098*smoothstep(.71,.93,noise2(p*3.712))*detail;
    }
    if(k!=1.) c*=1.-shade*mix(vec3(.18,.16,.105),vec3(.369,.304,.23),sun);
    float d=distance(focus,xyz.xz);
    if(cinema>.5&&street>.5&&xyz.y<.3&&d<54.&&stairwell(xyz.xz))discard;
    vec3 fog=tint(vec3(.12,.208,.307),vec3(.72,.802,.84));
    float haze=mix(.18*smoothstep(370.,1800.,d),smoothstep(26.,510.,d)*.83,street);
    if(cinema>.5){
      float distanceToEye=distance(cameraPosition*500.,xyz);

      float high=smoothstep(0.,166.,xyz.y);
      c*=mix(vec3(.648,.676,.736),vec3(.934,.884,.819),sun);
      c+=vec3(.86,.379,.089)*dusk*alignment*(.148+.23*high)*(1.-shade*.87);
      c+=vec3(.184,.239,.336)*sun*alignment*.428*(1.-shade*.54);
      if(k==0.||k==1.){
        float b=max(c.r,max(c.g,c.b));
        c*=.856+high*.071+.132*smoothstep(.372,.616,b);
        c+=skyColor*high*.109;
      }
      if(street>.5&&sun<.981&&xyz.y<6.7&&d<59.){
        vec3 light=sidewalkLight(xyz)*(1.-smoothstep(35.,59.,d));
        c+=light*(1.-sun*.96)*(k==1.?.49:1.)*(.69+1.271*c);
      }
      if(mirror<.5&&k>1.5&&k<12.5&&k!=4.&&wet>.008){
        vec2 at=gl_FragCoord.xy/screen;
        float grain=seed(floor(xyz.xz*vec2(12.151,6.636)));
        float moisture=noise2(xyz.xz*.558)*.706+noise2(xyz.xz*2.344)*.294;
        float puddle=smoothstep(.424,.767,moisture+.103*(grain-.5));
        float ripple=sin(xyz.z*2.14+sin(xyz.x*7.754))*.001632;
        vec2 dv=vec2((grain-.5)*.006,(grain-.49)*.043+ripple)*(1.21-.97*puddle);
        vec2 r=vec2(at.x,1.-at.y)+dv;
        vec3 shine=texture2D(reflection,r).rgb*.553;
        shine+=texture2D(reflection,r+vec2(.0023,.0176)).rgb*.237;
        shine+=texture2D(reflection,r-vec2(.0023,.0176)).rgb*.21;
        float alpha=wet*(.17+.223*grain+.287*puddle)*(.52+.48*smoothstep(0.,6.,distanceToEye));
        float concrete=(k==3.||k==9.||k==12.)?1.:0.;
        vec3 spec=pow(max(shine,vec3(.0001)),vec3(.498));
        float sunlit=smoothstep(.196,.582,max(max(spec.r,spec.g),spec.b));
        c=mix(c*(.847+.075*concrete-.123*puddle),spec,alpha*(1.-.44*concrete)*(.84+.31*sunlit));
      }
      float mist=1.-exp(-max(0.,distanceToEye-41.)/visibility);
      c=mix(c,skyColor,mist*(.884-.204*high));
      gl_FragColor=vec4(pow(max(c,vec3(.001)),vec3(2.2)),1.);
    }else gl_FragColor=vec4(mix(c,fog,haze),1.);
  }`

// Indexed, flat-shaded batches. Each neighborhood cell is one draw call.
class MeshData {
  pos: number[] = []
  info: number[] = []
  idx: number[] = []
  lot: number[] = []
  center = [0, 0, 0]
  constructor(readonly buildings = false) {}
  add(x: number, y: number, z: number, u: number, v: number, kind: number, light = 1) {
    this.pos.push(x, y, z)
    this.info.push(u, v, kind, light)
    if (this.buildings) this.lot.push(this.center[0], this.center[1], this.center[2])
  }
  quad() {
    const n = this.pos.length / 3
    this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  face(ring: T.Vector2[], height: number, code: number, lum = 1) {
    const n = this.pos.length / 3
    for (const p of ring) this.add(p.x, height, p.y, p.x, p.y, code, lum)
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(ring, [])) this.idx.push(n + a, n + b, n + c)
  }
  ribbon(
    x: number,
    z: number,
    endX: number,
    endZ: number,
    half: number,
    y: number,
    kind: number,
    light: number,
    atStart: number,
    atEnd: number
  ) {
    const dx = endX - x,
      dz = endZ - z,
      length = Math.hypot(dx, dz)
    if (length < 0.1) return
    const a = (dz * half) / length,
      b = (-dx * half) / length
    this.quad()
    this.add(x + a, y, z + b, atStart, half, kind, light)
    this.add(x - a, y, z - b, atStart, -half, kind, light)
    this.add(endX - a, y, endZ - b, atEnd, -half, kind, light)
    this.add(endX + a, y, endZ + b, atEnd, half, kind, light)
  }
  mesh(mat: T.Material) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('detail', new T.Float32BufferAttribute(this.info, 4))
    g.setAttribute(
      'lot',
      new T.Int16BufferAttribute(this.buildings ? this.lot : new Int16Array(this.pos.length), 3)
    )
    g.setIndex(this.idx)
    g.computeBoundingSphere()
    return new T.Mesh(g, mat)
  }
}
function contour(points: Int16Array) {
  const ring: T.Vector2[] = []
  for (let i = 0; i < points.length; i += 2)
    ring.push(new T.Vector2(points[i] * 0.5, points[i + 1] * 0.5))
  return ring
}
function ground(atlas: Atlas, mat: T.Material) {
  const d = new MeshData()
  for (const park of atlas.parks) d.face(contour(park.points), 0.08, 4.34)
  // The steps and pedestrian plaza span three mapped surfaces. A continuous
  // granite apron receives the reflected billboards in the foreground.
  d.face(
    [
      [-21.43, -27.3],
      [20.91, -27.3],
      [21.95, 36.81],
      [-10.115, 36.81],
    ].map(([x, z]) => {
      const p = point(times, x, 0, z, grid)
      return new T.Vector2(p.x, p.z)
    }),
    0.119,
    9
  )
  for (const [w, h] of [
    [3.411, 91.75],
    [48.176, 3.08],
  ]) {
    d.face(
      [
        [-w, -h],
        [w, -h],
        [w, h],
        [-w, h],
      ].map(([x, z]) => {
        const p = point(union, x, 0, z, grid)
        return new T.Vector2(p.x, p.z)
      }),
      w > 10 ? 0.118 : 0.12,
      9
    )
  }
  for (const st of districts)
    for (const g of st.gates) {
      if (g.street === pedestrianBridge) continue
      const { x, z } = doorway(g, atlas),
        len = g.type === 'Station House' ? 7.5 : 5.8
      const dx = Math.cos(g.heading) * len,
        dz = Math.sin(g.heading) * len
      d.ribbon(x - dx, z - dz, x + dx, z + dz, len * 0.93, 0.144, 12, 1, -len, len)
    }
  d.face(
    [
      [-192, 7.42],
      [-143, 7.72],
      [-143, 26.52],
      [-37.91, 26.74],
      [-37.76, 72.35],
      [372, 74.12],
      [377, 7.38],
      [-192, 7.07],
    ].map(([x, z]) => {
      const p = point(livonia, x, 0, z, 1.37745)
      return new T.Vector2(p.x, p.z)
    }),
    0.064,
    14
  )
  for (const patch of atlas.surfaces) {
    if (patch.kind <= 2) {
      d.face(contour(patch.points), 0.083 + patch.kind * 0.009, 7 + patch.kind, patch.angle)
      continue
    }
    const p = patch.points
    let at = 0
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2] / 2,
        z = p[i - 1] / 2,
        u = p[i] / 2,
        v = p[i + 1] / 2
      const next = at + Math.hypot(u - x, v - z)
      if (!overWater(x, z, u, v) && !onViaduct(x, z, u, v))
        d.ribbon(x, z, u, v, 1.68, 0.115, 7 + patch.kind, 1, at, next)
      at = next
    }
  }
  for (const r of atlas.roads) {
    // The centerline file includes cycleways running on bridge decks.
    if (r.name === 'Unnamed St' && Math.hypot(r.x - liberty.x, r.z - liberty.z) < 260) continue
    if (
      r.name === pedestrianBridge ||
      /^(?:Brooklyn|Williamsburg|Manhattan|Ed Koch|Queensboro) (?:Br|Queensboro)/i.test(r.name)
    )
      continue
    const half = r.width / 2,
      p = r.points
    let at = 0
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2] * 0.5,
        z = p[i - 1] * 0.5,
        dx = p[i] * 0.5 - x,
        dz = p[i + 1] * 0.5 - z
      const length = Math.hypot(dx, dz)
      if (length < 0.1) continue
      const ex = dx / length,
        ez = dz / length
      const r0 = Math.min(0.75, half * 0.2)
      const w = clamp(half * 0.46, 1.6, 3.35)
      d.ribbon(
        x - ex * w,
        z - ez * w,
        x + dx + ex * w,
        z + dz + ez * w,
        half + w,
        0.125,
        3.5,
        half,
        at - w,
        at + length + w
      )
      const a = i === 2 ? 0 : r0,
        b = i === p.length - 2 ? 0 : r0
      const start = r.length < 30 ? at + 22 : at
      const lit = r.traffic === 2 ? half : -half
      const y = 0.215 + Math.min(half, 13) * 0.003
      // Fold the road UV at the midpoint to put crossings near both ends.
      const ratio = clamp((r.length * 0.5 - at) / length, 0, 1)
      if (r.length > 30 && ratio > 0 && ratio < 1) {
        const mx = x + dx * ratio,
          mz = z + dz * ratio
        d.ribbon(x - ex * a, z - ez * a, mx, mz, half, y, 2.1, lit, at - a, r.length / 2)
        d.ribbon(
          mx,
          mz,
          x + dx + ex * b,
          z + dz + ez * b,
          half,
          y,
          2.1,
          lit,
          r.length / 2,
          r.length - at - length - b
        )
      } else {
        const first = ratio === 0 && r.length > 30 ? r.length - at + a : start - a
        const last = ratio === 0 && r.length > 30 ? r.length - at - length - b : start + length + b
        d.ribbon(
          x - ex * a,
          z - ez * a,
          x + dx + ex * b,
          z + dz + ez * b,
          half,
          y,
          2.1,
          lit,
          first,
          last
        )
      }
      at += length
    }
  }
  return d.mesh(mat)
}
function lots(cell: Cell, mat: T.Material) {
  const d = new MeshData(true)
  const rand = random(cell.key)
  function shell(ring: T.Vector2[], low: number, top: number, wall: number, roof: number) {
    d.face(ring, top, roof, Math.min(1, 0.45 + top * 0.016))
    let at = 0
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length]
      const dx = b.x - a.x,
        dz = b.y - a.y,
        len = Math.hypot(dx, dz)
      if (!len) continue
      const light = 0.65 + (0.57 * Math.abs(dx * 0.785 + dz * 0.62)) / len
      d.quad()
      d.add(a.x, top, a.y, at, top, wall, light)
      d.add(b.x, top, b.y, at + len, top, wall, light)
      d.add(b.x, low, b.y, at + len, low, wall, light)
      d.add(a.x, low, a.y, at, low, wall, light)
      at += len
      if (low < 0) d.ribbon(a.x, a.y, b.x, b.y, 0.49, 0.17, 7, 0, 0, 1)
    }
  }
  for (const record of cell.buildings) {
    const b = visibleLot(record)
    if (!b) continue
    if (customRoof(b.x, b.z, b.height)) continue
    const ring = contour(b.points)
    const h = b.height || 8.2,
      s = 0.007 + rand() * 0.981
    d.center = [b.x, b.z, h]
    const scale = (amount: number) =>
      ring.map((q) => new T.Vector2(b.x + (q.x - b.x) * amount, b.z + (q.y - b.z) * amount))
    // Keep the recorded height and ground outline. The stepped silhouette
    // above the street wall is a visual interpretation of zoning setbacks.
    const stepped = h > 45 && ring.length <= 18 && rand() < 0.74
    if (stepped) {
      const high = h > 112,
        mid = high ? h * (0.19 + 0.438 * rand()) : h * (0.582 + 0.241 * rand())
      const final = high ? h * (0.77 + 0.162 * rand()) : h
      const setback = 0.684 + 0.196 * rand()
      shell(ring, -0.29, mid, 1 + s, s)
      shell(scale(setback), mid - 0.024, final, 1 + s, s)
      if (high) shell(scale(setback * (0.727 + 0.185 * rand())), final - 0.024, h, 1 + s, s)
    } else shell(ring, -0.29, h, 1 + s, s)
    // Use the distance to the nearest lot edge to fit the mechanical roof.
    if (h < 11 || rand() < (h < 29 ? 0.76 : 0.167)) continue
    let edge = 0,
      angle = 0,
      r = Infinity,
      inside = false
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        p = ring[(i + 1) % ring.length],
        dx = p.x - a.x,
        dz = p.y - a.y
      const dd = dx * dx + dz * dz
      if (dd < 0.001) continue
      if (a.y > b.z !== p.y > b.z && b.x < a.x + ((b.z - a.y) * dx) / dz) inside = !inside
      const f = clamp(((b.x - a.x) * dx + (b.z - a.y) * dz) / dd, 0, 1)
      r = Math.min(r, Math.hypot(b.x - a.x - dx * f, b.z - a.y - dz * f))
      if (dd > edge) {
        edge = dd
        angle = Math.atan2(dz, dx)
      }
    }
    if (stepped) r *= 0.49
    if (!inside || r < 2.2) continue
    const a = Math.cos(angle),
      v = Math.sin(angle)
    const corner = (x: number, z: number) => new T.Vector2(b.x + a * x - v * z, b.z + a * z + v * x)
    function vent(x: number, z: number, w: number, l: number, y: number, height: number, k: number) {
      shell(
        [corner(x - w, z - l), corner(x + w, z - l), corner(x + w, z + l), corner(x - w, z + l)],
        y - 0.02,
        y + height,
        k,
        k
      )
    }
    if (h < 84 && r > 4 && rand() < 0.28) {
      const w = Math.min(2.891, r * 0.444),
        x = w * 0.434
      const tower = Array.from({ length: 9 }, (_, i) =>
        corner(x + w * Math.cos((i * 6.283) / 9), w * Math.sin((i * 6.283) / 9))
      )
      for (const i of [-1, 1])
        for (const j of [-1, 1]) vent(x + i * w * 0.52, j * w * 0.52, 0.116, 0.116, h, 2.439, 13.19)
      shell(tower, h + 2.392, h + 2.39 + w * 1.919, 13.78, 13.15)
      for (let i = 0; i < 9; i++) {
        const q = tower[i],
          p = tower[(i + 1) % 9],
          t = h + 2.39 + w * 1.919
        const n = d.pos.length / 3
        d.idx.push(n, n + 1, n + 2)
        d.add(q.x, t, q.y, 0, 0, 13.29)
        d.add(p.x, t, p.y, 1, 0, 13.29)
        const a = corner(x, 0)
        d.add(a.x, t + w * 0.694, a.y, 0, 1, 13.29)
      }
    } else {
      const width = Math.min(r, 19),
        k = h > 83 ? 3.74 + rand() * 4.275 : 1.273 + rand() * 2.184
      vent(0, 0, width * 0.68, width * 0.384, h, k, 13.374)
      if (r > 5.1) {
        vent(width * 0.14, -width * 0.021, width * 0.408, width * 0.294, h + k, k * 0.433, 13.124)
        vent(-width * 0.177, width * 0.575, width * 0.462, width * 0.154, h, k * 0.649, 13.251)
        vent(width * 0.274, -width * 0.556, width * 0.336, width * 0.127, h, k * 0.487, 13.107)
      }
    }
  }
  return d.mesh(mat)
}
export function neighborhood(atlas: Atlas, uniforms: CityUniforms, cinema = false) {
  const group = new T.Group()
  group.scale.setScalar(0.002)
  const mat = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: T.DoubleSide })
  const groundMesh = ground(atlas, mat)
  group.add(groundMesh)
  const trees = parkland(atlas, cinema)
  const cache = new Map<Cell, T.Mesh>()
  // Opaque buildings, headhouses and viaducts share a cached map. Keep
  // the animated canopy in its own pass so a gust never rebuilds a block.
  const size = window.innerWidth > 740 ? 2048 : 1024
  const targetFor = (n: number) =>
    new T.WebGLRenderTarget(n, n, {
      depthTexture: new T.DepthTexture(n, n),
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    })
  const target = targetFor(size),
    foliage = targetFor(size === 2048 ? 1536 : 864)
  const camera = new T.OrthographicCamera(-0.272, 0.272, 0.272, -0.272, 0.08, 2.65)
  const depth = new T.MeshDepthMaterial({ side: T.DoubleSide, colorWrite: false })
  const sky = new T.Scene()
  const canopy = new T.Scene()
  canopy.scale.copy(group.scale)
  canopy.add(trees.group)
  sky.overrideMaterial = depth
  sky.add(group, canopy)
  const shaded = new T.Vector3()
  const ray = new T.Vector3()
  let shadedX = Infinity,
    shadedZ = Infinity,
    dirty = true,
    leavesAt = -Infinity
  function light(renderer: T.WebGLRenderer, pending: boolean, structures: T.Scene) {
    const { x, y: z } = uniforms.focus.value
    const moving = uniforms.street.value > 0.5
    if (!moving && uniforms.density.value <= 165) return
    ray.copy(uniforms.compass.value)
    ray.y = Math.max(0.386, ray.y)
    ray.normalize()
    const relight = shaded.distanceToSquared(ray) > 0.006
    const relocated = Math.hypot(x - shadedX, z - shadedZ) > 49
    const bake = relocated || relight || (dirty && !pending)
    dirty ||= pending
    const time = uniforms.clock.value
    const wind = moving && uniforms.sun.value > 0.09 && Math.abs(time - leavesAt) > 1 / 16
    if (!bake && !wind) return
    const previous = renderer.getRenderTarget()
    const auto = renderer.autoClear
    try {
      if (bake) {
        shaded.copy(ray)
        shadedX = x
        shadedZ = z
        dirty = pending
        camera.position.set(x * 0.002, 0, z * 0.002).addScaledVector(shaded, 1.37)
        camera.lookAt(x * 0.002, 0, z * 0.002)
        camera.updateMatrixWorld()
        renderer.setRenderTarget(target)
        canopy.visible = groundMesh.visible = false
        renderer.render(sky, camera)
        // Only the opaque anchored meshes carry this extra layer. Keep
        // headlight halos and moving trains out of the cached depth pass.
        camera.layers.set(1)
        renderer.autoClear = false
        structures.overrideMaterial = depth
        renderer.render(structures, camera)
        structures.overrideMaterial = null
        camera.layers.set(0)
        renderer.autoClear = auto
        canopy.visible = groundMesh.visible = true
        uniforms.sunMatrix.value
          .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
          .multiply(group.matrixWorld)
        uniforms.occluders.value = target.depthTexture
      }
      // Use the live wind vertex transform, including the perforated leaf
      // masks. The lower update rate is enough for softly filtered dapple.
      renderer.setRenderTarget(foliage)
      renderer.render(canopy, camera)
      uniforms.canopyDepth.value = foliage.depthTexture
      leavesAt = time
    } finally {
      renderer.autoClear = auto
      camera.layers.set(0)
      structures.overrideMaterial = null
      groundMesh.visible = canopy.visible = true
      renderer.setRenderTarget(previous)
    }
  }
  let order: Cell[] = [],
    previous = ''
  const update = (x: number, z: number, r: number) => {
    const key = r ? Math.floor(x / 45) + '/' + Math.floor(z / 45) + '/' + Math.round(r / 80) : ''
    if (key !== previous) {
      order = r ? atlas.around(x, z, r + 80) : []
      previous = key
      const wanted = new Set(order)
      for (const [c, b] of cache) b.visible = wanted.has(c)
    }
    trees.update(
      order,
      x,
      z,
      r,
      uniforms.clock.value,
      uniforms.sun.value,
      uniforms.street.value > 0.5,
      uniforms.dusk.value,
      uniforms.cinema.value > 0.5,
      uniforms.compass.value
    )
    let created = 0
    for (const c of order) {
      if (cache.has(c) || !(c.buildings.length + c.trees.length)) continue
      const node = lots(c, mat)
      group.add(node)
      cache.set(c, node)
      if (++created >= (uniforms.street.value ? 4 : 3)) break
    }
    if (cache.size > 126) {
      for (const [c, b] of cache) {
        if (!b.visible) {
          group.remove(b)
          b.geometry.dispose()
          cache.delete(c)
          if (cache.size <= 112) break
        }
      }
    }
    return created > 0
  }
  return {
    group: sky,
    grounds: groundMesh,
    update,
    light,
    dispose() {
      for (const b of cache.values()) b.geometry.dispose()
      cache.clear()
      groundMesh.geometry.dispose()
      trees.dispose()
      mat.dispose()
      target.dispose()
      foliage.dispose()
      canopy.clear()
      sky.clear()
      depth.dispose()
      group.clear()
    },
  }
}
