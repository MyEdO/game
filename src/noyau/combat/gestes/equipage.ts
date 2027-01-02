/** Les gestes de l'équipage. */
import type { Get, Set } from '../../flowTypes';
import type { FabriqueDuNoyau } from '../../machinerieDuNoyau';
import { barreDuGeste, franchirLEchange, lierAuChef, refuseParSonEntree, sauterEnMarche } from './porte';
import { ceuxQuiEntendent } from '../voixDansLeBruit';
import { refuserGesteDuSiege } from '../../refusVisible';
import { garanti } from '../../../lib/garanti';
import { actionDuVerbe, entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { etapeDExtinction } from '../../incendieDeCoque';
import { contexteDeBord, leaveChef, pieceADesamorcer, servablePostes, shipOfCrew } from '../../monde/shipPostes';
import { entiteDAction, evDuGeste, evLines, prolonger } from '../../combatLog';
import { ouvrirLEtape } from '../../rollSeam';
import { t } from '../../../i18n';
import { activeCombatant } from '../arme';
import { estNavire } from '../../../engine/coque';
import { estUnAeronef } from '../../../engine/airNavigation';
import { entreeDeManoeuvre } from '../../shipManeuver';
import { canTakeAction } from '../../../engine/porteeDUnTest';
import { isOutOfAction } from '../../../engine/poseDesEtats';
import { estAmarree } from '../../grappins';
import { nomDe } from '../../../engine/nom';
import { ouvrirLaManoeuvre } from '../manoeuvreDuNavire';
import { ouvrirLaBordee } from '../bordee';
import { inBattleId } from '../../monde/combatants';
import { ouvrirLaChanson } from '../chansonDeMarin';
import { placeAPrendre, prendreStation } from '../../stationABord';
import { nearestFreeFoot, prendreToutLeMouvement } from '../../mount';
import { echelleDe } from '../../../geometry/grid';
import { servirLaPiece } from '../pieces';
import { recomputeLoadout } from '../../../engine/items/armesDuPorteur';
import { objetTenu } from '../../../engine/items/gabarit';
import { EVT, bus } from '../../bus';
import { preparerPoussee } from '../../pousseeDeCombat';
import { hasCommandTeam } from '../../../engine/combatFeatures/dispatch';
import { teamCommandTargets } from '../../monde/commandTeam';
import type { Flow } from '../../../data/schemas/defs-scenes/effets';
import { markActed } from '../tourPilote';
import { ouvrirLeTestDuFlow } from '../../effets/branches';
import { combatStakeRef } from '../../../data/schemas/catalogue/enjeuDeCascade';
import { combatConditionCtx } from '../flowEval';
import { faitsDuLieu } from '../../faitsDuLieu';
import { EMPTY_FLOW, testFlow } from '../../../engine/flowCore';
import { ouvrirLeDesamorcage } from '../../pieceCoincee';
import type { IdDeCombattant, IdDePoste } from '../../designations';
import type { GestesDe } from '../../classesDesActions';

/** Les verbes de la barre que `gestesDEquipage` joue. */
export interface VerbesDeLaBarreDEquipage {
  /** « Servir cette pièce » (MDG 54-58) : le héros actif sert le poste servable `posteUid` (chef s'il est libre, renfort
   *  sinon) ; omis, le 1ᵉʳ servable. Action gratuite (LDB 13 l.106, #3595). KIND-AGNOSTIQUE. */
  servirLePoste: (posteUid?: IdDePoste) => void;
  /** « Quitter la pièce » (release) : libère le poste servi pour un autre — coûte l'Action. */
  quitterLePoste: () => void;
  /** « Pousser » un engin de siège CREWÉ à roues (ADE II 29 l.149, #156) : ouvre le mode de
   *  ciblage-CASE 'poussee' (le clic-sol suivant commet la translation de formation, `targetingModes.ts`).
   *  Chef d'un poste d'engin MOBILE, Action dispo, Équipe ≥ moitié requise (sinon no-op, comme un tir
   *  sous-effectif refusé). Mouvement SIMPLE, aucun jet ; plafonné à `rule('engin-de-siege-vitesse-de-poussee')`. */
  pousserLEngin: () => void;
  /** « Diriger l'équipe » (Commandant d'équipe, AA) : Test de Commandement (+0) pour aider une équipe d'Arme
   *  d'équipe à portée de voix — sur réussite, elle tire au score de Projectiles du commandant. Coûte l'Action. */
  aiderLEquipe: () => void;
  /** Manœuvre navale (MDG 59-70) : ouvre la modale du Test de Navigation pour le navire que sert `crewId`. */
  manoeuvrerLeNavire: (crewId: IdDeCombattant) => void;
  /** L'actif choisit un foyer de la coque qui le porte et de quoi l'éteindre, puis joue son Test (`etapeDExtinction`). EER 014 l.79, l.105 */
  eteindreLaCoque: () => void;
  /** Un servant du Tour (`pieceADesamorcer`) tente de désamorcer le coup coincé dans la pièce `posteUid`, à défaut la première : son Test, puis
   *  éjecter le coup ou arrêter sa minuterie. DPG 30 l.167 */
  desarmerLaPiece: (posteUid?: IdDePoste) => void;
  /** Chanson de marin (Talent, MDG 39 l.32-40) : ouvre la modale du chanteur (choix de chanson + Test de Chant). */
  chanterLaChanson: (shipId: IdDeCombattant) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  servirLePoste: { classe: 'invité', qui: 'main' },
  quitterLePoste: { classe: 'invité', qui: 'main' },
  pousserLEngin: { classe: 'invité', qui: 'main' },
  aiderLEquipe: { classe: 'invité', qui: 'main' },
  manoeuvrerLeNavire: { classe: 'invité', qui: 'main' },
  eteindreLaCoque: { classe: 'invité', qui: 'main' },
  desarmerLaPiece: { classe: 'invité', qui: 'main' },
  chanterLaChanson: { classe: 'invité', qui: 'main' },
} as const satisfies GestesDe<VerbesDeLaBarreDEquipage>;

/** Les gestes de l'équipage : le navire, ses postes et ses pièces. */
export function gestesDEquipage(get: Get, set: Set) {
  return {
    // EER 014 l.79, l.105
    eteindreLaCoque: () => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      const { catalogue } = get();
      const action = garanti(actionDuVerbe(catalogue, 'eteindreLaCoque'), 'eteindreLaCoque', 'action d’extinction');
      if (refuseParSonEntree(get, set, action, active, battle)) return;
      const step = etapeDExtinction(get, active, garanti(shipOfCrew(battle.combatants, active.id), active.id, 'coque à éteindre'), entiteDAction(action));
      if (step) ouvrirLEtape(get, set, step, t('step.feuABord'));
    },
    // MDG 61 l.13-39 ; MDG 72 l.9 ; DPG 29 l.52
    manoeuvrerLeNavire: (id: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const { catalogue } = get();
      const active = activeCombatant(battle);
      if (!active || active.id !== id) return;
      const ship = [active, shipOfCrew(battle.combatants, id)].find((c) => c && estNavire(c, catalogue));
      if (!ship) return;
      const aeronef = estUnAeronef(ship.creatureId, catalogue);
      if (aeronef ? refuseParSonEntree(get, set, entreeDeManoeuvre(ship, catalogue), active, battle) : battle.acted || !canTakeAction(active, catalogue)) return;
      if (estAmarree(battle, ship.id, catalogue)) return void refuserGesteDuSiege(get, set, { motif: 'navireAmarre', navire: nomDe(ship) }); // MSRC 43 l.70
      ouvrirLaManoeuvre(get, set, ship, active);
    },
    // MDG 73 l.73
    ouvrirLaBordee: (shipId: string, targetId: string) => void ouvrirLaBordee(get, set, shipId, targetId),
    // MDG 39 l.32-40
    chanterLaChanson: (shipId: string) => {
      const { battle } = get();
      const ship = battle?.over ? undefined : inBattleId(battle, shipId);
      if (ship) ouvrirLaChanson(get, set, ship);
    },
    // « Servir cette pièce » (MDG 54-70) : le héros ACTIF REJOINT un poste de siège adjacent — CHEF s'il est
    // non servi (arme octroyée, taguée mountSide ; tire au tour suivant via l'option 'poste'), sinon SUPPORT (Arme
    // d'équipe : occupe la pièce, compte dans l'Indice contre le sous-effectif, mais ne tire pas). MÊME mutation
    // KIND-AGNOSTIQUE (`serveAtPoste`) que l'IA et l'author-time ; `recomputeLoadout` canonicalise l'arme du chef.
    // GRATUIT (LDB 13 l.106), sauf la pièce qui nomme sa station : sa place et le Mouvement (EW 16 l.31). IA : `manPoste`.
    servirLePoste: (posteUid?: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active || isOutOfAction(active, get().catalogue)) return;
      const { catalogue, scene } = get();
      const servable = servablePostes(scene, active, battle.combatants, catalogue);
      // Pièce DÉSIGNÉE (clic sur la pièce) → ce poste ; sinon (bouton hotbar) → le 1er servable.
      const chosen = posteUid === undefined ? servable[0] : servable.find((sp) => sp.poste.item.uid === posteUid);
      if (!chosen) return;
      const { hull: vehicule, poste } = chosen;
      const station = entreeDe('stations', poste.station?.id, catalogue);
      const place = station && placeAPrendre(get(), battle, scene, active, { vehicule, station }, catalogue, poste);
      if (place && 'refus' in place) return;
      const admis = franchirLEchange(get, set, active, vehicule, place?.avec, [poste], { verbe: 'servirLePoste', args: [poste.item.uid] });
      if (!admis) return;
      const aCote = place?.saut && scene ? nearestFreeFoot(battle, scene, vehicule, active, catalogue) : undefined;
      const faits = station && place ? prendreStation(battle, scene, active, { vehicule, station }, { idNeuf: get().forgerUnId, catalogue }, place.avec) : [];
      set({ battle: { ...battle, ...(station ? { ...prendreToutLeMouvement(battle, active, echelleDe(scene), catalogue), reachable: new Map() } : {}), action: null, log: prolonger(get(), battle.log, evLines(faits, 'etat', active.id)) } });
      for (const { passe, servant, poste: piece } of admis.pieces) {
        servirLaPiece(get, set, passe, servant, piece);
        recomputeLoadout(servant, catalogue);
      }
      if (place?.saut) sauterEnMarche(get, set, active, place.saut, aCote);
    },
    // « Quitter la pièce » (release) : le héros actif lâche le poste qu'il sert → il redevient servable par un autre.
    // `leaveChef` retire le lien + l'équipage + l'arme ; `recomputeLoadout` re-dérive sans la pièce. GRATUIT
    // (LDB 13 l.106), sauf la pièce qui nomme sa station, qu'il garde : le Mouvement (EW 16 l.31). Symétrique de `servirLePoste`.
    quitterLePoste: () => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const poste = active.mannedPoste;
      if (!poste) return;
      const { catalogue, scene } = get();
      const perdu = leaveChef(active, poste, battle.combatants, catalogue);
      recomputeLoadout(active, catalogue);
      set({ battle: { ...battle, ...(poste.station ? { ...prendreToutLeMouvement(battle, active, echelleDe(scene), catalogue), reachable: new Map() } : {}), action: null, log: prolonger(get(), battle.log, [evDuGeste('detail', { id: active.id, nom: nomDe(active) }, { verbe: 'quitterLaPiece', piece: objetTenu(poste.item) }, { kind: 'action', id: poste.station ? 'abandon-poste-a-bord' : 'abandon-poste' }), ...evLines(perdu, 'detail', active.id)]) } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // ADE II 29 l.124, l.149 ; LDB 13 l.79, l.106.
    pousserLEngin: () => {
      const { battle, scene } = get();
      if (!battle || battle.over || !scene) return;
      if (battle.action === 'poussee') return void get().desarmerLeMode();
      const active = activeCombatant(battle);
      const poussee = active && preparerPoussee(battle, scene, active, get().catalogue);
      if (!poussee) return;
      set({ battle: { ...battle, action: 'poussee', reachable: poussee.reachable, preview: null } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // « Diriger l'équipe » (Commandant d'équipe, AA 86 l.29-35) : le Personnage doté du Talent aide une équipe
    // servant une Arme d'équipe à portée de voix — Test de Commandement RÉUTILISÉ (ouvrirLeTestDuFlow,
    // LANCEUR restreint à l'acteur actif ; Soutien laissé au régime général du § Soutien,
    // LDB 12 l.187-198). Sur réussite, chaque chef dirigé qui l'entend (`ceuxQuiEntendent`, VDM 43 l.23) est lié au commandant (op
    // `teamCommander`) → son équipe tire ensuite au score de Projectiles du commandant (substitution `attackEnv`).
    aiderLEquipe: () => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || isOutOfAction(active, get().catalogue) || !canTakeAction(active, get().catalogue) || !hasCommandTeam(active, get().catalogue)) return;
      const chiefs = teamCommandTargets(get().scene, active, battle.combatants, get().catalogue);
      if (!chiefs.length) return;
      const onSuccess: Flow = { kind: 'sequence', etapes: ceuxQuiEntendent(get, active, chiefs).map((c) => lierAuChef(c, active)) };
      const b = markActed(get, set);
      set({ battle: { ...b, action: null, log: prolonger(get(), b.log, [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'direction-equipe' } })]) } }); // le Test EST l'Action (réussite ou non)
      ouvrirLeTestDuFlow(get, set,
        testFlow({ skill: { id: 'commandement' }, autrePartie: chiefs[0].id, ...contexteDeBord(battle.combatants, active.id, chiefs[0].id, 'equipage'), difficulty: 'intermediaire', label: t('cs.teamCommandTest'), stake: combatStakeRef('equipe-direction', undefined, get().catalogue) }, onSuccess, EMPTY_FLOW),
        combatConditionCtx(active, {}, faitsDuLieu(get)), { actorId: active.id }, undefined, undefined);
      bus.emit(EVT.SCENE_DIRTY);
    },
    // DPG 30 l.167
    desarmerLaPiece: (posteUid?: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre, { catalogue } = get();
      if (refuseParSonEntree(get, set, garanti(actionDuVerbe(catalogue, 'desarmerLaPiece'), 'desarmerLaPiece', 'action de désamorçage'), active, battle)) return;
      const piece = pieceADesamorcer(active, battle, posteUid, catalogue);
      if (piece) ouvrirLeDesamorcage(get, set, piece.servant, piece.poste);
    },
  } satisfies FabriqueDuNoyau;
}
