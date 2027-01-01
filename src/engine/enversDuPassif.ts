/**
 * Ce qu'un passif d'arme exige de la cible du coup (`envers` de `weaponRollMod`, `weaponDamageMod`, `multiplieLesBlessures` et `confereDesQualites`) :
 * SEULE lecture. ADE II 21 l.243 ; DPG 34 l.53, l.59, l.401
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { EnversDuPassifDArme } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { mouvementDeVol } from './encumbrance';
import { groupesDe, groupMatch } from './groups';
import { ciblePsyLue, selonCible } from './psych/ciblage';
import { sizeGap, tailleCourante } from './size';
import { hasTraitKey } from './traits/dispatch';
import type { Combatant } from './types';

/** Le coup qu'un passif d'arme juge : son auteur et sa cible. */
export interface CoupPorte { attaquant: Combatant | undefined; cible: Combatant | null }

/** Ce passif d'arme joue-t-il sur le coup `coup` : sans `envers` ni `enversTraits`, toujours ; sinon sur la seule cible
 *  qu'il vise, ou qui porte l'un de ces Traits. ADE3 56 l.21 */
export function viseParLePassif({ envers, enversTraits }: { envers?: EnversDuPassifDArme; enversTraits?: readonly string[] }, { attaquant, cible }: CoupPorte, cat: Catalogue): boolean {
  if (envers === undefined && enversTraits === undefined) return true;
  if (!cible || (enversTraits && !enversTraits.some((id) => hasTraitKey(cible.traits, id)))) return false;
  if (envers === undefined) return true;
  if (envers === 'plusGrand') return !!attaquant && sizeGap(tailleCourante(cible), tailleCourante(attaquant), cat) > 0;
  if (envers === 'enVol') return mouvementDeVol(cible, cat) !== null;
  const visee = ciblePsyLue(envers.id, cat);
  return visee !== undefined && selonCible(visee, { groupe: (id) => groupMatch(id, groupesDe(cible, cat), cat), individu: (id) => cible.id === id });
}
