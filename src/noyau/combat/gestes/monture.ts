/** Les gestes de la monture et de l'appareil. */
import { altitudeDuDecollage } from '../../airVoyageFlow';
import { appareilAuxCommandes, atteindreLAltitude, changerDAltitude, prendreLeMouvementDuPilote } from '../../altitudeDuVol';
import { altitudeDuMouvement } from '../../shipManeuver';
import type { Get, Set } from '../../flowTypes';
import type { FabriqueDuNoyau } from '../../machinerieDuNoyau';
import type { Combatant } from '../../../engine/types';
import { activeCombatant } from '../arme';
import { barreDuGeste, refuseParSonEntree, sauterEnMarche } from './porte';
import { garanti } from '../../../lib/garanti';
import { refuserGesteDuSiege } from '../../refusVisible';
import { porteParLaScene } from '../../monde/footprint';
import { planifierTranslationFormation, vehiculeDeBord } from '../../monde/shipPostes';
import { nomDe } from '../../../engine/nom';
import { echelleDe } from '../../../geometry/grid';
import { type CombatEvent, entiteDAction, evDAction, evDuGeste, evLines, journaliser, prolonger } from '../../combatLog';
import { actionDuVerbe, entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { payerLesActions } from '../etapes';
import { coqueQuiPlonge, ordonnerLaProfondeur } from '../../plongee';
import {
  DIRIGER,
  chevaucher,
  ciblesDirigees,
  dirigeLibrement,
  dismount,
  montureNonDressee,
  mountOf,
  mountablesNear,
  prendreLActionDeLaMonture,
  prendreToutLeMouvement,
  sautVers,
} from '../../mount';
import type { TestDe } from '../../../engine/ruleRefs';
import type { Applique } from '../../../engine/faits';
import { accorderLOrdreDesAppareils, rentrerDansLOrdre } from '../tour';
import { descendreDuBord, sautEnMarche } from '../../stationABord';
import { EVT, bus } from '../../bus';
import { monterSur, sauterEnSelle } from '../desarconnement';
import { drainPendingLog } from '../../effets/journal';
import { seDeplace } from '../../../engine/coque';
import { markActed } from '../tourPilote';
import { openSkillTest } from '../../effets/testDuFlux';
import { testDeRegle } from '../../../engine/reglesChiffrees';
import { derivedStake } from '../../../data/schemas/catalogue/enjeuDeCascade';
import { combatConditionCtx } from '../flowEval';
import { faitsDuLieu } from '../../faitsDuLieu';
import { EMPTY_FLOW, flowFromEffects, testFlow } from '../../../engine/flowCore';
import { inBattleId } from '../../monde/combatants';
import { agressionDe, franchirLaPorte } from '../../infraction';
import type { Effect } from '../../../data/schemas/defs-scenes/effets';
import { runCombatFlow } from '../triggeredTest';
import { refLabel } from '../../../data/schemas/catalogue/libelles';
import type { IdDeCombattant, IdDeCondition } from '../../designations';
import type { GestesDe } from '../../classesDesActions';

/** Où chaque geste d'altitude mène l'appareil, en pieds, 0 au sol. EER 014 l.11 ; DPG 28 l.19 ; DPG 29 l.21 */
const ALTITUDES_DES_GESTES = {
  decollage: (get, coque) => altitudeDuDecollage(coque, get().catalogue),
  atterrissage: () => 0,
  'prendre-de-l-altitude': (get, coque) => altitudeDuMouvement(get, coque, 'haut'),
  'perdre-de-l-altitude': (get, coque) => altitudeDuMouvement(get, coque, 'bas'),
} satisfies Record<string, (get: Get, coque: Combatant) => number>;

/** Le pilote actif mène son appareil à l'altitude de son `geste`, de son Mouvement ; ce qu'il porte arrive avec lui, sur des
 *  cases libres à cette altitude. Quitter le sol ou s'y poser demande un Test. DPG 28 l.19 ; DPG 29 l.21, l.58 */
function piloterLAppareil(get: Get, set: Set, geste: keyof typeof ALTITUDES_DES_GESTES): void {
  const { battle, scene, catalogue: cat } = get();
  const active = battle && !battle.over ? activeCombatant(battle) : undefined;
  if (!battle || !active || refuseParSonEntree(get, set, geste, active, battle)) return;
  const { coque, pilotes } = garanti(appareilAuxCommandes(battle, active, cat), active.id, 'aéronef aux commandes');
  const pieds = ALTITUDES_DES_GESTES[geste](get, coque);
  if (geste === 'decollage' && !pieds) return void refuserGesteDuSiege(get, set, { motif: 'plafondNul' });
  const aBord = new Set([coque.id, ...(coque.crewIds ?? [])]);
  const arrives = battle.combatants.map((c) => (aBord.has(c.id) ? { ...c, altitude: pieds || undefined } : c));
  if (!(pieds && porteParLaScene(coque, cat)) && !planifierTranslationFormation(arrives, scene, aBord, cat)((p) => p)) return void refuserGesteDuSiege(get, set, { motif: 'pose', pose: 'occupee', navire: nomDe(coque) });
  set({ battle: { ...battle, ...prendreLeMouvementDuPilote(battle, active, echelleDe(scene), cat) } });
  if (geste === 'decollage' || geste === 'atterrissage') return changerDAltitude(get, set, coque, pilotes, pieds);
  journaliser(get, set, atteindreLAltitude(get, set, coque.id, pieds), 'deplacement', { actorId: coque.id, extra: [evDuGeste('deplacement', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: geste } })] });
}

