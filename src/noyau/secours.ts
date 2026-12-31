/**
 * LES SECOURS (MyEdO/game#7967) : quand plus personne du groupe ne tient debout à un lieu, hors d'un combat, d'une route et d'une
 * conversation, les gens du lieu s'en occupent, comme le jeu le dit (`ReglageDuTour.secours`), et ce que ses morts portaient d'utile
 * passe à ses vivants (`partagerLesSacs`, `verserLesBourses`). La règle
 * `groupe-evanoui-se-reveille` dit encore quand le groupe est perdu (`checkPartyWiped`).
 */
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { attendSonDestin } from './combat/hitModifiers';
import { effectifDeLaCompagnie, membresDebout } from './compagnies';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { verserLesBourses } from './effets/butin';
import { runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { partagerLesSacs } from './partageDesSacs';
import { lieuDuGroupe } from './worldMap';

/** Ce que les gens du lieu font pour le groupe de `s` ; `null` : l'un des siens tient debout ou choisit son Destin, ou nul ne peut venir. PUR. */
export function secoursDu(s: Jeu): Flow | null {
  const secours = s.reglageDuTour?.secours, ici = lieuDuGroupe(s);
  if (!secours || !ici || s.battle || s.travelPlan || s.pendingCascade || s.dialogue || s.interlude || s.partyWiped) return null;
  if (membresDebout(s, s.compagnieDuGroupe).length || s.party.every((h) => h.dead) || s.party.some((h) => attendSonDestin(s, h))) return null;
  return secours.lieux.find((x) => x.lieu === ici.id)?.flow ?? secours.ailleurs;
}

export function creerActionsDesSecours(get: Get, set: Set) {
  return {
    releverLeGroupe: () => {
      const flow = secoursDu(get());
      if (!flow) return;
      const { compagnieDuGroupe: siens } = get();
      const morts = effectifDeLaCompagnie(get(), siens).filter((h) => h.dead);
      if (morts.length) {
        partagerLesSacs(get, siens, () => []);
        verserLesBourses(get, set, morts, siens);
      }
      jouerFlowEntier(runFlow(get, set, flow));
    },
  } satisfies FabriqueDuNoyau;
}
