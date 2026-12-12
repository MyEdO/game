import { fortuneMax, varierLaReserve } from './talentEffects';
import { hasActiveFlag } from './activeFlags';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CauseDuDeces, Combatant, EffectSource } from './types';
import { entreeDeFait, type Applique } from './faits';
import { campOf } from './relations';
import { basculerHorsDeCombat, COND, faitsDesPoses, poserInconscientSiAbsent, purgerEtats, sortirDeLaRencontre } from './conditions';
import { applyHealWounds } from './healing';

/**
 * Relance d'un Test par un Point de Chance — LDB 17 l.23 ; unicité de la relance — LDB 12 l.40.
 * `ownRollFailed` se juge sur le jet PROPRE du personnage (LDB 12 l.13), jamais sur l'issue d'une
 * opposition.
 */
export function canReroll(ownRollFailed: boolean, alreadyRerolled: boolean): boolean {
  return ownRollFailed && !alreadyRerolled;
}

/**
 * COUTURE UNIQUE de « début de séance de jeu » : restaure les Points de Chance (LDB 17 l.41 : « Vous
 * regagnez tous vos Points de Chance au début de chaque session de jeu, jusqu'à un maximum équivalent
 * à votre Destin actuel. »)
 * ET remet à zéro les compteurs PAR-SÉANCE (Résistance (Menace), LDB 10 l.1016-1020 : « à chaque
 * séance de jeu » → `resistanceUsed`). PUR : renvoie un nouveau tableau (héros seulement ; un héros
 * sans Destin garde sa Chance mais voit tout de même ses compteurs de séance remis).
 * Le plafond restauré est `fortuneMax` — le MAXIMUM effectif, que Chanceux (LDB 10 l.160) et les
 * effets actifs déplacent au-dessus du seul Indice de Destin — jamais `fate` nu.
 * SOURCE UNIQUE partagée par l'Effet de scène `restoreFortune` (combatEffects), l'action de store
 * `restaurerLaFortune()` (règle optionnelle « Longues Séances de Jeu », LDB 17 l.47) et la fin de
 * séance (`terminerLaSeance`, partyFlow).
 */
export function restoreFortune(party: Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return party.map((h) => (h.kind === 'heros'
    ? { ...h, ...(h.fate != null ? { fortune: fortuneMax(h, cat) } : {}), resistanceUsed: undefined }
    : h));
}

/** Sauvetage par le Destin (LDB 17 l.29) : sur le coup qui porte (`hit`) ou sur une mort lente (`slow`). */
export type FateSaveSource = 'hit' | 'slow' | 'immediate';

/** Option du sacrifice : `survivre` LDB 17 l.31, `eviter` LDB 17 l.32. */
export type FateSaveOption = 'survivre' | 'eviter';

/** Options OFFERTES selon la source, dans l'ordre du livre : LDB 17 l.31-32. Source unique de la
 *  fenêtre, de son enjeu, du choix `destin.issue` et de l'auto-combat. */
export function fateSaveOptions(source: FateSaveSource): readonly FateSaveOption[] {
  return source === 'hit' ? ['survivre', 'eviter'] : ['survivre'];
}

/** L'entité que la cause d'une mort désigne : la maladie, ou la source de l'effet. */
export const entiteDeLaCause = (cause: CauseDuDeces): EffectSource | undefined =>
  (cause.genre === 'maladie' ? { kind: 'maladie', id: cause.maladieId } : cause.genre === 'effet' ? cause.source : undefined);

/** LDB 18 l.34 ; CRB 038 l.92 ; `auteur` : celui qui met `c` hors de combat (`basculerHorsDeCombat`), #5347 ; le fait de la
 *  mort est émis dans `a`. */
export function constaterDeces(c: Combatant, cause: CauseDuDeces, auteur: string | null, a: Applique, cat: Catalogue = catalogueDuProcessus()): void {
  if (c.dead) return;
  basculerHorsDeCombat(c, auteur, () => { c.dead = true; }, cat);
  delete c.hemorragieFatale;
  c.deces = cause;
  const entite = entiteDeLaCause(cause);
  a.push(entreeDeFait(c, { genre: 'mort', cible: c.id, camp: campOf(c), cause: cause.genre, valeur: -1 }, entite && { entite }));
}

/** L'auteur que la cause d'une mort nomme : l'assaillant d'un coup. #5347 */
export const auteurDeLaCause = (cause: CauseDuDeces): string | null => (cause.genre === 'coup' ? cause.assaillantId ?? null : null);

/** `survivre` : LDB 17 l.31 ; LDB 16 l.105, l.109 ; LDB 18 l.34-36 ; arbitrage #5693. `enRencontre` : résolu par
 *  l'appelant ; `auteur` : celui de l'Inconscient et de la sortie ; émis dans `a`, dans l'ordre : le Point de Destin
 *  sacrifié, la sortie des États, les Blessures rendues, l'Inconscient posé, le retrait de la rencontre. */
export function survivreParLeDestin(
  c: Combatant, auteur: string | null, enRencontre: boolean, a: Applique, cat: Catalogue = catalogueDuProcessus(),
): boolean {
  if (c.dead) return false;
  const sacrifice = varierLaReserve(c, 'fate', -1);
  if (!sacrifice) return false;
  delete c.hemorragieFatale;
  delete c.roundsAvantMortParCritiques;
  a.push(entreeDeFait(c, sacrifice));
  const sortieDuSaignement: Applique = [];
  for (const f of faitsDesPoses(c, [COND.hemorragique], () => purgerEtats(c, (x) => x.id === COND.hemorragique, sortieDuSaignement, cat))) a.push(entreeDeFait(c, f));
  a.push(...sortieDuSaignement);
  if (c.wounds.current < 1) applyHealWounds(c, 1 - c.wounds.current, a, { wake: false }, cat);
  for (const f of faitsDesPoses(c, [COND.inconscient], () => poserInconscientSiAbsent(c, auteur, cat))) a.push(entreeDeFait(c, f));
  if (enRencontre) sortirDeLaRencontre(c, 'destin', auteur, a, cat);
  return true;
}

/** LDB 17 l.29-37 ; ISS 14 l.31 ; les faits de la mort suspendue, de la survie, ou celui de la mort, sont émis dans `a`.
 *  Rend `true` si `c` reste en vie. */
export function fateSaveOrDie(
  c: Combatant, cause: CauseDuDeces, auteur: string | null, enRencontre: boolean, a: Applique, cat: Catalogue = catalogueDuProcessus(),
): boolean {
  if (hasActiveFlag(c, 'mortSuspendue')) {
    const entite = entiteDeLaCause(cause);
    a.push(entreeDeFait(c, { genre: 'mortSuspendue', cible: c.id, camp: campOf(c), cause: cause.genre, valeur: 0 }, entite && { entite }));
    return true;
  }
  if (survivreParLeDestin(c, auteur, enRencontre, a, cat)) return true;
  constaterDeces(c, cause, auteur, a, cat);
  return false;
}
