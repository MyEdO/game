/**
 * Statbloc PERSONNALISÉ (PNJ/bête custom d'éditeur) — foyer MOTEUR : `LivingRef` (`engine/possession.ts`)
 * porte la dualité bestiaire|custom du spawn (`spawnEnemy`, `noyau/monde/spawn.ts`). Son type est la sortie de son schéma
 * (`customStatblockSchema`) ; `noyau/monde/scene.ts` le RE-EXPORTE pour ses consommateurs.
 */
import { CHAR_KEYS, CHAR_LABELS, type Characteristics } from './types';
import type { DiceSpec, SourceDeDes } from './dice';
import { dataLabel } from '../data/schemas/dataLabel';
import { coeurDeLaPartie, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { MODELES_DE_PROGRESSION, type Coeur } from './modeleDeProgression';
import type { GabaritApplique } from '../data/schemas/grammaire/gabaritDeCreature';

/** Le PORTEUR DE FICHE d'un combattant spawné (#1882, `LDB 77 l.7`) : exactement UN, jamais aucun —
 *  l'absence est irreprésentable. `ref` est une créature du Bestiaire, `vehicule` une coque, `engin` un engin de
 *  siège (#2968). `presetCreature` est la CreatureData d'un preset de PNJ nommé (#671),
 *  déjà mergée par la couche campagne (`resolvePresetCreature`) ; `presetId` est l'id de ce preset (#2206).
 *  `parcours` porte une réf. du Bestiaire au parcours de carrière d'un PNJ (`porterAuParcours`, #773). `gabarits` sont les
 *  gabarits de créature d'un profil imprimé, que garde l'individu qui renaît de sa fiche (CRB 113 ; MyEdO/game#7495). `heros` est la
 *  fiche de héros d'un PNJ créé façon PJ (`heroDeLaFiche`, #5704). */
export type PorteurDeFiche =
  | (SansPorteur<'ref' | 'parcours' | 'gabarits'> & { ref: string; parcours?: import('./pnjDeCarriere').ParcoursDeCarriere; gabarits?: GabaritApplique[] })
  | (SansPorteur<'vehicule'> & { vehicule: string })
  | (SansPorteur<'engin'> & { engin: string })
  | (SansPorteur<'statblock' | 'gabarits'> & { statblock: CustomStatblock; gabarits?: GabaritApplique[] })
  | (SansPorteur<'presetCreature' | 'presetId' | 'gabarits'> & { presetCreature: import('../data').CreatureData; presetId: string; gabarits?: GabaritApplique[] })
  | (SansPorteur<'heros'> & { heros: import('../data/schemas/grammaire/ficheDeHeros').FicheDeHerosEcrite });
/** Les champs des AUTRES porteurs de fiche que `K`, absents. */
type SansPorteur<K extends string> = { [C in Exclude<'ref' | 'parcours' | 'vehicule' | 'engin' | 'statblock' | 'presetCreature' | 'presetId' | 'heros' | 'gabarits', K>]?: never };

/** Le statbloc personnalisé, forme de sortie de son schéma (`customStatblockSchema`). */
export type CustomStatblock = import('zod').z.output<typeof import('../data/schemas/defs-scenes/communs').customStatblockSchema>;

/** Le profil dont le porteur `p` est l'instance : son statbloc, la créature de son preset ou sa créature du Bestiaire ;
 *  aucun pour un véhicule, un engin ou une fiche de héros. */
export const profilDuPorteur = (p: PorteurDeFiche | undefined, cat: Catalogue): import('../data').CreatureData | CustomStatblock | undefined =>
  p && (p.statblock ?? p.presetCreature ?? entreeDe('creatures', p.ref, cat));

/** Les Caractéristiques `chars` tirées sous le cœur de la partie de `cat` (`variationAleatoire`) sur le flux `rand:<id>` de
 *  `des`, un jet par Caractéristique : le même individu garde les siennes. Une Caractéristique inexistante, à 0, ne se tire
 *  pas ; un total négatif vaut 0 sous la règle `creation-plancher-des-caracteristiques`. LDB 77 l.109 ; CRB 102 l.19 ;
 *  MyEdO/game#5883 */
export function randomizeChars(chars: Characteristics, id: string, des: SourceDeDes, cat: Catalogue): Characteristics {
  const flux = des(`rand:${id}`);
  const out = { ...chars };
  const coeur = coeurDeLaPartie(cat);
  const plancher = regle('creation-plancher-des-caracteristiques', cat);
  for (const k of CHAR_KEYS) {
    if (out[k] === 0) continue;
    const total = variationTiree(variationAleatoire(out[k], coeur), (de) => flux(de, dataLabel(CHAR_LABELS[k])));
    out[k] = plancher ? Math.max(0, total) : total;
  }
  return out;
}

/** Une Caractéristique tirée : le résultat de dé `jet` qu'elle lit, et la part `fixe` qui s'y ajoute. */
export interface TirageDeCaracteristique {
  jet: number;
  fixe: number;
}

/** La variation d'une Caractéristique, sans dé : `des` d10 à tirer ou à lire, plus la part `fixe`. */
export interface VariationDeCaracteristique {
  des: 0 | 1 | 2;
  fixe: number;
}

/** La variation de la Caractéristique de profil `valeur` sous le cœur `coeur`, dont le modèle porte ou non la clause du 5
 *  (`clauseDuCinq`). Seule source de la variation, créatures (`randomizeChars`) et espèces de création
 *  (`variationDEspece`). LDB 77 l.109 ; CRB 102 l.19 ; MyEdO/game#5748, MyEdO/game#5883 */
export function variationAleatoire(valeur: number, coeur: Coeur): VariationDeCaracteristique {
  if (valeur > 5 || !MODELES_DE_PROGRESSION[coeur].clauseDuCinq) return { des: 2, fixe: valeur - 10 };
  return valeur === 5 ? { des: 1, fixe: 0 } : { des: 0, fixe: valeur };
}

/** La Caractéristique de variation `v`, ses `des` d10 rendus par `jet` en un seul total. */
export function variationTiree(v: VariationDeCaracteristique, jet: (de: DiceSpec) => number): number {
  return v.fixe + (v.des ? jet({ n: v.des, sides: 10 }) : 0);
}
