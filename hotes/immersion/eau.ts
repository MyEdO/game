import {
  Box3,
  Frustum,
  MathUtils,
  Matrix4,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  UnsignedByteType,
  Vector2,
  type FogExp2,
  type Vector3,
  type WebGLRenderer,
} from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { Scene } from '../../src/noyau/index';
import type { Atmosphere } from './atmosphere';
import { CHAMP } from './matieres';

/** Le plan d'eau que sert le relevé (`eau.json`), en mètres du relevé. */
export interface EauDuReleve { plan: { centre: [number, number, number]; dimensions: [number, number] } }
export interface EauDuPanorama extends EauDuReleve { fleuve: NonNullable<Scene['fleuve']> }

/** Le retrait (m) des rives sous le quai, qui couvre le pied de ses murs. */
const SOUS_LE_QUAI_M = 1;

/** Le tour du lit entre ses deux rives, élargi sous le quai de chacune, au plan du miroir centré en (`ox`, `oz`) : le nord vers le haut. */
const contourDuFleuve = (fleuve: EauDuPanorama['fleuve'], [ox, , oz]: EauDuReleve['plan']['centre']): Vector2[] => [
  ...fleuve.map(({ x, nord }) => new Vector2(x - ox, oz - nord + SOUS_LE_QUAI_M)),
  ...fleuve.map(({ x, sud }) => new Vector2(x - ox, oz - sud - SOUS_LE_QUAI_M)).reverse(),
];

/** `teufel` (optics.js), projeté dans le repère du miroir de three. */
const RIDES = `
  varying vec3 site;
  varying vec4 projection;
  uniform sampler2D tDiffuse;
  uniform float clock, lumiere, densite, night, rain;
  uniform float reflet;
  uniform vec3 brume, soleil;
  ${CHAMP}
  void main() {
    vec2 p=site.xz;
    float t=clock*.43;
    vec2 p1=mat2(.91,.41,-.41,.91)*p;
    float a=grain(p*vec2(.31,1.35)+vec2(t,-t*.54))-.5;
    float b=grain(p1*vec2(.93,4.2)+vec2(t,t*.75)+1.4*a)-.5;
    float c=grain(p*vec2(3.1,10.6)+vec2(1.9*t,-t)+2.*b)-.5;
    vec3 ray=normalize(site-cameraPosition);
    vec3 n=normalize(vec3(.11*a+.09*c,1.-.24*rain,.22*b+.069*c));
    vec3 rebond=reflect(ray,n);
    float incidence=dot(rebond,soleil);
    vec3 env=brume*(.43+.12*rebond.y+.08*incidence+.09*b+.05*c);
    if(reflet>0.) {
      vec2 uv=projection.xy/projection.w;
      vec2 flow=vec2(.008*(b+c),.024*(a+b)+.006*c);
      env=mix(env,texture2D(tDiffuse,clamp(uv+flow,.002,.998)).rgb*vec3(1.,.88,.77),reflet);
    }
    float f=pow(1.-clamp(-ray.y,0.,1.),3.);
    vec3 silt=vec3(.093,.066,.049)*(.82+.39*a+.24*c)*lumiere;
    vec3 col=mix(silt,env,.22+.61*f);
    float glint=clamp(incidence,.001,1.);
    float sunset=1.-smoothstep(.18,.48,soleil.y);
    vec3 tint=mix(mix(vec3(1.,.79,.55),vec3(1.,.68,.42),sunset),vec3(.46,.64,1.),night);
    float radiance=mix(1.48,.46+1.12*abs(c),sunset);
    col+=tint*lumiere*(smoothstep(.985,.9997,glint)*radiance+.15*smoothstep(.90,1.,glint));
    if(reflet>0.) {
      float ciel=smoothstep(.036,.32,dot(env,vec3(.30,.59,.11)));
      float rides=grain(p*vec2(.073,.72)+vec2(-t,.67*t)+a*.5);
      float eclats=smoothstep(.36,.79,rides+.36*b+.17*c);
      float bande=smoothstep(.917,.997,glint);
      vec3 nacre=mix(mix(vec3(.74,.79,.88),vec3(1.,.77,.55),sunset),tint,night);
      col+=reflet*nacre*lumiere*bande*(.07+.32*ciel)*(.24+.95*eclats);
      col+=reflet*mix(vec3(1.,.91,.73),tint,night)*lumiere*eclats*smoothstep(.986,1.,glint)*(.21+.74*ciel);
    }
    float haze=1.-exp(-pow(length(site-cameraPosition)*densite,2.));
    gl_FragColor=vec4(clamp(mix(col,brume,haze*.87),.0001,4.),1.);
    #include <colorspace_fragment>
  }`;

