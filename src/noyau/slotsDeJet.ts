/**
 * SLOTS DE JET — le slot `pending*` qui porte la donnée de chaque jet qu'une étape de cascade hôte,
 * et les prédicats purs qui en lisent l'état (orphelin, sans corps, en attente).
 */
import type { Jeu } from './etat';
import { acteursEnJeu } from './monde/combatants';
import type { CascadeStep } from './pendings';
import type { PendingKey } from './stateFields';

/** Les jets qu'une étape peut HÔTER — union fermée de `CascadeStepBase.jet`. */
export type HostJet = NonNullable<CascadeStep['jet']>;

/**
 * SLOT `pending*` porteur des données de CHAQUE jet hôté — table TOTALE : ajouter un `jet` à l'union
 * ne compile plus sans sa ligne ici. `maladresse` est le seul à `null` : sa donnée (arme + résultat des
 * Oups !) vit SUR l'étape (`step.maladresse`), il n'y a pas de `pendingFumble` à désynchroniser.
 *
 * Elle vit ICI, dans un module qui n'importe que des types : c'est une lecture du STORE, et ses deux
 * consommateurs sont aux deux bouts de la chaîne — le mint (`rollSeam.hostStep`, qui refuse d'ouvrir
 * une fenêtre sans sa donnée) et la porte du curseur (`cascade.poserLeCurseur`, qui refuse de s'y
 * poser quand la donnée a disparu). Ce module n'importe AUCUN runtime : ni l'un ni l'autre n'y
 * gagne de cycle.
 */
export const PENDING_BY_JET = {
  attaque: 'pendingAttack',
  defense: 'pendingDefense',
  maladresse: null,
  incantation: 'pendingCast',
  test: 'pendingTest',
  testEtendu: 'pendingExtendedTest',
  desengagement: 'pendingDisengage',
  enfoncerLaPorte: 'pendingForceDoor',
} as const satisfies Record<HostJet, PendingKey | null>;

/** Les pendings porteurs d'une étape-jet : l'arbitre les rend sous la cascade, et leur annulation
 *  ferme aussi la cascade-hôte (`rollFlowFactory`, teardown de `annuler`). */
export type PorteurDEtape = Exclude<(typeof PENDING_BY_JET)[HostJet], null>;
export const PORTEURS_D_ETAPE: readonly PorteurDEtape[] = Object.values(PENDING_BY_JET).filter((k): k is PorteurDEtape => k != null);

/** Le slot que l'étape `step` HÔTE : celui de son jet (`PENDING_BY_JET`), tant qu'elle n'est pas validée ; `null`
 *  sinon. Identifie l'étape-hôte pour la sortie d'hôte (`cascade.sortirDeLHote`) et pour `hoteHorsDuCurseur`. */
export function slotHote(step: CascadeStep | undefined): PorteurDEtape | null {
  return step?.jet && !step.committed ? PENDING_BY_JET[step.jet] : null;
}

/**
 * HÔTE HORS DU CURSEUR (#6586, #1765) — la séquence joue au curseur (`modalArbiter`) : l'étape-hôte du slot `slot`,
 * celle que la sortie d'hôte rend (au curseur, sinon la première de sa séquence), est ailleurs qu'au curseur de la
 * séquence active : plus loin dans celle-ci, ou dans une séquence suspendue (`suspendedCascades`), dont aucune étape
 * n'est au curseur actif. Le flux de ce slot n'a alors pas la main : tous ses verbes et ses réglages se ferment
 * (`etapesDues`). Sans séquence active, ou pour un slot sans étape-hôte dans ces séquences (étape collectée par sa
 * fenêtre d'insertion, hors séquence), rien ne se ferme.
 */
export function hoteHorsDuCurseur(s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>, slot: string): boolean {
  const seq = s.pendingCascade;
  return !!seq && slotHote(seq.participants[seq.cursor]) !== slot
    && [seq, ...s.suspendedCascades].some((q) => q.participants.some((st) => slotHote(st) === slot));
}

