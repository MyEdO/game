/** Les gestes de la carte. */
import type { BattleState } from '../../etatDeBataille';
import type { Get, Set } from '../../flowTypes';
import type { FabriqueDuNoyau } from '../../machinerieDuNoyau';
import type { Combatant } from '../../../engine/types';
import type { Pt } from '../../monde/path';
import { garanti } from '../../../lib/garanti';
import {
  depenserLeMouvement,
  fuitSonAdversaire,
  nearestFreeFoot,
  prendreToutLeMouvement,
  raisonDuMouvementRefuse,
  segmentJoue,
  testDuCavalier,
  enLAir,
} from '../../mount';
import { captureMoveSnapshot } from '../../monde/combatGeometry';
import { echelleDe } from '../../../geometry/grid';
import { menerLeCouple } from '../crochets';
import { EVT, bus } from '../../bus';
import type { SautDuTour } from '../../saut';
import { clearApproachMoves, markActed, sealApproachMoves } from '../tourPilote';
import { openSkillTest } from '../../effets/testDuFlux';
import { combatConditionCtx } from '../flowEval';
import { faitsDuLieu } from '../../faitsDuLieu';
import { type MovementBlockReason, refusDuPrudent, resolveMovement, retenuParLaPeur, sautVersLaCase, startAuContact } from '../deplacement';
import type { RaisonDuRefus } from '../../../engine/raisonsDuRefus';
import { nomDe } from '../../../engine/nom';
import {
  cibleImposee,
  refusActionDepensee,
  refusDAttaquer,
  refusDeCourse,
  refusDuMouvementImpose,
  refusHorsDEtatDAgir,
  refusHorsDeLaCibleImposee,
} from '../../refusDuTour';
import { voileDuLieu } from '../../meteoDuLieu';
import { courseArmee, intentionDuClic, intentionDuProprietaire, sautArme } from '../../localIntent';
import { activeCombatant } from '../arme';
import { placeAPrendre, prendreStation, stationsAPrendre } from '../../stationABord';
import { barreDuGeste, franchirLEchange, sauterEnMarche } from './porte';
import { accorderLOrdreDesAppareils } from '../tour';
import { type CombatEvent, entiteDAction, ev, evDAction, evDuGeste, evLines, prolonger } from '../../combatLog';
import { servirLaPiece } from '../pieces';
import { risquerLaMontee } from '../../critiqueDeNavire';
import { adversairesEngages } from '../surnombre';
import { startDisengage } from '../../rompreLeContact';
import { refuserGeste, refuserGesteDuSiege } from '../../refusVisible';
import type { Jeu } from '../../etat';
import { inBattleId } from '../../monde/combatants';
import { refusDEmpoignade, refusAuContact } from '../../effetsDeManoeuvre';
import { agressionDe, franchirLaPorte } from '../../infraction';
import { startGrapple } from '../incantation';
import { type BattleClickOpts, type OptionsDuClic, currentTargetingMode } from '../../targetingModes';
import { ciblageALaCarte, incantationEnCours } from '../../etapeDIncantation';
import { controlsCombatant } from '../../netOwnership';
import { type Applique, entreeDeFait } from '../../../engine/faits';
import { campOf } from '../../../engine/relations';
import { isActionLocked, sortirDeLaRencontre } from '../../../engine/conditions';
import { isConditionLocked, isOutOfAction, retirerLEtat } from '../../../engine/poseDesEtats';
import { lacherLeBouclierDuBinome } from '../../objetsAuSol';
import { etapeDeCourse } from '../etapes';
import { ouvrirLEtape } from '../../rollSeam';
import { t } from '../../../i18n';
import { passageARamper, seMettreATerreAuPassage } from '../../monde/passages';
import { refusDeQuitterLeCombat } from '../sortieDuCombat';
import { checkBattleOver } from '../finDeCombat';
import { advanceTurn } from '../passageDuTour';
import { COND } from '../../../engine/etatsNommes';
import { placeCombatant } from '../../monde/spawn';
import { changerDeVol, refusDeChangerDeVol } from '../vol';
import { tilesBetween } from '../../monde/path';
import type { IdDeCombattant, IdDeStation } from '../../designations';
import type { GestesDe } from '../../classesDesActions';

