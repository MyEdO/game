/**
 * QUI DÉTIENT le ciblage carte MAINTENANT (#1016) — SOURCE UNIQUE, consultée par les DEUX bouts du
 * clic : l'aiguilleur `targetingModes.currentTargetingMode` (quel mode rendre/commiter) et la
 * possession réseau `netOwnership.intentAllowedFor` (quel siège a le droit de cliquer).
 *
 * Module VOLONTAIREMENT LÉGER (le type de l'état, `etapeDAttaque` et `etapeDIncantation`, deux feuilles, et les registres de fenêtres) : `netOwnership`
 * est importé par `combat/`, et `targetingModes` se déclare module FEUILLE du moteur de combat —
 * router le clic en important l'aiguilleur depuis `netOwnership` créerait le cycle
 * `netOwnership → targetingModes → combat/ → netOwnership`. La dépendance va donc du LOURD vers
 * le LÉGER : l'aiguilleur consomme ce verdict, jamais l'inverse. Les deux bouts lisent le même
 * `detenteurDuCiblage` : la possession (`targetingHolder`) et la tête de l'aiguilleur en sont deux
 * projections, et un genre de détenteur non projeté casse la compilation.
 */
import type { Jeu } from './etat';
import { HORS_MODAL, modaleActive, pendingOuvert, surfaceTientLaMain, type HorsModalCoveredKey, type HorsModalDef } from './modalArbiter';
import type { CascadeStep } from './pendings/cascade';
import { enchainementOuvert } from './etapeDAttaque';
import { incantationEnCours, type Sequences } from './etapeDIncantation';
import type { IncantationEnCours } from './pendings/incantation';

/** La zone EN POSE — le gabarit qui suit le curseur, et la fenêtre qui l'a ouverte. Choix de source
 *  seul : libellé, ancre et portée se projettent dans `combat/incantation.placingZoneOf`. */
export type ZoneEnPose =
  | { source: 'incantation'; cast: IncantationEnCours; zone: NonNullable<IncantationEnCours['zone']> }
  | { source: 'siege'; aim: NonNullable<Jeu['pendingSiegeAim']> }
  | { source: 'deplacement'; zone: NonNullable<Jeu['pendingZoneADeplacer']> };

/** La ZdE de l'incantation `pc` reste à poser : aucune cible désignée. LDB 47 l.28 */
export const zoneNonPosee = <P extends Pick<IncantationEnCours, 'zone'>>(pc: P | null | undefined): pc is P & { zone: NonNullable<IncantationEnCours['zone']> } =>
  !!pc?.zone && !pc.zone.center;

/** L'incantation `pc` a-t-elle son gabarit au curseur, à poser ? */
export const poseDeLaZone = (pc: Pick<IncantationEnCours, 'zone'> | null): boolean => zoneNonPosee(pc) && !!pc.zone.placing;

export function zoneEnPose(s: Sequences & Partial<Pick<Jeu, 'pendingSiegeAim' | 'pendingZoneADeplacer'>>): ZoneEnPose | null {
  const pc = incantationEnCours(s);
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

type EtatDuCiblage = Partial<Pick<Jeu, 'pendingCleave' | 'pendingDualStrike' | 'pendingSiegeAim' | 'pendingZoneADeplacer' | 'pendingCascade' | 'suspendedCascades'>>;

export function detenteurDuCiblage(s: EtatDuCiblage): DetenteurDuCiblage | null {
  if (s.pendingCleave && coupFerme(s)) return { genre: 'pendingCleave' };
  if (s.pendingDualStrike && coupFerme(s)) return { genre: 'pendingDualStrike' };
  if (incantationEnCours(s)?.pickingTargets) return { genre: 'surincantation' };
  if (designationOuverte(s)) return { genre: 'designation' };
  const zone = zoneEnPose(s);
  return zone ? { genre: 'zone', zone } : null;
}

/** Projection TOTALE de `detenteurDuCiblage` sur la possession : le pending HORS-modale
 *  (`modalArbiter.HORS_MODAL`) qui porte chaque genre, et chaque source de zone. `undefined` = la
 *  possession reste celle de la fenêtre du registre des MODALES (`pendingCascade` : Surincantation, pose
 *  de zone d'un sort, adversaire à désigner). Un genre ou une source sans entrée, ou une entrée sans genre, casse la compilation. */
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
 *  `undefined` = ciblage libre, ou possession laissée à la fenêtre de la séquence. */
export function targetingHolder(s: EtatDuCiblage): TargetingHolder | undefined {
  const d = detenteurDuCiblage(s);
  if (!d) return undefined;
  return d.genre === 'zone' ? PORTEUR_PAR_ZONE[d.zone.source] : PORTEUR_PAR_GENRE[d.genre];
}

/** Le coup en cours est-il FERMÉ ? Le curseur est sur l'offre de frappe suivante
 *  (`enchainementOuvert`, #5636), quoi qu'il y ait derrière elle ; ou l'étape au curseur est validée
 *  et aucune étape après elle n'attend sa validation : une fenêtre qui
 *  suspend le coup (défense surfacée, Déviation, sauvegarde) le garde ouvert jusqu'à ce qu'elle soit
 *  jouée. LDB 14 l.9, LDB 85 l.362. */
export function coupFerme(s: Partial<Jeu>): boolean {
  const seq = s.pendingCascade;
  if (!seq || seq.purpose !== 'combat') return true;
  const cur = seq.participants[seq.cursor];
  if (enchainementOuvert(s, cur)) return true;
  return (!cur || !!cur.committed) && seq.participants.slice(seq.cursor + 1).every((p) => p.committed);
}

/** Une fenêtre retient-elle le clic du champ ? Vrai tant qu'une surface partagée tient la main (`surfaceTientLaMain`), sauf si ce clic
 *  est le geste qu'elle attend : un ciblage de carte (`detenteurDuCiblage`), ou, sans modale, la fenêtre qui le nomme (`HorsModalDef.verbes`).
 *  Lu par `cliquerLaCase` et par `combatantClickActs`. MyEdO/game#5142 */
export function champTenu(s: Jeu): boolean {
  if (!surfaceTientLaMain(s) || detenteurDuCiblage(s)) return false;
  return !!modaleActive(s) || !(HORS_MODAL as readonly HorsModalDef[]).some((d) => d.verbes?.includes('cliquerLaCase') && pendingOuvert(s[d.pendingKey]));
}