/**
 * HÔTE ORPHELIN (#1852) — « cette étape-jet n'a PAS de quoi rendre un corps ». DÉFINITION UNIQUE,
 * partagée par la porte du curseur (`cascade.poserLeCurseur`) et par les hooks de props des jets
 * (`useXJetProps`) : c'est parce qu'elle est TOTALE que `CascadeModal` rend ses étapes-jets
 * INCONDITIONNELLEMENT (`{...props!}` sur un hook rendu `null` donne `{}` à `RollShell`, donc un crash).
 *
 * Trois causes, toutes portées ici — le slot VIDE, l'ACTEUR absent de son ensemble, et la donnée portée par
 * l'ÉTAPE (Maladresse : `PENDING_BY_JET.maladresse` est `null`, son corps vit dans `step.maladresse`).
 * Une étape déjà VALIDÉE (`committed`) est hors sujet : elle a rendu sa donnée et se ferme.
 * Prédicat PUR (aucun runtime importé) et TOTAL sur les `HostJet`.
 */
export function hoteOrphelin(s: Partial<Jeu>, step: CascadeStep | undefined): boolean {
  return !!step && !step.committed && sansCorps(s, step) && !enchainementOuvert(s, step);
}

/**
 * OFFRE DE FRAPPE SUIVANTE (#5636) — l'étape `attaque` non validée de l'acteur dont l'enchaînement est ouvert
 * (`pendingCleave`, `pendingDualStrike`) : son corps est cet enchaînement, la fenêtre hors modale qui tient la
 * main jusqu'à ce que la frappe suivante pose son slot ou que l'enchaînement se ferme. Lu par `hoteOrphelin`
 * (le curseur s'y pose), `hoteEnAttente` (il s'y arrête), `targetingHolder.coupFerme` et le mint
 * (`rollSeam.hostStep`).
 */
export function enchainementOuvert(s: Partial<Jeu>, step: Pick<CascadeStep, 'jet' | 'committed' | 'actorId'> | undefined): boolean {
  if (step?.jet !== 'attaque' || step.committed || !step.actorId) return false;
  return s.pendingCleave?.attackerId === step.actorId || s.pendingDualStrike?.attackerId === step.actorId;
}

/**
 * SANS CORPS (#1765) — « cette étape-jet n'a rien à rendre », validée ou non : le corps d'un jet hôte ne
 * tient qu'à son slot, à ses acteurs ou à la donnée de l'étape. Lu par `hoteOrphelin` (porte du curseur)
 * et par l'ÉLECTION de la cascade (`modalArbiter`) : une étape-jet dont le slot s'est vidé pendant
 * qu'un enchaînement hors modale tient la main (`pendingDualStrike`, `pendingCleave`) n'élit aucune
 * fenêtre.
 */
export function sansCorps(s: Partial<Jeu>, step: CascadeStep | undefined): boolean {
  if (!step?.jet) return false;
  const slot = PENDING_BY_JET[step.jet];
  if (slot && s[slot] == null) return true;
  const pool = acteursEnJeu(s);
  const present = (id: string | undefined): boolean => !!id && pool.some((c) => c.id === id);
  switch (step.jet) {
    case 'attaque': return !present(s.pendingAttack?.attackerId) || !present(s.pendingAttack?.targetId);
    case 'defense': return !present(s.pendingDefense?.attackerId) || !present(s.pendingDefense?.defenderId);
    case 'maladresse': return !step.maladresse || !present(step.actorId);
    case 'testEtendu': return !present(s.pendingExtendedTest?.actorId) && !s.detenus?.some((d) => d.heros.id === s.pendingExtendedTest?.actorId);
    default: return false; // cast / test / disengage / forceDoor : leur corps ne tient qu'au slot
  }
}

/**
 * HÔTE EN ATTENTE (#1765) — « cette étape-jet attend que sa fenêtre rende sa donnée » : elle n'est pas validée
 * (`committed`) et sa donnée manque — le slot vit encore, l'offre de frappe suivante tient son enchaînement
 * ouvert (`enchainementOuvert`, #5636), ou, pour la Maladresse (#3982), dont la donnée vit SUR l'étape, les
 * Oups ! ne sont pas tirés (`step.maladresse.result`). Le curseur ne la franchit pas — ni par un « Suivant », ni
 * par « Tout lancer » : c'est sa fenêtre qui la rend par la sortie d'hôte (`cascade.sortirDeLHote`), ou
 * `jetLancer('maladresse')` qui tire les Oups !. Prédicat PUR et TOTAL sur les `HostJet`, lu par `cascade.stepReady`.
 */
export function hoteEnAttente(s: Partial<Jeu>, step: CascadeStep): boolean {
  if (!step.jet || step.committed) return false;
  if (step.jet === 'maladresse') return step.maladresse?.result == null;
  const slot = PENDING_BY_JET[step.jet];
  return (slot != null && s[slot] != null) || enchainementOuvert(s, step);
}
