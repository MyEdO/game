/** Une seule atmosphère pour le décor, le ciel et les reflets, du sol à la vue en plan. */
import {
  Color,
  DepthTexture,
  DirectionalLight,
  EquirectangularReflectionMapping,
  FogExp2,
  HemisphereLight,
  LessEqualCompare,
  LinearFilter,
  MathUtils,
  PCFShadowMap,
  type PerspectiveCamera,
  RedFormat,
  RepeatWrapping,
  type Scene,
  ShaderChunk,
  SRGBColorSpace,
  type Texture,
  UnsignedIntType,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { type sceneSun, voilesDuLieu } from '../../src/noyau/index';
import type { Atmosphere, InstantDuCiel } from './atmosphere';
import type { Cellules } from './cellules';
import { miroirDuPanorama, type EauDuPanorama } from './eau';
import { vouteDuCiel } from './horizon';

/** L'ombre du soleil au point `shadowCoord`, sur neuf lectures pesées en tente de cinq texels de côté (« 5×5 tent », Castaño). */
const OMBRE_EN_TENTE = `vec2 auTexel=shadowCoord.xy*shadowMapSize,base=floor(auTexel+.5),part=auTexel+.5-base;
 base-=.5;
 vec3 poidsX=vec3(4.-3.*part.x,7.,1.+3.*part.x),poidsY=vec3(4.-3.*part.y,7.,1.+3.*part.y);
 vec3 pasX=vec3((3.-2.*part.x)/poidsX.x-2.,(3.+part.x)/7.,part.x/poidsX.z+2.),pasY=vec3((3.-2.*part.y)/poidsY.x-2.,(3.+part.y)/7.,part.y/poidsY.z+2.);
 shadow=0.;
 for(int i=0;i<3;i++) for(int j=0;j<3;j++) shadow+=poidsX[i]*poidsY[j]*texture(shadowMap,vec3((base+vec2(pasX[i],pasY[j]))/shadowMapSize,shadowCoord.z));
 shadow/=144.;`;
ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment.replace(/vec2 texelSize = [^]*?\* 0\.2;/, () => OMBRE_EN_TENTE);
/** L'écart qui sort une face de sa propre ombre va vers la lampe, quel que soit le sens de ses sommets : un mur se voit de ses deux côtés. */
ShaderChunk.shadowmap_vertex = ShaderChunk.shadowmap_vertex
  .replace('shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias', '-sign(dot(shadowWorldNormal,vec3(directionalShadowMatrix[ i ][0].z,directionalShadowMatrix[ i ][1].z,directionalShadowMatrix[ i ][2].z)))*$&')
  .replace('shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias', '-sign(dot(shadowWorldNormal,(pointShadowMatrix[ i ]*worldPosition).xyz))*$&');

/** Le plan proche et le plan lointain de l'œil, en mètres (caméra de `makeCity`, `city.js`). */
export const PRES_DE_L_OEIL = 0.065;
export const LOIN_DE_L_OEIL = 3980;

/** Ce qui couvre l'œil : rien, un toit que le ciel éclaire par ses jours, ou la terre d'une cave. */
export type Abri = 'ciel' | 'toit' | 'terre';
/** La part du ciel que reçoit un œil selon son abri, de jour puis de nuit, et la part du chemin vers elle que fait une seconde. */
const CIEL_SELON_L_ABRI: Readonly<Record<Abri, readonly [number, number]>> = { ciel: [1, 1], toit: [0.42, 0.36], terre: [0.14, 0.2] }, PAR_SECONDE = 3;

/** La part du ciel qui éclaire une pièce vue de la rue. */
const VU_DE_LA_RUE = 0.2;

/** La couleur que murs et planchers renvoient à un œil couvert, au lieu de celle du ciel. */
const REBOND = new Color(0xb9b2a8), REBOND_DU_SOL = new Color(0x7a6f64);

/** La demi-largeur de la tente, lecture lissée comprise, en texels : une face que le soleil rase ne s’y ombre pas elle-même. */
const DEMI_TENTE = 3;

/** Les demi-côtés du sol que l'ombre couvre, en mètres. */
const RAYONS_DE_L_OMBRE = [54, 94, 196, 350, 640];

/** Pas de l’ombre en mètres par texel, élargi par paliers pour éviter le scintillement au zoom. */
function suivreLOmbre(rendu: WebGLRenderer, soleil: DirectionalLight, direction: Vector3) {
  const cadre = soleil.shadow.camera;
  const droite = new Vector3(), haut = new Vector3(), visee = new Vector3();
  const ancre = new Vector3(Infinity, 0, Infinity), cap = new Vector3();
  let dernierRayon = 0;
  return (camera: PerspectiveCamera, plan: boolean) => {
    const hauteur = Math.max(0, camera.position.y);
    const [largeurDuPlan, hauteurDuPlan] = [0, 5].map((i) => 1 / camera.projectionMatrix.elements[i]);
    const rayon = plan ? RAYONS_DE_L_OMBRE.find((r) => r > 1.25 * Math.max(largeurDuPlan, hauteurDuPlan)) ?? 640
      : hauteur > 240 ? 640 : hauteur > 88 ? 350 : hauteur > 26 ? 196 : hauteur > 12 ? 94 : 54;
    camera.getWorldDirection(visee);
    const portee = hauteur > 12 ? Math.min(1.25 * rayon, hauteur / Math.max(0.08, -visee.y)) : 0;
    visee.multiplyScalar(portee).add(camera.position);
    visee.y = camera.matrixWorld.elements[13] - camera.position.y;
    if (rayon === dernierRayon && cap.distanceToSquared(direction) < 1e-10 && ancre.distanceTo(visee) < rayon * 0.095) return;
    const texel = 2 * rayon / soleil.shadow.mapSize.x;
    if (rayon !== dernierRayon) {
      dernierRayon = rayon;
      Object.assign(cadre, { left: -rayon, right: rayon, bottom: -rayon, top: rayon, near: 1, far: 4 * rayon + 100 });
      cadre.updateProjectionMatrix();
      soleil.shadow.normalBias = DEMI_TENTE * texel;
    }
    ancre.copy(visee);
    cap.copy(direction);
    droite.crossVectors(cadre.up, direction).normalize();
    haut.crossVectors(direction, droite).normalize();
    const cible = soleil.target.position.copy(ancre);
    const caler = (axe: Vector3) => {
      const d = cible.dot(axe);
      cible.addScaledVector(axe, Math.round(d / texel) * texel - d);
    };
    caler(droite);
    caler(haut);
    soleil.position.copy(cible).addScaledVector(direction, 2 * rayon + 50);
    rendu.shadowMap.needsUpdate = soleil.shadow.needsUpdate = true;
  };
}

/** Les texels d'un côté de l'ombre du soleil, et sur un appareil léger. */
const OMBRE = { cote: 4096, leger: 2048 };
/** Ce qui reçoit l'ombre du soleil : sa profondeur, et la couleur que WebGL veut avec elle, d'un seul octet. */
function cibleDeLOmbre(cote: number): WebGLRenderTarget {
  const profondeur = new DepthTexture(cote, cote, UnsignedIntType, undefined, undefined, undefined, LinearFilter, LinearFilter);
  profondeur.compareFunction = LessEqualCompare;
  return new WebGLRenderTarget(cote, cote, { format: RedFormat, depthTexture: profondeur });
}

/** `panorama` : l'image du ciel (`sky.png`), chargée. */
export function eclairer(scene: Scene, rendu: WebGLRenderer, atmosphere: Atmosphere, panorama: Texture,
  origine: { x: number; z: number }, eau: EauDuPanorama | undefined, soleilA: (minute: number) => ReturnType<typeof sceneSun>, { refleter }: Pick<Cellules, 'refleter'>, leger = false) {
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = PCFShadowMap;
  rendu.shadowMap.autoUpdate = false;
  panorama.wrapS = panorama.wrapT = RepeatWrapping;
  panorama.anisotropy = Math.min(8, rendu.capabilities.getMaxAnisotropy());
  panorama.colorSpace = SRGBColorSpace;
  const reflets = panorama.clone();
  reflets.mapping = EquirectangularReflectionMapping;
  scene.environment = reflets;
  const brume = new FogExp2(0xa6a7b2, 0.00139);
  scene.fog = brume;
  const soleil = new DirectionalLight();
  soleil.castShadow = true;
  soleil.shadow.autoUpdate = false;
  soleil.shadow.needsUpdate = true;
  soleil.shadow.mapSize.setScalar(Math.min(leger ? OMBRE.leger : OMBRE.cote, rendu.capabilities.maxTextureSize));
  soleil.shadow.map = cibleDeLOmbre(soleil.shadow.mapSize.x);
  soleil.shadow.bias = -0.00008;
  const TERRE = new Color(0x897165), hemi = new HemisphereLight(0xcadaf4, TERRE);
  const direction = new Vector3(0, 1, -1).normalize();
  const ombre = suivreLOmbre(rendu, soleil, direction);
  const ciel = vouteDuCiel(panorama, atmosphere, brume, direction);
  const surface = eau && miroirDuPanorama(rendu, eau, atmosphere, brume, direction, origine, refleter);
  scene.add(soleil, soleil.target, hemi, ciel.voute);
  if (surface) scene.add(surface.miroir);

  const ton = new Color(), teinteDuCiel = new Color();
  let minute = NaN, resserrement = 1, partDuCiel = 1, aCouvert = 0, avant = performance.now();
  const pleinCiel = { reflets: 1, hemi: 1 };
  let temps: InstantDuCiel['fx']['temps'], visibilite: InstantDuCiel['fx']['visibilite'];
  function actualiserLeTemps(instant: InstantDuCiel) {
    const { fx } = instant;
    if (minute === Math.floor(instant.minute) && temps === fx.temps && visibilite === fx.visibilite) return;
    minute = Math.floor(instant.minute);
    temps = fx.temps;
    visibilite = fx.visibilite;
    const pluie = temps?.precip;
    const intensite = pluie ? Math.min(1, pluie.density * 2) * MathUtils.smoothstep(pluie.fallMs, 4, 9) : 0;
    atmosphere.rain.value = intensite;
    atmosphere.wet.value = 0.17 + 0.83 * intensite;
    const course = soleilA(minute);
    const soleilDuJour = course?.elevationDeg ?? 0;
    if (course) direction.copy(course.dir);
    else direction.set(0, -0.8, -1).normalize();
    soleil.visible = soleilDuJour > 0.001;
    const jour = MathUtils.smoothstep(soleilDuJour, 0, 16);
    const clair = MathUtils.smoothstep(soleilDuJour, 0, 30);
    const nuit = 1 - jour;
    atmosphere.night.value = Math.min(1, 0.16 + nuit);
    brume.color.set(0x233349).lerp(ton.set(0xa6a7b2), jour);
    teinteDuCiel.set(0x7794c2).lerp(ton.set(0xcadaf4), jour);
    soleil.color.set(0xffa464).lerp(ton.set(0xffcf95), clair)
      .lerp(ton.set(0xffedcd), MathUtils.smoothstep(soleilDuJour, 31, 54));
    ciel.voute.material.color.set(0x7890bf).lerp(ton.set(0xffffff), jour);
    let transmission = 1;
    resserrement = 1;
    for (const v of voilesDuLieu(fx)) {
      const alpha = MathUtils.clamp(v.alpha, 0, 1);
      transmission *= 1 - alpha;
      ton.set(v.tint);
      soleil.color.lerp(ton, alpha);
      teinteDuCiel.lerp(ton, alpha);
      ciel.voute.material.color.lerp(ton, alpha);
      brume.color.lerp(ton.multiplyScalar(0.13 + 0.87 * jour), alpha);
      if (v.brume) {
        resserrement = Math.min(resserrement, v.brume.povTightenK ?? 1);
        const transparence = v.brume.layers.reduce((p, couche) => p * (1 - couche.alpha), 1);
        brume.color.lerp(ton.set(v.brume.couleur).multiplyScalar(0.13 + 0.87 * jour), 1 - transparence);
      }
    }
    ciel.voile.value = 1 - transmission * resserrement;
    ciel.eclaircie.value = jour * transmission * resserrement;
    ciel.voute.material.color.multiplyScalar(0.125 + 0.933 * jour);
    pleinCiel.reflets = (0.17 + 0.74 * jour) * transmission;
    pleinCiel.hemi = (0.50 + 1.26 * jour) * (0.6 + 0.4 * transmission);
    soleil.intensity = 6.255 * jour * transmission ** 2;
    if (surface) surface.lumiere.value = (0.14 + jour) * transmission;
  }

  return {
    reflets,
    /** L'ombre du soleil est à refaire. */
    ombrer() { soleil.shadow.needsUpdate = true; },
    /** `ouverture` : la part du ciel que les maisons d'alentour laissent à l'œil qui est dehors. */
    actualiser(camera: PerspectiveCamera, instant: InstantDuCiel, abri: Abri = 'ciel', ouverture = 1) {
      actualiserLeTemps(instant);
      const [deJour, deNuit] = CIEL_SELON_L_ABRI[abri], maintenant = performance.now(), nuit = MathUtils.clamp(atmosphere.night.value - 0.16, 0, 1);
      partDuCiel += (MathUtils.lerp(deJour, deNuit, nuit) * (abri === 'ciel' ? ouverture : 1) - partDuCiel) * Math.min(1, PAR_SECONDE * (maintenant - avant) / 1000);
      atmosphere.venelle.value += ((abri === 'ciel' ? 1 - ouverture : 0) - atmosphere.venelle.value) * Math.min(1, PAR_SECONDE * (maintenant - avant) / 1000);
      aCouvert += ((abri === 'ciel' ? 0 : 1) - aCouvert) * Math.min(1, PAR_SECONDE * (maintenant - avant) / 1000);
      atmosphere.auDedans.value = MathUtils.lerp(VU_DE_LA_RUE, 1, aCouvert);
      // Sous un toit, le bleu du ciel n'entre que par les jours : les murs rendent le reste.
      scene.environmentIntensity = pleinCiel.reflets * partDuCiel * (1 - 0.65 * aCouvert);
      hemi.intensity = pleinCiel.hemi * partDuCiel * (1 + 0.6 * aCouvert);
      hemi.color.copy(teinteDuCiel).lerp(REBOND, 0.95 * aCouvert);
      hemi.groundColor.copy(TERRE).lerp(REBOND_DU_SOL, aCouvert);
      avant = maintenant;
      const plan = camera.projectionMatrix.elements[15] === 1;
      const hauteur = Math.max(0, camera.position.y);
      const densite = 0.00139 / Math.max(1, 1 + (hauteur - 45) / 135);
      brume.density = (plan ? 0.00014 : densite) / resserrement;
      ciel.voute.scale.setScalar(camera.far * 0.88);
      if (soleil.visible) ombre(camera, plan);
      if (surface) surface.densite.value = brume.density;
    },
    demonter() {
      surface?.demonter();
      ciel.demonter();
      scene.remove(soleil, soleil.target, hemi);
      scene.environment = null;
      scene.fog = null;
      soleil.dispose();
      hemi.dispose();
      panorama.dispose();
      reflets.dispose();
    },
  };
}
