import { estLeNavireDeCampagne, estUneCoqueNavale, uidDeCampagnePourLaCoque } from '../monde/coqueDeCampagne';
import { placeById } from '../worldMap';
import type { WorldMap, MapRoute } from '../worldMap';
import type { SceneEntity } from '../monde/scene';
import { coteDeLEmpreinte, distanceAuSol } from '../monde/footprint';
import { sceneMetresPerTile } from '../../geometry/grid';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { refLabel as refLabelDuCatalogue } from '../../data/schemas/catalogue/libelles';
import { sceneDuRegistre } from '../monde/registreDesScenes';
import type { DiceSpec } from '../../engine/dice';
import { RULE_REF } from '../../engine/ruleRefs';
import { peutTenter } from '../../engine/skills';
import { zoneDeMer } from '../../engine/seaNavigation';
import type { SignalDuPort } from '../../data/schemas/defs/mer/naval-ports';
import { conditionCtxDe } from '../bourseFlow';
import { evalCondition } from '../../engine/conditionsDuFlux';
import type { LigneDeDR } from '../../engine/types';
import type { Get, Set } from '../flowTypes';
import { monoStep, idDansLaSequence } from '../rollSeam';
import { dieStep } from '../etapesSansTest';
import { secondeLecture } from '../testCombine';
import type { BuiltCascadeStep } from '../stepBrand';
import { dataLabel } from '../../data/schemas/dataLabel';
import { garanti } from '../../lib/garanti';
import { buildVoyageCrewStep, titulairesDuTest, etapeDEquipageOuDuMonde } from './equipage';
import { patchSea } from './journal';

/** Signal (phare ou clocher) du port d'arrivée du voyage en cours ; absent, aucun. MDG 64 l.29-47 */
export function signalDuPortDArrivee(get: Get): SignalDuPort | undefined {
  const plan = get().travelPlan;
  const worldMap = get().worldMap as WorldMap | undefined;
  return plan && worldMap ? placeById(worldMap, plan.toPlaceId)?.port?.signal : undefined;
}

/** Écart des coques, de bord à bord, à l'ouverture préparée de la rencontre (#212). LDB 15 l.12 */
export function distanceDeReperageDeLEmbuscade(get: Get, ambush: NonNullable<MapRoute['ambush']>): number | undefined {
  const scene = sceneDuRegistre(ambush.scene.id);
  const encounter = scene?.encounters.find((e) => e.id === ambush.encounter);
  if (!scene || !encounter) return undefined;
  const membres = (encounter.members ?? []).flatMap((membre) => {
    const entite = scene.entities.find((e) => e.id === membre.entityId.id);
    return entite ? [{ membre, entite }] : [];
  });
  const { vessel, travelPlan, catalogue } = get();
  const coques = membres.filter(({ entite }) => estUneCoqueNavale(entite, catalogue));
  const designees = membres.filter(({ membre }) => membre.navireDeCampagne);
  const designee = designees.length === 1 ? designees[0] : undefined;
  const campagne = designee?.membre.camp === 'groupe'
    && estUneCoqueNavale(designee.entite, catalogue)
    && estLeNavireDeCampagne(travelPlan?.vehicle, vessel)
    && uidDeCampagnePourLaCoque(designee.entite.vehicule?.id, vessel) !== undefined
    ? designee : undefined;
  const bord = campagne ?? coques.find(({ membre }) => membre.camp === 'groupe');
  if (!bord) return undefined;
  const hostiles = coques.filter(({ membre }) => membre.camp !== 'groupe');
  if (!hostiles.length) return undefined;
  const corps = (e: SceneEntity) => ({ pos: e.pos, footprint: coteDeLEmpreinte(e, catalogue) });
  return Math.min(...hostiles.map(({ entite }) => distanceAuSol(scene, corps(bord.entite), corps(entite), catalogue))) * sceneMetresPerTile(scene);
}

export const METRES_PAR_MILLE_MARIN = 1852;

/** L'Orientation du jour. MDG 64 l.5-7 ; MDG 80 l.27 */
export function etapesDOrientation(get: Get): BuiltCascadeStep[] {
  const carte = { id: 'carte-marine' } as const;
  const aLaCarte = evalCondition({ kind: 'hasItem', objet: carte, duTrajet: true }, conditionCtxDe(get()), get().catalogue);
  const etape = buildVoyageCrewStep(get, 'orientation', 'equipage-orientation', {
    distanceVueM: Number.POSITIVE_INFINITY, // MDG 64 l.5-7
    ...(aLaCarte ? { surLeDR: [{ label: refLabelDuCatalogue('trappings', carte, undefined, get().catalogue), famille: 'jet', dr: regle('mer-carte-orientation-dr', get().catalogue), ref: { category: 'trappings', id: carte.id } }] } : {}),
  });
  return etape ? [etape] : [];
}

