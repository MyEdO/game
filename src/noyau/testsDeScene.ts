/** Tests de scène hors combat : Test simple, Test étendu (LDB 12), enfoncer une porte (EDO Appendice 2). */
import { ligneDeTexte } from '../engine/journal';
import { entreeDeFait, faitDObjet, type Applique } from '../engine/faits';
import { objetTenu } from '../engine/items';
import { runFlow, cloturer, comptePorteursDeSuite, drainPendingLog, MAIN_RENDUE } from './combatEffects';
import { fireOwnTestFailed } from './triggeredEffects';
import { battleRng } from './battleRng';
import { touchActors } from './combatOrParty';
import { evDuGeste, journaliser } from './combatLog';
import { nomDe } from '../engine/nom';
import type { BuiltCascadeStep } from './stepBrand';
import { pousseSi, hostStep, idDansLaSequence, openSequence } from './rollSeam';
import { extendedTestStep } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { isFumble } from '../engine/oups';
import { t } from '../i18n';
import { dissipateSpell } from '../engine/dispel';
import { curseurPose, sortirDeLHote } from './cascade';
import { tablesPosees, type FragmentDeTables } from './tablesPosees';
import type { CloturesDuJet } from './rollFlowSpecs';
import { armeDEnfoncement, bilanDuRound } from './enfoncerUnePorte';
import { refuserGeste } from './refusVisible';
import { hasQuality, isUnbreakable } from '../engine/qualities/dispatch';
import { bus, EVT } from './bus';
import { actorIn, inBattleId, porteurParId } from './monde/combatants';
import { placeCombatant } from './monde/spawn';
import { flowFromEffects } from './monde/flow';
import { poserLeGroupe } from './marcheDuGroupe';
import { chuteSurEchecDEscalade } from './monde/climbMove';
import { campGain } from './combat/advantagePool';
import { markActed } from './combatFlow';
import { jouerLesFinsDEffet, reprendreTestSubi } from './combat/triggeredTest';
import { avecLeTesteur, EMPTY_FLOW } from '../engine/flowCore';
import { garanti } from '../lib/garanti';
import type { Cloture, PendingExtendedTest } from './pendings';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CorpsDesReglages } from './reglagesDuJet';
import { recapDe } from './recapLine';

/** Issue du Round COURANT d'un Test étendu de scène, `null` avant son jet : lue par le geste
 *  (`jetValider('testEtendu')`) et par la fenêtre. LDB 12 l.170-185 ; CRB 076 l.111-113 */
export function issueDuRound(p: PendingExtendedTest, cat: Catalogue): ReturnType<typeof extendedTestStep> | null {
  const cur = p.rounds[p.rounds.length - 1];
  return cur?.result ? extendedTestStep(p.total, cur.result, p.drCible, getTestPolicy(cat).coeur) : null;
}

export function creerActionsDesTestsDeScene(get: Get, set: Set) {
  return {
    ouvrirLeTestEtendu: ({ stake, ...donnee }) => {
      set({ pendingExtendedTest: { ...donnee, total: 0, rounds: [{ id: 'round-1', interactive: true, result: null }] } });
      // Par la PORTE (#1262 V2 L4). Le mint vérifie que `pendingExtendedTest` est posé — il vient de
      // l'être, ligne au-dessus. L'enjeu vit sur l'ÉTAPE, que `CascadeModal` lit (`cur.stake`, #1117).
      const steps: BuiltCascadeStep[] = [];
      pousseSi(steps, hostStep(get, { id: idDansLaSequence(get, 'ext-jet', 'test'), kind: 'jetEtendu', jet: 'testEtendu', actorId: donnee.actorId, meta: { differeLaSuite: true }, ...(stake ? { stake } : {}) }));
      if (steps.length) openSequence(get, set, { title: donnee.label, icon: 'interface/cle', purpose: 'test', steps });
    },
    // Enfoncer une porte à plusieurs (EDO Appendice 2) : flux multi PARALLÈLE (objet BE/B).
    enfoncerLaPorte: (opts) => {
      set({ pendingForceDoor: { label: opts.label, doorBE: opts.doorBE, doorB: opts.doorB, doorBmax: opts.doorB, flag: opts.flag,
        participants: opts.heroIds.map((id) => ({ id, interactive: true, result: null })) } });
      // « Une situation = une modale » : l'enfoncement est hôté dans la cascade (rendu par CascadeModal
      // via l'étape `jet:'enfoncerLaPorte'`). `pendingForceDoor` reste le porteur des données/participants ;
      // ses résolveurs ferment LES DEUX quand la porte cède. `groupOwner` → l'arbitre coop met l'owner à
      // '*' (action de GROUPE : chacun pilote ses héros), faute d'acteur unique sur l'étape.
      // #1262 V2 L4 : par la PORTE (`hostStep`, forme de GROUPE) — l'étape n'est plus un littéral, et le
      // mint vérifie que `pendingForceDoor` est posé (il vient de l'être).
      const steps: BuiltCascadeStep[] = [];
      pousseSi(steps, hostStep(get, { id: 'forceDoor', kind: 'enfoncerLaPorte', jet: 'enfoncerLaPorte', groupOwner: true, meta: { differeLaSuite: true } }));
      if (steps.length) openSequence(get, set, { title: t('store.forceDoorTitle'), icon: 'action/enfoncer', purpose: 'combat', steps });
    },
  } satisfies FabriqueDuNoyau;
}

