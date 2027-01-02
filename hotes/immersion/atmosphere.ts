/**
 * Les uniformes d'atmosphère que les matières du prototype d'Ubersreik partagent (`atmosphere` de `weather()`,
 * `weather.js`) : la nuit, la part de pavé mouillé, l'horloge et la pluie. Chaque matière les lit par référence ; les
 * poser une fois les change partout.
 */

import { Matrix4, type DataTexture, type DepthTexture, Vector3, Vector4 } from 'three';
import type { FxDuLieu } from '../../src/noyau/index';
import { PORTEE_M, USURE } from './champDuSol';
import { toutesAllumees } from './lanternes';

/** Le facteur qui porte une énergie du noyau à une intensité three. */
export const ENERGIE_EN_THREE = Math.PI;

export interface InstantDuCiel {
  /** Le rang du jour depuis l'époque (`dayIndex`), et sa minute. */
  jour: number;
  minute: number;
  fx: FxDuLieu;
}

/** Les uniformes d'atmosphère, chacun un `{ value }` de three. */
export interface Atmosphere {
  night: { value: number };
  /** Où une lanterne du dehors ne brûle pas (`carteDesLanternes`). */
  lanternes: { value: DataTexture };
  wet: { value: number };
  clock: { value: number };
  rain: { value: number };
  /** Ce que les maisons d'alentour prennent de ciel à l'œil, de 0 en plein champ à 1 au fond d'un puits. */
  venelle: { value: number };
  /** La part de sa lumière du ciel que garde un dedans : entière pour l'œil qui y est, moindre vue de la rue. */
  auDedans: { value: number };
  versAbri: { value: Matrix4 };
  toit: { value: DepthTexture | null };
  profondeurAbri: { value: number };
  /** L'altitude du sol levé et son cadre au relevé (`reliefDuSol`), nul d'une scène plate. */
  carteDuSol: { value: DataTexture | null };
  cadreDuSol: { value: Vector4 };
  /** Les mesures du champ du sol (`ChampDuSol`) et son cadre au relevé (ouest, nord, largeur), nul sans ville. */
  champDuSol: { value: DataTexture | null };
  cadreDuChamp: { value: Vector3 };
}

/** Une atmosphère neuve, ses uniformes aux valeurs initiales de l'`atmosphere` de `weather()`. */
export function atmosphere(): Atmosphere {
  return {
    wet: { value: 0 }, clock: { value: 0 }, rain: { value: 0 }, night: { value: 0 }, lanternes: { value: toutesAllumees() }, venelle: { value: 0 }, auDedans: { value: 1 },
    versAbri: { value: new Matrix4() }, toit: { value: null }, profondeurAbri: { value: 0 },
    carteDuSol: { value: null }, cadreDuSol: { value: new Vector4() },
    champDuSol: { value: null }, cadreDuChamp: { value: new Vector3() },
  };
}

/** L'altitude (m) de la rue au point `lieu` du relevé. */
export const SOL_LEVE = `
 uniform highp sampler2D carteDuSol;
 uniform vec4 cadreDuSol;
 float altitudeDuSol(vec2 lieu) {
   vec2 q = cadreDuSol.z > 0. ? (lieu - cadreDuSol.xy) / cadreDuSol.zw : vec2(-1.);
   return any(lessThan(q, vec2(0.))) || any(greaterThan(q, vec2(1.))) ? 0. : texture2D(carteDuSol, q).r;
 }
`;

/** Au point `p` du relevé, la distance (m) au mur le plus proche et l'usure du sol ; la part d'une flaque. Demande `CHAMP`
 *  et l'uniforme `wet`. */
export const FORME_DE_LA_RUE = `
 uniform highp sampler2D champDuSol;
 uniform vec3 cadreDuChamp;
 vec2 murEtUsure(vec2 p) {
   if (cadreDuChamp.z <= 0.) return vec2(9., 0.);
   vec2 q = (p - cadreDuChamp.xy) / cadreDuChamp.z;
   return any(lessThan(q, vec2(0.))) || any(greaterThan(q, vec2(1.))) ? vec2(${PORTEE_M.toFixed(1)}, ${USURE}) : texture2D(champDuSol, q).rg;
 }
 float flaque(vec2 p) {
   float relief = grain(p * .63) * .62 + grain(p * 2.7) * .30 + grain(p * 14.) * .08;
   float auCaniveau = (murEtUsure(p).x - .84) / .22;
   relief += .12 * exp(-auCaniveau * auCaniveau);
   return smoothstep(.1, .3, wet) * smoothstep(.66 - .16 * wet, .86 - .16 * wet, relief);
 }
`;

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
