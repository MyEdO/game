import {
  BackSide, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, RedFormat, RepeatWrapping,
  SphereGeometry, type FogExp2, type Texture, type Vector3,
} from 'three';
import type { Atmosphere } from './atmosphere';

/** `lointains.js`, bruit périodique des nuages. */
function stratus() {
  function hasard(x: number, z: number) {
    let v = Math.imul(x, 748796405) ^ Math.imul(z, 2891336453);
    v = Math.imul(v ^ (v >>> 16), 0x7feb352d);
    return ((v ^ (v >>> 15)) >>> 0) / 4294967296;
  }
  function lisser(t: number) { return t * t * (3 - 2 * t); }
  function nappe(x: number, z: number, masque: number) {
    const i = Math.floor(x), j = Math.floor(z);
    const u = lisser(x - i), v = lisser(z - j);
    const a = i & masque, b = (i + 1) & masque, c = j & masque, d = (j + 1) & masque;
    return (1 - v) * ((1 - u) * hasard(a, c) + u * hasard(b, c)) + v * ((1 - u) * hasard(a, d) + u * hasard(b, d));
  }
  const taille = 128;
  const pixels = new Uint8Array(taille * taille);
  for (let i = 0; i < pixels.length; i++) {
    const x = (i % taille) / taille, z = Math.floor(i / taille) / taille;
    let valeur = 0;
    for (let p = 8, poids = 0.46; p <= 64; p *= 2, poids *= 0.57) valeur += poids * (nappe(x * p, z * p, p - 1) - 0.5);
    pixels[i] = 255 * Math.min(1, Math.max(0, 0.5 + 1.27 * valeur));
  }
  const texture = new DataTexture(pixels, taille, taille, RedFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

const VOUTE_TETE = `
uniform vec3 skyMist;
vec3 skyline(sampler2D imageMap, vec2 uv) {
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  uv.x=.976*fract(uv.x+.012);
  vec3 rgb=textureGrad(imageMap,uv,dx,dy).rgb;
  if (uv.x<.024) {
    vec3 end=textureGrad(imageMap,uv+vec2(.976,0.),dx,dy).rgb;
    rgb=mix(end,rgb,smoothstep(.0,.024,uv.x));
  }
  return rgb;
}
`;

/** `lointains.js`, voûte commune à la rue et aux hauteurs. */
const CIEL = `
  vec2 uvSky=vec2(vMapUv.x-.201,vMapUv.y);
  float e=uvSky.y-.5+atan(max(0.,cameraPosition.y-50.)/3900.)*.305;
  uvSky.y=.5+e*(1.+1.36*(1.-smoothstep(.065,.31,abs(e))));
  vec3 source=skyline(map,uvSky);
  float value=dot(source,vec3(.299,.587,.114));
  vec2 az=vec2(vMapUv.x+clock*.00016,e);
  float mass=texture2D(stratus,az*vec2(3.,3.7)).r;
  vec2 drift=vec2(.032,.025)*(mass-.5);
  float vapour=texture2D(stratus,az*vec2(9.,11.)+drift).r;
  float wisps=texture2D(stratus,az*vec2(19.,23.)+drift*4.).r;
  float lace=texture2D(stratus,az*vec2(47.,52.)+vec2(wisps,vapour)*.059).r;
  float nimb=.43*mass+.30*vapour+.19*wisps+.08*lace;
  vec3 cloud=skyline(map,vec2(vMapUv.x,.605+e*1.52)+drift*.45);
  float shade=dot(cloud,vec3(.36,.53,.11));
  float density=.77*nimb+.23*shade;
  float facing=smoothstep(.31,1.,dot(normalize(capDuCiel),directionSolaire));
  vec3 rock=mix(source*.77,vec3(.7,.72,.82)*value,.73)*.8+vec3(.045,.047,.055);
  float warm=smoothstep(.028,.29,source.r-source.b);
  vec3 gapLight=mix(vec3(.19,.17,.18),vec3(.70,.56,.31),smoothstep(.27,.67,density));
  gapLight*=.69+.41*facing;
  vec3 mountain=mix(rock,gapLight,warm*.83);
  float front=e+.046*(.50-nimb)+.011*(.5-wisps)+.006*(.5-lace);
  float ceiling=smoothstep(.029,.067,front);
  float gap=1.-smoothstep(.038,.076,front);
  vec3 base=mix(vec3(.009,.012,.020),vec3(.068,.070,.081),smoothstep(.21,.67,density));
  vec3 lining=mix(vec3(.12,.135,.18),gapLight,.45+.37*facing);
  vec3 storm=mix(base,lining,gap*gap)*(.64+.63*nimb);
  vec3 azur=mix(vec3(.43,.51,.60),vec3(.10,.18,.33),smoothstep(.02,.42,e));
  vec3 nuee=mix(vec3(.20,.21,.25),vec3(.80,.74,.66),smoothstep(.40,.64,nimb))*(.78+.36*facing);
  storm=mix(storm,mix(azur,nuee,smoothstep(.40,.56,density)),eclaircie);
  vec3 firmament=mix(mountain,storm,ceiling);
  float bank=e+.027*(nimb-.5)+.012*(wisps-.5)+.006*(lace-.5);
  float plume=1.-smoothstep(-.004,.022,bank);
  float streak=1.-smoothstep(.001,.014,abs(bank-.018));
  vec3 mist=skyMist*mix(vec3(.90,.92,1.02),vec3(2.03,1.98,2.15),smoothstep(.24,.71,nimb));
  mist*=.92+.19*facing;
  vec3 view=mix(firmament*diffuse,mist,min(1.,plume*.94+streak*.18));
  view=mix(view,skyMist,voile*(.52+.33*mass));
  diffuseColor.rgb=mix(skyMist,view,smoothstep(-.010,.012,e));
`;


export function vouteDuCiel(panorama: Texture, atmosphere: Atmosphere, brume: FogExp2, direction: Vector3) {
  const nuages = stratus();
  /** `eclaircie` : la part de beau temps, qui ouvre la nuée sur l'azur. */
  const voile = { value: 0 }, eclaircie = { value: 0 };
  const voute = new Mesh(new SphereGeometry(1, 48, 32), new MeshBasicMaterial({ map: panorama, side: BackSide, fog: false, depthWrite: false }));
  voute.name = 'ciel';
  voute.rotation.y = 1.52;
  voute.frustumCulled = false;
  voute.renderOrder = -1;
  voute.material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { skyMist: { value: brume.color }, clock: atmosphere.clock, stratus: { value: nuages }, directionSolaire: { value: direction }, voile, eclaircie });
    s.vertexShader = 'varying vec3 capDuCiel;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncapDuCiel=mat3(modelMatrix)*position;');
    s.fragmentShader = VOUTE_TETE + 'uniform float clock,voile,eclaircie; uniform sampler2D stratus; uniform vec3 directionSolaire; varying vec3 capDuCiel;\n' + s.fragmentShader.replace('#include <map_fragment>', CIEL);
  };
  // Le miroir appelle aussi cette passe avec sa propre caméra.
  voute.onBeforeRender = (_rendu, _scene, camera) => {
    voute.position.setFromMatrixPosition(camera.matrixWorld);
    voute.updateMatrixWorld();
  };
  return {
    voute, voile, eclaircie,
    demonter() {
      voute.removeFromParent();
      voute.geometry.dispose();
      voute.material.dispose();
      nuages.dispose();
    },
  };
}
