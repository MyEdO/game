/** Tests de scène hors combat : Test simple, Test étendu (LDB 12), enfoncer une porte (EDO Appendice 2). */
import { itemCapability } from '../engine/capabilities';
import { elanAuPlafond, gainDeLaCompetence } from '../engine/skillCombatApps';
import { entreeDeCompte, type EntreeDuJournal } from '../engine/journal';
import { entreeDeFait, faitDObjet } from '../engine/faits';
import { objetTenu } from '../engine/items/gabarit';
import { retirerLesUnites } from '../engine/items/inventaire';
import { runFlow } from './effets/effets';
import { applyLeafOps } from './effets/ops';
import { isOutOfAction } from '../engine/conditions';
import { cloturer, comptePorteursDeSuite } from './effets/suites';
import { drainPendingLog } from './effets/journal';
import { jouerFlowEntier, MAIN_RENDUE } from './effets/marche';
import { TEST_DE_SCENE } from './effets/testDuFlux';
import { jouerLIssueChoisie, jouerLIssueDuTest } from './triggeredEffects';
import { touchActors } from './combatOrParty';
import { evDuGeste, journaliser, prolonger } from './combatLog';
import { nomDe } from '../engine/nom';
import {
  bandeDuTestEtendu,
  buildBand,
  groupeDUnSeul,
  idDansLaSequence,
  monoStep,
  openSequence,
  participantsDuJet,
  rangeeDuRoundSuivant,
  rangeeSurLaVoie,
  rangeesAVoies,
  libelleDuTeste,
  rangeesDuTestEtendu,
  type BandRowsSpec,
} from './rollSeam';
import { progresDuRound } from './progresEtendu';
import { SEQUENCE_HARD_MAX_ROUNDS } from './sequenceContract';
import { enjeuDAgirMalgre, stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { issueDeTest, type IssueDeTest } from '../engine/issueDeTest';
import { DIFFICULTY_LADDER, estJete } from '../engine/tests';
import { effetsAgissants } from '../engine/suspension';
import type { GardeDeTest } from './pendings/test';
import type { BuiltCascadeStep } from './stepBrand';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { poserLaCourante, porteurDuJetDeGroupe } from './cascade';
import { tablesPosees, type FragmentDeTables, type GenreDEtape, type PartDeTable } from './tablesPosees';
import { armesDEnfoncement, bilanDuRound, testDEnfoncement } from './enfoncerUnePorte';
import { refuserGeste } from './refusVisible';
import { qualiteACapacite, isUnbreakable } from '../engine/qualities/dispatch';
import { cederALaForce } from './verrous';
import { actorIn, inBattleId, porteurParId } from './monde/combatants';
import { applyZoneCrossings } from './combatPlacement';
import { memeCase } from './monde/seating';
import { flowFromEffects } from './monde/flow';
import { poserLeGroupe } from './marcheDuGroupe';
import { chuteSurEchecDEscalade, type EscaladeEnAttente } from './monde/climbMove';
import { campGain } from './combat/advantagePool';
import { gravir } from './combat/paroi';
import { markActed } from './combat/tourPilote';
import { reprendreTestSubi } from './combat/triggeredTest';
import { avecLesParticipants } from '../engine/flowCore';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { garanti } from '../lib/garanti';
import { diviseurDeReparation } from '../engine/repair';
import type { CascadeStep } from './pendings/cascade';
import type { PorteAEnfoncer, TestEtendu, TestEtenduClos } from './pendings/testEtendu';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeVoie } from './designations';
import type { CorpsDesReglages } from './reglagesDuJet';
import { gesteDuReglage, type ChoixNomme } from './reglages';
import { libelleDuReglage } from './libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { testeDeLaCle } from '../engine/skills';
import { mainsNuesDe } from '../engine/items/armesDuPorteur';
import { recapDe } from './recapLine';
import { dataLabel } from '../data/schemas/dataLabel';

/** Le genre d'étape d'un Round de Test étendu, et d'un Round à enfoncer une porte. */
const TEST_ETENDU = 'testEtendu';
const ENFONCER_LA_PORTE = 'enfoncerLaPorte';

