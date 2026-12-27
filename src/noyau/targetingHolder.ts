/**
 * QUI DÉTIENT le ciblage carte MAINTENANT (#1016) — SOURCE UNIQUE, consultée par les DEUX bouts du
 * clic : l'aiguilleur `targetingModes.currentTargetingMode` (quel mode rendre/commiter) et la
 * possession réseau `netOwnership.intentAllowedFor` (quel siège a le droit de cliquer).
 *
 * Module VOLONTAIREMENT LÉGER (le type de l'état, et `slotsDeJet` qui n'importe aucun runtime) : `netOwnership`
 * est importé par `combat/`, et `targetingModes` se déclare module FEUILLE du moteur de combat —
 * router le clic en important l'aiguilleur depuis `netOwnership` créerait le cycle
 * `netOwnership → targetingModes → combat/ → netOwnership`. La dépendance va donc du LOURD vers
 * le LÉGER : l'aiguilleur consomme ce verdict, jamais l'inverse. Les deux bouts lisent le même
 * `detenteurDuCiblage` : la possession (`targetingHolder`) et la tête de l'aiguilleur en sont deux
 * projections, et un genre de détenteur non projeté casse la compilation.
 */
import type { Jeu } from './etat';
import type { HorsModalCoveredKey } from './modalArbiter';
import type { CascadeStep } from './pendings/cascade';
import { enchainementOuvert, sansCorps } from './slotsDeJet';

type PendingCastEnCours = NonNullable<Jeu['pendingCast']>;

/** La zone EN POSE — le gabarit qui suit le curseur, et la fenêtre qui l'a ouverte. Choix de source
 *  seul : libellé, ancre et portée se projettent dans `combat/incantation.placingZoneOf`. */
export type ZoneEnPose =
  | { source: 'incantation'; cast: PendingCastEnCours; zone: NonNullable<PendingCastEnCours['zone']> }
  | { source: 'siege'; aim: NonNullable<Jeu['pendingSiegeAim']> }
  | { source: 'deplacement'; zone: NonNullable<Jeu['pendingZoneADeplacer']> };

/** La ZdE de l'incantation `pc` reste à poser : aucune cible désignée. LDB 47 l.28 */
export const zoneNonPosee = <P extends Pick<PendingCastEnCours, 'zone'>>(pc: P | null | undefined): pc is P & { zone: NonNullable<PendingCastEnCours['zone']> } =>
  !!pc?.zone && !pc.zone.center;

export function zoneEnPose(s: Pick<Jeu, 'pendingCast' | 'pendingSiegeAim' | 'pendingZoneADeplacer'>): ZoneEnPose | null {
  const pc = s.pendingCast;
  if (zoneNonPosee(pc) && pc.zone.placing) return { source: 'incantation', cast: pc, zone: pc.zone };
  if (s.pendingSiegeAim) return { source: 'siege', aim: s.pendingSiegeAim };
  if (s.pendingZoneADeplacer) return { source: 'deplacement', zone: s.pendingZoneADeplacer };
  return null;
}

/** Le genre de l'étape où l'auteur d'une manœuvre désigne un adversaire (`combat/triggeredTest.ts`). HEPG 30 ; TOS 29 */
export const CIBLE_CHOISIE_KIND = 'cibleChoisie';

/** L'étape de désignation qui attend au curseur, dont le clic de carte choisit l'option. */
export function designationOuverte(s: Partial<Pick<Jeu, 'pendingCascade'>>): CascadeStep | null {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  return etape?.kind === CIBLE_CHOISIE_KIND && !etape.committed ? etape : null;
}

/** Ce qui DÉTIENT le ciblage carte, dans l'ORDRE de priorité de l'aiguilleur. `null` = ciblage libre
 *  (attaque/sort/soin…, que l'aiguilleur départage par `battle.action`). */
export type DetenteurDuCiblage =
  | { genre: 'pendingCleave' }
  | { genre: 'pendingDualStrike' }
  | { genre: 'surincantation' }
  | { genre: 'designation' }
  | { genre: 'zone'; zone: ZoneEnPose };

type EtatDuCiblage = Pick<Jeu, 'pendingCleave' | 'pendingDualStrike' | 'pendingAttack' | 'pendingCast' | 'pendingSiegeAim' | 'pendingZoneADeplacer' | 'pendingCascade'>;

