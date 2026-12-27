/** Tests de scène hors combat : Test simple, Test étendu (LDB 12), enfoncer une porte (EDO Appendice 2). */
import { itemCapability } from '../engine/capabilities';
import { elanDe } from '../engine/elan';
import { entreeDeCompte, type EntreeDuJournal } from '../engine/journal';
import { entreeDeFait, faitDObjet } from '../engine/faits';
import { objetTenu } from '../engine/items/gabarit';
import { retirerLesUnites } from '../engine/items/inventaire';
import { runFlow } from './effets/effets';
import { cloturer, comptePorteursDeSuite } from './effets/suites';
import { drainPendingLog } from './effets/journal';
import { jouerFlowEntier, MAIN_RENDUE } from './effets/marche';
import { TEST_DE_SCENE } from './effets/testDuFlux';
import { jouerLIssueChoisie, jouerLIssueDuTest } from './triggeredEffects';
import { touchActors } from './combatOrParty';
import { evDuGeste, journaliser, prolonger } from './combatLog';
import { nomDe } from '../engine/nom';
import type { BuiltCascadeStep } from './stepBrand';
import {
  bandeDuTestEtendu,
  buildBand,
  pousseSi,
  hostStep,
  idDansLaSequence,
  openSequence,
  participantsDuJet,
  rangeeDuRoundSuivant,
  rangeesDuTestEtendu,
} from './rollSeam';
import { progresDuRound } from './progresEtendu';
import { SEQUENCE_HARD_MAX_ROUNDS } from './sequenceContract';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { issueDeTest, type IssueDeTest } from '../engine/issueDeTest';
import { estJete } from '../engine/tests';
import { t } from '../i18n';
import { porteurDuJetDeGroupe, sortirDeLHote } from './cascade';
import { tablesPosees, type FragmentDeTables, type PartDeTable } from './tablesPosees';
import type { CloturesDuJet } from './rollFlowSpecs';
import { armeDEnfoncement, bilanDuRound } from './enfoncerUnePorte';
import { refuserGeste } from './refusVisible';
import { hasQuality, isUnbreakable } from '../engine/qualities/dispatch';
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
import type { TestEtendu, TestEtenduClos } from './pendings/testEtendu';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CorpsDesReglages } from './reglagesDuJet';
import { recapDe } from './recapLine';
import { dataLabel } from '../data/schemas/dataLabel';

export function creerActionsDesTestsDeScene(get: Get, set: Set) {
  return {
    ouvrirLeTestEtendu: ({ jet, label, drCible, stake, contexte, candidats, ...reste }) => {
      const etape = buildBand(get, {
        id: `${idDansLaSequence(get, 'test-etendu', 'test')}-1`, kind: TEST_ETENDU, label: dataLabel(label), stake: stake ?? stakeRef('flux', 'test-etendu', undefined, get().catalogue),
        annulable: {}, aLaMain: true, ...(contexte ? { contexte } : {}), ...(candidats ? { candidats } : {}),
        rows: rangeesDuTestEtendu(jet, { extendedDrTarget: drCible, extendedDrDone: 0 }),
        meta: { differeLaSuite: true, testEtendu: { ...reste, drCible, total: 0, round: 1, rates: [], impliques: [] } },
      });
      if (etape) openSequence(get, set, { title: label, icon: 'interface/cle', purpose: 'test', steps: [etape] });
    },
    // Enfoncer une porte à plusieurs (EDO Appendice 2) : flux multi PARALLÈLE (objet BE/B).
    enfoncerLaPorte: (opts) => {
      set({ pendingForceDoor: { label: opts.label, doorBE: opts.doorBE, doorB: opts.doorB, flag: opts.flag, ...(opts.verrou ? { verrou: opts.verrou } : {}),
        participants: opts.heroIds.map((id) => ({ id, interactive: true, result: null })) } });
      // « Une situation = une modale » : l'enfoncement est hôté dans la cascade (rendu par CascadeModal
      // via l'étape `jet:'enfoncerLaPorte'`). `pendingForceDoor` reste le porteur des données/participants ;
      // ses résolveurs ferment LES DEUX quand la porte cède. `groupOwner` → l'arbitre coop met l'owner à
      // '*' (action de GROUPE : chacun pilote ses héros), faute d'acteur unique sur l'étape.
      // #1262 V2 L4 : par la PORTE (`hostStep`, forme de GROUPE) — l'étape n'est pas un littéral, et le
      // mint vérifie que `pendingForceDoor` est posé (il vient de l'être).
      const steps: BuiltCascadeStep[] = [];
      pousseSi(steps, hostStep(get, { id: 'forceDoor', kind: 'enfoncerLaPorte', jet: 'enfoncerLaPorte', groupOwner: true, meta: { differeLaSuite: true } }));
      if (steps.length) openSequence(get, set, { title: t('store.forceDoorTitle'), icon: 'action/enfoncer', purpose: 'combat', steps });
    },
  } satisfies FabriqueDuNoyau;
}