/** Le Round qui suit l'étape `step`, sa bande `bande` au rang suivant, à qui passe la suite que l'étape fait attendre. */
function roundSuivant(get: Get, step: CascadeStep, bande: BandRowsSpec) {
  const rang = step.id.lastIndexOf('-') + 1;
  const suivante = buildBand(get, { ...bande, id: `${step.id.slice(0, rang)}${Number(step.id.slice(rang)) + 1}` });
  return { suite: [], insert: [garanti(suivante, step.id, 'Round suivant de l’étape')] };
}

/** La bande où chaque héros de `heros` frappe la porte `porte`. EDO 11 l.89-95 */
const bandeDeLaPorte = (get: Get, label: CascadeStep['label'], porte: PorteAEnfoncer, heros: readonly string[], meta: CascadeStep['meta']) => ({
  kind: ENFONCER_LA_PORTE, label, icon: 'action/enfoncer', difficulty: 'intermediaire', stake: stakeRef('flux', 'enfoncer-une-porte', undefined, get().catalogue), annulable: { par: garanti(heros[0], ENFONCER_LA_PORTE, 'héros qui frappe la porte') }, aLaMain: true, meta: { ...meta, porte },
  porteurs: heros.map((id) => {
    const actor = garanti(porteurParId(get(), id), id, 'héros qui frappe la porte');
    const { test, valeur } = testDEnfoncement(actor, porte, get().catalogue);
    return { actor, ligne: { test, valeur } };
  }),
} as const satisfies Omit<BandRowsSpec, 'id'>);

export function creerActionsDesTestsDeScene(get: Get, set: Set) {
  return {
    ouvrirLeTestEtendu: ({ jet, label, drCible, stake, contexte, candidats, total = 0, ...reste }) => {
      const etape = buildBand(get, {
        id: `${idDansLaSequence(get, 'test-etendu', 'test')}-1`, kind: TEST_ETENDU, label: dataLabel(label), stake: stake ?? stakeRef('flux', 'test-etendu', undefined, get().catalogue),
        ...(reste.maladresse ? {} : { annulable: { par: jet.id } }), aLaMain: true, ...(contexte ? { contexte } : {}), ...(candidats ? { candidats } : {}),
        rows: rangeesDuTestEtendu(jet, { extendedDrTarget: drCible, extendedDrDone: total }),
        meta: { differeLaSuite: true, testEtendu: { ...reste, drCible, total, round: 1, rates: [], impliques: [] } },
      });
      if (etape) openSequence(get, set, { title: label, icon: 'interface/cle', purpose: 'test', steps: [etape] });
    },
    enfoncerLaPorte: ({ label, heroIds, ...porte }) => {
      const etape = buildBand(get, { ...bandeDeLaPorte(get, dataLabel(label), { ...porte, armes: {} }, heroIds, { differeLaSuite: true }), id: `${idDansLaSequence(get, 'enfoncer-la-porte', 'combat')}-1` });
      if (etape) openSequence(get, set, { title: t('store.forceDoorTitle'), icon: 'action/enfoncer', purpose: 'combat', steps: [etape] });
    },
  } satisfies FabriqueDuNoyau;
}

/** Les réglages que chaque rangée encore à lancer de l'étape courante laisse à son porteur : sa voie parmi celles qu'il peut
 *  tenter, l'arme dont il frappe la porte ; `null` sans aucun. PUR. LDB 12 l.195 ; EDOC 08 l.27 ; EDO 11 l.93 */
export function fenetreDesRangees(s: Jeu & Partial<CatalogueDeLaPartie>): { voies: ChoixNomme<IdDeVoie>[]; armes: ChoixNomme[] } | null {
  const cat = catalogueDu(s);
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  const nommer = <V extends string>(reglage: 'voie' | 'arme', rangee: string, choisie: V | null, options: ChoixNomme<V>['options']): ChoixNomme<V> =>
    ({ geste: gesteDuReglage('cascadeEnBande', reglage), rangee, libelle: libelleDuReglage('cascadeEnBande', reglage, cat), choisie, options });
  const voies = rangeesAVoies(s).map((r) => nommer('voie', r.id, r.voie, Object.keys(r.voies).map((cle) => ({ valeur: cle, libelle: libelleDuTeste(testeDeLaCle(cle), cat) }))));
  const porte = etape?.meta?.porte;
  const armes = porte ? (etape.participants ?? []).filter((r) => r.interactive && !r.result).map(({ id }) => {
    const actor = garanti(porteurParId(s, id), id, 'héros qui frappe la porte');
    return nommer('arme', id, porte.armes[id] ?? null, [
      ...armesDEnfoncement(actor, cat).map((w) => ({ valeur: garanti(w.uid, id, 'id de l’arme'), libelle: w.label })),
      { valeur: null, libelle: mainsNuesDe(actor, cat).label },
    ]);
  }) : [];
  return voies.length || armes.length ? { voies, armes } : null;
}

