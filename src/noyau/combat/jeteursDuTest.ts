import { surfaceDuJet } from '../surfaceDesJets';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { jeteurDuTest } from '../../engine/decisionDuTest';
import type { FlowTest } from '../../engine/flowCore';
import type { Combatant } from '../../engine/types';
import type { Jeu } from '../etat';
import type { Get } from '../flowTypes';
import { equipageApte } from '../monde/combatants';
import { vivantsABord } from '../triggeredEffects';

/** Qui tient le jet du Test `declare` de `cible`, et ceux qui peuvent le jeter à sa place : sa `monture`, ou ceux de son bord en état
 *  (`parLeBord`) ; `undefined` sans personne à ce bord. VDM 39 l.162 ; MDG 21 l.39 */
export function jeteursDuTest(get: Get<Jeu>, declare: FlowTest, cible: Combatant, auteur: Combatant | undefined, monture: Combatant | undefined, cat: Catalogue): { tenant: Combatant; autres: readonly Combatant[] } | undefined {
  if (!declare.parLeBord) return { tenant: jeteurDuTest(declare, cible, auteur), autres: monture ? [monture] : [] };
  const bord = equipageApte(vivantsABord(get(), cible, cat), cat);
  const tenant = bord.find((c) => surfaceDuJet(get, c.id)) ?? bord[0];
  return tenant && { tenant, autres: bord.filter((c) => c !== tenant) };
}