/** Les réglages des Tests de scène (`CorpsDesReglages`) : `jetRegler` les joue, dans leur phase. */
export function reglagesDesTestsDeScene(get: Get, set: Set): Pick<CorpsDesReglages, 'enfoncerLaPorte'> {
  return {
    enfoncerLaPorte: {
      /** L'arme de la rangée `heroId`, parmi `armesDEnfoncement`, ou ses mains nues (`null`). EDO 11 l.93 */
      arme: (armeUid, heroId) => {
        const p = get().pendingForceDoor;
        const part = p?.participants.find((x) => x.id === heroId);
        const actor = part ? porteurParId(get(), part.id) : undefined;
        if (!p || !part || !actor || (armeUid && !armeDEnfoncement(actor, { armeUid }, get().catalogue))) {
          refuserGeste(get, set, { motif: 'armeDEnfoncementIndisponible' });
          return;
        }
        const { armeUid: _ancienne, ...reste } = part;
        set({ pendingForceDoor: { ...p, participants: p.participants.map((x) => (x.id === part.id ? { ...reste, ...(armeUid ? { armeUid } : {}) } : x)) } });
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

/** Les genres d'étape que ce module produit SANS applier : l'hôte ou le jet les traite (`GenreHote`). */
export const GENRES_HOTES = ['enfoncerLaPorte'] as const;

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

/** Le genre d'étape d'un Round de Test étendu. */
const TEST_ETENDU = 'testEtendu';

/** Les genres d'étape que ce module applique (table `appliers`). */
export const GENRES_D_ETAPE = [TEST_DE_SCENE, TEST_ETENDU] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le Test de scène (`openSkillTest`) : la casse de son outil, ce qu'il gagne ou ce que coûte l'escalade, puis sa
     *  branche, par le marcheur qui parle son vocabulaire — d'ACTEUR pour un Test SUBI, sinon de SCÈNE, cuite sur ses
     *  participants (`avecLesParticipants`). Rien sur un Test annulé avant son dé. */
    [TEST_DE_SCENE]: (get, set, step, hero) => {
      const { result } = step;
      if (!estJete(result) || !hero) return;
      const test = garanti(step.meta?.testDeScene, step.id, 'Test de scène de l’étape');
      const issue = issueDeTest(result, { requis: step.requireSL ?? 0 }, get().catalogue);
      const outil = step.itemUid ? hero.items?.find((i) => i.uid === step.itemUid) : undefined;
      // LDB 60 l.50
      if (outil && issue.maladresse && hasQuality(outil, 'bacle') && !isUnbreakable(outil)) {
        outil.destroyed = true;
        set(touchActors(get(), [hero.id]));
        get().ecrireAuJournal(entreeDeFait(hero, faitDObjet(hero, objetTenu(outil), 'brisee')));
      }
      const { combatAdvantage: gain, escalade } = test;
      const battle = gain ? get().battle : null;
      if (gain && battle) {
        const c = inBattleId(battle, gain.combatantId);
        if (c && issue.reussi && elanDe(c) < gain.cap) campGain(get, c, 1, 'contenu');
        const b = markActed(get, set);
        set({ battle: { ...b, action: null, log: c ? prolonger(get(), b.log, [evDuGeste('information', { id: c.id, nom: nomDe(c) }, { verbe: 'joue', entite: { kind: 'action', id: 'avantage' } })]) : b.log } });
      }
      const chute = escalade && denouerLEscalade(get, set, hero.id, escalade, issue, result.roll);
      if (test.subi) reprendreTestSubi(get, set, hero.id, test, issue);
      else jouerFlowEntier(runFlow(get, set, avecLesParticipants(chute ?? (issue.reussi ? test.onSuccess : test.onFailure), participantsDuJet({ ...step, actorId: hero.id })), step.label, test.porteur, issue));
      return { applique: [] };
    },
    /** Un Round du Test étendu : son cumul le clôt, l'épuise (`tentativesMax`, au plus `SEQUENCE_HARD_MAX_ROUNDS`), ou ouvre le
     *  suivant, à qui passe la suite que le Test fait attendre. Arrêté avant son dé, un Test dont chaque Round prend du temps
     *  joue l'issue et le temps de ses Rounds clos. LDB 12 l.170-185 ; CRB 076 l.111-115 ; MDG 15 l.274-286 ; ADE3 24 l.17-24 */
    [TEST_ETENDU]: (get, set, step) => {
      const test = garanti(step.meta?.testEtendu, step.id, 'Test étendu de l’étape');
      const rangees = garanti(step.participants, step.id, 'rangées du Test étendu');
      const nomme = { label: garanti(step.label, step.id, 'libellé du Test étendu'), meneur: rangees[0].id };
      const issue = progresDuRound(test, rangees, (id) => porteurParId(get(), id), get().catalogue);
      if (!issue) {
        if (test.minutesParRound && test.round > 1) fermerLeTestEtendu(get, set, { ...test, ...nomme, round: test.round - 1 }, step, { atteint: false, echoue: false });
        return;
      }
      const joue: TestEtendu = {
        ...test, total: issue.total, rates: [...test.rates, ...rangees.flatMap(({ result }) => (result && !result.success ? [result.sl] : []))],
        impliques: [...new Set([...test.impliques, ...participantsDuJet(porteurDuJetDeGroupe(get(), step))])],
      };
      if (issue.done || issue.echoue || joue.round >= (joue.tentativesMax ?? SEQUENCE_HARD_MAX_ROUNDS)) return fermerLeTestEtendu(get, set, { ...joue, ...nomme }, step, { atteint: issue.done, echoue: !issue.done });
      get().ecrireAuJournal(entreeDuTestEtendu({ ...joue, ...nomme }));
      const { apresSuite, ...meta } = step.meta ?? {};
      const round = joue.round + 1;
      const suivante = buildBand(get, {
        ...bandeDuTestEtendu(step, rangees.map((r) => rangeeDuRoundSuivant(r, joue.total))), id: `${step.id.slice(0, step.id.lastIndexOf('-'))}-${round}`,
        meta: { ...meta, ...(apresSuite ? { apresSuite } : {}), testEtendu: { ...joue, round } },
      });
      return { suite: [], insert: [garanti(suivante, step.id, 'Round suivant du Test étendu')] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    /** L'issue d'un Test — verbe de CLÔTURE (#1508) : elle APPLIQUE des ops (Crampes abdominales → Sonné/À Terre par
     *  paliers de DR, MSRC 16 l.152), donc elle attend le dé comme le reste. */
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

/** Les clôtures des Tests de scène (`CloturesDuJet`) : `jetValider` les joue, tant que le flux les ouvre. */
export function cloturesDesTestsDeScene(get: Get, set: Set) {
  return {
    enfoncerLaPorte: () => {
      const p = get().pendingForceDoor;
      if (!p) return;
      const { degats, reste: doorB, cede } = bilanDuRound(p);
      for (const { id, armeUid } of p.participants) {
        const porteur = porteurParId(get(), id);
        const objet = armeUid && porteur?.items?.find((i) => i.uid === armeUid);
        if (!porteur || !objet || !itemCapability(objet, 'dissoutLObstacle')) continue;
        const pris: EntreeDuJournal[] = [];
        retirerLesUnites(porteur, { [objet.uid]: 1 }, pris, { entite: { kind: 'objet', id: garanti(objet.trappingId, objet.uid, 'objet qui dissout l’obstacle') } }, get().catalogue);
        for (const entree of pris) get().ecrireAuJournal(entree);
        set(touchActors(get()));
      }
      const compte = entreeDeCompte({ flux: 'enfoncement', porte: dataLabel(p.label), degats, reste: Math.max(0, doorB) });
      if (cede) {
        sortirDeLHote(get, set, { pendingForceDoor: null }, () => { // la porte cède → ferme la situation (data + cascade hôte)
          get().ecrireAuJournal(compte);
          if (p.flag) set({ flags: { ...get().flags, [p.flag]: true } }); // ouverture en jeu (porte d'éditeur)
          if (p.verrou) cederALaForce(get, set, p.verrou);
        });
      } else {
        // La porte tient : un nouveau Round s'ouvre (chacun re-frappe — jets remis à zéro).
        set({ pendingForceDoor: { ...p, doorB, participants: p.participants.map((x) => ({ ...x, result: null, rerolled: false, forcee: undefined })) } });
        get().ecrireAuJournal(compte);
      }
    },
  } satisfies Partial<CloturesDuJet>;
}
