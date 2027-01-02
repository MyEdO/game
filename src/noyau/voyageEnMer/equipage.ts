import { garanti } from '../../lib/garanti';
import { cielSubiPar } from '../meteoDuLieu';
import type { IconId } from '../../data/schemas/icons';
import { rangeesDEquipage } from '../bandeDEquipage';
import { voieEnVigueur } from '../../engine/coque';
import { navigationDuNavire, titulairesDuTestDEquipage } from '../shipCrew';
import { shipManeuverParams } from '../shipManeuver';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { refLabel as refLabelDuCatalogue } from '../../data/schemas/catalogue/libelles';
import type { StakeRef, VoyageStakeId } from '../../data';
import type { PairedSense } from '../../engine/ops/contexte';
import { lignesDeVisibilite } from '../../engine/ciel';
import { vapeursPercees } from '../../engine/perception';
import { drDuCritiqueAuTestDEquipage, lignesDeLaBarre, navigationSousSesEtats } from '../../engine/shipCritical';
import { reparationMaritime } from '../../engine/seaNavigation';
import { t } from '../../i18n';
import { DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import type { Combatant, Difficulty, LigneDeDR, ContexteDeTest } from '../../engine/types';
import type { Get } from '../flowTypes';
import { displayStep } from '../etapesSansTest';
import { bandStep } from '../bandes';
import { idDansLaSequence } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { dataLabel } from '../../data/schemas/dataLabel';
import { equipageApte } from '../monde/combatants';
import type { GenreDEtape } from '../tablesPosees';
import { careneDuNavire, drDeLaCarene } from './coque';
import { drDuDetroit } from './detroit';
import { drDeLEmpetrement } from './etatDePeril';

// ── Test d'équipage de VOYAGE (MDG 72 l.34) ────────────────────────────────

/** Étape À PARTICIPANTS d'un Test d'équipage de VOYAGE (MDG 72 l.34), ses rangées et son agrégat par `rangeesDEquipage`. `undefined` = aucun PJ n'a de rôle
 *  utile (aucun jet à jouer ce Test-là, l'appelant applique son chemin sans-jet). `kind` = la clé du
 *  table `appliers` (#275 Ronde 2 cran 2/3) — les 10 Tests canoniques partagent leur
 *  `testTypeId`, un ÉVÉNEMENT peut réutiliser un `testTypeId` sous un AUTRE `kind` (le `test` d'équipage
 *  d'un Flow → `testDEquipage`) pour ne jamais retomber dans la routine auto-résolue (`KINDS_SOUS_ORDRES`
 *  est indexée par `kind`, pas `testTypeId`). L'enjeu est celui que le `kind` nomme (`buildVoyageCrewStep`),
 *  ou celui que le Test de Flow porte. */
export function etapeDEquipage(get: Get, testTypeId: string, kind: GenreDEtape, stake: StakeRef, opts: CrewStepOpts = {}): BuiltCascadeStep | undefined {
  const ship = get().travelPlan?.vehicle;
  return ship && etapeDeLEquipageDe(get, ship, testTypeId, kind, stake, opts);
}

/** L'étape du Test d'équipage `testTypeId` à bord de la coque `ship`, en route ou à quai. MDG 72 l.34 */
export function etapeDeLEquipageDe(get: Get, ship: Combatant, testTypeId: string, kind: GenreDEtape, stake: StakeRef, opts: CrewStepOpts = {}): BuiltCascadeStep | undefined {
  const { travelPlan: plan, party: membres, vessel, gameTime, catalogue } = get();
  const party = equipageApte(membres, catalogue);
  if (!party.length) return undefined;
  ship.crewIds = party.map((h) => h.id); // MDG 72 l.34
  const titulaires = titulairesDuTestDEquipage(get, ship, party, testTypeId, opts.sense);
  if (!titulaires.length) return undefined;
  const navigation = navigationDuNavire(get, ship);
  const testType = garanti(entreeDe('crewTestTypes', testTypeId, catalogue), testTypeId, 'type de Test d’équipage');
  const difficulty = opts.difficulty ?? DIFFICULTE_PAR_DEFAUT; // MDG 72 l.9
  // MDG 62 l.5-9 ; MDG 70 l.100
  const barre = testType.steering ? shipManeuverParams({ ...ship, carene: careneDuNavire(vessel, gameTime, catalogue) }, voieEnVigueur(ship, plan, catalogue), catalogue) : undefined;
  const { rows, meta } = rangeesDEquipage(get, ship, {
    type: testTypeId, titulaires, aBord: party, sense: opts.sense, difficulte: () => difficulty, ciel: (h) => cielSubiPar(get(), h.id), avaries: { ...ship, conditions: [] },
    // « Bouteur »/« Gréement de course » : MSRC 39 l.65/135 ; Test de Navigation = Compétence de propulsion, MDG 60 l.7-9, MDG 62 l.9.
    surLaBarre: testType.steering ? lignesDeLaBarre(ship, catalogue) : [],
    drEnPlus: barre ? barre.manoeuvre + barre.extraDR : drDuCritiqueAuTestDEquipage(ship, testTypeId, catalogue),
  });
  const modsDR = [
    ...(opts.surLeDR ?? []),
    ...(testType.steering ? drDeLEmpetrement(ship, catalogue) : []),
    ...(rows.some((p) => p.teste?.skill?.id === navigation.id) ? [...navigationSousSesEtats(ship, navigation, catalogue), ...drDuDetroit(get), ...(barre ? [] : drDeLaCarene(get))] : []),
    ...(opts.distanceVueM === undefined || titulaires.every((a) => vapeursPercees(a.crew, catalogue)) ? [] : lignesDeVisibilite(plan?.sea?.weather?.visibilite, opts.distanceVueM, catalogue)),
  ];
  // La POSSESSION de la bande est posée par le socle (`bandStep`) : N contributeurs ⇒ `groupOwner`, un
  // seul ⇒ son porteur. Déclarée nulle part ici — c'est ce qui laissait la fenêtre à l'hôte seul (#1268).
  const st = bandStep({
    id: idDansLaSequence(get, kind), kind, label: dataLabel(testType.label), icon: opts.icon ?? 'voyage/ancre', // id = ADRESSE : le `kind` seul collisionne dès qu'un jour en pousse deux (#1852)
    aggregate: 'summed-dr',
    stake,
    ...(opts.contexte ? { contexte: opts.contexte } : {}),
    meta: { ...meta, ...(modsDR.length ? { aggregateDRMods: modsDR } : {}) },
  }, rows.map((r) => ({ ...r, interactive: true })));
  return st && opts.extendedDrTarget != null ? { ...st, extendedDrTarget: opts.extendedDrTarget, extendedDrDone: opts.extendedDrDone } : st;
}

/** Le DR qu'un Test d'équipage d'Entretien perd à remplacer un Métier. MDG 73 l.67 */
export const lignesDeLEntretien = (cat: Catalogue): LigneDeDR[] =>
  [{ label: t('sv.entretienSansMetier'), famille: 'jet', dr: reparationMaritime(cat).entretienCrewTestDR, ref: { category: 'regles', id: 'test-equipage-entretien' } }];

/** Qui tient les rôles du Test d'équipage `testTypeId` à bord du navire du trajet. MDG 72 l.5, l.34-38 */
export function titulairesDuTest(get: Get, testTypeId: string, sense?: PairedSense) {
  const { travelPlan: plan, party: membres } = get();
  const party = equipageApte(membres, get().catalogue);
  if (!plan?.vehicle || !party.length) return [];
  return titulairesDuTestDEquipage(get, plan.vehicle, party, testTypeId, sense);
}

/** Options d'une étape de Test d'équipage (`etapeDEquipage`). */
export type CrewStepOpts = { sense?: PairedSense; distanceVueM?: number; surLeDR?: readonly LigneDeDR[]; difficulty?: Difficulty; icon?: IconId; contexte?: ContexteDeTest; extendedDrTarget?: number; extendedDrDone?: number };

/** Test d'équipage d'une étape de voyage dont le `kind` est l'id de son enjeu : ce que CE jet change, jamais
 *  la règle-cadre du remplacement par un Test d'équipage (MDG 73 l.9). */
export function buildVoyageCrewStep(get: Get, testTypeId: string, kind: Extract<GenreDEtape, VoyageStakeId>, opts: CrewStepOpts = {}): BuiltCascadeStep | undefined {
  return etapeDEquipage(get, testTypeId, kind, stakeRef('voyage', kind, undefined, get().catalogue), opts);
}

/** Étape du jour qui se joue même sans titulaire : le Test d'équipage, ou à défaut la même étape (même id,
 *  même `kind`) portée par le monde, sans jet ni issue, titrée par son enjeu ; son applier joue alors le
 *  repli sans résultat (`issueDeCrise`, applier `equipage-embuscade`). MDG 72 l.50 */
export function etapeDEquipageOuDuMonde(get: Get, testTypeId: string, kind: Extract<GenreDEtape, VoyageStakeId>, opts: CrewStepOpts = {}): BuiltCascadeStep {
  return buildVoyageCrewStep(get, testTypeId, kind, opts) ?? displayStep({
    id: idDansLaSequence(get, kind), kind, worldOwner: true, icon: opts.icon ?? 'voyage/ancre',
    label: refLabelDuCatalogue('stakes', { id: kind }, undefined, get().catalogue),
  });
}
