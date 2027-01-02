/**
 * LE TEST DE BARRE : l'Amélioration d'une coque (`testDeBarre`) met un second Test, celui du même barreur, derrière chaque Test de Navigation
 * pour diriger ; réussi, ses DR s'ajoutent, et l'échec Stupéfiant ou la Maladresse jette le barreur par-dessus bord.
 * MSRC 39 l.57 ; MDG 72 l.9-15
 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { voieEnVigueur } from '../engine/coque';
import { crewTestSuccess } from '../engine/crewMorale';
import type { Applique } from '../engine/faits';
import { entreeDeNarration } from '../engine/journal';
import { testDeBarreDe } from '../engine/navalTraits';
import { nomDe } from '../engine/nom';
import { isFumble } from '../engine/oups';
import { testValue } from '../engine/skills';
import { getTestPolicy } from '../engine/testPolicy';
import { bumpSL, estJete, issueAgregee } from '../engine/tests';
import { DIFFICULTE_PAR_DEFAUT, type LigneDeDR } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { aggregateBatchStep } from './agregatDeBande';
import { applierDe, type CascadeApplier } from './cascade';
import { touchActors } from './combatOrParty';
import { etapesDExpositionHydrique } from './effets/exposition';
import type { Get, Set } from './flowTypes';
import { coqueParId, porteurParId } from './monde/combatants';
import { passerSousLEau } from './noyade';
import { estAuMonde, type BatchParticipant, type CascadeStep } from './pendings/cascade';
import type { CascadeTestStep } from './pendings/etape';
import { idDansLaSequence, monoStep } from './rollSeam';
import { titulairesDuTestDEquipage } from './shipCrew';
import { SUJET_NATATION } from './shipwreck';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { isAstoundingFailure } from '../engine/paliersDeTest';
import { groupeDUnSeul } from './jetDeGroupe';

/** Le genre de l'étape du Test de barre. */
export const TEST_DE_BARRE = 'testDeBarre';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [TEST_DE_BARRE] as const;

/** La rangée de qui tient la barre : le rôle essentiel du Test d'équipage qui dirige (`crewTestTypes.steering`). MDG 72 l.20-28 */
function rangeeDuBarreur(rangees: readonly BatchParticipant[] | undefined, cat: Catalogue): BatchParticipant | undefined {
  const barre = collectionDuCatalogue('crewTestTypes', cat).find((type) => type.steering)?.essential.id;
  return rangees?.find((r) => r.roleId === barre);
}

/** Le Test de barre que demande la Navigation jetée `etape` ; `undefined` sans Amélioration qui l'exige, sans jet à la barre, ou s'il est déjà
 *  passé. MSRC 39 l.57 ; MDG 72 l.34-36 */
function etapeDeBarre(get: Get, etape: CascadeStep): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  const { hullId, crewTestType, barre, gardes, apresSuite, differeLaSuite, source } = etape.meta ?? {};
  const coque = hullId === undefined || barre || gardes === 'manquees' ? undefined : coqueParId(get(), hullId);
  const exige = coque && testDeBarreDe(coque, cat);
  if (!coque || !exige || (typeof crewTestType === 'string' && !entreeDe('crewTestTypes', crewTestType, cat)?.steering)) return undefined;
  const rangee = rangeeDuBarreur(etape.participants, cat);
  const id = etape.participants ? rangee?.id : etape.actorId;
  if (id === undefined || !estJete((rangee ?? etape).result)) return undefined;
  const { difficulty = DIFFICULTE_PAR_DEFAUT, stake: _enjeu, ...test } = exige.test;
  const commun = {
    id: `${etape.id}-barre`, kind: TEST_DE_BARRE, icon: 'action/tenir-la-barre', label: t('step.testDeBarre', { amelioration: exige.trait.label }), difficulty,
    stake: combatStakeRef('test-de-barre', undefined, cat), ...(etape.decideur ? { decideur: etape.decideur } : {}),
    meta: { ...(apresSuite ? { apresSuite } : {}), ...(differeLaSuite ? { differeLaSuite } : {}), ...(source ? { source } : {}), hullId: coque.id, barre: { etape } },
  } as const;
  if (!estAuMonde(id)) return monoStep({ ...commun, groupe: groupeDUnSeul(garanti(porteurParId(get(), id), id, 'barreur')), test }, cat);
  const inscrit = garanti(titulairesDuTestDEquipage(get, coque, [], String(crewTestType)).find(({ crew }) => crew.id === id), id, 'inscrit à la barre').crew;
  return monoStep({ ...commun, monde: garanti(rangee?.porteurDuMonde, id, 'nom de l’inscrit'), ligne: { valeur: testValue(inscrit, test, undefined, cat), test } }, cat);
}

/** La Navigation `etape` au DR que lui ajoute son Test de barre `step` : réussi, ses DR s'additionnent, et un total de 1 DR ou plus réussit.
 *  MSRC 39 l.57 ; MDG 72 l.9-15 */
