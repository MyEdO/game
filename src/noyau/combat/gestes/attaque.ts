/** Les gestes d'attaque. */
import type { Get, Set } from '../../flowTypes';
import type { FabriqueDuNoyau } from '../../machinerieDuNoyau';
import { activeCombatant, refusDuDetourne, refusDuLargage } from '../arme';
import {
  adversairesADesarmer,
  adversairesDeLaRuse,
  battementFoes,
  meilleurTestDeLaRuse,
  ouvrirLaManoeuvre,
} from '../../battement';
import { attaqueImmediate, availableAttacks, avantageDebite, enginMene } from '../../effetsDeManoeuvre';
import { ciblesDeManoeuvre } from '../../combatManeuvers';
import { posteDeLaBataille } from '../../monde/shipPostes';
import { agressionDe, franchirLaPorte } from '../../infraction';
import { portDe } from '../../../engine/actesReconnus';
import { changerDePiece } from '../pieces';
import { garanti } from '../../../lib/garanti';
import { refuserGeste, refuserGesteDuSiege } from '../../refusVisible';
import { atteintsDeLAttaque, finalizeHeroDeath, instantaneAvantLeCoup, marquerLeCoup, siegeBlastRadiusTiles } from '../critique';
import { delierLeHorsDeCombat } from '../coup';
import { finishPlayerAction } from '../finDeCombat';
import { servirLeTir } from '../gratuites';
import { armeDuCoupDeGrace } from '../resolution';
import { gacherLaVisee, refusDeLElanDeCompetence } from '../../visee';
import { markAttacked } from '../../../engine/engagement';
import type { Applique } from '../../../engine/faits';
import { objetDuNarratif } from '../../monde/resolveursDuNarratif';
import { voileDuLieu } from '../../meteoDuLieu';
import { lancerLaManoeuvre } from '../../targetingModes';
import { selfManeuversOf } from '../../../engine/creatureAttacks';
import { routeDuTrace } from '../../conduiteDeCoque';
import { EVT, bus } from '../../bus';
import { jouerLaManoeuvre } from '../passive';
import { canTakeAction, peutEntrerEnFrenesie } from '../../../engine/porteeDUnTest';
import { isOutOfAction, retirerLesPions } from '../../../engine/poseDesEtats';
import {
  auteursDeSaVulnerabilite,
  peutPrendrePourCible,
  viderLesBlessures,
} from '../../../engine/conditions';
import { frenesieMaitrisee, hasBattement, hasDesarmer } from '../../../engine/combatFeatures/dispatch';
import { attaqueEnCours, declarerSurLOffre } from '../attaqueEnCours';
import { tireursAppeles } from '../../targeting';
import { inBattleId } from '../../monde/combatants';
import { coupDuTirRapide, refusDuTirRapide, viserAuRang } from '../tirsPreventifs';
import type { AttaqueDue } from '../../pendings/attaque';
import { coupEnCours, withArmedStance } from '../defense';
import { ciblesDuBalayage, frapperDeLaSeconde, openAttackCascade } from '../attaque';
import { entrerEnFrenesieSansTest, etapeDeFrenesie, startVisee } from '../etapes';
import type { ModeDeTouche } from '../../../data/schemas/grammaire/valeurs/combat';
import { entreeDeGeste, type EntreeDuJournal } from '../../../engine/journal';
import type { ShootingStanceKey } from '../../etatDeBataille';
import { touchActors } from '../../combatOrParty';
import { entiteDAction, evLines, prolonger } from '../../combatLog';
import type { Pt } from '../../monde/path';
import { controlsCombatant } from '../../netOwnership';
import { combatantsWithinRadius } from '../../monde/combatGeometry';
import { nomDe } from '../../../engine/nom';
import { groupAdvantage } from '../../../engine/advantagePool';
import { spendableAdvantage } from '../advantagePool';
import { adversairesDuCoup, ouvrirLeCoup } from '../coupsDAvantage';
import type { IdDuCoupDAvantage, IdDAttaque, IdDObjet, IdDeCombattant, IdDeCompetence, IdDeManoeuvre, IdDeRuse } from '../../designations';
import { t } from '../../../i18n';
import type { BattleActionMode } from '../../../data/schemas/defs/combat/actions';
import { barreDuGeste } from './porte';
import { ACTION_GATES } from '../../gestesOfferts';
import { refusDeTirerAvantLeRound, refusHorsDEtatDAgir } from '../../refusDuTour';
import { ouvrirLEtape } from '../../rollSeam';
import { skillAdvantageCap } from '../../../engine/skillCombatApps';
import { libelleDElan } from '../../../engine/elan';
import { entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { CHAR_LABELS } from '../../../engine/types';
import { openSkillTest } from '../../effets/testDuFlux';
import { combatStakeRef } from '../../../data/schemas/catalogue/enjeuDeCascade';
import { combatConditionCtx } from '../flowEval';
import { faitsDuLieu } from '../../faitsDuLieu';
import { EMPTY_FLOW } from '../../../engine/flowCore';
import { refermer } from '../../stateFields';
import { jouerLAgression, jouerLesDelitsDuCoup } from '../../declenchement';
import type { HorsDesignation } from '../../actionsDuNoyau';
import type { GestesDe } from '../../classesDesActions';

/** Les verbes de la barre que `gestesDAttaque` joue. */
export interface VerbesDeLaBarreDAttaque {
  /** Arme le mode `mode` du combat (`battle.action`) : le clic-cible le commet. */
  armerLeMode: (mode: BattleActionMode) => void;
  /** Arme une ATTAQUE (id d'`AttackOption` : 'arme'/'morsure'/'tentacule'/'pietinement'…) pour le clic-ennemi
   *  — source UNIQUE de l'attaque armée. Toggle → 'arme'.
   *  Le clic-ennemi résout l'attaque armée via l'approche-puis-frappe (cliquerLeCombattant). */
  armerLAttaque: (attaqueId: IdDAttaque) => void;
  /** Résout sur-le-champ l'attaque IMMÉDIATE `attaqueId` (`attaqueImmediate`, `AttackOption.id`). LDB 85 l.170 */
  lancerLAttaqueDeZone: (attaqueId: IdDAttaque) => void;
  /** Action « Viser » (sans jet) : +20 (Accessible) au prochain tir tant que c'est la dernière action. */
  prendreLaVisee: () => void;
  /** Met fin à l'entrave que tient l'arme `weaponUid` de l'actif : ses pions quittent chaque combattant, sans Action.
   *  LDB 62 l.256 ; CRB 086 l.238 */
  mettreFinALEntrave: (weaponUid: IdDObjet) => void;
  /** Perturbante (LDB 62 l.270-272) : bascule le mode « Repousser » (1 m/DR au lieu des Dégâts). */
  basculerLeModeDeTouche: (mode: ModeDeTouche) => void;
  /** Bascule une POSTURE DE TIR pré-armée du combattant actif (`battle.stances`, spec HUD §1a G5) :
   *  le choix se pose hors modale, le prochain `AttaqueDue` le reçoit déjà armé. */
  basculerLaPosture: (stance: ShootingStanceKey) => void;
  /** Tue sans jet l'Inconscient `cibleId` (`armeDuCoupDeGrace`), pour l'Action. LDB 18 l.36 ; AA 46 l.9 ; CRB 036 l.185 */
  achever: (cibleId: IdDeCombattant) => void;
  /** Action « cumuler l'Avantage » (LDB 09 l.303-306) : Test de la Compétence `skillId` (Intuition/
   *  Savoir/Survie/Prière) via la modale de Test standard ; sur réussite +1 Avantage plafonné. Coûte l'Action. */
  gagnerLAvantage: (skillId: IdDeCompetence) => void;
  /** Battement `foeId` (`ouvrirLaManoeuvre`) ; absent, l'adversaire se choisit parmi les éligibles (`battementFoes`).
   *  LDB 10 l.103 ; AA 86 l.17 */
  faireUnBattement: (foeId?: IdDeCombattant) => void;
  /** La ruse `ruseId` d'un Talent contre `foeId` (`ouvrirLaManoeuvre`) ; absent, l'adversaire se choisit parmi les éligibles
   *  (`adversairesDeLaRuse`). LDB 10 l.95, l.362, l.451 ; AA 86 l.51 ; CRB 021 l.199 */
  tenterUneRuse: (ruseId: IdDeRuse, foeId?: IdDeCombattant) => void;
  /** Désarmer `foeId` (`ouvrirLaManoeuvre`) ; absent, l'adversaire se choisit parmi les éligibles (`adversairesADesarmer`).
   *  LDB 10 l.306 */
  tenterDeDesarmer: (foeId?: IdDeCombattant) => void;
  /** Joue le coup `coupId`, payé à la réserve d'Avantage du camp, contre `foeId` (`ouvrirLeCoup`) ; absent, l'adversaire se choisit
   *  parmi les éligibles (`adversairesDuCoup`). AA 84 l.33-34 */
  tenterUnCoup: (coupId: IdDuCoupDAvantage, foeId?: IdDeCombattant) => void;
  /** Entrée en Frénésie d'un héros (LDB 21 l.31) : ouvrir la modale, lancer le Test de FM, Chance/Résilience, appliquer. */
  entrerEnFrenesie: () => void;
  /** Capacité SUR SOI octroyée par un trait (Métamorphose humain↔hybride de l'Enfant d'Ulric) : résout la
   *  manœuvre `ciblage:'soi'` sur l'acteur et consomme l'Action (la 2ᵉ vient du `loseTurn` de ses effets). Celle qui mène un
   *  engin montre d'abord la route de `trace` (`battle.preview`), un pas par point ; le même tracé rejoué l'engage. EW 18 l.31-35 */
  manoeuvrerSurSoi: (maneuverId: IdDeManoeuvre, trace?: HorsDesignation<string>) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  armerLeMode: { classe: 'invité', qui: 'main' },
  armerLAttaque: { classe: 'invité', qui: 'main' },
  lancerLAttaqueDeZone: { classe: 'invité', qui: 'main' },
  prendreLaVisee: { classe: 'invité', qui: 'main' },
  mettreFinALEntrave: { classe: 'invité', qui: 'main' },
  basculerLeModeDeTouche: { classe: 'invité', qui: 'main' },
  basculerLaPosture: { classe: 'invité', qui: 'main' },
  achever: { classe: 'invité', qui: 'main' },
  gagnerLAvantage: { classe: 'invité', qui: 'main' },
  faireUnBattement: { classe: 'invité', qui: 'main' },
  tenterUneRuse: { classe: 'invité', qui: 'main' },
  tenterDeDesarmer: { classe: 'invité', qui: 'main' },
  tenterUnCoup: { classe: 'invité', qui: 'main' },
  entrerEnFrenesie: { classe: 'invité', qui: 'main' },
  manoeuvrerSurSoi: { classe: 'invité', qui: 'main' },
} as const satisfies GestesDe<VerbesDeLaBarreDAttaque>;

/** Les gestes d'attaque : ce qui s'arme, se vise et se frappe. */
export function gestesDAttaque(get: Get, set: Set) {
  return {
    // ── Sélection d'ATTAQUE (« Attaque ▾ ») : arme une `AttackOption` (Arme + gratuites/zone/Piétinement/
    // Tentacule). Source des entrées : `availableAttacks` (combat/). Le clic-ennemi résout l'armée. ──
    armerLAttaque: (attaqueId: string) => {
      const avant = get().battle;
      if (!avant || avant.over) return;
      const active = activeCombatant(avant);
      if (!active) return;
      // Arme une attaque pour le clic-ennemi (mode neutre : `action===null`). Re-sélectionner revient à l'Arme.
      // L'offre d'une autre pièce de l'actif la lui fait tenir : c'est elle que `poste` nomme alors. DPG 29 l.40
      const aTenir = availableAttacks(get().scene, active, avant, get().catalogue).find((o) => o.id === attaqueId)?.pieceATenir;
      const piece = aTenir === undefined ? undefined : posteDeLaBataille(aTenir, avant.combatants)?.poste.item;
      if (piece) {
        const passe = franchirLaPorte(get, set, active, [portDe([piece])], { verbe: 'armerLAttaque', args: [attaqueId] });
        if (!passe) return;
        changerDePiece(get, set, passe, active, piece.uid);
      }
      const battle = garanti(get().battle, active.id, 'combat de l’attaque armée');
      const armee = aTenir ? 'poste' : attaqueId;
      const next = !aTenir && battle.selectedAttack === attaqueId ? 'arme' : armee;
      set({ battle: { ...battle, action: null, selectedAttack: next, selectedSpellId: null, selectedSupportUid: undefined, sortLibre: undefined, preview: null }, ...refermer('pendingSiegeAim') });
      // Pièce INDIRECTE servie (mortier/catapulte, AA 78 l.33/35) : ARMER l'option « Servir … » ouvre le PLACEUR
      // DE CASE (le tir vise un point au sol, pas un combattant) ; le désarmer (retour à 'arme') le referme.
      if (next === armee) {
        const opt = availableAttacks(get().scene, active, battle, get().catalogue).find((o) => o.id === armee);
        if (opt?.indirect && opt.weaponUid) {
          const w = active.weapons.find((x) => x.uid === opt.weaponUid);
          const refus = w && refusDuLargage(get(), active, w);
          if (refus) refuserGeste(get, set, refus);
          else if (w?.uid) set({ pendingSiegeAim: { gunnerId: active.id, weaponUid: w.uid, radius: siegeBlastRadiusTiles(objetDuNarratif(get().campaignNarratif, get().catalogue), active, w, get().scene, get().catalogue), rangeTiles: null } });
        }
      }
    },
    lancerLAttaqueDeZone: (attaqueId: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      // Les attaques IMMÉDIATES que l'offre `attaque-zone` énumère (`attaques-de-zone`), abordables (`availableAttacks`).
      const offre = availableAttacks(get().scene, active, battle, get().catalogue).find((x) => x.id === attaqueId && attaqueImmediate(x) && !x.refus);
      if (!offre?.def) return;
      const { affected } = ciblesDeManoeuvre(get().scene, battle, voileDuLieu(get(), active), get().possessions, active, offre.def, undefined, get().catalogue);
      const passe = franchirLaPorte(get, set, active, affected.map(agressionDe), { verbe: 'lancerLAttaqueDeZone', args: [attaqueId] });
      if (passe) lancerLaManoeuvre(get, set, passe, active, offre);

    },
    // L'entrée qui l'admet (`refusDuGeste`) a jugé sa porte et son candidat (`manoeuvreSurSoiJouable`) ; son `activation`
    // dit si elle prend l'Action.
    manoeuvrerSurSoi: (maneuverId: string, trace?: string) => {
      const battle = get().battle!;
      const active = activeCombatant(battle)!;
      const def = garanti(selfManeuversOf(active, get().catalogue).find((m) => m.id === maneuverId), maneuverId, 'manœuvre sur soi admise');
      const engin = enginMene(battle, active, def, get().catalogue);
      if (engin) {
        const { preview } = battle;
        if (!trace || preview?.kind !== 'marche' || preview.maneuverId !== maneuverId || preview.trace !== trace) {
          const { pos, chemin } = garanti(routeDuTrace(get().scene, battle, engin.coque, trace ?? '', get().catalogue), maneuverId, 'route du tracé admis');
          set({ battle: { ...battle, action: null, preview: { kind: 'marche', maneuverId, trace: trace ?? '', tile: pos, path: chemin } } });
          bus.emit(EVT.SCENE_DIRTY);
          return;
        }
      }
      const passe = franchirLaPorte(get, set, active, [], { verbe: 'manoeuvrerSurSoi', args: [maneuverId, ...(trace === undefined ? [] : [trace])] });
      if (!passe) return;
      if (engin) engin.coque.conduite = { allure: 0, ...engin.coque.conduite, trace };
      set({ battle: { ...battle, action: null, preview: null } }); // referme le menu
      jouerLaManoeuvre(get, set, passe, active, { def, indice: 0 }, null, garanti(avantageDebite(battle, active, def), maneuverId, 'prix de la manœuvre admise'), active);
    },
    // LDB 18 l.36 ; AA 46 l.9 ; CRB 036 l.185 ; LDB 17 l.29 ; LDB 43 l.281
    achever: (cibleId: string) => {
      const battle = get().battle!;
      const cat = get().catalogue;
      const active = activeCombatant(battle)!;
      const cible = garanti(inBattleId(battle, cibleId), cibleId, 'Inconscient admis');
      const arme = garanti(armeDuCoupDeGrace(get, active, cible), cibleId, 'arme du coup de grâce admis');
      const passe = franchirLaPorte(get, set, active, [agressionDe(cible)], { verbe: 'achever', args: [cibleId] });
      if (!passe) return;
      const vulnerable = auteursDeSaVulnerabilite(cible, cat);
      const avantLeCoup = instantaneAvantLeCoup(cible);
      const lignes: Applique = [];
      gacherLaVisee(battle, active, 'action', cat);
      markAttacked(active, cible);
      marquerLeCoup(cible, active, arme);
      if (arme.type === 'distance') servirLeTir(get, set, active, arme, lignes);
      viderLesBlessures(cible, active.id, lignes, cat);
      finalizeHeroDeath(get, set, cible, avantLeCoup, lignes, active);
      const suites = [...delierLeHorsDeCombat(get, cible), ...jouerLAgression(get, set, passe, active, cible)];
      jouerLesDelitsDuCoup(get, set, active.id, vulnerable, (lignes) => suites.push(...lignes));
      finishPlayerAction(get, set, { auteur: active.id, action: 'achever' },
        [entreeDeGeste({ id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'achever' }, cible: { id: cible.id, nom: nomDe(cible) } }), ...lignes, ...suites], 'mort');
    },
    // LDB 10 l.103 ; AA 86 l.17
    faireUnBattement: (foeId?: string) => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return; // l'Action de Battement est indisponible si déjà agi
      const active = activeCombatant(battle);
      if (!active || !canTakeAction(active, get().catalogue) || !hasBattement(active, get().catalogue)) return;
      const foes = battementFoes(active, battle, get().catalogue);
      ouvrirLaManoeuvre(get, set, 'battement', active, foeId ? foes.filter((c) => c.id === foeId) : foes);
    },
    // LDB 10 l.95, l.362, l.451 ; AA 86 l.51 ; CRB 021 l.199
    tenterUneRuse: (ruseId: IdDeRuse, foeId?: string) => {
      const { battle, catalogue: cat } = get();
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      const duMouvement = entreeDe('actions', ruseId, cat)?.coutAction === 'mouvement';
      if (!active?.pos || (duMouvement ? battle.movementUsed > 0 : battle.acted || !canTakeAction(active, cat))) return;
      if (!meilleurTestDeLaRuse(active, ruseId, cat)) return;
      const foes = adversairesDeLaRuse(get().scene, active, ruseId, battle, cat);
      ouvrirLaManoeuvre(get, set, ruseId, active, foeId ? foes.filter((c) => c.id === foeId) : foes);
    },
    // LDB 10 l.306
    tenterDeDesarmer: (foeId?: string) => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || !canTakeAction(active, get().catalogue) || !hasDesarmer(active, get().catalogue)) return;
      const foes = adversairesADesarmer(active, battle.combatants, objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue);
      ouvrirLaManoeuvre(get, set, 'desarmer', active, foeId ? foes.filter((c) => c.id === foeId) : foes);
    },
    // AA 84 l.33-34
    tenterUnCoup: (coupId: IdDuCoupDAvantage, foeId?: string) => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted || !groupAdvantage(get().catalogue)) return;
      const active = activeCombatant(battle);
      const cout = entreeDe('actions', coupId, get().catalogue)?.coutEnAvantage;
      if (!active || cout === undefined || !canTakeAction(active, get().catalogue) || spendableAdvantage(battle, active) < cout) return;
      const foes = adversairesDuCoup(coupId, active, battle.combatants, get().catalogue);
      ouvrirLeCoup(get, set, coupId, active, foeId ? foes.filter((c) => c.id === foeId) : foes);
    },
    // ── Tir rapide (talent, LDB 11 l.97-103) : INTERRUPTION à distance en début de Round, hors de l'ordre d'Initiative : la visée armée
    // prend sa cible, puis la boucle (`tirsPreventifs`) la rappelle pour le jet ──
    declencherLeTirPreventif: (heroId: string, targetId: string) => {
      const { battle, catalogue: cat } = get();
      const hero = tireursAppeles(get()).find((c) => c.id === heroId);
      const target = inBattleId(battle, targetId);
      if (!battle || attaqueEnCours(get()) || !hero || !target || !peutPrendrePourCible(hero, target, cat)) return;
      // Cible VALIDE seulement — sinon on N'OUVRE PAS la modale (le tir résolu hors-tour heurterait la cascade). Le refus se
      // DIT au point du geste (`refusVisible`) : le survol, lui, ne montre plus rien sur une cible invalide (arbitrage 2026-08-24).
      const refus = refusDeTirerAvantLeRound(battle, hero, cat) ?? refusDuTirRapide(get, hero, target);
      if (refus) return void refuserGeste(get, set, refus);
      if (get().preemptAiming === heroId) return viserAuRang(get, set, targetId);
      const tir = coupDuTirRapide(get, hero, target);
      if (!franchirLaPorte(get, set, hero, atteintsDeLAttaque(get, withArmedStance(get, tir)).map(agressionDe), { verbe: 'declencherLeTirPreventif', args: [heroId, targetId] })) return;
      openAttackCascade(get, set, tir, t('fenetre.tirRapide'), 'action/tirer');
    },
    // ── Action Viser : sur la cible au choix quand la visée la retient. LDB 14 l.61 ; CRB 036 l.175 ──
    prendreLaVisee: () => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || !canTakeAction(active, get().catalogue)) return;
      startVisee(get, set, active);
    },
    // Arme le mode de touche `mode`, ou le désarme : bascule, pas une Action. LDB 62 l.270-272 ; CRB 021 l.63 ; CRB 021 l.592
    basculerLeModeDeTouche: (mode: ModeDeTouche) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      active.modeDeTouche = active.modeDeTouche === mode ? undefined : mode;
      set({ battle: { ...battle } });
    },
    // Posture de TIR pré-armée (spec HUD §1a G5) : le choix se pose AVANT toute cible, sur le
    // combattant actif (`battle.stances`), et la construction du `AttaqueDue` le consomme
    // (`withArmedStance`, combat/defense). Bascule, pas une Action.
    basculerLaPosture: (stance: ShootingStanceKey) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const armee = battle.stances?.[active.id] ?? {};
      set({ battle: { ...battle, stances: { ...battle.stances, [active.id]: { ...armee, [stance]: !armee[stance] } } } });
    },
    // LDB 62 l.256 ; CRB 086 l.238
    mettreFinALEntrave: (weaponUid: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active?.weapons.some((w) => w.uid === weaponUid)) return;
      const journal: EntreeDuJournal[] = [];
      for (const c of battle.combatants) retirerLesPions(c, (p) => p.armeQuiEntrave === weaponUid, journal, get().catalogue);
      if (!journal.length) return;
      set(touchActors(get()));
      const b = get().battle!;
      set({ battle: { ...b, action: null, log: prolonger(get(), b.log, evLines(journal, 'etat', active.id, undefined, entiteDAction('liberation-de-l-arme'))) } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // PILONNAGE INDIRECT (« viser une case », AA 78 l.33/35) : la case d'impact est déposée par le placeur
    // ('siege', commitPlacedZone). Ouvre la modale de tir de la pièce indirecte servie (`AttaqueDue.siege`) :
    // le JET de tir (DR) reste l'attaque NORMALE (Chance/Résilience par la cascade), mais la touche DÉTONE sur
    // la case — l'Explosion frappe tout le rayon (`resoudreLeCoup`). Cible-repère = ennemi le plus
    // proche de l'impact (bande de portée/DR) ; aucune dans le rayon → tir à vide annoncé, sans détonation.
    poserLePointDImpact: (pt: Pt) => {
      const { battle, pendingSiegeAim: sa } = get();
      if (!battle || battle.over || !sa) return;
      const gunner = inBattleId(battle, sa.gunnerId);
      const piece = gunner?.weapons.find((w) => w.uid === sa.weaponUid);
      const refus = gunner && piece && refusDuLargage(get(), gunner, piece, pt);
      if (refus) {
        if (controlsCombatant(get(), gunner)) refuserGeste(get, set, refus);
        return;
      }
      const fermerLePlaceur = () => get().fenetreFermer('viseeDeSiege'); // MÊME porte que la sortie d'interlude
      if (!gunner || isOutOfAction(gunner, get().catalogue) || !canTakeAction(gunner, get().catalogue) || battle.acted) return void fermerLePlaceur();
      const [aim] = combatantsWithinRadius(get().scene, pt, 0, sa.radius, battle.combatants, (c) => peutPrendrePourCible(gunner, c, get().catalogue) && !refusDuDetourne(get, gunner, c));
      if (!aim) {
        fermerLePlaceur();
        if (controlsCombatant(get(), gunner)) refuserGeste(get, set, { motif: 'siegeSansCible', qui: nomDe(gunner) });
        return;
      }
      // Pilonnage : la pièce est SERVIE (hors loadout main/secondaire) → `openAttackCascade` ne gate jamais un
      // canon monté (`attackHandGate` = null), mais passe par le MÊME point partagé que les autres attaques.
      const pilonnage: AttaqueDue = { attackerId: gunner.id, targetId: aim.id, location: null, result: null, weaponUid: sa.weaponUid, center: { ...pt }, siege: true };
      if (!franchirLaPorte(get, set, gunner, atteintsDeLAttaque(get, pilonnage).map(agressionDe), { verbe: 'poserLePointDImpact', args: [{ ...pt }] })) return;
      fermerLePlaceur();
      openAttackCascade(get, set, pilonnage, t('fenetre.pilonnage'), 'feu/explosif');
    },
    frapperEnBalayage: (targetId: string) => {
      const pc = get().pendingCleave;
      const cible = ciblesDuBalayage(get()).find((t) => t.id === targetId);
      const attaquant = inBattleId(get().battle, pc?.attackerId);
      if (!pc || coupEnCours(get()) || !cible || !attaquant || !franchirLaPorte(get, set, attaquant, [agressionDe(cible)], { verbe: 'frapperEnBalayage', args: [targetId] }, { enchaine: true })) return;
      declarerSurLOffre(get, set, { attackerId: pc.attackerId, targetId, location: null, result: null, cleave: true });
    },
    frapperDeLaSecondeArme: (targetId: string) => frapperDeLaSeconde(get, set, targetId),
    // ── Écran de victoire : assignation du butin (même flux que le marchand) + fermeture ──

    armerLeMode: (a: BattleActionMode | null) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      // État qui verrouille l'Action (LDB 16 l.52) : le gate du registre `hors-verrou-d-etat`, celui des offres.
      // Seule la fermeture (null) passe.
      const verrou = ACTION_GATES['hors-verrou-d-etat']({ active, battle, scene: get().scene, gameTime: get().gameTime, catalogue: get().catalogue });
      if (!verrou.ok && a !== null) return void refuserGesteDuSiege(get, set, garanti(verrou.reason, 'hors-verrou-d-etat', 'refus du mode'));
      // Pas d'Action ce tour (Sonné LDB 16 l.125 / Surpris l.135 — lu en DONNÉES via `canTakeAction`/gating,
      // jamais une branche par-nom) ; les manœuvres gratuites (Se relever, Se désengager…) sont des slots
      // DIRECTS qui n'appellent pas armerLeMode.
      const horsDEtat = a !== null ? refusHorsDEtatDAgir(active, get().catalogue) : null;
      if (horsDEtat) return void refuserGesteDuSiege(get, set, horsDEtat);
      // Quitter le mode incantation oublie le sort sélectionné. Le déplacement et l'attaque sont
      // implicites au clic (cliquerLaCaseDuCombat/cliquerLeCombattant), sans mode : le reachable stocké ne
      // porte que les budgets spéciaux (Course, post-Désengagement), on ne le touche pas ici.
      const sortElu = a === 'incantation' ? { selectedSpellId: battle.selectedSpellId, selectedSupportUid: battle.selectedSupportUid, sortLibre: battle.sortLibre } : { selectedSpellId: null, selectedSupportUid: undefined, sortLibre: undefined };
      // Changer (ou quitter) le mode armé oublie le PORTEUR élu du mode Dissiper : son panneau de
      // paramètre n'a plus de déclencheur allumé d'où naître.
      // Le mode Pousser peint SA portée (`reachable`, `pousserLEngin`) : le quitter la purge.
      const reachable = battle.action === 'poussee' && a !== 'poussee' ? new Map() : battle.reachable;
      set({ battle: { ...battle, action: a, ...sortElu, preview: null, reachable }, dispelCarrierId: null });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // ── Entrée en Frénésie d'un héros (LDB 21 l.31) ──

    entrerEnFrenesie: () => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || !peutEntrerEnFrenesie(active, get().catalogue)) return;
      if (frenesieMaitrisee(active, get().catalogue)) return entrerEnFrenesieSansTest(get, set, active);
      const step = etapeDeFrenesie(get, active);
      if (step) ouvrirLEtape(get, set, step, t('fenetre.frenesie'));
    },
    // ── Cumuler l'Avantage par une Compétence (LDB 09 l.303-306 : Intuition/Savoir/Survie → Int, Prière → Soc) ──
    // « Chaque Round que vous passez à [observer/prier]… réussissant un Test… vous gagnez +1 Avantage »
    // → une ACTION dont la modale de Test STANDARD (`testDeScene`) octroie l'Avantage plafonné
    // (`combatAdvantage` lu à sa validation). Data-driven : l'action n'existe que si `skillAdvantageCap`
    // (donnée `SkillData.combatAdvantage`) est > 0 — aucune Compétence nommée en dur.
    gagnerLAvantage: (skillId: string) => {
      const { battle, catalogue: cat } = get();
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || !canTakeAction(active, cat)) return;
      const cap = skillAdvantageCap(active, skillId, cat);
      if (cap <= 0 || refusDeLElanDeCompetence(battle, get().scene, () => voileDuLieu(get(), active), active, skillId, cat)) return;
      const sd = entreeDe('skills', skillId, cat);
      // Le plafond est une DONNÉE PAR COMPÉTENCE (`SkillData.combatAdvantage.cap`, appliquée par
      // `skillAdvantageCap`) : Intuition relève de l'Initiative mais plafonne au Bonus d'Intelligence
      // (LDB 09 l.302+306). L'enjeu nomme donc CETTE Caractéristique — id en donnée, label à l'affichage.
      const capChar = sd?.combatAdvantage ? CHAR_LABELS[sd.combatAdvantage.cap] : '';
      set({ battle: { ...battle, action: null } });
      // COUTURE UNIQUE (`openSkillTest`) : l'observateur reste l'acteur imposé (`actorId`), et son
      // Test est PERSONNEL — `noSupport` (LDB 09 l.306, LDB 12 l.197).
      openSkillTest(get, set,
        { skill: { id: skillId }, difficulty: 'intermediaire', label: libelleDElan('testDeCompetence', undefined, cat), noSupport: true, stake: combatStakeRef('competence-avantage', { entryId: skillId, values: { capChar } }, cat) },
        combatConditionCtx(active, {}, faitsDuLieu(get)), EMPTY_FLOW, EMPTY_FLOW,
        { actorId: active.id, combatAdvantage: { combatantId: active.id, cap }, cancellable: true });
    },
  } satisfies FabriqueDuNoyau;
}
