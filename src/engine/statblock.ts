/**
 * Statbloc PERSONNALISÉ (PNJ/bête custom d'éditeur) — foyer MOTEUR : `LivingRef` (`engine/possession.ts`)
 * porte la dualité bestiaire|custom du spawn (`spawnEnemy`, `noyau/monde/spawn.ts`). Son type est la sortie de son schéma
 * (`customStatblockSchema`) ; `noyau/monde/scene.ts` le RE-EXPORTE pour ses consommateurs.
 */
import { CHAR_KEYS, type Characteristics } from './types';
import { makeRNG, hashSeed, type RNG } from './dice';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';

/** Le PORTEUR DE FICHE d'un combattant spawné (#1882, `LDB 77 l.7`) : exactement UN, jamais aucun —
 *  l'absence est irreprésentable. `ref` est une créature du Bestiaire, `vehicule` une coque, `engin` un engin de
 *  siège (#2968). `presetCreature` est la CreatureData d'un preset de PNJ nommé (#671),
 *  déjà mergée par la couche campagne (`resolvePresetCreature`) ; `presetId` est l'id de ce preset (#2206).
 *  `parcours` porte une réf. du Bestiaire au parcours de carrière d'un PNJ (`porterAuParcours`, #773). `heros` est la
 *  fiche de héros d'un PNJ créé façon PJ (`heroDeLaFiche`, #5704). */
export type PorteurDeFiche =
  | (SansPorteur<'ref' | 'parcours'> & { ref: string; parcours?: import('./pnjDeCarriere').ParcoursDeCarriere })
  | (SansPorteur<'vehicule'> & { vehicule: string })
  | (SansPorteur<'engin'> & { engin: string })
  | (SansPorteur<'statblock'> & { statblock: CustomStatblock })
  | (SansPorteur<'presetCreature' | 'presetId'> & { presetCreature: import('../data').CreatureData; presetId: string })
  | (SansPorteur<'heros'> & { heros: import('../data/schemas/grammaire/ficheDeHeros').FicheDeHerosEcrite });
/** Les champs des AUTRES porteurs de fiche que `K`, absents. */
type SansPorteur<K extends string> = { [C in Exclude<'ref' | 'parcours' | 'vehicule' | 'engin' | 'statblock' | 'presetCreature' | 'presetId' | 'heros', K>]?: never };

/** Le statbloc personnalisé, forme de sortie de son schéma (`customStatblockSchema`). */
export type CustomStatblock = import('zod').z.output<typeof import('../data/schemas/defs-scenes/communs').customStatblockSchema>;

/** Le profil dont le porteur `p` est l'instance : son statbloc, la créature de son preset ou sa créature du Bestiaire ;
 *  aucun pour un véhicule, un engin ou une fiche de héros. */
export const profilDuPorteur = (p: PorteurDeFiche | undefined, cat: Catalogue): import('../data').CreatureData | CustomStatblock | undefined =>
  p && (p.statblock ?? p.presetCreature ?? entreeDe('creatures', p.ref, cat));

/** Caractéristiques aléatoires (LDB 77 l.108 : « soustrayez -10 et ajoutez 2d10. Une Caractéristique de 30
 *  se traduit donc par 2d10+20. Si une Caractéristique vaut 5, lancez juste 1d10 ») — graine STABLE
 *  dérivée de l'id (déterministe, rejouable). Utilisée au spawn (`randomChars`) ET par le tirage figé
 *  d'une Possession (`charsRolled`, LDB 77 l.108 — seedé sur l'`uid` d'instance, jamais relancé). Une Caractéristique
 *  de 1 à 4 sort inchangée (LDB 77 l.108, MyEdO/game#5748). */
export function randomizeChars(chars: Characteristics, id: string): Characteristics {
  const rng = makeRNG(hashSeed(`rand:${id}`));
  const out = { ...chars };
  for (const k of CHAR_KEYS) {
    out[k] = variationTiree(variationAleatoire(out[k]), rng);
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

/** La variation de la Caractéristique de profil `valeur`. Seule source de la variation, créatures (`randomizeChars`) et
 *  espèces de création (`variationDEspece`). LDB 77 l.108 ; MyEdO/game#5748 */
export function variationAleatoire(valeur: number): VariationDeCaracteristique {
  if (valeur === 5) return { des: 1, fixe: 0 };
  return valeur > 5 ? { des: 2, fixe: valeur - 10 } : { des: 0, fixe: valeur };
}

/** La Caractéristique de variation `v`, ses `des` d10 tirés sur `rng` un à un. */
export function variationTiree(v: VariationDeCaracteristique, rng: RNG): number {
  let total = v.fixe;
  for (let i = 0; i < v.des; i++) total += rng.int(1, 10);
  return total;
}
