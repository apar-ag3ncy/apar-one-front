import { BEAM_PALETTE_GLSL, TILE_GLSL } from '@/lib/comet';
import { trailProfile } from './climber';

// Mount Shuksan relief from USGS elevation data via Mapzen Terrain Tiles.
// Terrarium z12/x663–665/y1409, converted to integer metres (RG) and a baked
// northeast horizon shadow (B). https://registry.opendata.aws/terrain-tiles/
const noise = `
float hash(vec2 p) {
  vec3 q = fract(p.xyx * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float grain(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
`;

export const mountainVertex = `
uniform float aspect, progress, pan;
uniform vec2 viewport;
attribute float horizon;
uniform vec2 viewportFraction;
varying vec3 faceNormal;
varying float exposure;
varying float altitude, depthKm;
void main() {
  exposure = horizon;
  faceNormal = normal;
  altitude = position.y;
  float travel = progress;
  depthKm = 7.1-position.z-.55*travel;
  float lens = mix(4.2,5.25,smoothstep(.60,1.55,aspect));
  float cameraX=2.7*(1.-exp(-pan/viewport.y));
  lens*=1.+.18*smoothstep(.12,.65,progress);
  vec2 projected = vec2((position.x-cameraX)/aspect,altitude-2.58) * lens / depthKm;
  projected += vec2(.10,-.065+.19*smoothstep(.09,.64,travel));
  projected = (projected-vec2(-1.,1.))*viewportFraction+vec2(-1.,1.);
  gl_Position = vec4(projected*depthKm, .10*depthKm-1., depthKm);
}`;

export const mountainFragment = `
varying vec3 faceNormal;
varying float altitude, depthKm, exposure;
void main() {
  vec3 n = normalize(faceNormal);
  float sun = smoothstep(-.20,.96,dot(n,normalize(vec3(-.82,.76,.48)))) * mix(.38,1.,exposure);
  float snow = smoothstep(1.28,2.17,altitude) * smoothstep(.23,.74,n.y);
  vec3 stone = mix(vec3(.085,.13,.18),vec3(.53,.61,.66),sun);
  vec3 frost = mix(vec3(.30,.42,.55),vec3(.96,.985,1.),sun);
  vec3 surface = mix(stone,frost,snow);
  float crest = smoothstep(1.96,2.68,altitude) * smoothstep(.30,.83,n.y) * (.36+.64*sun);
  surface = mix(surface,vec3(.99,1.,1.),crest*.65);
  gl_FragColor = vec4(mix(surface,vec3(.63,.71,.78),smoothstep(7.,13.6,depthKm)*.13),1.);
}`;

export const cloudVertex = `
varying vec2 screenUV;
void main(){ screenUV=uv; gl_Position=vec4(position.xy,0.,1.); }`;

export const nightFragment = `
varying vec2 screenUV;
uniform float progress,aspect,pan;
uniform vec2 viewport;
void main(){
  float night=smoothstep(.35,.76,progress);
  vec3 sky=mix(vec3(.10,.21,.27),vec3(.018,.037,.085),smoothstep(.34,.96,screenUV.y));
  vec2 grid=screenUV*vec2(aspect,1.)*220.+vec2(pan/viewport.y*12.,0.);
  float seed=fract(sin(dot(floor(grid),vec2(19.73,57.81)))*5473.2);
  float star=step(.983,seed)*(1.-smoothstep(.03,.19,length(fract(grid)-.5)));
  gl_FragColor=vec4(sky+star*.56*smoothstep(.44,.79,screenUV.y),night);
}`;

export const cloudFragment = `
${noise}
${BEAM_PALETTE_GLSL}
uniform float aspect, time, progress, gust;
varying vec2 screenUV;
float billows(vec2 p) {
  mat2 turn = mat2(1.74,1.12,-1.12,1.74);
  float sum=.54*grain(p);
  p=turn*p+13.8; sum+=.27*grain(p);
  p=turn*p+7.3; sum+=.13*grain(p);
  return sum+.06*grain(turn*p);
}
void main() {
  float y=screenUV.y, x=(screenUV.x-.5)*aspect;
  float wind=time*.048;
  // High cirrus drifts slowly. The nearer bank crosses the lens on the exit.
  float cirrus=billows(vec2(x*2.8-wind*.42, y*21.+x*1.8));
  float night=smoothstep(.35,.76,progress);
  float wisps=smoothstep(.39,.76,cirrus)*smoothstep(.56,.80,y)*.80*(1.-.94*night);
  vec3 cirrusColour=mix(C_MID,C_HOT,smoothstep(.42,.66,cirrus));
  cirrusColour=mix(cirrusColour,C_LIGHT,.46*smoothstep(.65,.81,cirrus));
  float exitMist=.5*(1.-night);
  vec2 advect=vec2(x*2.65-wind-progress*.94, y*5.4+.24*gust);
  float broad=billows(advect+vec2(2.7,.08*wind));
  float small=billows(advect*2.9+vec2(-.28*wind,broad*1.7));
  float top=.09+.19*broad+.15*small+.17*exitMist+.07*sin(x*3.3-wind*.54);
  float thickness=top-y;
  float fog=smoothstep(-.034,.115,thickness);
  float valley=exp(-abs(y-(.37+.08*sin(x*2.+.5)))*21.);
  float veil=valley*smoothstep(.34,.76,small)*.19;
  float mist=1.-(1.-veil)*(1.-fog*(.74+.25*small));
  vec3 shade=vec3(.33,.43,.52), light=vec3(.85,.90,.94);
  float rim=1.-smoothstep(-.012,.095,thickness);
  vec3 colour=mix(shade,light,clamp(.24+small*.57+rim*.28+exitMist*.18,0.,1.));
  colour=mix(colour,colour*vec3(.34,.51,.62),night);
  float visibleWisps=wisps*(1.-mist);
  float density=mist+visibleWisps;
  gl_FragColor=vec4((colour*mist+cirrusColour*visibleWisps)/max(density,.0001),density);
}`;

