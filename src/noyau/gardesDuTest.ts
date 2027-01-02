/**
 * LES GARDES D'UN TEST (`testDAgir.avantUnTest`) : ce que ses effets exigent de son porteur avant un Test de Compétence qu'il
 * entreprend hors combat. `entrepris`, à la déclaration d'un genre d'étape, les passe seul.
 * VDM 75 l.86, l.211, l.391
 */
import { testDuLancement } from '../engine/canauxDeMagie';
import { castTestOf, lancementSansTest } from '../engine/testDeMagie';
import { groupeDUnSeul } from './jetDeGroupe';
import { purposeDeLaCascadeEnCours } from './sequenceOuverte';
import { deciderLEtape, jetDeLaRangee, jetDeLEtape } from './jetDeLEtape';
import { aggregateBatchStep } from './agregatDeBande';
import { pushStep, type CascadeApplier } from './cascade';
import { monoStep } from './rollSeam';
import { jetNaturelDIncantation } from './combat/incantation';
import { effectiveSpellOf, overcastReset } from './combat/surincantation';
import { avecLIncantation, incantationDeLEtape } from './etapeDIncantation';
import { porteurParId } from './monde/combatants';
import { enjeuDAgirMalgre } from '../data/schemas/catalogue/enjeuDeCascade';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { issueDeTest } from '../engine/issueDeTest';
import { effetsAgissants } from '../engine/suspension';
import { DIFFICULTY_LADDER, estJete } from '../engine/tests';
import { DIFFICULTE_PAR_DEFAUT } from '../engine/types';
import { voiesDuTestAuChoix } from '../engine/voiesDuTest';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import type { CascadeTestStep } from './pendings/etape';
import type { GardeDeTest, TestRetenu } from './pendings/test';
import type { BuiltCascadeStep } from './stepBrand';
import type { Get } from './flowTypes';
import type { GenreDEtape } from './tablesPosees';

/** L'issue d'un Test que sa garde fait manquer. VDM 75 l.211 */
const MANQUE = { issue: 'echec', sl: 0, de: null } as const;

/** Le Test de l'étape se joue-t-il en Rounds, que la même étape rouvre ? LDB 12 l.170-185 ; EDO 80 l.11-17 */
const enPlusieursRounds = ({ meta }: CascadeStep): boolean => !!(meta?.testEtendu ?? meta?.porte);

/** Les Tests de l'étape `etape` : le sien, celui de l'incantation qu'elle joue (aucun à un Sort sans Test), ou celui de chacune de
 *  ses rangées. LDB 46 l.22-24 ; ADE II 21 l.457, l.463 */
function testsDeLEtape(get: Get, etape: CascadeStep): (Pick<CascadeStep, 'result' | 'contexte' | 'difficulty' | 'requireSL' | 'meta'> & { id: string; teste?: CascadeTestStep['teste'] })[] {
  const pc = incantationDeLEtape(etape);
  if (pc) {
    const { catalogue: cat } = get();
    const lanceur = garanti(porteurParId(get(), pc.casterId), pc.casterId, 'lanceur');
    const sort = garanti(effectiveSpellOf(pc, lanceur, cat), pc.spellId, 'sort');
    if (!pc.result || pc.result.sansTest || pc.garanti) return [];
    const { difficulty } = jetNaturelDIncantation(get(), pc, lanceur, garanti(porteurParId(get(), pc.targetId), pc.targetId, 'cible'), sort, cat);
    return [{ ...testDuLancement(lanceur, sort, cat), id: lanceur.id, result: castTestOf(pc.result, cat), difficulty }];
  }
  return etape.participants?.map((r) => ({ ...r, contexte: r.contexte ?? etape.contexte, requireSL: etape.requireSL }))
    ?? (etape.actorId ? [{ ...etape, id: etape.actorId }] : []);
}

/** Les gardes que les Tests jetés de `etape` rencontrent chez leurs porteurs, hors combat ; aucune devant un Test subi, celui
 *  de l'étape ou d'une rangée, ni devant un Test simple déjà manqué. VDM 75 l.86, l.211, l.391 */
