/** Le verre d'une lanterne : on voit sa flamme au travers, et il rougeoie de ce qu'elle lui donne. MyEdO/game#7949 */
import { type Color, DoubleSide, MathUtils, type MeshStandardMaterial } from 'three';
import type { Atmosphere } from './atmosphere';
import { LANTERNES } from './lanternes';

/** Le verre soufflé, verdâtre, et ce qu'il cache vu de face. */
const VERRE = 0x8f9a8c, OPACITE = 0.1;
/** La nuit (`Atmosphere.night`) où s'allume une lanterne du dehors, puis où elle brûle en plein. */
const S_ALLUME = 0.17, EN_PLEIN = 0.3;
/** Ce qu'une lanterne du dehors donne, de 0 à 1, quand la nuit en est à `nuit` ; et le même en GLSL. */
export const allumage = (nuit: number) => MathUtils.smoothstep(nuit, S_ALLUME, EN_PLEIN);
export const ALLUMAGE = `float allumage(float nuit){return smoothstep(${S_ALLUME},${EN_PLEIN},nuit);}`;

/** Fait de `matiere` un verre qu'éclaire une flamme de `teinte`, `energie` à son plus vif ; aucune, éteint. */
export function enVerre(matiere: MeshStandardMaterial, teinte?: Color, energie = 0): void {
  matiere.color.set(VERRE);
  Object.assign(matiere, { transparent: true, opacity: OPACITE, depthWrite: false, side: DoubleSide, roughness: 0.12, metalness: 0, map: null, emissiveMap: null, normalMap: null, roughnessMap: null, metalnessMap: null, forceSinglePass: true, emissiveIntensity: energie });
  if (teinte) matiere.emissive.copy(teinte);
}

/** Règle le verre `matiere` d'une lanterne du dehors sur la nuit d'`atmosphere` et sur qui l'allume ; `abritee`, elle brûle à toute heure. */
export function suivreLaNuit(matiere: MeshStandardMaterial, { night, lanternes }: Pick<Atmosphere, 'night' | 'lanternes'>, abritee: boolean): void {
  matiere.customProgramCacheKey = () => `verre-de-lanterne:${abritee}`;
  matiere.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night, lanternes });
    s.vertexShader = `varying vec2 lieu;\n${s.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 ou=vec4(transformed,1.);
        #ifdef USE_BATCHING
          ou=batchingMatrix*ou;
        #endif
        #ifdef USE_INSTANCING
          ou=instanceMatrix*ou;
        #endif
        lieu=(modelMatrix*ou).xz;`);
    s.fragmentShader = `uniform float night;varying vec2 lieu;\n${ALLUMAGE}\n${LANTERNES}\n${s.fragmentShader}`
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float brule=${abritee ? '1.' : 'allumage(night)*lanterneAllumee(lieu)'},rasant=pow(max(0.,1.-abs(dot(normalize(vNormal),normalize(vViewPosition)))),2.);
        diffuseColor.a=min(.9,diffuseColor.a+.4*rasant+.05*brule);
        totalEmissiveRadiance*=brule*(.05+.16*rasant);`);
  };
}