/** L'actif prend son Action pour ordonner à la coque qu'il mène de plonger ou de remonter. DPG 30 l.107-115 */
function ordonnerParLaBarre(get: Get, set: Set, sens: 'plonger' | 'remonter'): void {
  const barre = barreDuGeste(get());
  if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
  const { active, battle } = barre;
  const { catalogue } = get();
  const action = garanti(actionDuVerbe(catalogue, sens), sens, 'action de plongée');
  if (refuseParSonEntree(get, set, action, active, battle)) return;
  const paye = payerLesActions(get, set, [active.id], entiteDAction(action));
  journaliser(get, set, paye, 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: action } })] });
  ordonnerLaProfondeur(get, set, garanti(coqueQuiPlonge(battle, active, catalogue), active.id, 'coque qui plonge'), sens);
}

/** L'actif `active` donne tout son Mouvement du Tour pour une monture, dit par `entrees`. LDB 14 l.180 ; EDOC 047 l.19 */
function prendreLaMonture(get: Get, set: Set, active: Combatant, entrees: CombatEvent[]): void {
  const battle = garanti(get().battle, active.id, 'combat de la mise en selle');
  set({ battle: { ...battle, ...prendreToutLeMouvement(battle, active, echelleDe(get().scene), get().catalogue), moveSnapshot: null, action: null, reachable: new Map(), log: prolonger(get(), battle.log, entrees) } });
}

/** L'actif `active` quitte son bord ou sa selle, puis saute sur `monture` en marche (`sauterEnSelle`), pour son Mouvement.
 *  EDOC 047 l.19-21 */
function sauterSurLaMonture(get: Get, set: Set, active: Combatant, monture: Combatant, cle: TestDe<'sauter-en-marche'>): void {
  const battle = garanti(get().battle, active.id, 'combat du saut en selle'), scene = garanti(get().scene, active.id, 'scène du saut en selle'), { catalogue, forgerUnId } = get();
  const quittee = mountOf(battle, active), faits: Applique = [];
  if (quittee) {
    dismount(battle, scene, active, faits, catalogue);
    rentrerDansLOrdre(battle, quittee.id, get().catalogue);
  } else if (vehiculeDeBord(battle.combatants, active, catalogue)) {
    const bord = descendreDuBord(battle, scene, active, { idNeuf: forgerUnId, catalogue });
    if (!bord) return void refuserGesteDuSiege(get, set, { motif: 'caseHorsDAtteinte' });
    faits.push(...bord);
  }
  const saut = evDuGeste('deplacement', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'mise-en-selle' }, cible: { id: monture.id, nom: nomDe(monture) } });
  prendreLaMonture(get, set, active, [saut, ...evLines(faits, 'etat', active.id)]);
  bus.emit(EVT.SCENE_DIRTY);
  sauterEnSelle(get, set, active, monture, cle);
  journaliser(get, set, [], 'deplacement', { extra: drainPendingLog(get, set) });
}