export function gardesDe(get: Get, etape: CascadeStep): GardeDeTest[] {
  if (etape.meta?.gardes || etape.meta?.subi || etape.meta?.testDeScene?.subi || get().battle) return [];
  const { catalogue } = get();
  return testsDeLEtape(get, etape).flatMap(({ id, result, teste, difficulty: rangDuTest = DIFFICULTE_PAR_DEFAUT, contexte: cadre, requireSL, meta }) => {
    const c = porteurParId(get(), id);
    if (!c || meta?.subi || !estJete(result) || result.statuQuo) return [];
    if (!enPlusieursRounds(etape) && !issueDeTest(result, { requis: requireSL ?? 0 }, catalogue).reussi) return [];
    return effetsAgissants(c).flatMap(({ label, source, testDAgir }) => {
      const { sauf, difficulty, contexte } = testDAgir?.avantUnTest ?? {};
      const garde = testDAgir?.avantUnTest && (!sauf || (teste?.skill && !sauf.some((s) => s === teste.skill?.id)))
        && (!difficulty || DIFFICULTY_LADDER.indexOf(rangDuTest) >= DIFFICULTY_LADDER.indexOf(difficulty)) && (!contexte || cadre === contexte);
      return garde ? [{ porteur: id, label, test: testDAgir.test, ...(source ? { source } : {}) }] : [];
    });
  });
}

/** Le Test de la première des `gardes` qui retiennent `etape`. */
export function etapeDeGarde(get: Get, { etape, gardes: [garde, ...gardes] }: TestRetenu): BuiltCascadeStep {
  const cat = get().catalogue;
  const { apresSuite, differeLaSuite, source, testDeScene } = etape.meta ?? {};
  return garanti(monoStep({
    id: `${etape.id}-garde-${garde.porteur}${gardes.length || ''}`, kind: etape.kind as GenreDEtape, icon: 'objet/consommable', label: t('turn.testDAgir', { label: garde.label }),
    groupe: groupeDUnSeul(garanti(porteurParId(get(), garde.porteur), garde.porteur, 'porteur de la garde')), test: voiesDuTestAuChoix(garde.test),
    difficulty: garde.test.difficulty, ligne: {}, stake: enjeuDAgirMalgre(garde.source, cat),
    meta: { ...(apresSuite ? { apresSuite } : {}), ...(differeLaSuite ? { differeLaSuite } : {}), ...(source ? { source } : {}), ...(testDeScene ? { testDeScene } : {}), retenu: { etape, gardes } },
  }, cat), etape.id, 'garde du Test');
}

/** `etape`, où le Test de `porteur` est manqué : le sien ; d'une bande, celui de sa rangée, qui quitte un Test en plusieurs Rounds
 *  tant qu'une autre y reste. VDM 75 l.211 */
function manqueePar(etape: CascadeStep, porteur: string, cat: Catalogue): CascadeStep {
  const meta = { ...etape.meta, gardes: 'manquees' as const };
  const pc = incantationDeLEtape(etape);
  if (pc) return avecLIncantation({ ...etape, meta }, { ...pc, ...overcastReset(), critChoice: undefined, result: { ...lancementSansTest(), cast: false } });
  if (!etape.participants) {
    const test = etape as CascadeTestStep;
    return { ...test, meta, decidee: MANQUE, result: deciderLEtape(jetDeLEtape(test, cat), test, MANQUE, cat) };
  }
  const autres = etape.participants.filter((r) => r.id !== porteur);
  if (enPlusieursRounds(etape) && autres.length) return { ...etape, participants: autres };
  const participants = etape.participants.map((r): BatchParticipant => (r.id === porteur ? { ...r, decidee: MANQUE, result: deciderLEtape(jetDeLaRangee(r, cat), r, MANQUE, cat) } : r));
  const bande = { ...etape, participants, ...(autres.length ? {} : { meta }) };
  return etape.aggregate === 'none' ? bande : { ...bande, result: aggregateBatchStep(bande, cat) };
}