/** Un segment du Mouvement de l'actif `c`, de `cout` cases (`menerLeCouple`). Mouvement décomposable : le joueur peut
 *  re-cliquer une case OU enchaîner une Action. Le PREMIER segment du Tour capture l'état positionnel d'avant, que
 *  `annulerLeDeplacement` restaure tant qu'aucune Action n'a été prise, sauf quand un effet de ce déplacement a joué. */
function jouerLeSegment(get: Get, set: Set, c: Combatant, chemin: Pt[], traversees: Pt[], cout: number): void {
  const battle = garanti(get().battle, c.id, 'combat du déplacement');
  const moveSnapshot = segmentJoue(battle) ? battle.moveSnapshot ?? null : captureMoveSnapshot(battle, get().facing);
  const fuit = fuitSonAdversaire(battle, c, chemin[chemin.length - 1], echelleDe(get().scene));
  const definitif = menerLeCouple(get, set, c, chemin, traversees);
  const apres = garanti(get().battle, c.id, 'combat du déplacement');
  set({ battle: { ...apres, ...depenserLeMouvement(apres, c, cout, get().catalogue, fuit), trajetDuTour: [...(apres.trajetDuTour ?? []), ...traversees], moveSnapshot: definitif ? null : moveSnapshot, action: null, reachable: new Map(), preview: null } });
  bus.emit(EVT.SCENE_DIRTY);
}

/** Joue le saut `saut` de l'actif `c` : sans Test, un segment de son Mouvement ; sinon il prend l'Action, sauf gratuit
 *  (`SautDuTour.prendLAction`), et le Test (`testDuCavalier`) dont l'échec le fait tomber ferme l'annulation du
 *  déplacement. LDB 15 l.76 ; LDB 14 l.177 ; CRB 032 l.21, l.39 ; CRB 034 l.17 ; CRB 036 l.239 */
function jouerLeSaut(get: Get, set: Set, c: Combatant, { arrivee, cases, plan, prendLAction }: SautDuTour): void {
  const depart = { ...garanti(c.pos, c.id, 'case du sauteur') };
  const chemin = [depart, { ...arrivee }];
  const survolees = [depart, ...tilesBetween(depart, arrivee), { ...arrivee }];
  if (plan.kind === 'free') return jouerLeSegment(get, set, c, chemin, survolees, cases);
  const fuit = fuitSonAdversaire(garanti(get().battle, c.id, 'combat du saut'), c, arrivee, echelleDe(get().scene));
  menerLeCouple(get, set, c, chemin, survolees);
  if (!prendLAction) sealApproachMoves(get, set, c);
  const b = prendLAction ? markActed(get, set) : garanti(get().battle, c.id, 'combat du saut');
  set({ battle: { ...b, ...depenserLeMouvement(b, c, cases, get().catalogue, fuit), trajetDuTour: [...(b.trajetDuTour ?? []), ...survolees], moveSnapshot: null, action: null, reachable: new Map(), preview: null } });
  bus.emit(EVT.SCENE_DIRTY);
  const { test, reussite, echec } = plan.flow;
  openSkillTest(get, set, testDuCavalier(b, c, test, get().catalogue), combatConditionCtx(c, {}, faitsDuLieu(get)), reussite, echec, { actorId: c.id });
}

/** Ce qu'un clic-sol REFUSÉ dit au joueur, par raison du résolveur (`resolveMovement`). Les raisons
 *  ABSENTES sont des verrous structurels (pas de combat/scène, ciblage armé, tour d'un autre joueur,
 *  Engagement — routé vers le Désengagement avant d'arriver ici) : elles ne répondent à aucun geste, et
 *  ne disent donc rien. */