export function miroirDuPanorama(rendu: WebGLRenderer, { plan, fleuve }: EauDuPanorama, atmosphere: Atmosphere, brume: FogExp2, direction: Vector3, origine: { x: number; z: number }) {
  const miroir = new Reflector(new ShapeGeometry(new Shape(contourDuFleuve(fleuve, plan.centre))), {
    textureWidth: 768, textureHeight: 432, multisample: 0,
    shader: {
      name: 'Rides',
      uniforms: { textureMatrix: { value: null }, color: { value: null }, tDiffuse: { value: null } },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec3 site;
        varying vec4 projection;
        void main() {
          site=(modelMatrix*vec4(position,1.)).xyz;
          projection=textureMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: RIDES,
    },
  });
  const lumiere = { value: 1 };
  const densite = { value: brume.density };
  const reflet = { value: 0 };
  const champ = new Frustum(), projection = new Matrix4(), derniereProjection = new Matrix4();
  const troncons = fleuve.slice(1).map(({ x: x1, nord: nord1, sud: sud1 }, i) => {
    const { x: x0, nord: nord0, sud: sud0 } = fleuve[i];
    const boite = new Box3();
    boite.min.set(x0 - origine.x, plan.centre[1], Math.min(nord0, nord1) - origine.z);
    boite.max.set(x1 - origine.x, plan.centre[1], Math.max(sud0, sud1) - origine.z);
    return { boite, nord0, nord1, sud0, sud1 };
  });
  function proximite(x: number, z: number) {
    champ.setFromProjectionMatrix(projection);
    let minimum = 115 ** 2;
    for (let i = 0; i < troncons.length; i++) {
      const { boite, nord0, nord1, sud0, sud1 } = troncons[i];
      const u = MathUtils.clamp(x, boite.min.x, boite.max.x);
      const dx2 = (x - u) ** 2;
      if (dx2 >= minimum || !champ.intersectsBox(boite)) continue;
      const t = (u - boite.min.x) / (boite.max.x - boite.min.x || 1);
      const nord = MathUtils.lerp(nord0, nord1, t) - origine.z;
      const sud = MathUtils.lerp(sud0, sud1, t) - origine.z;
      const dz = Math.max(0, nord - z, z - sud);
      minimum = Math.min(minimum, dx2 + dz * dz);
    }
    return 1 - MathUtils.smoothstep(Math.sqrt(minimum), 70, 115);
  }
  const dernierSoleil = direction.clone(), derniereBrume = brume.color.clone();
  let instant = -Infinity, eclat = 0, pluie = 0, nuit = 0, brouillard = 0;
  const projeter = miroir.onBeforeRender;
  miroir.onBeforeRender = function (renderer, scene, camera, geometrie, matiere, groupe) {
    const position = camera.matrixWorld.elements;
    const hauteur = position[13] - miroir.position.y;
    reflet.value = 0;
    if (camera.projectionMatrix.elements[15] === 1 || hauteur <= 0 || hauteur >= 480) return;
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const panorama = MathUtils.smoothstep(hauteur, 10, 16);
    reflet.value = panorama === 1 ? 1 - MathUtils.smoothstep(hauteur, 440, 480)
      : MathUtils.lerp(proximite(position[12], position[14]), 1, panorama);
    if (!reflet.value) return;
    const t = atmosphere.clock.value;
    if (hauteur < 16 && t >= instant && t - instant < 1 / 8 && projection.equals(derniereProjection)
      && dernierSoleil.distanceToSquared(direction) < 0.0001 && Math.abs(nuit - atmosphere.night.value) < 0.01
      && Math.abs(derniereBrume.r - brume.color.r) < 0.005 && Math.abs(derniereBrume.g - brume.color.g) < 0.005
      && Math.abs(derniereBrume.b - brume.color.b) < 0.005
      && Math.abs(eclat - lumiere.value) < 0.01 && Math.abs(pluie - atmosphere.rain.value) < 0.01
      && Math.abs(brouillard - densite.value) < 0.00001) return;
    projeter.call(this, renderer, scene, camera, geometrie, matiere, groupe);
    derniereProjection.copy(projection);
    dernierSoleil.copy(direction);
    derniereBrume.copy(brume.color);
    instant = t;
    eclat = lumiere.value;
    pluie = atmosphere.rain.value;
    nuit = atmosphere.night.value;
    brouillard = densite.value;
  };
  Object.assign((miroir.material as ShaderMaterial).uniforms, {
    clock: atmosphere.clock, night: atmosphere.night, rain: atmosphere.rain, lumiere, densite, reflet, brume: { value: brume.color }, soleil: { value: direction },
  });
  if (!rendu.extensions.has('EXT_color_buffer_float')) miroir.getRenderTarget().texture.type = UnsignedByteType;
  miroir.position.fromArray(plan.centre);
  miroir.position.x -= origine.x;
  miroir.position.z -= origine.z;
  miroir.rotation.x = -Math.PI / 2;
  miroir.name = 'Eau';
  return {
    miroir, lumiere, densite,
    demonter() {
      miroir.removeFromParent();
      miroir.geometry.dispose();
      miroir.dispose();
    },
  };
}
