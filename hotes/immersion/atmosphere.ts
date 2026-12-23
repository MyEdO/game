/**
 * Les uniformes d'atmosphère que les matières du prototype d'Ubersreik partagent (`atmosphere` de `weather()`,
 * `weather.js`) : la nuit, la part de pavé mouillé, l'horloge et la pluie. Chaque matière les lit par référence ; les
 * poser une fois les change partout.
 */

import { Matrix4, type DepthTexture } from 'three';
import type { FxDuLieu } from '../../src/noyau/index';

export interface InstantDuCiel {
  minute: number;
  fx: FxDuLieu;
}

/** Les uniformes d'atmosphère, chacun un `{ value }` de three. */
export interface Atmosphere {
  night: { value: number };
  wet: { value: number };
  clock: { value: number };
  rain: { value: number };
  versAbri: { value: Matrix4 };
  toit: { value: DepthTexture | null };
  profondeurAbri: { value: number };
}

/** Une atmosphère neuve, ses uniformes aux valeurs initiales de l'`atmosphere` de `weather()`. */
export function atmosphere(): Atmosphere {
  return {
    wet: { value: 0 }, clock: { value: 0 }, rain: { value: 0 }, night: { value: 0 },
    versAbri: { value: new Matrix4() }, toit: { value: null }, profondeurAbri: { value: 0 },
  };
}

/** Projection locale de la surface vers la carte verticale. La marge de hauteur écarte le relief propre du sol. */
export const ABRIS = `
 uniform mat4 versAbri;
 uniform sampler2D toit;
 uniform float profondeurAbri;
 float expositionAuCiel(vec3 lieu) {
   if (profondeurAbri <= 0.) return 1.;
   vec3 q = (versAbri * vec4(lieu, 1.)).xyz * .5 + .5;
   vec2 marge = min(q.xy, 1. - q.xy);
   float bord = min(marge.x, marge.y);
   if (bord <= 0. || q.z <= 0. || q.z >= 1.) return 1.;
   float hauteur = (q.z - texture2D(toit, q.xy).r) * profondeurAbri;
   return 1. - smoothstep(.08, .20, hauteur) * smoothstep(0., .12, bord);
 }
`;