const REFUS_DEPLACEMENT: Partial<Record<MovementBlockReason, (get: Get, active: Combatant) => RaisonDuRefus>> = {
  horsDePortee: () => ({ motif: 'caseHorsDAtteinte' }),
  montureEnFuite: (_get, active) => ({ motif: 'montureEmportee', qui: nomDe(active) }),
  mouvementEpuise: (get, active) => refusDuMouvementImpose(garanti(get().battle, active.id, 'combat du déplacement'), active, get().catalogue) ?? raisonDuMouvementRefuse(active, 'mouvementEpuise'),
  mouvementEntrelace: (_get, active) => raisonDuMouvementRefuse(active, 'mouvementEntrelace'),
  piedATerreRequis: (_get, active) => raisonDuMouvementRefuse(active, 'piedATerreRequis'),
  surLaParoi: (_get, active) => raisonDuMouvementRefuse(active, 'surLaParoi'),
  sansChemin: () => ({ motif: 'caseSansChemin' }),
  courseNonArmee: () => ({ motif: 'courseNonArmee' }),
  cibleImposee: (get, active) => refusHorsDeLaCibleImposee(active, garanti(cibleImposee(get(), () => voileDuLieu(get(), active), active, get().catalogue), active.id, 'cible imposée'), 'frenesieDoitCharger', get().catalogue),
};
/** Dissout l'INTENTION LOCALE armée et dit s'il y en avait une (spec zone 4) : le clic du champ qui
 *  la consomme reste, lui, le geste par défaut. */
function dissoudreLIntention(get: Get, set: Set): boolean {
  if (!intentionDuProprietaire(get)) return false;
  set({ localIntent: null });
  return true;
}

/** Qui vise sur la carte : le lanceur dont l'incantation y a rendu la main (`ciblageALaCarte`), même au tour d'un autre, sinon l'actif. VDM 96 l.108 */
function viseurDeLaCarte(s: Jeu, battle: BattleState): Combatant | undefined {
  const pc = incantationEnCours(s);
  return pc && ciblageALaCarte(pc) ? inBattleId(battle, pc.casterId) : activeCombatant(battle);
}

/** Les verbes de la barre que `gestesDuChamp` joue. */
export interface VerbesDeLaBarreDuChamp {
  /** Désengagement (LDB 15 l.43-68) : menu Sacrifier l'Avantage / Esquiver / Fuir / Renoncer. */
  rompreLEngagement: () => void;
  /** L'actif, libre de tout Engagement, sort de la rencontre par une issue du plateau (`refusDeQuitterLeCombat`), sa
   *  monture ou son cavalier avec lui. MyEdO/game#7448 */
  quitterLeCombat: () => void;
  /** Se relever d'À Terre (LDB 16 l.37) : consomme le Mouvement (pas l'Action) ; impossible à 0 PB (LDB 18 l.15). */
  seRelever: () => void;
  /** L'actif se met À Terre au bord du passage où il ne tient pas debout. LSS 38 l.15, l.25 */
  seMettreATerre: () => void;
  /** Finir son Mouvement en l'air, ou se poser. LDB 85 l.433 ; CRB 115 l.108 */
  basculerLeVol: () => void;
  /** L'actif, à bord ou au contact du véhicule `vehiculeId`, y prend la station `station` (`stationsAPrendre`) ;
   *  en changer est le même geste. Refusée quand elle est pleine (`vehicles.json › stations[].count`). Même coût que
   *  `monterEnSelle` : le Mouvement, sans jet ni Action. */
  prendreLaStation: (vehiculeId: IdDeCombattant, station: IdDeStation) => void;
  /** Annule TOUT le déplacement décomposé du Tour (R6) tant qu'aucune Action n'a été prise :
   *  restaure positions/orientation depuis `battle.moveSnapshot`. No-op après l'Action. */
  annulerLeDeplacement: () => void;
}

