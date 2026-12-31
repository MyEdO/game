/**
 * Kit de TEST des Tests d'équipage du combat : la manœuvre (`combat/manoeuvreDuNavire.ts`) et la bordée
 * (`combat/bordee.ts`) en cours, et la rangée d'un rôle tenu (`bandeDEquipage.ts`). MDG 72 l.9, MDG 73 l.73
 */
import { aggregateBatchStep } from './agregatDeBande';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { difficulteDuRole } from '../engine/crewMorale';
import type { RNG } from '../engine/dice';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import type { Banc } from './banc.testkit';
import { rangeesDEquipage } from './bandeDEquipage';
import { rollBatchParticipant } from './jetDeLEtape';
import { avanceEtapeCascade, cascadeDeTest } from './cascade.testkit';
import { tirerLaBordeeDeLIA } from './combat/navireIA';
import type { Jeu } from './etat';
import type { Get } from './flowTypes';
import { cleDeFixture } from './noyau.testkit';
import type { BatchParticipant, CascadeRoll, CascadeStep } from './pendings/cascade';
import { bandStep } from './bandes';

const enCours = (kind: string) => ({ pendingCascade: p }: Pick<Jeu, 'pendingCascade'>): CascadeStep | undefined => {
  const etape = p?.participants[p.cursor];
  return etape?.kind === kind ? etape : undefined;
};

/** L'étape de manœuvre au curseur ; `undefined` : aucune. */
export const manoeuvreEnCours = enCours('manoeuvreDuNavire');
/** L'étape de bordée au curseur ; `undefined` : aucune. */
export const bordeeEnCours = enCours('tirDeBatterie');

/** La bordée que l'IA de `ship` lâche sur `targetId`, le Test de ses servants joué à sa fenêtre quand un humain en tient un ;
 *  rend ce qu'en dit l'IA (`tirerLaBordeeDeLIA`). MDG 73 l.73 */
export function bordeeDeLIA({ getState, setState }: Banc, ship: Combatant, targetId: string): boolean {
  const lachee = tirerLaBordeeDeLIA(getState, setState, ship, ship, targetId);
  if (bordeeEnCours(getState())) avanceEtapeCascade(getState);
  return lachee;
}

/** La rangée du marin `id` à l'étape `etape`. */
export const rangeeDe = (etape: CascadeStep | undefined, id: string): BatchParticipant =>
  garanti(etape?.participants?.find((r) => r.id === id), id, 'rangée du Test d’équipage');

/** Le DR total des rangées jetées de `etape`. MDG 72 l.9-15 */
export const totalDEquipage = (etape: CascadeStep, cat: Catalogue = catalogueDuProcessus()): number => aggregateBatchStep(etape, cat).sl;

/** Une cogue sans Critique ni équipage. */
const COGUE = combattantDeTest({ id: 'cogue', label: 'Cogue', camp: 'neutre', bodyShape: 'vehicule', creatureId: 'cogue' });

/** La rangée du rôle `roleId` que tient `marin` à la manœuvre de `coque` ; `cumul` : il est engagé dans un autre Test d'équipage
 *  du Round. MDG 72 l.9, l.48 */
export function rangeeDuRole(get: Get, marin: Combatant, roleId: string, { cumul = false, coque = COGUE }: { cumul?: boolean; coque?: Combatant } = {}): BatchParticipant {
  const { rows: [rangee] } = rangeesDEquipage(get, coque, {
    type: 'manoeuvre', titulaires: [{ crew: marin, roleId }], aBord: [marin], avaries: coque, ciel: ({ ciel }) => ciel, difficulte: () => difficulteDuRole(cumul),
  });
  return { ...rangee, interactive: true };
}

/** Le jet du rôle `roleId` que tient `marin` (`rangeeDuRole`), son d100 lu sur `rng`. */
export const jeterLeRole = (get: Get, marin: Combatant, roleId: string, rng: RNG): CascadeRoll => rollBatchParticipant(rangeeDuRole(get, marin, roleId), rng, undefined, get().catalogue);

/** `rangee` forcée à sa fenêtre par la Résilience de son marin. LDB 17 l.68 */
export function forcerLeRole({ getState, setState }: Banc, rangee: BatchParticipant): BatchParticipant {
  setState({ pendingCascade: cascadeDeTest([garanti(bandStep({ stake: { authored: 'Le Test.' }, id: 'role', kind: cleDeFixture('role') }, [rangee]), rangee.id, 'bande du rôle')]) });
  getState().jetForcerLaReussite('cascadeEnBande', rangee.id);
  return rangeeDe(getState().pendingCascade?.participants[0], rangee.id);
}
