/** Ce qu'un test lit d'une ligne de table de Blessure critique. */
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { hitLocationByShape } from './localisationDuCoup';
import { critTableKeyFor, jeuDeCritique, resolveCritique, type CriticalResolved, type JeuDeCritique } from './critical';
import { critiqueDie } from '../data/schemas/catalogue/criticals';
import { rollDice, type RNG } from './dice';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { BodyShape, Combatant, HitLocation } from './types';

/** Les PB que retirent les ops `wounds` chiffrées d'une ligne, ignorant BE et PA (LDB 18). */
export const blessuresDeLaLigne = (ops: readonly GameOp[] = []): number =>
  ops.reduce((n, o) => n + (o.op === 'wounds' && typeof o.amount === 'number' && o.ignoreTB !== false && o.ignoreAP !== false ? o.amount : 0), 0);

/** Le d100 qui tire `lieu` sur la table de Localisation de la forme `forme`. LDB 18 l.53 */
export function deDeLaLocalisation(lieu: HitLocation, forme: BodyShape = 'humanoide'): number {
  for (let de = 1; de <= 100; de++) if (hitLocationByShape(de, forme) === lieu) return de;
  throw new Error(`${lieu} : hors de la table de Localisation « ${forme} »`);
}

/** La Blessure critique que le dé de sévérité `de` fait de `cible` à `lieu`, au tableau en vigueur ; `garde` : la sévérité
 *  est doublée. LDB 18 l.53 ; LDB 41 l.170 */
export const critiqueAuDe = (
  cible: Combatant, lieu: HitLocation, de: number, cat: Catalogue = catalogueDuProcessus(), { overkill = 0, garde = false } = {},
): CriticalResolved => resolveCritique(jeuDeCritique(garde, cat), cible, lieu, { overkill, forcedRoll: de }, cat);

/** Le lancer du tableau des Critiques de `lieu` dans le `jeu`, au dé de sa table. LDB 18 l.53 ; AA 07 l.32 */
export const lancerDuTableau = (jeu: JeuDeCritique, lieu: HitLocation, rng: RNG, cat: Catalogue = catalogueDuProcessus()): number =>
  rollDice(critiqueDie(jeu, critTableKeyFor(lieu), cat), rng);