/** Les réglages des Tests de scène (`CorpsDesReglages`) : `jetRegler` les joue, dans leur phase. */
export function reglagesDesTestsDeScene(get: Get, set: Set): Pick<CorpsDesReglages, 'cascadeEnBande'> {
  return {
    cascadeEnBande: {
      /** LDB 12 l.195 ; EDOC 08 l.27 */
      voie: (voie, pid) => {
        const pc = garanti(get().pendingCascade, 'voie', 'séquence de la rangée');
        const etape = pc.participants[pc.cursor];
        const rangee = garanti(etape.participants?.find((r) => r.id === pid), 'voie', 'rangée du Test');
        const reglee = rangeeSurLaVoie(rangee, voie, (id) => porteurParId(get(), id));
        if (!reglee) {
          refuserGeste(get, set, { motif: 'reglageAbsent' });
          return;
        }
        poserLaCourante(get, set, { ...etape, participants: etape.participants?.map((r) => (r === rangee ? reglee : r)) });
      },
      /** L'arme dont le héros `heroId` frappe la porte, parmi `armesDEnfoncement`, ou ses mains nues (`null`). EDO 11 l.93 */
      arme: (uid, pid) => {
        const heroId = garanti(pid, 'arme', 'rangée de la porte');
        const pc = garanti(get().pendingCascade, 'arme', 'séquence de la porte');
        const etape = pc.participants[pc.cursor];
        const porte = garanti(etape.meta?.porte, etape.id, 'porte de l’étape');
        const actor = garanti(porteurParId(get(), heroId), 'arme', 'héros qui frappe la porte');
        if (uid !== null && !armesDEnfoncement(actor, get().catalogue).some((w) => w.uid === uid)) {
          refuserGeste(get, set, { motif: 'armeDEnfoncementIndisponible' });
          return;
        }
        const { [actor.id]: _quittee, ...autres } = porte.armes;
        const reglee = { ...porte, armes: { ...autres, ...(uid === null ? {} : { [actor.id]: uid }) } };
        const bande = buildBand(get, { ...bandeDeLaPorte(get, etape.label, reglee, [actor.id], etape.meta), id: etape.id });
        const [rangee] = garanti(bande?.participants, etape.id, 'rangée de la porte');
        poserLaCourante(get, set, { ...etape, meta: { ...etape.meta, porte: reglee }, participants: etape.participants?.map((r) => (r.id === rangee.id ? rangee : r)) });
      },
    },
  };
}

/** Le cumul du Test étendu `p`, au journal. */
const entreeDuTestEtendu = (p: TestEtenduClos) =>
  ({ sorte: 'etendu', test: 'scene', objet: p.label, cumul: p.total, cible: p.drCible }) as const;

/** Clôt le Test étendu `p`, réussi (`atteint`), manqué (`echoue`) ou arrêté : son journal, le drapeau de sa réussite, son issue de
 *  domaine, puis le temps de ses Rounds (`minutesParRound`), celui d'une réparation à l'allure du meneur
 *  (`diviseurDeReparation`). LDB 12 l.170-185 ; CRB 021 l.688 */
function fermerLeTestEtendu(get: Get, set: Set, p: TestEtenduClos, step: CascadeStep, { atteint, echoue }: { atteint: boolean; echoue: boolean }): void {
  const avant = comptePorteursDeSuite(get());
  const etendu = entreeDuTestEtendu(p);
  get().ecrireAuJournal(echoue ? { ...etendu, echoue } : etendu);
  if (atteint && p.flag) set({ flags: { ...get().flags, [p.flag]: true } });
  const out = p.outcome && tablesPosees().issuesDeTestEtendu[p.outcome.kind]?.(get, set, p, atteint);
  for (const l of out?.applique ? recapDe(out.applique) : []) get().ecrireAuJournal(l.entree);
  if (!p.minutesParRound) return;
  const allure = step.contexte === 'reparation' ? diviseurDeReparation(garanti(porteurParId(get(), p.meneur), p.meneur, 'meneur du Test étendu'), step.participants?.[0].teste.skill, get().catalogue) : 1;
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'avancerHorloge', minutes: p.round * p.minutesParRound / allure }]);
}

