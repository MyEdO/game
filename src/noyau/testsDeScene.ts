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
import { MAIN_RENDUE } from './effets/marche';
import { jouerLIssueChoisie, jouerLIssueDuTest } from './triggeredEffects';
import { touchActors } from './combatOrParty';
import { evDuGeste, journaliser, prolonger } from './combatLog';
import { nomDe } from '../engine/nom';
import type { BuiltCascadeStep } from './stepBrand';
import { pousseSi, hostStep, idDansLaSequence, openSequence, participantsDuJet } from './rollSeam';
import { progresDuRound, rangeesDuRound, roundsOuverts } from './progresEtendu';
import { issueDeTest } from '../engine/issueDeTest';
import { issueAgregee } from '../engine/tests';
import { t } from '../i18n';
import { issueDecideeDe, poserLaVoie, poserLesParticipants, sortirDeLHote } from './cascade';
import { tablesPosees, type FragmentDeTables } from './tablesPosees';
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
import { chuteSurEchecDEscalade } from './monde/climbMove';
import { campGain } from './combat/advantagePool';
import { gravir } from './combat/paroi';
import { markActed } from './combat/tourPilote';
import { reprendreTestSubi } from './combat/triggeredTest';
import { avecLesParticipants, EMPTY_FLOW } from '../engine/flowCore';
import { contexteDuJet, type JetDeTest } from '../engine/tests';
import { garanti } from '../lib/garanti';
import { diviseurDeReparation } from '../engine/repair';
import { designeGaranti } from './ligneDeJet';
import type { Cloture } from './pendings/cloture';
import type { PendingExtendedTest } from './pendings/testEtendu';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CorpsDesReglages } from './reglagesDuJet';
import { recapDe } from './recapLine';
import { dataLabel } from '../data/schemas/dataLabel';

export function creerActionsDesTestsDeScene(get: Get, set: Set) {
  return {
    ouvrirLeTestEtendu: ({ stake, candidats, ...donnee }) => {
      set({ pendingExtendedTest: { ...donnee, total: 0, rounds: rangeesDuRound(donnee, 1) } });
      // Par la PORTE (#1262 V2 L4). Le mint vérifie que `pendingExtendedTest` est posé — il vient de
      // l'être, ligne au-dessus. L'enjeu vit sur l'ÉTAPE, que `CascadeModal` lit (`cur.stake`, #1117).
      const steps: BuiltCascadeStep[] = [];
      pousseSi(steps, hostStep(get, { id: idDansLaSequence(get, 'ext-jet', 'test'), kind: 'jetEtendu', jet: 'testEtendu', actorId: donnee.actorId, meta: { differeLaSuite: true }, ...(stake ? { stake } : {}), ...(candidats ? { candidats } : {}) }));
      if (steps.length) openSequence(get, set, { title: donnee.label, icon: 'interface/cle', purpose: 'test', steps });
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
export function reglagesDesTestsDeScene(get: Get, set: Set): Pick<CorpsDesReglages, 'enfoncerLaPorte' | 'test' | 'testEtendu'> {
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
    test: {
      participants: (ids) => poserLesParticipants(get, set, ids),
      voie: (voie) => poserLaVoie(get, set, voie),
    },
    testEtendu: {
      participants: (ids) => poserLesParticipants(get, set, ids),
    },
  };
}

/** Le cumul `total` du Test étendu `p`, au journal. */
const entreeDuTestEtendu = (p: PendingExtendedTest, total: number) =>
  ({ sorte: 'etendu', test: 'scene', objet: dataLabel(p.label), cumul: total, cible: p.drCible }) as const;

/** Clôt le Test étendu `p` à son cumul `total` : son journal, le drapeau de sa réussite, son issue de domaine, puis le
 *  temps de ses `rounds` Rounds joués (`minutesParRound`), celui d'une réparation à l'allure du meneur
 *  (`diviseurDeReparation`). LDB 12 l.170-185 ; CRB 021 l.688 */
function fermerLeTestEtendu(get: Get, set: Set, p: PendingExtendedTest, { total, done, rounds, echoue }: { total: number; done: boolean; rounds: number; echoue: boolean }): void {
  sortirDeLHote(get, set, { pendingExtendedTest: null }, () => {
    const avant = comptePorteursDeSuite(get());
    const etendu = entreeDuTestEtendu(p, total);
    get().ecrireAuJournal(echoue ? { ...etendu, echoue } : etendu);
    if (done && p.flag) set({ flags: { ...get().flags, [p.flag]: true } }); // gate la suite (porte/serrure d'éditeur)
    if (p.outcome) {
      const applier = tablesPosees().issuesDeTestEtendu[p.outcome.kind];
      const out = applier?.(get, set, p, total, done);
      for (const l of out?.applique ? recapDe(out.applique) : []) get().ecrireAuJournal(l.entree);
    }
    if (p.minutesParRound) cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'avancerHorloge', minutes: rounds * p.minutesParRound / (p.contexte === 'reparation' ? diviseurDeReparation(garanti(porteurParId(get(), p.actorId), p.actorId, 'meneur du Test étendu'), p.skill, get().catalogue) : 1) }]);
  });
}