function avecLaBarre(get: Get, etape: CascadeStep, step: CascadeStep): CascadeStep {
  const { catalogue: cat } = get();
  const jugee: CascadeStep = { ...etape, meta: { ...etape.meta, barre: 'jouee' } };
  const dr = estJete(step.result) && step.result.success ? Math.max(0, step.result.sl) : 0;
  if (!dr) return jugee;
  const { trait } = garanti(testDeBarreDe(garanti(coqueParId(get(), String(step.meta?.hullId)), step.id, 'coque barrée'), cat), step.id, 'Test de barre');
  const ligne: LigneDeDR = { label: trait.label, famille: 'jet', dr, ref: { category: 'navalTraits', id: trait.id } };
  const ajouter = (jet: Pick<BatchParticipant | CascadeTestStep, 'modsDR' | 'result'>) =>
    ({ modsDR: [...(jet.modsDR ?? []), ligne], result: bumpSL(garanti(estJete(jet.result) ? jet.result : undefined, etape.id, 'jet de Navigation'), dr, getTestPolicy(cat), cat) });
  if (jugee.participants) {
    const barreur = rangeeDuBarreur(jugee.participants, cat);
    const bande = { ...jugee, participants: jugee.participants.map((r) => (r === barreur ? { ...r, ...ajouter(r) } : r)) };
    return { ...bande, result: aggregateBatchStep(bande, cat) };
  }
  const seul = jugee as CascadeTestStep;
  const { modsDR, result } = ajouter(seul);
  return { ...seul, modsDR, result: { ...result, ...(!result.success && crewTestSuccess(result.sl, cat) ? issueAgregee(result.sl, true) : {}) } };
}

/** Le barreur du Test `step` passe par-dessus bord : d'un bateau qui flotte encore, il nage ou se noie, et sort du combat en cours.
 *  MSRC 39 l.57 ; LDB 18 l.344 ; MDG 67 l.63 ; MSRC 53 l.7-9 */
function passerParDessusBord(get: Get, set: Set, step: CascadeStep): { applique: Applique; insert: readonly BuiltCascadeStep[] } {
  const { travelPlan, catalogue: cat } = get();
  const barreur = step.actorId === undefined ? undefined : porteurParId(get(), step.actorId);
  const { barre } = step.meta ?? {};
  const dansUnTourbillon = travelPlan?.sea?.crisis?.kind === 'tourbillon' || (typeof barre === 'object' && barre.etape.meta?.zoneId !== undefined);
  if (barreur?.dead) return { applique: [], insert: [] };
  const chute = [entreeDeNarration(t('step.testDeBarre.chute', { nom: barreur ? nomDe(barreur) : garanti(step.porteurDuMonde, step.id, 'nom de l’inscrit') }))];
  const coque = coqueParId(get(), String(step.meta?.hullId));
  if (!barreur || !coque) return { applique: chute, insert: [] };
  const { applique, insert = [] } = passerSousLEau(get, barreur, {
    source: { kind: 'voieDeDeplacement', id: garanti(voieEnVigueur(coque, travelPlan, cat), coque.id, 'voie du bateau') },
    test: { ...SUJET_NATATION, ...(dansUnTourbillon ? { difficulty: cat['sea-perils.json'].tourbillonSwim.test.difficulty } : {}) },
  }, idDansLaSequence(get, `noyade-${barreur.id}`));
  set(touchActors(get()));
  return { applique: [...chute, ...applique], insert: [...(travelPlan?.river ? etapesDExpositionHydrique(get, [barreur], { mode: 'immersion' }, 'expositionHydrique') : []), ...insert] };
}

/**
 * L'applier d'un Test de Navigation pour DIRIGER : sur une coque dont une Amélioration l'exige, le Test de barre du même barreur se joue, puis
 * `applier` juge la Navigation, ses DR compris. MSRC 39 l.57
 */
export function accompagneALaBarre(applier: CascadeApplier): CascadeApplier {
  return (get, set, step, hero, ctx) => {
    const barre = etapeDeBarre(get, step);
    return barre ? { suite: [], insert: [barre] } : applier(get, set, step, hero, ctx);
  };
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [TEST_DE_BARRE]: (get, set, step, _barreur, { steps }) => {
      const { barre } = step.meta ?? {};
      const { etape } = garanti(typeof barre === 'object' ? barre : undefined, step.id, 'Navigation retenue');
      const jugee = avecLaBarre(get, etape, step);
      const index = steps.findIndex((s) => s.id === etape.id);
      const out = applierDe(etape.kind)?.(get, set, jugee, etape.actorId ? porteurParId(get(), etape.actorId) : undefined, { steps, index }) ?? {};
      const { participants, result } = jugee;
      if (steps[index] && result !== etape.result) Object.assign(steps[index], participants ? { participants, result } : { result, modsDR: (jugee as CascadeTestStep).modsDR });
      const { result: jet } = step;
      if (!estJete(jet) || !(isFumble(jet.roll, jet.success) || isAstoundingFailure(jet.success, jet.sl, getTestPolicy(get().catalogue).paliers))) return out;
      const chute = passerParDessusBord(get, set, step);
      return { ...out, applique: [...(out.applique ?? []), ...chute.applique], insert: [...(out.insert ?? []), ...chute.insert] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
