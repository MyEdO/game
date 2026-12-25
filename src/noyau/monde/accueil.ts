/** L'accueil d'un établissement selon le Statut : les Traits de ses gens envers chaque visiteur. GMB 33 l.19-43 ; #7489 */
import type { Combatant, EffectSource } from '../../engine/types';
import type { Status } from '../../engine/money';
import type { PsychTrait } from '../../engine/psychology';
import { effectivePsychTraits, psySuspendue } from '../../engine/psychology';
import { actorStatus, ecartDAccueil } from '../../engine/social';
import { buildActorView } from '../../engine/actorView';
import { findTableEntry } from '../../engine/tables';
import { groupesDe } from '../../engine/groups';
import { REGLE_DU_STATUT, TABLE_D_ACCUEIL } from '../../engine/ruleRefs';
import { desactiverLAfflictionSansTrait, grantPsychTrait } from '../../engine/grantedTraits';
import { ciblePsy, identiteDeCiblage } from '../../engine/psych/ciblage';
import { psychologieOfferte } from '../../engine/psych/registry';
import { traitOctroye } from '../../engine/psych/opsPsy';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../../data/schemas/catalogue/effectTables';
import type { PlaceService } from '../worldMap';

/** Un héros présent dont l'écart compte, s'il lui manque l'étiquette du lieu, et les Statuts d'emprunt qu'il peut y compter
 *  (`identitesDEmprunt`). GMB 33 l.25, l.35 ; LDB 10 l.570 */
export interface Visiteur { readonly heros: Combatant; readonly sansEtiquette: boolean; readonly emprunts: readonly Status[] }

/** L'accueil du groupe dans un établissement (`accueilDuGroupe`, `noyau/accueil.ts`) : l'Échelon de ses gens, sa table
 *  d'accueil et ses visiteurs. */
export interface AccueilDuGroupe {
  readonly echelon: Status['tier'];
  readonly table: string;
  readonly visiteurs: readonly Visiteur[];
}

/** La source d'un Trait d'accueil (`PsychTrait.src`). GMB 33 l.23 */
const SOURCE_DE_L_ACCUEIL: EffectSource = { kind: 'regle', id: REGLE_DU_STATUT };

/** Le Trait `p` est-il un Trait d'accueil ? */
export const estDeLAccueil = (p: PsychTrait): boolean => p.src?.kind === SOURCE_DE_L_ACCUEIL.kind && p.src.id === SOURCE_DE_L_ACCUEIL.id;

/** La table d'accueil de l'établissement `lieu` : la sienne, sinon celle de la règle. */
export const tableDAccueil = (lieu: Pick<PlaceService, 'accueil'>): string => lieu.accueil?.id ?? TABLE_D_ACCUEIL;

/** Le personnage `c` est-il des gens d'un lieu d'Échelon `echelon` : son Statut est de cet Échelon, et rien n'y suspend ses
 *  Psychologies. GMB 33 l.23 ; LDB 43 l.70 */
export const estDesGensDuLieu = (c: Combatant, echelon: Status['tier'], cat: Catalogue): boolean =>
  !psySuspendue(c) && buildActorView(c, cat)?.statut?.([]).tier === echelon;

/** L'écart du visiteur `v` devant un public de Groupes `devant`, le plus petit de son Statut et de ses emprunts, et les Traits que la table d'accueil lui vaut, offerts à
 *  l'édition de la partie (`psychologieOfferte`). PUR. GMB 33 l.23-31 ; LDB 10 l.570 */
export function accueilDuVisiteur(accueil: AccueilDuGroupe, v: Visiteur, devant: readonly string[], cat: Catalogue): { ecart: number; traits: PsychTrait[] } {
  const ecart = Math.min(...[actorStatus(v.heros, cat, devant), ...v.emprunts].map((statut) => ecartDAccueil(statut, accueil.echelon, v.sansEtiquette)));
  if (ecart === 0) return { ecart, traits: [] };
  const rangee = findTableEntry(findEffectTableById(accueil.table, cat).entries, ecart);
  return {
    ecart,
    traits: rangee.ops.flatMap((op) => (op.op === 'grantPsychTrait' && op.psychType && psychologieOfferte(op.psychType.id, cat)
      ? [{ ...traitOctroye(op), cible: ciblePsy.individu(v.heros.id), src: SOURCE_DE_L_ACCUEIL }] : [])),
  };
}

/** Remet les Traits d'accueil de la fiche `c` d'un personnage de la scène à ceux de l'`accueil` du moment (`null` : aucun),
 *  s'il est des gens du lieu (`estDesGensDuLieu`), et apaise les afflictions que plus aucun Trait ne porte. Mute `c`. GMB 33 l.23 ; LDB 43 l.70 */
export function poserLAccueil(c: Combatant, accueil: AccueilDuGroupe | null, cat: Catalogue): void {
  const anciens = (c.psychTraits ?? []).filter(estDeLAccueil);
  if (anciens.length) c.psychTraits = c.psychTraits!.filter((p) => !estDeLAccueil(p));
  if (accueil?.visiteurs.length && estDesGensDuLieu(c, accueil.echelon, cat)) {
    const siens = new Set(effectivePsychTraits(c, cat).map((p) => identiteDeCiblage(p.type, p.cible)));
    const devant = groupesDe(c, cat);
    for (const v of accueil.visiteurs) for (const p of accueilDuVisiteur(accueil, v, devant, cat).traits) {
      if (!siens.has(identiteDeCiblage(p.type, p.cible))) grantPsychTrait(c, p.type, p.cible, p.src);
    }
  }
  for (const p of anciens) desactiverLAfflictionSansTrait(c, p);
}