/** Ce que l'étape `step` laisse du Test qu'elle retient : manqué par son porteur si sa garde l'est, et les gardes qui restent. */
function apresLaGarde(step: CascadeStep, { etape, gardes }: TestRetenu, cat: Catalogue): TestRetenu {
  if (estJete(step.result) && step.result.success) return { etape, gardes };
  const porteur = garanti(step.actorId, step.id, 'porteur de la garde');
  return { etape: manqueePar(etape, porteur, cat), gardes: gardes.filter((g) => g.porteur !== porteur) };
}

/** Les étapes `steps` sans leurs gardes : chacune rend le Test qu'elle retenait, à la place où il s'est jeté ; celle d'une incantation,
 *  qui la suit, tombe. */
export function sansLesGardes<C extends Parameters<CascadeApplier>[4]>({ steps, index }: C, cat: Catalogue): { steps: CascadeStep[]; index: number } {
  const rendues: CascadeStep[] = [];
  let rang = index;
  for (const [k, step] of steps.entries()) {
    const retenu = step.committed || k === index ? step.meta?.retenu : undefined;
    const place = retenu ? rendues.findIndex((s) => s.id === retenu.etape.id) : rendues.length;
    if (place >= 0) rendues[place] = retenu ? apresLaGarde(step, retenu, cat).etape : step;
    if (k === index) rang = place;
  }
  return { steps: rendues, index: rang };
}

/** Rend à la bande jetée dont `jugee` est le Test jugé, parmi `steps`, ce que chacune de ses rangées a subi. EDOC 053 l.50 */
function rendreLesRangees(steps: readonly CascadeStep[], jugee: CascadeStep): void {
  for (const rangee of steps.find((s) => s.id === jugee.id)?.participants ?? []) {
    const { outcome, faits } = jugee.participants?.find((r) => r.id === rangee.id) ?? {};
    if (outcome) rangee.outcome = outcome;
    if (faits) rangee.faits = faits;
  }
}

/**
 * L'applier d'un genre dont le Test de Compétence est ENTREPRIS : les gardes de ses porteurs se jettent une fois par Test, puis
 * `applier` juge le Test, manqué par qui a manqué la sienne. Un Test manqué qui laisse un choix le rend à son joueur.
 * VDM 75 l.86, l.211, l.391
 */
export function entrepris(applier: CascadeApplier): CascadeApplier {
  return (get, set, step, hero, ctx) => {
    const cat = get().catalogue;
    const retenu = step.meta?.retenu;
    if (retenu && !estJete(step.result)) return undefined;
    const { etape, gardes } = retenu ? apresLaGarde(step, retenu, cat) : { etape: step, gardes: gardesDe(get, step) };
    if (gardes.length) return { suite: [], insert: [etapeDeGarde(get, { etape, gardes })] };
    if (!retenu && !enPlusieursRounds(step)) return applier(get, set, step, hero, ctx.steps.some((s) => s.meta?.retenu) ? sansLesGardes(ctx, cat) : ctx);
    const jugee: CascadeStep = { ...etape, meta: { ...etape.meta, gardes: etape.meta?.gardes ?? 'passees' } };
    if (jugee.meta?.gardes === 'manquees' && jugee.options?.length && jugee.chosen !== undefined) {
      const { chosen: _repris, ...aChoisir } = jugee;
      pushStep(set, { ...aChoisir, id: `${etape.id}-manque` }, purposeDeLaCascadeEnCours);
      return { suite: [] };
    }
    const { meta } = jugee;
    const out = applier(get, set, jugee, etape.actorId ? porteurParId(get(), etape.actorId) : undefined, sansLesGardes(ctx, cat));
    if (jugee.meta !== meta) step.meta = { ...step.meta, ...jugee.meta };
    if (retenu) rendreLesRangees(ctx.steps, jugee);
    return out;
  };
}