/** Les réglages des Tests de scène (`CorpsDesReglages`) : `jetRegler` les joue, dans leur phase. */
export function reglagesDesTestsDeScene(get: Get, set: Set): Pick<CorpsDesReglages, 'enfoncerLaPorte' | 'test'> {
  return {
    enfoncerLaPorte: {
      /** L'arme de la rangée `heroId`, parmi `armesDEnfoncement`, ou ses mains nues (`null`). EDO 11 l.93 */
      arme: (armeUid, heroId) => {
        const p = get().pendingForceDoor;
        const part = p?.participants.find((x) => x.id === heroId);
        const actor = part ? porteurParId(get(), part.id) : undefined;
        if (!p || !part || !actor || (armeUid && !armeDEnfoncement(actor, { armeUid }))) {
          refuserGeste(get, set, t('store.armeDEnfoncementIndisponible'));
          return;
        }
        const { armeUid: _ancienne, ...reste } = part;
        set({ pendingForceDoor: { ...p, participants: p.participants.map((x) => (x.id === part.id ? { ...reste, ...(armeUid ? { armeUid } : {}) } : x)) } });
      },
    },
    test: {
      /** Re-cible le Test sur le candidat `id` du groupe. */
      testeur: (id) => {
        const pt = get().pendingTest;
        if (!pt) return;
        const cand = pt.candidates?.find((c) => c.id === id);
        if (!cand) return;
        // La cascade-hôte porte l'`actorId` de l'étape (gating coop « chacun ses jets ») : re-cibler le
        // lanceur le met à jour aussi, pour que la modale reste chez le bon propriétaire.
        // Le PORTEUR de l'étape change : le curseur se re-pose par la porte du pilote (`curseurPose`), qui
        // re-juge la surface du nouveau porteur — jamais un `cursor:` écrit à la main. Les DEUX porteurs
        // (Test et étape) se publient dans le MÊME `set` : entre deux `set`, un abonné rendrait un état où
        // la modale suit un porteur et l'étape l'autre.
        const pc = get().pendingCascade;
        const etape = pc ? curseurPose(get, { ...pc, participants: pc.participants.map((st, k) => (k === pc.cursor ? { ...st, actorId: cand.id } : st)) }, pc.cursor) : null;
        set({
          pendingTest: { ...pt, actorId: cand.id, skillValue: cand.value, target: cand.target, clamped: cand.clamped, drComptes: cand.drComptes, combat: cand.combat, base: cand.base, mods: cand.mods, psychMod: cand.psychMod, psychDetail: cand.psychDetail, itemUid: cand.itemUid, support: cand.support },
          ...(etape ? { pendingCascade: etape } : {}),
        });
      },
    },
  };
}