export function detenteurDuCiblage(s: EtatDuCiblage): DetenteurDuCiblage | null {
  if (s.pendingCleave && !s.pendingAttack && coupFerme(s)) return { genre: 'pendingCleave' };
  if (s.pendingDualStrike && !s.pendingAttack && coupFerme(s)) return { genre: 'pendingDualStrike' };
  if (s.pendingCast?.pickingTargets) return { genre: 'surincantation' };
  if (designationOuverte(s)) return { genre: 'designation' };
  const zone = zoneEnPose(s);
  return zone ? { genre: 'zone', zone } : null;
}

/** Projection TOTALE de `detenteurDuCiblage` sur la possession : le pending HORS-modale
 *  (`modalArbiter.HORS_MODAL`) qui porte chaque genre, et chaque source de zone. `undefined` = la
 *  possession reste celle de la fenêtre du registre des MODALES (`pendingCast` : Surincantation, pose
 *  de zone d'un sort ; `pendingCascade` : adversaire à désigner). Un genre ou une source sans entrée, ou une entrée sans genre, casse la compilation. */
const PORTEUR_PAR_GENRE = {
  pendingCleave: 'pendingCleave',
  pendingDualStrike: 'pendingDualStrike',
  surincantation: undefined,
  designation: undefined,
} as const satisfies Record<Exclude<DetenteurDuCiblage['genre'], 'zone'>, HorsModalCoveredKey | undefined>;
const PORTEUR_PAR_ZONE = {
  incantation: undefined,
  siege: 'pendingSiegeAim',
  deplacement: 'pendingZoneADeplacer',
} as const satisfies Record<ZoneEnPose['source'], HorsModalCoveredKey | undefined>;

type Porteur = (typeof PORTEUR_PAR_GENRE)[keyof typeof PORTEUR_PAR_GENRE] | (typeof PORTEUR_PAR_ZONE)[keyof typeof PORTEUR_PAR_ZONE];
export type TargetingHolder = NonNullable<Porteur>;

/** Les `pending*` HORS-modale qui peuvent tenir le ciblage carte : l'IMAGE des deux projections
 *  ci-dessus, chaque membre produit par un genre ou une source de zone. Un détenteur neuf s'ajoute
 *  dans une projection, jamais ici. */
export const TARGETING_HOLDERS: readonly TargetingHolder[] = [
  ...Object.values(PORTEUR_PAR_GENRE),
  ...Object.values(PORTEUR_PAR_ZONE),
].filter((h): h is TargetingHolder => h !== undefined);

/** Le pending HORS-modale qui tient le ciblage, lu dans `PORTEUR_PAR_GENRE` / `PORTEUR_PAR_ZONE`.
 *  `undefined` = ciblage libre, ou possession laissée à la fenêtre de `pendingCast`. */
export function targetingHolder(s: EtatDuCiblage): TargetingHolder | undefined {
  const d = detenteurDuCiblage(s);
  if (!d) return undefined;
  return d.genre === 'zone' ? PORTEUR_PAR_ZONE[d.zone.source] : PORTEUR_PAR_GENRE[d.genre];
}

/** Le coup en cours est-il FERMÉ ? Le curseur est sur l'offre de frappe suivante sans frappe posée
 *  (`enchainementOuvert`, #5636), quoi qu'il y ait derrière elle ; ou l'étape au curseur a rendu son corps
 *  (validée, ou slot vidé : `sansCorps`) et aucune étape après elle n'attend sa validation : une fenêtre qui
 *  suspend le coup (défense surfacée, Déviation, sauvegarde) le garde ouvert jusqu'à ce qu'elle soit
 *  jouée. LDB 14 l.9, LDB 85 l.362. */
export function coupFerme(s: Partial<Jeu>): boolean {
  const seq = s.pendingCascade;
  if (!seq || seq.purpose !== 'combat') return true;
  const cur = seq.participants[seq.cursor];
  if (enchainementOuvert(s, cur) && sansCorps(s, cur)) return true;
  return (!cur || !!cur.committed || sansCorps(s, cur)) && seq.participants.slice(seq.cursor + 1).every((p) => p.committed);
}

/** Le champ de combat attend-il sa fenêtre ? Vrai quand le coup est ouvert (`coupFerme`) et qu'aucune
 *  zone n'est en pose (`zoneEnPose`) ni adversaire à désigner (`designationOuverte`) : ces gestes de carte SONT ceux de la fenêtre. Lu par
 *  `cliquerLaCaseDuCombat`, `cliquerLeCombattant` et `combatantClickActs`. */
export function champAttendSaFenetre(s: Partial<Jeu>): boolean {
  return !coupFerme(s) && !designationOuverte(s) && !zoneEnPose({ pendingCast: s.pendingCast ?? null, pendingSiegeAim: s.pendingSiegeAim ?? null, pendingZoneADeplacer: s.pendingZoneADeplacer ?? null });
}