/** Les verbes de la barre que `gestesDeMonture` joue. */
export interface VerbesDeLaBarreDeMonture {
  /** Combat monté (cadre : LDB 14 l.173-185) : enfourcher une monture libre adjacente / en descendre.
   *  Coût = MOUVEMENT sans jet ni Action — MAISON [entériné 2026-07-17] (« Met les en Maison pour le
   *  moment », #526 ; aucune clause de coût citable, LDB 14/15/09 + AA 65-74 fouillés en entier) ;
   *  Chevaucher sans Test : LDB 09 l.112. `mountId` = la monture DÉSIGNÉE (sa pastille sur le champ) ; absent = la
   *  plus proche. */
  monterEnSelle: (mountId?: IdDeCombattant) => void;
  /** Descend de sa monture, ou du véhicule sans ponts où l'on tient une station : on quitte alors l'équipage, la pièce
   *  servie et l'effet de la station. */
  mettrePiedATerre: () => void;
  /** Tente de retirer l'État `etat` (`rule` de l'entrée) à sa monture. AA 67 l.48 */
  calmerLaMonture: (etat: IdDeCondition) => void;
  /** Le cavalier actif fait attaquer sa monture. AA 67 l.13-15 */
  dirigerLaMonture: (cibleId: IdDeCombattant) => void;
  /** Le pilote actif fait prendre l'air à son aéronef, de son Mouvement (`changerDAltitude`). DPG 29 l.21, l.58 */
  decoller: () => void;
  /** Il le pose. DPG 29 l.21, l.58 */
  sePoser: () => void;
  /** L'actif ordonne à la coque qu'il mène de plonger d'un cran, en fin de Round (`ordonnerLaProfondeur`). DPG 30 l.107-115 */
  plonger: () => void;
  /** Il lui ordonne de remonter à la surface. DPG 30 l.107-115 */
  remonter: () => void;
  /** Il le fait monter de son Mouvement, sans Test (`altitudeDuMouvement`). DPG 28 l.19 */
  prendreDeLAltitude: () => void;
  /** Il le fait descendre. DPG 28 l.19 */
  perdreDeLAltitude: () => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  monterEnSelle: { classe: 'invité', qui: 'main' },
  mettrePiedATerre: { classe: 'invité', qui: 'main' },
  calmerLaMonture: { classe: 'invité', qui: 'main' },
  dirigerLaMonture: { classe: 'invité', qui: 'main' },
  decoller: { classe: 'invité', qui: 'main' },
  sePoser: { classe: 'invité', qui: 'main' },
  plonger: { classe: 'invité', qui: 'main' },
  remonter: { classe: 'invité', qui: 'main' },
  prendreDeLAltitude: { classe: 'invité', qui: 'main' },
  perdreDeLAltitude: { classe: 'invité', qui: 'main' },
} as const satisfies GestesDe<VerbesDeLaBarreDeMonture>;

