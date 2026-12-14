/** CRB 021 l.680. Le Talent offre les unités après une Guérison réussie hors combat.
 *  Le DR du jet reste intact pour pouvoir le reprendre jusqu'à la validation. */
import { catalogueDu } from '../engine/catalogueDu';
import { soinAuxUnites } from '../engine/combatFeatures/dispatch';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { porteurParId } from './monde/combatants';
import type { PendingHeal, PendingSurgery } from './pendings';

type JetDeSoin = PendingHeal | PendingSurgery;

export function unitesOffertes(s: Jeu & Partial<CatalogueDeLaPartie>, p: JetDeSoin | null): number | null {
  if (!p?.success || p.roll == null || s.battle || s.medic?.npc || (p.test ?? 'guerison') !== 'guerison') return null;
  const soigneur = porteurParId(s, p.healerId);
  return soigneur && soinAuxUnites(soigneur, catalogueDu(s)) ? p.roll % 10 : null;
}

/** Le choix appartient à ce dé, pas à une inversion ou une relance ultérieure. */
export function drDuSoin(p: JetDeSoin): number {
  return p.success && p.roll != null && p.unitesDuJet === p.roll ? p.roll % 10 : p.sl;
}