export const TEST_DE_LA_ZONE = 'equipage-zone-de-mer';
export const PREALABLE_DE_LA_ZONE = 'mer-zone-prealable';
export const ATTENTE_DANS_LA_ZONE = 'mer-zone-attente';
export const ECART_DE_LA_ZONE = 'mer-zone-derive';

/** Le Test du jour dans la zone de mer, aux modificateurs que remplit son navigateur ; d'abord, un Test préalable qui
 *  reste à jouer. SWC 02 l.43-55 */
export function etapeDeLaZoneDeMer(get: Get): BuiltCascadeStep {
  const { travelPlan: plan, catalogue: cat } = get();
  const { id, jour } = garanti(plan?.sea?.zone, plan?.routeId, 'zone de mer du trajet');
  const zone = zoneDeMer(id, cat);
  const postes = titulairesDuTest(get, 'orientation');
  const navigateur = (postes.find((p) => p.roleId === entreeDe('crewTestTypes', 'orientation', cat)?.essential.id) ?? postes[0])?.crew;
  const ctx = conditionCtxDe(get());
  const remplis = navigateur
    ? zone.modificateurs.filter((m) => evalCondition(m.when, { ...ctx, party: ctx.party?.filter((h) => h.id === navigateur.id) }, cat))
    : [];
  const aJouer = remplis.find((m) => m.prealable && jour?.prealables[m.id] === undefined && peutTenter(navigateur!, { skill: m.prealable.test.skill }, cat));
  if (aJouer?.prealable && navigateur) {
    const { test: { skill, difficulty }, second } = aJouer.prealable;
    return garanti(monoStep({
      id: idDansLaSequence(get, PREALABLE_DE_LA_ZONE), kind: PREALABLE_DE_LA_ZONE, icon: 'voyage/boussole',
      label: dataLabel(aJouer.label), actor: navigateur, difficulty, ligne: { test: { skill } },
      second: secondeLecture({ actor: navigateur, teste: { skill: second }, difficulty }, cat),
      stake: stakeRef('voyage', PREALABLE_DE_LA_ZONE, { values: { dr: aJouer.dr } }, cat),
      meta: { modificateurDeZone: aJouer.id },
    }, cat), aJouer.id, 'Test préalable de la zone');
  }
  const surLeDR = remplis.filter((m) => !m.prealable || jour?.prealables[m.id])
    .map((m): LigneDeDR => ({ label: dataLabel(m.label), famille: 'jet', dr: m.dr, ref: RULE_REF['navigation-maritime'] }));
  return etapeDEquipageOuDuMonde(get, 'orientation', TEST_DE_LA_ZONE, { icon: 'voyage/boussole', surLeDR });
}

/** Le dé d'une issue de la zone de mer. SWC 02 l.65-66 */
export const deDeLaZone = (get: Get, kind: typeof ATTENTE_DANS_LA_ZONE | typeof ECART_DE_LA_ZONE, spec: DiceSpec, repere: string): BuiltCascadeStep =>
  garanti(dieStep({ id: idDansLaSequence(get, kind), kind, worldOwner: true, icon: 'voyage/boussole', label: dataLabel(repere), spec }), kind, 'dé de la zone de mer');

/** Écrit `jour` sur la zone du trajet, ses milles pris à la Progression du jour s'ils ne le sont pas. */
export function noterDansLaZone(get: Get, set: Set, jour: { heures?: number; prealable?: [string, boolean] }): { heures: number; milles: number } {
  const sea = garanti(get().travelPlan?.sea, TEST_DE_LA_ZONE, 'trajet en mer');
  const zone = garanti(sea.zone, TEST_DE_LA_ZONE, 'zone de mer du trajet');
  const avant = zone.jour ?? { heures: 0, milles: sea.milesToday, prealables: {} };
  const apres = {
    heures: avant.heures + (jour.heures ?? 0), milles: avant.milles,
    prealables: jour.prealable ? { ...avant.prealables, [jour.prealable[0]]: jour.prealable[1] } : avant.prealables,
  };
  patchSea(get, set, { zone: { ...zone, jour: apres } });
  return apres;
}
