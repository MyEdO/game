/**
 * L'ÉTAPE D'ATTAQUE, celle qui joue le coup d'un attaquant (`kind: 'jetDAttaque'`), lue et réécrite sans l'état : l'attaque
 * due vit sous `CascadeStepMeta.coup`, ce que ses influences y ont fait sur l'étape elle-même (`chargeDEtape.ts`). Sans attaque
 * due, elle est l'OFFRE DE FRAPPE SUIVANTE de l'enchaînement ouvert de son acteur (#5636).
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { avecLaCharge, chargeDeLEtape } from './chargeDEtape';
import type { Jeu } from './etat';
import { acteursEnJeu } from './monde/combatants';
import type { AttaqueDue, AttaqueEnCours } from './pendings/attaque';
import type { CascadeStep } from './pendings/cascade';

/** L'attaque que joue l'étape `step`, avec ses influences ; `null` : elle n'en joue pas. PUR. */
export const attaqueDeLEtape = (step: Parameters<typeof chargeDeLEtape>[0]): AttaqueEnCours | null => chargeDeLEtape(step, 'coup');

/** L'étape d'attaque déclarée au curseur de la séquence, que rien n'a validée ; `undefined` hors d'elle. PUR. */
export function etapeDAttaqueCourante({ pendingCascade: pc }: Pick<Jeu, 'pendingCascade'>): CascadeStep | undefined {
  const etape = pc?.participants[pc.cursor];
  return etape?.meta?.coup && !etape.committed ? etape : undefined;
}

/** Ce que porte l'étape qui joue l'attaque `coup` : sa charge, dont son applier dit le jet et fait attendre la suite, et l'enjeu de la
 *  manœuvre qu'il joue (`SuiteDeCoup.manoeuvre`, `freeManeuverId`, `manoeuvre`), aucun pour un coup sans manœuvre. PUR. */
export function chargeDuCoup(coup: AttaqueDue, cat: Catalogue): Pick<CascadeStep, 'meta' | 'stake'> {
  const manoeuvre = coup.suite?.manoeuvre?.id ?? coup.freeManeuverId ?? coup.manoeuvre;
  return {
    meta: { coup, jetAuCoup: true, differeLaSuite: true },
    ...(manoeuvre !== undefined && entreeDe('maneuvers', manoeuvre, cat) ? { stake: combatStakeRef('combat-manoeuvre-defense', { entryId: manoeuvre }, cat) } : {}),
  };
}

/** L'étape `step` jouant l'attaque `attaque`. PUR. */
export function avecLAttaque(step: CascadeStep, attaque: AttaqueEnCours): CascadeStep {
  const jouant = avecLaCharge(step, 'coup', attaque);
  return { ...jouant, meta: { ...jouant.meta, jetAuCoup: true, differeLaSuite: true } };
}

/** L'étape `step` est-elle l'offre de frappe suivante, que rien n'a validée ? PUR. */
export const offreDeFrappe = (step: CascadeStep | undefined): boolean => step?.kind === 'jetDAttaque' && !step.committed && !step.meta?.coup;

/** L'enchaînement dont l'étape `step` offre la frappe suivante est-il ouvert (`pendingCleave`, `pendingDualStrike` de son acteur) : la fenêtre
 *  hors modale qui tient la main jusqu'à la frappe suivante, ou jusqu'à ce qu'il se ferme. #5636 */
export const enchainementOuvert = (s: Partial<Jeu>, step: CascadeStep | undefined): boolean =>
  offreDeFrappe(step) && !!step?.actorId && (s.pendingCleave?.attackerId === step.actorId || s.pendingDualStrike?.attackerId === step.actorId);

/** L'étape d'attaque `step`, à jouer, n'a-t-elle rien à jouer : l'un de ses deux combattants manque, ou l'enchaînement qu'elle offre est
 *  fermé ? PUR. */
export function attaqueOrpheline(s: Partial<Jeu>, step: CascadeStep | undefined): boolean {
  if (offreDeFrappe(step)) return !enchainementOuvert(s, step);
  const due = step?.committed ? undefined : step?.meta?.coup;
  if (!due) return false;
  const enJeu = acteursEnJeu(s);
  return ![due.attackerId, due.targetId].every((id) => enJeu.some((c) => c.id === id));
}