/** L'arrêt du Test étendu `p` (verbe `annuler`) : d'un Test dont chaque Round prend du temps (`minutesParRound`), dès un
 *  Round jeté, son issue et son temps, le Round jeté compris ; sinon il se ferme sans issue. ADE3 24 l.17-24 */
export function arreterLeTestEtendu(get: Get, set: Set, p: PendingExtendedTest): void {
  const issue = progresDuRound(p, (id) => porteurParId(get(), id), get().catalogue);
  const rounds = roundsOuverts(p) - (issue ? 0 : 1);
  if (!p.minutesParRound || !rounds) return sortirDeLHote(get, set, { pendingExtendedTest: null }, () => {});
  fermerLeTestEtendu(get, set, p, { total: issue?.total ?? p.total, done: issue?.done ?? false, rounds, echoue: false });
}

/** Les genres d'étape que ce module produit SANS applier : l'hôte ou le jet les traite (`GenreHote`). */
export const GENRES_HOTES = ['jetEtendu', 'enfoncerLaPorte'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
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
    testEtendu: () => {
      const p = get().pendingExtendedTest;
      if (!p) return;
      const issue = progresDuRound(p, (id) => porteurParId(get(), id), get().catalogue);
      if (!issue) return; // le Round courant doit avoir été lancé, chacune de ses rangées
      const { total, done } = issue;
      // MDG 15 l.274-286 ; CRB 076 l.113
      const exhausted = !done && (issue.echoue || (p.tentativesMax != null && roundsOuverts(p) >= p.tentativesMax));
      if (done || exhausted) {
        fermerLeTestEtendu(get, set, p, { total, done, rounds: roundsOuverts(p), echoue: !done });
        return;
      }
      // Round suivant : la cascade-hôte (1 étape) reste, seul `pendingExtendedTest` gagne un Round (re-rendu).
      get().ecrireAuJournal(entreeDuTestEtendu(p, total));
      set({ pendingExtendedTest: { ...p, total, impliques: [...new Set([...p.impliques ?? [], ...participantsDuJet(p)])], rounds: [...p.rounds, ...rangeesDuRound(p, roundsOuverts(p) + 1)] } });
    },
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
    /** Acquitte un test de compétence : applique la branche réussite/échec. */
    test: () => {
      const pt = get().pendingTest;
      if (!pt) return;
      const lance = garanti(pt.roll, pt.actorId, 'jet du Test');
      const issue = issueDeTest({ ...pt, roll: lance, ...issueAgregee(pt.sl, pt.success || !!pt.sousLeDR) }, { requis: pt.requireSL }, get().catalogue);
      // Le Test EST une étape-hôte de sa séquence (rendue par CascadeModal) : la sortie d'hôte libère son slot et joue la
      // branche comme sa conséquence (ce qu'elle ouvre — combat, autre Test… — la suit), puis reprend la pile après la suite.
      sortirDeLHote(get, set, { pendingTest: null }, () => {
        const actor = get().party.find((c) => c.id === pt.actorId);
        const tool = pt.itemUid ? actor?.items?.find((i) => i.uid === pt.itemUid) : undefined;
        // LDB 60 l.50
        if (actor && tool && issue.maladresse && hasQuality(tool, 'bacle') && !isUnbreakable(tool)) {
          tool.destroyed = true;
          set({ party: [...get().party] }); // persiste la casse + re-render
          get().ecrireAuJournal(entreeDeFait(actor, faitDObjet(actor, objetTenu(tool), 'brisee')));
        }
        // `combatAdvantage` de la Compétence : LDB 09 l.305-308, l.419.
        const ca = pt.combatAdvantage;
        const battle = ca ? get().battle : null;
        if (ca && battle) {
          const c = inBattleId(battle, ca.combatantId);
          if (c && pt.success && elanDe(c) < ca.cap) campGain(get, c, 1, 'contenu');
          const b = markActed(get, set);
          set({ battle: { ...b, action: null, log: c ? prolonger(get(), b.log, [evDuGeste('information', { id: c.id, nom: nomDe(c) }, { verbe: 'joue', entite: { kind: 'action', id: 'avantage' } })]) : b.log } });
        }
        // Branche choisie, jouée par le marcheur qui parle SON vocabulaire — même aiguillage que
        // `reprendreFlow`/`reprendreFlowDeCombat` : un Test SUBI (`pt.subi`) parle `target`/`caster` et repart chez
        // le marcheur d'ACTEUR ; un Test de scène parle `party`/`hero`/`participants` et reste chez `runFlow` (butin de
        // Test → fenêtre d'attribution), cuite sur ses participants (`avecLesParticipants`). La continuation du Flow parent est
        // la suite confiée à l'étape-hôte : la sortie d'hôte la joue APRÈS les clôtures ci-dessous.
        const avant = comptePorteursDeSuite(get());
        let branch = issue.reussi ? pt.onSuccess : pt.onFailure;
        if (pt.escalade) {
          const etat = get();
          const grimpeur = actorIn(etat, pt.actorId);
          if (pt.success) {
            if (!etat.battle) poserLeGroupe(get, set, pt.escalade.arrivee);
            else if (grimpeur) {
              const depart = { ...garanti(grimpeur.pos, grimpeur.id, 'case du grimpeur') };
              const { arrivee, tour } = garanti(pt.escalade.tour && { arrivee: pt.escalade.arrivee, tour: pt.escalade.tour }, pt.actorId, 'mètres du Tour d’escalade');
              gravir(get, set, grimpeur, arrivee, Math.max(0, tour.gain + pt.sl), tour.retour);
              if (grimpeur.pos && !memeCase(grimpeur.pos, depart)) applyZoneCrossings(get, set, grimpeur, depart, [grimpeur.pos]);
            }
          } else {
            const chute = chuteSurEchecDEscalade(pt.escalade, pt.sl, lance, grimpeur, etat.catalogue);
            if (chute) {
              if (grimpeur) grimpeur.escalade = undefined;
              branch = flowFromEffects([chute]);
            }
          }
        }
        const peche = actorIn(get(), pt.actorId)?.sinPoints ?? 0;
        const signal = pt.subi
          ? reprendreTestSubi(get, set, pt, issue)
          : runFlow(get, set, avecLesParticipants(branch ?? EMPTY_FLOW, participantsDuJet(pt)), pt.label, pt.porteur, issue);
        // CLÔTURES du Test (#1508) — elles suivent la branche, et attendent son dé s'il y en a un :
        //  · l'issue du Test (chemin modal JOUEUR — convergence des Tests de scène/compétence/combat) : Crampes
        //    abdominales → Sonné/À Terre/Inconscient par paliers de DR. Elle suit l'issue même, avant ce qui suit le
        //    Test ; celle d'un sous-Test d'issue (`issueTue`) ne joue que sa Colère. MSRC 16 l.152 ; LDB 17 l.81
        const jet: JetDeTest = { porteur: pt.actorId, teste: designeGaranti(pt.sujet, pt.label), ...contexteDuJet(pt) };
        const clotures: Cloture[] = [{ verbe: 'issueDuTest', actorId: pt.actorId, issue, de: lance, jet, peche, ...(pt.issueTue ? { tue: true } : {}) }, ...issueDecideeDe(pt.actorId, pt)];
        cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : signal, clotures);
      });
    },
  } satisfies Partial<CloturesDuJet>;
}