/** Les gestes de la monture et de l'appareil : selle, altitude, ordres de la barre. */
export function gestesDeMonture(get: Get, set: Set) {
  return {
    // ── Combat monté : Monter / Descendre — MAISON [entériné 2026-07-17] (« Met les en Maison pour le
    // moment », #526) : aucune clause de coût citable (LDB 14/15/09 + AA 65-74 fouillés en entier) ;
    // cadre RAW du combat monté : LDB 14 l.173-185. ──
    // Enfourcher/descendre ne demande AUCUN jet (Chevaucher sans Test si l'on a la Compétence, LDB 09 l.112)
    // → ce n'est PAS une Action (critère : tout jet = une Action) : c'est juste du MOUVEMENT (repositionnement
    // sur/hors la monture). On consomme donc le Mouvement du tour, pas l'Action — on peut enfourcher PUIS attaquer.
    monterEnSelle: (mountId?: string) => {
      const { battle, scene } = get();
      if (!battle || !scene || battle.over || battle.movementUsed > 0) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const montures = mountablesNear(get(), battle, scene, active, get().catalogue);
      // Monture EXPLICITE (pastille de CETTE monture) → elle, et seulement si elle est enfourchable ;
      // sinon (touche du registre) → la plus proche. Même patron que `servirLePoste`.
      const mount = mountId ? montures.find((m) => m.id === mountId) : montures[0];
      if (!mount) return;
      const saut = sautVers(battle.combatants, active, mount, get().catalogue);
      if (saut) return sauterSurLaMonture(get, set, active, mount, saut);
      const lien = monterSur(get, set, active, mount);
      prendreLaMonture(get, set, active, lien.map((e) => evDAction('deplacement', 'mise-en-selle', e, active.id)));
      bus.emit(EVT.SCENE_DIRTY);
    },
    mettrePiedATerre: () => {
      const { battle, scene } = get();
      if (!battle || !scene || battle.over || battle.movementUsed > 0) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const parti = { ...prendreToutLeMouvement(battle, active, echelleDe(scene), get().catalogue), action: null, reachable: new Map() };
      const vehicule = vehiculeDeBord(battle.combatants, active, get().catalogue);
      if (vehicule) {
        const bord = descendreDuBord(battle, scene, active, { idNeuf: get().forgerUnId, catalogue: get().catalogue });
        if (!bord) return void refuserGesteDuSiege(get, set, vehicule.altitude ? { motif: vehicule.altitude < 0 ? 'coqueEnPlongee' : 'enVol', qui: nomDe(vehicule) } : { motif: 'caseHorsDAtteinte' });
        accorderLOrdreDesAppareils(get, set);
        const descente = evDuGeste('deplacement', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'pied-a-terre' } });
        set({ battle: { ...battle, ...parti, log: prolonger(get(), battle.log, [descente, ...evLines(bord, 'etat', active.id)]) } });
        bus.emit(EVT.SCENE_DIRTY);
        return seDeplace(vehicule) ? sauterEnMarche(get, set, active, sautEnMarche('allure-differente', get().catalogue)) : undefined;
      }
      if (!active.mountId) return;
      const mount = mountOf(battle, active);
      const lien: Applique = [];
      dismount(battle, scene, active, lien, get().catalogue);
      if (mount) rentrerDansLOrdre(battle, mount.id, get().catalogue);
      set({ battle: { ...battle, ...prendreToutLeMouvement(battle, active, echelleDe(get().scene), get().catalogue), action: null, reachable: new Map(), log: prolonger(get(), battle.log, lien.map((e) => evDAction('deplacement', 'pied-a-terre', e, active.id))) } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    decoller: () => piloterLAppareil(get, set, 'decollage'),
    sePoser: () => piloterLAppareil(get, set, 'atterrissage'),
    prendreDeLAltitude: () => piloterLAppareil(get, set, 'prendre-de-l-altitude'),
    perdreDeLAltitude: () => piloterLAppareil(get, set, 'perdre-de-l-altitude'),
    plonger: () => ordonnerParLaBarre(get, set, 'plonger'),
    remonter: () => ordonnerParLaBarre(get, set, 'remonter'),
    // AA 67 l.48
    calmerLaMonture: (etat: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      const cat = get().catalogue;
      if (refuseParSonEntree(get, set, 'calmer-la-monture', active, battle)) return;
      const monture = garanti(mountOf(battle, active), active.id, 'monture à calmer');
      const { aLaReussite, parDR } = garanti(entreeDe('regles', 'calmer-la-monture', cat)?.calmeDeLaMonture, 'calmer-la-monture', 'calme de la monture');
      set({ battle: { ...markActed(get, set), action: null } });
      journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'calmer-la-monture' } })] });
      openSkillTest(get, set, { ...testDeRegle('calmer-la-monture', 'calmer', cat), skill: chevaucher(monture, cat), stake: derivedStake({ kind: 'regle', id: 'calmer-la-monture' }, cat) },
        combatConditionCtx(active, {}, faitsDuLieu(get)), { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: monture.id, ops: [{ op: 'removeCondition', id: { id: etat }, value: aLaReussite, valueParDR: parDR }] } }, EMPTY_FLOW, { actorId: active.id });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // AA 67 l.13-15, l.29-38 ; LDB 40 l.25-31
    dirigerLaMonture: (cibleId: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      const cat = get().catalogue;
      const monture = mountOf(battle, active);
      const libre = !!monture && dirigeLibrement(active, monture, cat);
      const entree = libre ? 'diriger-la-monture-gratuite' : 'diriger-la-monture';
      if (refuseParSonEntree(get, set, entree, active, battle)) return;
      if (!monture || !ciblesDirigees(get().scene, battle, active, cat).some((c) => c.id === cibleId)) return;
      const cible = garanti(inBattleId(battle, cibleId), cibleId, 'cible de la monture dirigée');
      if (!franchirLaPorte(get, set, active, [agressionDe(cible)], { verbe: 'dirigerLaMonture', args: [cibleId] })) return;
      prendreLActionDeLaMonture(monture);
      set({ battle: { ...(libre ? battle : markActed(get, set)), action: null } });
      const sansTest = libre || !montureNonDressee(monture, cat);
      if (sansTest) journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: entree } })] });
      const attaque = flowFromEffects<Effect>([{ type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] }]);
      runCombatFlow({
        get, set, target: active, caster: monture, label: refLabel('regles', { id: DIRIGER }, undefined, cat), ...(sansTest ? {} : { opsCtx: { source: { kind: 'regle' as const, id: DIRIGER } } }),
        freeAttack: { targetId: cibleId, cap: (monture.freeAttacksThisRound?.[DIRIGER] ?? 0) + 1, key: DIRIGER },
      }, sansTest ? attaque
        : testFlow<Effect>({ ...testDeRegle(DIRIGER, 'diriger', cat), skill: chevaucher(monture, cat) }, attaque, EMPTY_FLOW));
    },
  } satisfies FabriqueDuNoyau;
}