/** Les actions que `gestesDuChamp` joue. */
export interface GestesDuChamp {
  /** Retire l'aperçu armé par un premier clic (`battle.preview`). */
  effacerLApercu: () => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  rompreLEngagement: { classe: 'invité', qui: 'main' },
  quitterLeCombat: { classe: 'invité', qui: 'main' },
  seRelever: { classe: 'invité', qui: 'main' },
  seMettreATerre: { classe: 'invité', qui: 'main' },
  basculerLeVol: { classe: 'invité', qui: 'main' },
  prendreLaStation: { classe: 'invité', qui: 'main' },
  annulerLeDeplacement: { classe: 'invité', qui: 'main' },
  effacerLApercu: { classe: 'invité', qui: 'main' },
} as const satisfies GestesDe<VerbesDeLaBarreDuChamp & GestesDuChamp>;

/** Les gestes de la carte : clic d'une case ou d'un combattant, déplacement, désengagement, posture au sol. */
export function gestesDuChamp(get: Get, set: Set) {
  return {
    prendreLaStation: (vehiculeId: string, station: string) => {
      const { battle, scene, catalogue } = get();
      if (!battle || battle.over || battle.movementUsed > 0) return;
      const active = activeCombatant(battle);
      const choisie = active && stationsAPrendre(battle, scene, active, catalogue).find((s) => s.vehicule.id === vehiculeId && s.station.id === station);
      if (!choisie) return;
      const place = placeAPrendre(get(), battle, scene, active, choisie, catalogue);
      if ('refus' in place) return;
      const admis = franchirLEchange(get, set, active, choisie.vehicule, place.avec, [], { verbe: 'prendreLaStation', args: [vehiculeId, station] });
      if (!admis) return;
      const aCote = place.saut && scene ? (place.saut.chute ? nearestFreeFoot(battle, scene, choisie.vehicule, active, catalogue) : { ...active.pos! }) : undefined;
      const faits = prendreStation(battle, scene, active, choisie, { idNeuf: get().forgerUnId, catalogue }, place.avec);
      accorderLOrdreDesAppareils(get, set);
      const prise = evDuGeste('deplacement', { id: active.id, nom: nomDe(active) },
        { verbe: 'joue', entite: { kind: 'station', id: choisie.station.id }, cible: { id: vehiculeId, nom: nomDe(choisie.vehicule) } });
      set({ battle: { ...battle, ...prendreToutLeMouvement(battle, active, echelleDe(scene), catalogue), action: null, reachable: new Map(), log: prolonger(get(), battle.log, [prise, ...evLines(faits, 'etat', active.id)]) } });
      bus.emit(EVT.SCENE_DIRTY);
      for (const { passe, servant, poste } of admis.pieces) servirLaPiece(get, set, passe, servant, poste);
      if (place.saut) sauterEnMarche(get, set, active, place.saut, aCote);
      risquerLaMontee(get, set, choisie.vehicule, active, station);
    },
    // ── Désengagement (héros Engagé qui veut quitter le combat, LDB 15 l.43-49) ──
    rompreLEngagement: () => {
      const battle = get().battle;
      if (!battle || battle.over) return; // option A (Sacrifier l'Avantage) reste possible même après avoir agi
      const active = activeCombatant(battle);
      if (!active || !adversairesEngages({ active, battle }, get().catalogue).length) return;
      startDisengage(get, set, active);
    },
    // Règle `combat-longueur-arme`. LDB 62 l.174
    ouvrirLAuContact: (targetId: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      // Le Test opposé coûte l'Action.
      const refus = refusActionDepensee(battle) ?? refusHorsDEtatDAgir(active, get().catalogue) ?? refusDAttaquer(active, 'all', get().catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const foe = inBattleId(battle, targetId);
      const refusDuFoe: RaisonDuRefus | null = foe ? refusAuContact(active, foe, get().catalogue) : { motif: 'sansCandidatDuContexte' };
      if (!foe || refusDuFoe) return void refuserGesteDuSiege(get, set, refusDuFoe ?? { motif: 'sansCandidatDuContexte' });
      const passe = franchirLaPorte(get, set, active, [agressionDe(foe)], { verbe: 'ouvrirLAuContact', args: [targetId] });
      if (passe) startAuContact(get, set, passe, active, foe);
    },
    // LDB 14 l.159 ; LDB 85 l.405
    ouvrirLEmpoignade: (targetId: string, membre?: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      const foe = inBattleId(battle, targetId);
      if (!foe) return void refuserGesteDuSiege(get, set, { motif: 'sansCandidatDuContexte' });
      const refus = refusDEmpoignade(get().scene, battle, active, foe, membre, get().catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const passe = franchirLaPorte(get, set, active, [agressionDe(foe)], { verbe: 'ouvrirLEmpoignade', args: membre === undefined ? [targetId] : [targetId, membre] });
      if (passe) startGrapple(get, set, passe, active, foe, membre);
    },
    cliquerLaCaseDuCombat: (pt: Pt, opts?: OptionsDuClic) => {
      const { battle, scene } = get();
      if (!battle || !scene || battle.over) return;
      const active = viseurDeLaCarte(get(), battle);
      if (!active || !controlsCombatant(get(), active)) return;
      // INTENTION LOCALE armée (spec zone 4) : ce clic EST son commit — elle se dissout et vaut
      // confirmation (la case a été choisie sciemment). L'intention du clic (`intentionDuClic`) se lit AVANT que
      // `consumeIntent` ne l'efface.
      const intention = intentionDuClic(get, opts);
      if ('refus' in intention) return void refuserGesteDuSiege(get, set, intention.refus);
      const { intentionId } = intention;
      const courseDemandee = courseArmee(intentionId, get().catalogue);
      const armedTile = dissoudreLIntention(get, set);
      const clickOpts = armedTile ? { ...opts, confirm: true } : opts;
      // Le MODE de ciblage courant peut posséder un commit-CASE (téléportation, pose de zone de sort
      // après jet, pilonnage indirect de siège, ouverture d'un sort de ZdE) — source UNIQUE targetingModes.
      const mode = currentTargetingMode(get);
      if (mode.commitTile) { mode.commitTile(get, set, active, pt); return; }
      // Mode NEUTRE = clic-sol implicite. Les modes restants sans commit-CASE (soin/munition/dissipation/
      // Détermination) ne déplacent pas au clic-case → inertes ; seul le mode neutre (action null) marche.
      if (battle.action !== null) return;
      // Engagé : pas de déplacement libre (LDB 15 l.45) → le clic-sol route vers le Désengagement.
      if (adversairesEngages({ active, battle }, get().catalogue).length) {
        startDisengage(get, set, active);
        return;
      }
      if (sautArme(intentionId, get().catalogue)) {
        const verdict = sautVersLaCase(get, active, pt);
        if ('refus' in verdict) return void refuserGeste(get, set, verdict.refus);
        const prudence = refusDuPrudent(get, active, { saut: true });
        if (prudence) return void refuserGeste(get, set, prudence);
        if (retenuParLaPeur(get, set, active, verdict.saut.arrivee, { kind: 'tile', pt: { ...pt }, intentionId: intentionId ?? undefined })) return;
        return void jouerLeSaut(get, set, active, verdict.saut);
      }
      const dest = pt;
      const movement = resolveMovement(get, dest, { courseArmee: courseDemandee });
      if (movement.status === 'bloque') {
        // Le clic-sol REFUSÉ le DIT (modèle de gestes 2026-08-19 ; le survol, lui, ne peint plus rien sur
        // une case injouable — arbitrage 2026-08-24). Seules les raisons qui répondent à un GESTE du
        // joueur parlent : les verrous structurels (pas de combat, ciblage armé, tour d'autrui) ne sont
        // pas des refus, ils n'ont rien à dire. Table locale à UN consommateur (ce site est le clic-sol).
        const dit = REFUS_DEPLACEMENT[movement.reason];
        if (dit) refuserGeste(get, set, dit(get, active));
        get().effacerLApercu();
        return;
      }
      const prudence = refusDuPrudent(get, active, { chemin: movement.path });
      if (prudence) return void refuserGeste(get, set, prudence);
      // Peur (LDB 21 l.27) : `retenuParLaPeur`. L'intention rejoue le clic BRUT (`pt`) après le Test →
      // `cliquerLaCaseDuCombat` re-résout l'escalier ; le contrôle, lui, porte sur la destination réelle (`dest`).
      const fearGateBlocks = (): boolean =>
        retenuParLaPeur(get, set, active, dest, { kind: 'tile', pt: { ...pt }, intentionId: intentionId ?? undefined });
      const prev = battle.preview;
      if (movement.kind === 'course') {
        // Zone de Course : tap 1 = aperçu « Courir » ; tap 2 = le Test de Course (`ouvrirLaCourse`).
        if (!clickOpts?.confirm && !(prev?.kind === 'course' && prev.path === movement.path)) {
          set({ battle: { ...battle, preview: { kind: 'course', tile: { ...dest }, path: movement.path, cost: movement.cost } } });
          bus.emit(EVT.SCENE_DIRTY);
          return;
        }
        if (fearGateBlocks()) return;
        get().ouvrirLaCourse({ ...dest }, movement.path);
        return;
      }
      // Tap 1 : APERÇU (chemin + coût) — sauf confirmation directe ou re-tap de la même case.
      if (!clickOpts?.confirm && !(prev?.kind === 'deplacement' && prev.path === movement.path)) {
        set({ battle: { ...battle, preview: { kind: 'deplacement', tile: { ...dest }, path: movement.path, cost: movement.cost } } });
        bus.emit(EVT.SCENE_DIRTY);
        return;
      }
      // Tap 2 : COMMIT.
      if (fearGateBlocks()) return;
      jouerLeSegment(get, set, active, movement.path, movement.path, movement.cost);
    },
    annulerLeDeplacement: () => {
      const { battle } = get();
      if (!battle || battle.over) return;
      const snap = battle.moveSnapshot;
      const active = activeCombatant(battle);
      // Aide PRÉ-Action uniquement : on n'annule que tant qu'aucune Action n'a été prise ce Tour (sinon
      // l'Action aurait été résolue depuis une position effacée). Rien à annuler sans segment.
      if (!snap || !active || battle.acted || !segmentJoue(battle)) return;
      const rendus: CombatEvent[] = snap.poussee
        ? [evDuGeste('deplacement', { id: active.id, nom: nomDe(active) }, { verbe: 'pousser', engin: snap.poussee, annule: true }, entiteDAction('poussee'))]
        : [];
      for (const c of battle.combatants) {
        const p = snap.pos[c.id];
        if (p) placeCombatant(c, get().scene, p, get().catalogue, battle); // restaure TOUS (un grand a pu en déplacer d'autres sous son empreinte)
        clearApproachMoves(c); // position d'avant restaurée : le déplacement n'a jamais eu lieu (LDB 21 l.27)
        // Défait le `loseNextMovement` posé par une poussée d'engin annulée (#199), et lève son fait.
        const pose = c.loseNextMovement;
        c.loseNextMovement = snap.loseNextMovement?.[c.id] ?? (pose?.ceRound ? { ...pose, ceRound: 'seule' } : undefined);
        if (c.id in snap.visee) c.aiming = snap.visee[c.id]; // CRB 036 l.175
        if (c.id in snap.allures) c.conduite = snap.allures[c.id];
        if (pose && !c.loseNextMovement) {
          rendus.push(ev('detail', entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'loseTurn', what: 'movement' }, valeur: -1 }, { entite: pose }), c.id));
        }
      }
      set({
        facing: { ...snap.facing },
        // `annulerLeDeplacement` est l'INVERSE de l'économie du tour : il la rend à son état d'avant le segment,
        // empreinte comprise (`endTurnGuard.ts`) — donc il désarme la fin de tour.
        battle: { ...battle, log: prolonger(get(), battle.log, rendus), movementUsed: 0, trajetDuTour: undefined, movedPreAction: snap.movedPreAction, reserveDeMouvement: snap.reserveDeMouvement, moveDeFuite: snap.moveDeFuite, moveSnapshot: null, action: null, reachable: new Map(), preview: null, endTurnArmed: undefined },
      });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // INTENTION LOCALE (spec zone 4) : la case d'action ARME le geste que le prochain clic du champ
    // commettra, et sa PORTÉE se peint aussitôt (`localIntent.ts` → `HighlightsView.intentReach`).
    // Purement locale : aucun intent réseau ne part d'ici (seul le COMMIT du geste en émet un).
    poserLIntention: (actionId: string | null) => {
      set({ localIntent: actionId ? { actionId } : null });
      bus.emit(EVT.SCENE_DIRTY);
    },
    cliquerLeCombattant: (id: string, opts?: BattleClickOpts) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      // Tir rapide ARMÉ (rang du tireur venu, LDB 11 l.97-103) : cliquer un adversaire — token de carte OU portrait
      // de frise, tous deux passent ICI — donne sa cible au tireur, qui n'est pas l'actif ; un refus laisse la visée armée.
      const aiming = get().preemptAiming;
      if (aiming) {
        get().declencherLeTirPreventif(aiming, id);
        return;
      }
      const active = viseurDeLaCarte(get(), battle);
      if (!active || !controlsCombatant(get(), active)) return;
      // INTENTION LOCALE armée (spec zone 4) : ce clic EST son commit — elle se dissout, et vaut
      // confirmation (la cible a déjà été choisie sciemment). L'intention du clic (`intentionDuClic`), seule à autoriser
      // l'approche vers la cible (spec § 2026-08-19), se lit avant que `consumeIntent` ne l'efface.
      const intention = intentionDuClic(get, opts);
      if ('refus' in intention) return void refuserGesteDuSiege(get, set, intention.refus);
      const armed = dissoudreLIntention(get, set);
      const clickOpts: BattleClickOpts = { ...opts, intentionId: intention.intentionId ?? undefined, ...(armed ? { confirm: true } : {}) };
      // Le MODE de ciblage courant possède le commit-COMBATTANT (attaque/cast/soin/bordée, ou flux
      // différés : Surincantation +Cible / Frappe Mortelle / 2ᵉ frappe, ou pose de zone sur la case
      // d'un combattant). Source UNIQUE : targetingModes (réticule au survol = ce même mode).
      currentTargetingMode(get).commitCombatant?.(get, set, active, id, clickOpts);
    },
    // LDB 15 l.41 ; ZI 44 l.53
    ouvrirLaCourse: (dest: Pt, chemin?: readonly Pt[]) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active } = barre;
      const refus = refusDeCourse(get().scene, barre.battle, active, get().catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      if (isActionLocked(active, get().catalogue)) lacherLeBouclierDuBinome(get, set, active);
      const voie = chemin ? { status: 'possible' as const, path: chemin } : resolveMovement(get, dest);
      if (voie.status === 'bloque') return;
      const step = etapeDeCourse(get, active, voie.path);
      set({ battle: { ...garanti(get().battle, active.id, 'combat de la Course'), action: null, preview: null } });
      if (step) ouvrirLEtape(get, set, step, t('fenetre.course'));
    },
    // ── Se relever d'À Terre — LDB 16 l.35 · LDB 18 l.15. Le Mouvement, pas l'Action. ──
    seRelever: () => {
      const battle = get().battle;
      if (!battle || battle.over || battle.movementUsed > 0) return;
      const active = activeCombatant(battle);
      // MÊME lecture que la case du registre (gate `remede-atteignable`) : hors d'état d'agir, aucun
      // geste ; État verrouillé, aucun retrait (LDB 18 l.15).
      if (!active || isOutOfAction(active, get().catalogue)) return;
      const inst = active.conditions.find((c) => c.id === COND.aTerre);
      if (!inst || isConditionLocked(inst, active, get().catalogue)) return;
      const [releve, ...suites] = retirerLEtat(active, COND.aTerre, 1, get().catalogue, { entite: { kind: 'action', id: 'relevement' } });
      set({ battle: { ...battle, ...prendreToutLeMouvement(battle, active, echelleDe(get().scene), get().catalogue), action: null, log: prolonger(get(), battle.log, [evDAction('deplacement', 'relevement', releve, active.id), ...evLines(suites, 'etat', active.id)]) } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // Se mettre À Terre au bord d'un passage où l'on ne tient pas debout, sans coût. LSS 38 l.15, l.25
    seMettreATerre: () => {
      const { battle, scene, catalogue } = get();
      if (!battle || battle.over || !scene) return;
      const active = activeCombatant(battle);
      const regle = active && passageARamper(scene, active, catalogue);
      if (!regle) return;
      const [tombe, ...suites] = seMettreATerreAuPassage(active, regle, catalogue);
      set({ battle: { ...battle, reachable: new Map(), log: prolonger(get(), battle.log, [evDAction('deplacement', 'mise-a-terre', tombe, active.id), ...evLines(suites, 'deplacement', active.id)]) } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // LDB 85 l.433-435 ; CRB 115 l.108
    basculerLeVol: () => {
      const { battle, scene, catalogue } = get();
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const enVol = !enLAir(battle, active), refus = refusDeChangerDeVol(battle, active, enVol, catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const tour = changerDeVol(scene, battle, active, enVol, catalogue);
      set({ battle: { ...battle, ...tour, log: prolonger(get(), battle.log, [evDuGeste('deplacement', { id: active.id, nom: nomDe(active) }, { verbe: 'voler', suite: enVol ? 'enLAir' : 'pose' }, entiteDAction(enVol ? 'rester-en-vol' : 'fin-de-vol'))]) } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    /** Retire l'aperçu armé par un premier clic (`battle.preview`), celui que le second clic commettrait. */
    effacerLApercu: () => {
      const b = get().battle;
      if (!b?.preview) return;
      set({ battle: { ...b, preview: null } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // LDB 13 l.19 ; CRB 033 l.19 ; MyEdO/game#7448
    quitterLeCombat: () => {
      const { battle: ouvert, scene, catalogue } = get();
      const active = ouvert && !ouvert.over ? activeCombatant(ouvert) : undefined;
      if (!ouvert || !active || refusDeQuitterLeCombat({ scene, battle: ouvert, active }, catalogue)) return;
      if (isActionLocked(active, catalogue)) lacherLeBouclierDuBinome(get, set, active); // fuite forcée : ZI 44 l.53
      const battle = get().battle!;
      const sortants = [active.id, active.mountId, active.riderId].flatMap((id) => (id ? inBattleId(battle, id) ?? [] : []));
      const a: Applique = [];
      for (const c of sortants) sortirDeLaRencontre(c, 'fuite', null, a, catalogue);
      const [sortie, ...suites] = a;
      set({ battle: { ...battle, action: null, preview: null, log: prolonger(get(), battle.log, [evDAction('fuite', 'sortie-du-combat', sortie, active.id), ...evLines(suites, 'fuite', active.id)]) } });
      bus.emit(EVT.SCENE_DIRTY);
      if (!checkBattleOver(get, set)) advanceTurn(get, set);
    },
  } satisfies FabriqueDuNoyau;
}