/** Ce qu'une réussite ou un échec d'Escalade fait du grimpeur `actorId` ; la branche que sa chute substitue à la sienne,
 *  `undefined` sans chute. */
function denouerLEscalade(get: Get, set: Set, actorId: string, escalade: EscaladeEnAttente, issue: IssueDeTest, de: number): Flow | undefined {
  const etat = get();
  const grimpeur = actorIn(etat, actorId);
  if (!issue.reussi) {
    const chute = chuteSurEchecDEscalade(escalade, issue.sl, de, grimpeur, etat.catalogue);
    if (chute && grimpeur) grimpeur.escalade = undefined;
    return chute && flowFromEffects([chute]);
  }
  if (!etat.battle) poserLeGroupe(get, set, escalade.arrivee);
  else if (grimpeur) {
    const depart = { ...garanti(grimpeur.pos, grimpeur.id, 'case du grimpeur') };
    const tour = garanti(escalade.tour, actorId, 'mètres du Tour d’escalade');
    gravir(get, set, grimpeur, escalade.arrivee, Math.max(0, tour.gain + issue.sl), tour.retour);
    if (grimpeur.pos && !memeCase(grimpeur.pos, depart)) applyZoneCrossings(get, set, grimpeur, depart, [grimpeur.pos]);
  }
  return undefined;
}

/** Les gardes (`testDAgir.avantUnTest`) que le Test réussi de l'étape `step` rencontre chez `c`, hors combat ; aucune devant un
 *  Test subi. VDM 12 l.189, l.318, l.498 */
function gardesDuTest(get: Get, c: Combatant, step: CascadeStep): GardeDeTest[] {
  if (step.meta?.testDeScene?.subi || get().battle) return [];
  const rang = DIFFICULTY_LADDER.indexOf(step.difficulty ?? 'intermediaire');
  return effetsAgissants(c).flatMap(({ label, source, testDAgir }) => {
    const { sauf, difficulty, contexte } = testDAgir?.avantUnTest ?? {};
    const teste = step.teste?.skill;
    const garde = testDAgir?.avantUnTest && (!sauf || (teste && !sauf.some((id) => id === teste.id)))
      && (!difficulty || rang >= DIFFICULTY_LADDER.indexOf(difficulty)) && (!contexte || step.contexte === contexte);
    return garde ? [{ label, tests: testDAgir.tests, ...(source ? { source } : {}) }] : [];
  });
}

/** Le Test de la première des `gardes` qui retiennent `etape`, de son genre `kind`. */
function etapeDeGardeDuTest(get: Get, c: Combatant, kind: GenreDEtape, etape: CascadeStep, [garde, ...gardes]: GardeDeTest[]) {
  const cat = get().catalogue;
  const { opposed: _opposed, ...meta } = etape.meta ?? {};
  return garanti(monoStep({
    id: `${etape.id}-garde${gardes.length || ''}`, kind, icon: 'objet/consommable', label: t('turn.testDAgir', { label: garde.label }),
    groupe: groupeDUnSeul(c), test: garde.tests.map(({ difficulty, ...voie }) => ({ test: voie, difficulty })),
    difficulty: garde.tests[0].difficulty, ligne: {}, stake: enjeuDAgirMalgre(garde.source, cat),
    meta: { ...meta, retenu: { etape, gardes } },
  }, cat), etape.id, 'garde du Test');
}

/** Ce que devient le Test tombé de l'étape `step` de `c` devant les gardes que ses effets lui mettent : la prochaine à jeter, ou
 *  l'étape qu'il joue, son dé d'origine rendu si toutes sont passées, sinon manquée par la garde (`empeche`). VDM 12 l.189, l.318, l.498 */
export function passerLesGardes(get: Get, c: Combatant, kind: GenreDEtape, step: CascadeStep): { garde: BuiltCascadeStep } | { etape: CascadeStep; empeche: boolean } {
  const { result } = step;
  const retenu = step.meta?.retenu;
  const etape = retenu?.etape ?? step;
  const reussi = estJete(result) && !result.statuQuo && issueDeTest(result, { requis: step.requireSL ?? 0 }, get().catalogue).reussi;
  if (!reussi) return { etape: { ...etape, result }, empeche: retenu !== undefined };
  const gardes = retenu?.gardes ?? gardesDuTest(get, c, step);
  return gardes.length ? { garde: etapeDeGardeDuTest(get, c, kind, etape, gardes) } : { etape, empeche: false };
}

