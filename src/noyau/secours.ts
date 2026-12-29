/**
 * LES SECOURS (MyEdO/game#7967) : quand plus personne du groupe ne tient debout à un lieu, hors d'un combat, d'une route et d'une
 * conversation, les gens du lieu s'en occupent, comme le jeu le dit (`ReglageDuTour.secours`). La règle
 * `groupe-evanoui-se-reveille` dit encore quand le groupe est perdu (`checkPartyWiped`).
 */
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { membresDebout } from './compagnies';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { runFlow } from './effets/effets';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { lieuDuGroupe } from './worldMap';

/** Ce que les gens du lieu font pour le groupe de `s` ; `null` : l'un des siens tient debout, ou nul ne peut venir. PUR. */
export function secoursDu(s: Jeu): Flow | null {
  const secours = s.reglageDuTour?.secours, ici = lieuDuGroupe(s);
  if (!secours || !ici || s.battle || s.travelPlan || s.pendingCascade || s.dialogue || s.interlude || s.partyWiped) return null;
  if (membresDebout(s, s.compagnieDuGroupe).length || s.party.every((h) => h.dead)) return null;
  return secours.lieux.find((x) => x.lieu === ici.id)?.flow ?? secours.ailleurs;
}

export function creerActionsDesSecours(get: Get, set: Set) {
  return {
    releverLeGroupe: () => {
      const flow = secoursDu(get());
      if (flow) runFlow(get, set, flow);
    },
  } satisfies FabriqueDuNoyau;
}