/** Les genres d'étape que ce module produit SANS applier : l'hôte ou le jet les traite (`GenreHote`). */
export const GENRES_HOTES = ['jetEtendu', 'enfoncerLaPorte'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    /** SEAM `onOwnTestFailed` d'un Test RATÉ — verbe de CLÔTURE (#1508) : il APPLIQUE des ops (Crampes
     *  abdominales → Sonné/À Terre par paliers de DR, MSRC 16 l.152), donc il attend le dé comme le reste. */
    testRateDeLActeur: (get, set, c) => {
      const fired = fireOwnTestFailed(get, c.actorId, { sl: c.sl, rng: battleRng(), set });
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
      const issue = issueDuRound(p, get().catalogue);
      if (!issue) return; // le Round courant doit avoir été lancé
      const { total, done } = issue;
      // BORNE d'essais (Commerce d'opportunité, MDG 15 l.274-286 : « ≤ 3 tentatives ») — cible non
      // atteinte à la DERNIÈRE tentative permise = une ISSUE (résolue par `outcome`), pas une boucle infinie. Un Test
      // qui `echoue` (CRB 076 l.113) se ferme de même.
      const exhausted = !done && (issue.echoue || (p.tentativesMax != null && p.rounds.length >= p.tentativesMax));
      if (done || exhausted) {
        sortirDeLHote(get, set, { pendingExtendedTest: null }, () => { // ferme la cascade-hôte aussi
          get().ecrireAuJournal(ligneDeTexte(t('store.extendedDone', { label: p.label, issue: t(done ? 'store.extendedOk' : 'store.extendedKo'), total, target: p.drCible })));
          if (done && p.dispel) {
            // DISSIPATION réussie (LDB 46 l.160) : retire tous les effets du Sort de tous ses porteurs.
            const b = get().battle;
            const portes: Applique = [];
            const retraits = b ? dissipateSpell(b.combatants, p.dispel.spellId, p.dispel.casterId, portes) : [];
            const n = retraits.length;
            if (portes.length) get().ecrireAuJournal(portes);
            get().ecrireAuJournal(ligneDeTexte(t('cs.dispelDone', { spell: p.dispel.label, extra: n > 1 ? t('cs.fragDispelFreed', { n }) : '' })));
            for (const { porteur, echus } of retraits) get().ecrireAuJournal(jouerLesFinsDEffet(get, set, porteur, echus));
            set(touchActors(get()));
          }
          if (done && p.flag) set({ flags: { ...get().flags, [p.flag]: true } }); // gate la suite (porte/serrure d'éditeur)
          // Issue de DOMAINE en donnée (kind-agnostique) : appliée qu'elle ait réussi ou buté sur `tentativesMax`.
          if (p.outcome) {
            const applier = tablesPosees().issuesDeTestEtendu[p.outcome.kind];
            const out = applier?.(get, set, p, total, done);
            for (const l of out?.applique ? recapDe(out.applique) : []) get().ecrireAuJournal(l.entree);
          }
        });
        return;
      }
      // Round suivant : la cascade-hôte (1 étape) reste, seul `pendingExtendedTest` gagne un Round (re-rendu).
      set({ pendingExtendedTest: { ...p, total, rounds: [...p.rounds, { id: `round-${p.rounds.length + 1}`, interactive: true, result: null }] } });
    },
    enfoncerLaPorte: () => {
      const p = get().pendingForceDoor;
      if (!p) return;
      const { degats: dmg, reste: doorB, cede } = bilanDuRound(p);
      if (cede) {
        sortirDeLHote(get, set, { pendingForceDoor: null }, () => { // la porte cède → ferme la situation (data + cascade hôte)
          get().ecrireAuJournal(ligneDeTexte(t('store.doorYields', { label: p.label, n: dmg, s: dmg > 1 ? 's' : '' })));
          if (p.flag) set({ flags: { ...get().flags, [p.flag]: true } }); // ouverture en jeu (porte d'éditeur)
        });
      } else {
        // La porte tient : un nouveau Round s'ouvre (chacun re-frappe — jets remis à zéro).
        set({ pendingForceDoor: { ...p, doorB, participants: p.participants.map((x) => ({ ...x, result: null, rerolled: false, forcee: undefined })) } });
        get().ecrireAuJournal(ligneDeTexte(t('store.doorHolds', { label: p.label, n: dmg, s: dmg > 1 ? 's' : '', left: doorB, sB: doorB > 1 ? 's' : '' })));
      }
    },
    /** Acquitte un test de compétence : applique la branche réussite/échec. */
    test: () => {
      const pt = get().pendingTest;
      if (!pt) return;
      const lance = garanti(pt.roll, pt.actorId, 'jet du Test');
      // Le Test EST une étape-hôte de sa séquence (rendue par CascadeModal) : la sortie d'hôte libère son slot et joue la
      // branche comme sa conséquence (ce qu'elle ouvre — combat, autre Test… — la suit), puis reprend la pile après la suite.
      sortirDeLHote(get, set, { pendingTest: null }, () => {
        const actor = get().party.find((c) => c.id === pt.actorId);
        const tool = pt.itemUid ? actor?.items?.find((i) => i.uid === pt.itemUid) : undefined;
        // LDB 60 l.50
        if (actor && tool && pt.isDouble && !pt.success && hasQuality(tool, 'bacle') && !isUnbreakable(tool)) {
          tool.destroyed = true;
          set({ party: [...get().party] }); // persiste la casse + re-render
          get().ecrireAuJournal(entreeDeFait(actor, faitDObjet(actor, objetTenu(tool), 'brisee')));
        }
        // Action de combat « cumuler l'Avantage » (LDB 09 l.305-308) : sur réussite, +1 Avantage plafonné au
        // `cap` de la Compétence (via `gainAdvantage`, qui respecte aussi le plafond général) ; l'Action est
        // consommée qu'on réussisse ou non (on a « passé son tour » à s'observer/prier — LDB 09 l.308/419).
        const ca = pt.combatAdvantage;
        const battle = ca ? get().battle : null;
        if (ca && battle) {
          const c = inBattleId(battle, ca.combatantId);
          if (c && pt.success && (c.advantage ?? 0) < ca.cap) campGain(get, c, 1);
          const b = markActed(get, set);
          set({ battle: { ...b, action: null, log: c ? [...b.log, evDuGeste('information', 'avantage', { id: c.id, nom: nomDe(c) })] : b.log } });
        }
        // Branche choisie, jouée par le marcheur qui parle SON vocabulaire — même aiguillage que
        // `reprendreFlow`/`reprendreFlowDeCombat` : un Test SUBI (`pt.subi`) parle `target`/`caster` et repart chez
        // le marcheur d'ACTEUR ; un Test de scène parle `party`/`hero`/`testeur` et reste chez `runFlow` (butin de
        // Test → fenêtre d'attribution), cuite sur son testeur (`avecLeTesteur`). La continuation du Flow parent est
        // la suite confiée à l'étape-hôte : la sortie d'hôte la joue APRÈS les clôtures ci-dessous.
        const avant = comptePorteursDeSuite(get());
        let branch = pt.success ? pt.onSuccess : pt.onFailure;
        if (pt.escalade) {
          const etat = get();
          const grimpeur = actorIn(etat, pt.actorId);
          if (pt.success) {
            if (!etat.battle) poserLeGroupe(get, set, pt.escalade.arrivee);
            else if (grimpeur) {
              placeCombatant(grimpeur, etat.scene, pt.escalade.arrivee);
              set(touchActors(get()));
              bus.emit(EVT.SCENE_DIRTY);
            }
          } else {
            const chute = chuteSurEchecDEscalade(pt.escalade, pt.sl, lance, grimpeur, etat.catalogue);
            if (chute) branch = flowFromEffects([chute]);
          }
        }
        const issue = pt.subi
          ? reprendreTestSubi(get, set, pt, pt.success)
          : runFlow(get, set, avecLeTesteur(branch ?? EMPTY_FLOW, pt.actorId), pt.label, pt.sl, pt.porteur, isFumble(lance, pt.success) || undefined);
        // CLÔTURES du Test (#1508) — elles suivent la branche, et attendent son dé s'il y en a un :
        //  · SEAM `onOwnTestFailed` (chemin modal JOUEUR — convergence des Tests de scène/compétence/combat,
        //    réf memory « JAMAIS rollTest inline chemin joueur ») : un Test RATÉ émet le trigger (Crampes
        //    abdominales → Sonné/À Terre/Inconscient par paliers de DR, MSRC 16 l.152). Réussite forcée
        //    (Résilience) exclue. RÉ-ENTRANCE : ce Test EST le sous-Test d'un `onOwnTestFailed` (FM de
        //    palier 2) → il ne RÉ-ÉMET PAS. Il suit l'échec même, avant ce qui suit le Test (MSRC 16 l.152).
        const clotures: Cloture[] = [];
        if (!pt.success && !pt.noOwnTestFailed) clotures.push({ verbe: 'testRateDeLActeur', actorId: pt.actorId, sl: pt.sl });
        cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : issue, clotures);
      });
    },
  } satisfies Partial<CloturesDuJet>;
}