/** Les genres d'étape que ce module applique (table `appliers`). */
export const GENRES_D_ETAPE = [TEST_DE_SCENE, TEST_ETENDU, ENFONCER_LA_PORTE] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le Test de scène (`openSkillTest`) : la casse de son outil, ce qu'il gagne ou ce que coûte l'escalade, puis sa
     *  branche, par le marcheur qui parle son vocabulaire — d'ACTEUR pour un Test SUBI, sinon de SCÈNE, cuite sur ses
     *  participants (`avecLesParticipants`). Rien sur un Test annulé avant son dé. */
    [TEST_DE_SCENE]: (get, set, tombee, hero) => {
      if (!estJete(tombee.result) || !hero) return;
      const passage = passerLesGardes(get, hero, TEST_DE_SCENE, tombee);
      if ('garde' in passage) return { suite: [], insert: [passage.garde] };
      const { etape: step, empeche } = passage;
      const { result } = step;
      if (!estJete(result)) return;
      const test = garanti(step.meta?.testDeScene, step.id, 'Test de scène de l’étape');
      const issue = issueDeTest(result, { requis: step.requireSL ?? 0 }, get().catalogue);
      const outil = step.itemUid && !empeche ? hero.items?.find((i) => i.uid === step.itemUid) : undefined;
      // LDB 60 l.50
      if (outil && issue.maladresse && qualiteACapacite(outil, 'casseSurMaladresse', get().catalogue) && !isUnbreakable(outil)) {
        outil.destroyed = true;
        set(touchActors(get(), [hero.id]));
        get().ecrireAuJournal(entreeDeFait(hero, faitDObjet(hero, objetTenu(outil), 'brisee')));
      }
      const { combatAdvantage: gain, escalade } = test;
      const battle = gain ? get().battle : null;
      if (gain && battle) {
        const c = inBattleId(battle, gain.combatantId);
        if (c && issue.reussi && !elanAuPlafond(c, gain.cap, get().catalogue)) campGain(get, c, gainDeLaCompetence(result.sl, get().catalogue), 'contenu');
        const b = markActed(get, set);
        set({ battle: { ...b, action: null, log: c ? prolonger(get(), b.log, [evDuGeste('information', { id: c.id, nom: nomDe(c) }, { verbe: 'joue', entite: { kind: 'action', id: 'avantage' } })]) : b.log } });
      }
      const chute = escalade && !empeche ? denouerLEscalade(get, set, hero.id, escalade, issue, result.roll) : undefined;
      if (test.subi) reprendreTestSubi(get, set, hero.id, test, issue);
      else jouerFlowEntier(runFlow(get, set, avecLesParticipants(chute ?? (issue.reussi ? test.onSuccess : test.onFailure), participantsDuJet({ ...step, actorId: hero.id })), step.label, test.porteur, issue));
      return { applique: [] };
    },
    /** Un Round du Test étendu : son cumul le clôt, l'épuise (`tentativesMax`, au plus `SEQUENCE_HARD_MAX_ROUNDS`), ou ouvre le
     *  suivant, à qui passe la suite que le Test fait attendre ; une Maladresse que le Test nomme (`TestEtendu.maladresse`) le remet à zéro, et hors de combat il s'arrête. Arrêté avant son dé, un Test dont chaque Round prend du temps
     *  joue l'issue et le temps de ses Rounds clos. LDB 12 l.170-185 ; CRB 076 l.111-115 ; MDG 15 l.273-285 ; ADE3 24 l.17-24 */
    [TEST_ETENDU]: (get, set, step) => {
      const test = garanti(step.meta?.testEtendu, step.id, 'Test étendu de l’étape');
      const rangees = garanti(step.participants, step.id, 'rangées du Test étendu');
      const nomme = { label: garanti(step.label, step.id, 'libellé du Test étendu'), meneur: rangees[0].id };
      const issue = progresDuRound(test, rangees, (id) => porteurParId(get(), id), get().catalogue);
      if (issue && test.maladresse && estJete(rangees[0].result) && issueDeTest(rangees[0].result, { requis: 0 }, get().catalogue).maladresse) {
        const meneur = garanti(porteurParId(get(), nomme.meneur), nomme.meneur, 'meneur du Test étendu');
        const subies = applyLeafOps(get, set, meneur, { type: 'ops', ops: [...test.maladresse] }, { idNeuf: get().forgerUnId, auteurId: null });
        if (subies !== MAIN_RENDUE) get().ecrireAuJournal(subies);
        Object.assign(issue, { total: 0, done: false, echoue: isOutOfAction(meneur, get().catalogue) });
      }
      if (!issue) {
        if (test.outcome?.aLArret || (test.minutesParRound && test.round > 1)) fermerLeTestEtendu(get, set, { ...test, ...nomme, round: test.round - 1 }, step, { atteint: false, echoue: false });
        return;
      }
      const joue: TestEtendu = {
        ...test, total: issue.total, rates: [...test.rates, ...rangees.flatMap(({ result }) => (result && !result.success ? [result.sl] : []))],
        impliques: [...new Set([...test.impliques, ...participantsDuJet(porteurDuJetDeGroupe(step))])],
      };
      if (issue.done || issue.echoue || joue.round >= (joue.tentativesMax ?? SEQUENCE_HARD_MAX_ROUNDS)) return fermerLeTestEtendu(get, set, { ...joue, ...nomme }, step, { atteint: issue.done, echoue: !issue.done });
      get().ecrireAuJournal(entreeDuTestEtendu({ ...joue, ...nomme }));
      return roundSuivant(get, step, { ...bandeDuTestEtendu(step, rangees.map((r) => rangeeDuRoundSuivant(r, joue.total))), meta: { ...step.meta, testEtendu: { ...joue, round: joue.round + 1 } } });
    },
    /** Un Round à enfoncer la porte : elle cède, ou les héros la frappent encore. L'objet qui dissout l'obstacle se consomme.
     *  EDO 11 l.89-95 ; VDM 03 l.750 */
    [ENFONCER_LA_PORTE]: (get, set, step) => {
      const porte = garanti(step.meta?.porte, step.id, 'porte de l’étape');
      const rangees = garanti(step.participants, step.id, 'rangées de la porte');
      if (!rangees.some((r) => r.result)) return;
      const porteur = (id: string) => garanti(porteurParId(get(), id), id, 'héros qui frappe la porte');
      const { degats, reste } = bilanDuRound(porte, rangees, porteur, get().catalogue);
      for (const { id } of rangees) {
        const objet = porteur(id).items?.find((i) => i.uid === porte.armes[id]);
        if (!objet || !itemCapability(objet, 'dissoutLObstacle')) continue;
        const pris: EntreeDuJournal[] = [];
        retirerLesUnites(porteur(id), { [objet.uid]: 1 }, pris, { entite: { kind: 'objet', id: garanti(objet.trappingId, objet.uid, 'objet qui dissout l’obstacle') } }, get().catalogue);
        for (const entree of pris) get().ecrireAuJournal(entree);
        set(touchActors(get()));
      }
      get().ecrireAuJournal(entreeDeCompte({ flux: 'enfoncement', porte: garanti(step.label, step.id, 'nom de la porte'), degats, reste }));
      if (reste) return roundSuivant(get, step, { ...bandeDeLaPorte(get, step.label, { ...porte, doorB: reste }, rangees.map((r) => r.id), step.meta), id: step.id });
      if (porte.flag) set({ flags: { ...get().flags, [porte.flag]: true } });
      if (porte.verrou) cederALaForce(get, set, porte.verrou);
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    /** L'issue d'un Test — verbe de CLÔTURE (#1508) : elle APPLIQUE des ops (Crampes abdominales → Sonné/À Terre par
     *  paliers de DR, MSRC 16 l.146), donc elle attend le dé comme le reste. */
    issueDuTest: (get, set, { actorId, verbe: _verbe, ...issue }) => {
      const fired = jouerLIssueDuTest(get, actorId, { ...issue, set });
      journaliser(get, set, fired, 'etat', { actorId, extra: drainPendingLog(get, set) });
      set(touchActors(get(), [actorId]));
    },
    issueChoisie: (get, set, c) => {
      const fired = jouerLIssueChoisie(get, set, c.actorId, c.de);
      journaliser(get, set, fired, 'etat', { actorId: c.actorId, extra: drainPendingLog(get, set) });
      set(touchActors(get()));
    },
  },
} satisfies FragmentDeTables;