export const tileFragment = `
${TILE_GLSL}
${trailProfile}
${noise}
uniform sampler2D relief, clouds;
uniform vec2 resolution, cell, grid, viewport, anchor;
uniform float seam, radius, progress, distanceWalked, figureSize;
varying vec2 screenUV;
void main() {
  vec2 px = vec2(gl_FragCoord.x, resolution.y-gl_FragCoord.y);
  vec2 id = floor(px/cell);
  vec2 sampleUV = (id+.5)/grid;
  sampleUV.y = 1.-sampleUV.y;
  vec4 mountain = texture2D(relief,sampleUV);
  // Follow the skyline in whole tiles: a white crown, then a wider silver falloff.
  float above = 1./grid.y;
  float beam = .40*(1.-texture2D(relief,sampleUV+vec2(0.,above)).a)
             + .23*(1.-texture2D(relief,sampleUV+vec2(0.,3.*above)).a)
             + .12*(1.-texture2D(relief,sampleUV+vec2(0.,6.*above)).a);
  mountain.rgb = mix(mountain.rgb,vec3(.97,.985,1.),beam);
  vec3 edge = tileMask(px,cell,seam,radius);
  // Soften the shared beam groove on this denser grid. Each tile face keeps one shade.
  float groove=1.-.16*max(max(edge.x*.38,edge.y*.55),edge.z*.8);
  float night=smoothstep(.35,.76,progress);
  mountain.rgb *= groove*mix(vec3(1.),vec3(.36,.52,.67),night);
  vec4 mist = texture2D(clouds,screenUV);
  float covered = mountain.a*(1.-mist.a);
  float alpha = mist.a+covered;
  vec3 colour=mist.rgb*mist.a+mountain.rgb*covered;
  if(progress>.045){
    vec2 css=(id+.5)*cell/resolution*viewport;
    float s=distanceWalked+(css.x-anchor.x)/figureSize;
    float depth=(anchor.y-(viewport.y-css.y))/figureSize+ground(s)-ground(distanceWalked);
    if(depth>=0.){
      // This crest and the climber's boot contacts use the same world-space profile.
      vec2 drift=vec2(s*.24-depth*.34,depth*.54+s*.17);
      float broad=grain(drift);
      float fold=.70*broad+.30*grain(drift*3.+vec2(broad*1.4,.6));
      float windLip=exp(-depth*2.7);
      vec3 ice=mix(vec3(.29,.41,.54),vec3(.75,.83,.88),fold);
      ice=mix(ice,vec3(.92,.96,.98),windLip*.8);
      ice*=mix(vec3(1.),vec3(.55,.69,.82),night)*groove;
      float arrival=smoothstep(.045,.20,progress);
      colour=mix(colour,ice,arrival);
      alpha=mix(alpha,1.,arrival);
    }
  }
  gl_FragColor = vec4(colour/max(alpha,.0001),alpha);
}`;

export const snowVertex = `
uniform vec2 viewport;
uniform float time, pixelRatio;
varying float opacity;
void main() {
  float depth = position.z;
  vec2 drift = vec2(time*(3.+depth*6.)+sin(time*.43+position.y*40.)*(2.+depth*4.),
                    -time*(10.+depth*17.));
  vec2 uv = fract(position.xy+drift/viewport);
  opacity = (.35+.42*depth)*smoothstep(0.,.04,min(uv.y,1.-uv.y));
  gl_Position = vec4(uv*2.-1.,0.,1.);
  gl_PointSize = (1.15+1.25*depth)*pixelRatio;
}`;

export const snowFragment = `
varying float opacity;
void main() {
  float d = length(gl_PointCoord-.5);
  gl_FragColor = vec4(.92,.96,1.,opacity*(1.-smoothstep(.19,.5,d)));
}`;
