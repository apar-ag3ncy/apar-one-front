import { TILE_GLSL } from '@/lib/comet';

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
uniform float aspect, progress;
attribute float horizon;
uniform vec2 viewportFraction;
varying vec3 faceNormal;
varying float exposure;
varying float altitude, depthKm;
void main() {
  exposure = horizon;
  faceNormal = normal;
  altitude = position.y;
  float travel = progress-.5;
  depthKm = 7.1-position.z-.55*travel;
  float lens = mix(4.2,5.25,smoothstep(.60,1.55,aspect));
  vec2 projected = vec2((position.x-.30*travel)/aspect,altitude-2.58) * lens / depthKm;
  projected += vec2(.10,-.065+.045*travel);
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

export const cloudFragment = `
${noise}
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
  float wisps=smoothstep(.42,.79,cirrus)*smoothstep(.40,.85,y)*.24;
  float exitMist=smoothstep(.52,.98,progress);
  vec2 advect=vec2(x*2.65-wind-progress*.94, y*5.4+.24*gust);
  float broad=billows(advect+vec2(2.7,.08*wind));
  float small=billows(advect*2.9+vec2(-.28*wind,broad*1.7));
  float top=.09+.19*broad+.15*small+.17*exitMist+.07*sin(x*3.3-wind*.54);
  float thickness=top-y;
  float fog=smoothstep(-.034,.115,thickness);
  float valley=exp(-abs(y-(.37+.08*sin(x*2.+.5)))*21.);
  float veil=valley*smoothstep(.34,.76,small)*.19;
  float density=1.-(1.-wisps)*(1.-veil)*(1.-fog*(.74+.25*small));
  vec3 shade=vec3(.33,.43,.52), light=vec3(.85,.90,.94);
  float rim=1.-smoothstep(-.012,.095,thickness);
  vec3 colour=mix(shade,light,clamp(.24+small*.57+rim*.28+exitMist*.18,0.,1.));
  gl_FragColor=vec4(colour,density);
}`;

export const tileFragment = `
${TILE_GLSL}
uniform sampler2D relief, clouds;
uniform vec2 resolution, cell, grid;
uniform float seam, radius;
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
  mountain.rgb *= 1.-.16*max(max(edge.x*.38,edge.y*.55),edge.z*.8);
  vec4 mist = texture2D(clouds,screenUV);
  float covered = mountain.a*(1.-mist.a);
  float alpha = mist.a+covered;
  gl_FragColor = vec4((mist.rgb*mist.a+mountain.rgb*covered)/max(alpha,.0001),alpha);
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
