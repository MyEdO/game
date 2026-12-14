/**
 * PORTEUR D'UN GESTE D'ARÊTE (#700, #2190) — prédicat UNIQUE de « ce mobile peut-il, maintenant,
 * accomplir ce geste depuis cette case ? ». Lu par l'ACTION (`franchirLArete`, ci-dessous) et par l'AFFICHAGE (marqueurs d'arête, `gameIso/stage/MondeDeCampagne.tsx`) :
 * afficher et agir ne peuvent pas répondre différemment (`netOwnership.ts`, `humanControlled`).
 *
 * Exploration : le mobile est le meneur DEBOUT (`meneurDeboutDuMonde`), sa case `partyPos`. Combat : le
 * PRÉFIXE du déplacement (`combatFlow.ts:mobileDuTour`, celui de `resolveMovement`), sa case `pos`.
 * Le coût propre à chaque geste (Mouvement, Action du Test) reste au geste.
 */
import { entreeDeSansObjet, ligneDeTexte } from '../engine/journal';
import type { Jeu, BattleState } from './etat';
import type { Combatant } from '../engine/types';
import type { Pt } from './monde/path';
import type { IdDeCombattant } from './designations';
import type { MsgKey } from '../i18n';
import { capaciteDuPas, caseOpposee, type AreteUtilisable, type CapaciteArete } from './aretes';
import { mouvementDeLaChute, type RefusFranchissement, metresRetenus, planFranchissement, mouvementDeLEnjambee, mouvementDEscalade } from './fallMove';
import { type Scene, escaladeDuPas, isWalkable } from './monde/scene';
import { sceneMetresPerTile } from '../geometry/grid';
import { inBattleId, meneurDeboutDuMonde, estDebout, porteurParId } from './monde/combatants';
import { garanti } from '../lib/garanti';
import { mobileDuTour, type RefusDuTour } from './combatFlow';
import { isMount, isRider, movementRemaining } from './mount';
import { findActionById } from '../data';
import { regle } from '../data/schemas/catalogue/catalogue';
import type { BatchParticipant, CascadeStep, ChuteVolontaire } from './pendings';
import { buildBand, choiceStep, openSequence } from './rollSeam';
import { compteurDeSequence, purposeDeLaCascadeEnCours, pushStep } from './cascade';
import type { BuiltCascadeStep } from './stepBrand';
import { tenuParUnHumain } from './sieges';
import type { PartDeTable } from './tablesPosees';
import { dataLabel, flowStakeRef } from '../data';
import { fallFromTest } from '../engine/movement';
import { estJete } from '../engine/tests';
import { jouerFlowEntier, applyEffects, ouvrirChute, effectTargets, openSkillTest } from './combatEffects';
import { condCtx } from './bourseFlow';
import { combatConditionCtx } from './combat/flowEval';
import { placeCombatant } from './monde/spawn';
import { t } from '../i18n';
import { tileKey } from './monde/path';
import { moveEnv } from './monde/combatGeometry';
import { bus, EVT } from './bus';
import { refuserGeste } from './refusVisible';
import { hasAutoClimb, hasClimbFullSpeed } from '../engine/traits/dispatch';
import { planClimb } from './monde/climbMove';
import { gesteDuPortail, poserLeGroupe, type GesteDuPortail } from './marcheDuGroupe';
import { ev } from './combatLog';
import { testDeRegle } from '../engine/reglesChiffrees';
import { effectiveTalents } from '../engine/talentEffects';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import { nomDe } from '../engine/nom';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Les capacités d'arête qui DÉPLACENT le mobile — les trois gestes de ce prédicat, que joue `franchirLArete`, de
 *  l'ancrage à la case d'en face (`caseOpposee`). */
export const GESTES_DEPLACANTS = ['escalade', 'chute', 'enjamber'] as const satisfies readonly CapaciteArete[];
export type GesteDeplacant = (typeof GESTES_DEPLACANTS)[number];

/** Le geste d'un dénivelé : `franchirLArete`, de la case du mobile (l'ancrage) à la case d'en face. */
export type GesteDeDenivele = { verbe: 'franchirLArete'; args: [vers: Pt] };

const estDeplacant = (c: CapaciteArete): c is GesteDeplacant => (GESTES_DEPLACANTS as readonly CapaciteArete[]).includes(c);

/** Le geste d'une arête qui déplace le mobile, `null` pour une autre capacité. */
export const gesteDeDenivele = (a: AreteUtilisable): GesteDeDenivele | null =>
  estDeplacant(a.capacite) ? { verbe: 'franchirLArete', args: [caseOpposee(a)] } : null;

/** Le geste qu'une arête offre, en verbe du noyau : un dénivelé (`gesteDeDenivele`), le geste de l'accès
 *  (`gesteDuPortail`), la structure qu'on frappe par le clic de son Combattant, sur sa case (`cliquerLaCase`). */
export function gesteDeLArete(s: Jeu, a: AreteUtilisable): GesteDeDenivele | GesteDuPortail | { verbe: 'cliquerLaCase'; args: [Pt, IdDeCombattant] } | null {
  const denivele = gesteDeDenivele(a);
  if (denivele) return denivele;
  if (a.portail) return gesteDuPortail(s, a.portail);
  return a.cid ? { verbe: 'cliquerLaCase', args: [a.ancrage, a.cid] } : null;
}

/** Les arêtes offertes : un geste déplaçant n'est offert que si le mobile peut le jouer maintenant (`ouverts`,
 *  `gestesDeplacantsOuverts`). */
export const aretesOffertes = (aretes: readonly AreteUtilisable[], ouverts: boolean): AreteUtilisable[] =>
  ouverts ? [...aretes] : aretes.filter((a) => !estDeplacant(a.capacite));

export type RefusGeste = { refus: MsgKey; vars: Record<string, string | number> };
export type VerdictGeste = { mobile: Combatant; case: Pt } | RefusGeste;
/** Geste accordé : le mobile, sa case, et le monde où il se joue — `battle` nul hors combat. */
export type GesteOuvert = { mobile: Combatant; case: Pt; scene: Scene; battle: BattleState | null };

const REFUS_DU_TOUR: Readonly<Record<RefusDuTour, MsgKey>> = {
  combatFini: 'geste.refus.combatTermine',
  designation: 'geste.refus.ciblage',
  sansActeur: 'geste.refus.aucunActif',
  nonControle: 'geste.refus.pasLaMain',
  montureEnFuite: 'agate.montureEmportee',
  engage: 'geste.refus.engage',
  mouvementEpuise: 'geste.refus.mouvementEpuise',
};

/** LDB 14 l.179 ; CRB 032 l.53 ; #2205. */
const REFUS_MONTE: MsgKey = 'geste.refus.monte';

const refus = (cle: MsgKey, vars: Record<string, string | number> = {}): RefusGeste => ({ refus: cle, vars });

/** Libellé de l'action « Descendre » (`actions.json`, id `pied-a-terre`) — l'issue que le refus monté nomme. */
const libelleDescendre = (): string => garanti(findActionById('pied-a-terre'), 'pied-a-terre', 'action').label;

/** Ce que dit un plan de franchissement refusé (`fallMove.ts:RefusFranchissement`). */
export const REFUS_FRANCHISSEMENT: Readonly<Record<RefusFranchissement, MsgKey>> = {
  'non-adjacente': 'franchir.refus.nonAdjacente',
  'aucune-surface': 'franchir.refus.aucuneSurface',
  muree: 'franchir.refus.muree',
  escalade: 'franchir.refus.escalade',
  marche: 'franchir.refus.marche',
};

/** Exploration : le meneur DEBOUT, sur `partyPos`, hors dialogue — porteur de tout geste d'exploration
 *  du groupe (gestes d'arête, `fouillerLaPiece`). */
export function porteurDExploration(s: Jeu): VerdictGeste {
  if (s.dialogue) return refus('geste.refus.dialogue');
  const meneur = meneurDeboutDuMonde(s);
  if (!meneur) return refus('geste.refus.personne');
  return { mobile: meneur, case: s.partyPos };
}

/** Combat : le préfixe de tout déplacement (`mobileDuTour`), ses refus nommés. */
function porteurDeCombat(s: Jeu, battle: BattleState): VerdictGeste {
  const tour = mobileDuTour(s, battle);
  if (!('refus' in tour)) return tour;
  if (!tour.mobile) return refus(REFUS_DU_TOUR[tour.refus]);
  const vars = { name: nomDe(tour.mobile) };
  // `canMove` refuse deux cas : Mouvement épuisé, ou Mouvement → Action → Mouvement (`mount.ts:canMove`).
  if (tour.refus === 'mouvementEpuise' && movementRemaining(battle, tour.mobile, sceneMetresPerTile(s.scene)) > 0) {
    return refus('geste.refus.mouvementEntrelace', vars);
  }
  return refus(REFUS_DU_TOUR[tour.refus], vars);
}

export function gesteDArete(s: Jeu): GesteOuvert | RefusGeste {
  const { scene } = s;
  if (!scene) return refus('geste.refus.aucuneScene');
  const battle = s.mode === 'battle' ? s.battle : null;
  const v = s.mode === 'exploration'
    ? porteurDExploration(s)
    : battle ? porteurDeCombat(s, battle) : refus('geste.refus.horsJeu');
  if ('refus' in v) return v;
  if (isRider(v.mobile) || isMount(v.mobile)) return refus(REFUS_MONTE, { action: libelleDescendre() });
  return { ...v, scene, battle };
}

/** Le Test de chute tenté consomme l'Action (LDB 13 l.86-88) : refusé quand elle est déjà prise. `tombantId` = le
 *  tombant qui déclare ; lu par les voies qui tentent le Test (`voiesDuTombant`). */
function refusDuTestDeChute(s: Jeu, tombantId: string): RefusGeste | null {
  const b = s.mode === 'battle' ? s.battle : null;
  if (!b?.acted) return null;
  return refus('fall.actionDejaPrise', { name: nomDe(garanti(inBattleId(b, tombantId), tombantId, 'sauteur')) });
}

/** Se suspendre d'abord coûte, en combat, le Mouvement de `mouvementDeLaChute` : refusé quand le Mouvement restant ne le
 *  couvre pas. Lu par les voies qui se suspendent (`voiesDuTombant`). */
function refusDeLaSuspension(s: Jeu, chute: ChuteVolontaire, tombantId: string): RefusGeste | null {
  const b = s.mode === 'battle' ? s.battle : null;
  if (!b || !s.scene) return null;
  const c = garanti(inBattleId(b, tombantId), tombantId, 'sauteur');
  const cout = mouvementDeLaChute(chute, true, sceneMetresPerTile(s.scene));
  return movementRemaining(b, c, sceneMetresPerTile(s.scene)) < cout ? refus('fall.suspension.mouvementInsuffisant', { name: nomDe(c), cout }) : null;
}

/** Le mobile peut-il accomplir un geste déplaçant MAINTENANT ? (sélecteur de store, valeur primitive). */
export function gestesDeplacantsOuverts(s: Jeu): boolean {
  return !('refus' in gesteDArete(s));
}

/**
 * Atterrissage d'une chute VOLONTAIRE (LDB 15 l.82 ; EDO 01 l.231) : chaque TOMBANT subit SA hauteur — chute pleine
 * (`metresRetenus`) sans Test, celle de sa rangée jetée dans `rangees` sinon (`fallFromTest`) ; à 0 m ou moins, AUCUN
 * Dégât (bypass EXPLICITE : `applyFall(c,0,rng)` ne garantit PAS 0 dégât seul, cf. son d10). Le Test TENTÉ consomme
 * l'Action (LDB 13 l.86-88, patron de l'`escalade` « surface »). Exploration : le PAS du groupe (`poserLeGroupe`, ses
 * déclencheurs) d'abord, puis une chute par tombant ; combat : le seul tombant.
 */
function reglerLaChute(get: Get, set: Set, chute: ChuteVolontaire, rangees: readonly BatchParticipant[]): void {
  const { scene, mode, battle } = get();
  if (!scene) return;
  const pool = mode === 'battle' ? (battle?.combatants ?? []) : get().party;
  const chutes = chute.tombants.flatMap((d) => {
    const c = pool.find((x) => x.id === d.id);
    const retenus = metresRetenus(chute, d);
    const jet = rangees.find((r) => r.id === d.id)?.result;
    const m = d.tenter && estJete(jet) ? fallFromTest(jet, retenus).effectiveMetres : retenus;
    return c ? [{ c, m: Math.max(0, m) }] : [];
  });
  // Le tour se solde À LA TENTATIVE (LDB 13 l.86-88 : c'est le Test tenté qui consomme l'Action), donc
  // AVANT l'atterrissage : ce coût ne dépend pas de ce que dira le 1d10 de chute (#1508). Combat : le
  // seul tombant est l'initiateur, son Mouvement est `mouvementDeLaChute`.
  const initiateur = chute.tombants.find((x) => x.id === chute.initiateurId);
  soldeDeLAction(get, set, chute.tombants.some((x) => x.tenter === true), mouvementDeLaChute(chute, initiateur?.suspendre === true, sceneMetresPerTile(scene)));
  if (mode === 'battle') {
    for (const { c, m } of chutes) {
      if (m > 0) jouerFlowEntier(applyEffects(get, set, [{ type: 'fall', target: 'heros', heroId: c.id, metres: m, to: chute.to }]));
      else { placeCombatant(c, scene, chute.to); get().ecrireAuJournal(entreeDeSansObjet(nomDe(c), { motif: 'chuteSansDegat' })); }
    }
    return;
  }
  poserLeGroupe(get, set, { ...chute.to });
  // Les 1d10 de TOUS les tombants s'ouvrent ENSEMBLE (`ouvrirChute`, patron de l'Effet `fall` à plusieurs
  // cibles et de `collapseStructure`) : la séquence compte d'emblée chaque dé de la chute.
  for (const { c, m } of chutes) {
    if (m > 0) {
      get().ecrireAuJournal(ligneDeTexte(t('eff.chuteOuverte', { m, noms: nomDe(c) })));
      ouvrirChute(set, c, m);
    } else get().ecrireAuJournal(entreeDeSansObjet(nomDe(c), { motif: 'chuteSansDegat' }));
  }
}

/** Le genre d'étape de la déclaration d'un tombant. LDB 15 l.82 ; EDO 01 l.231 */
const DECLARATION_DE_CHUTE_KIND = 'declaration-de-chute';
/** Le genre d'étape de la bande des tombants qui tentent le Test. LDB 15 l.82 */
const CHUTE_VOLONTAIRE_KIND = 'chute-volontaire';

/** Les voies d'une déclaration de chute, la DOMINANTE d'abord (celle que prend d'office un tombant qu'aucun humain ne
 *  tient, valeur d'ingénierie : la moindre hauteur, `soldeDeLAction`). LDB 15 l.82 ; EDO 01 l.231 */
const VOIES_DE_CHUTE = [
  { key: 'suspendreTenter', tenter: true, suspendre: true },
  { key: 'tenter', tenter: true, suspendre: false },
  { key: 'suspendreSauter', tenter: false, suspendre: true },
  { key: 'sauter', tenter: false, suspendre: false },
] as const;

/** Les voies offertes au tombant `id` : celles qui se suspendent quand la croisée l'offre, chacune avec son refus
 *  (`refusDuTestDeChute`, `refusDeLaSuspension`) ; « sauter » n'en a jamais. */
function voiesDuTombant(s: Jeu, chute: ChuteVolontaire, id: string) {
  return VOIES_DE_CHUTE.filter((v) => !v.suspendre || chute.suspendu !== undefined).map((v) => {
    const r = (v.tenter ? refusDuTestDeChute(s, id) : null) ?? (v.suspendre ? refusDeLaSuspension(s, chute, id) : null);
    const metres = v.suspendre ? chute.suspendu : chute.metres;
    return { ...v, label: t(`fall.option.${v.key}`, { metres: metres ?? chute.metres }), ...(r ? { refus: t(r.refus, r.vars) } : {}) };
  });
}

/** La voie dominante ouverte d'une liste de voies (`VOIES_DE_CHUTE`) : « sauter » n'est jamais refusé. */
const voieDominante = <V extends { refus?: string }>(voies: readonly V[]): V => garanti(voies.find((v) => !v.refus), 'chute', 'voie ouverte');

/** L'étape suivante de la chaîne de la chute, en fabrique indexée : la déclaration du premier tombant qui n'a pas déclaré
 *  (son « Annuler » sur la seule étape de l'initiateur), sinon la bande de ceux qui tentent le Test ; `null` s'il n'y a
 *  plus rien à déclarer ni à jeter. Patron `combatFlow.pousserLaSuiteDuContreSort`. LDB 15 l.82 ; EDO 01 l.231 */
function suiteDeLaChute(get: Get, chute: ChuteVolontaire): ((index: number) => BuiltCascadeStep | undefined) | null {
  const s = get();
  const declarant = chute.tombants.find((d) => d.tenter === undefined);
  if (declarant) {
    const voies = voiesDuTombant(s, chute, declarant.id);
    return (index) => choiceStep({
      id: `${DECLARATION_DE_CHUTE_KIND}-${declarant.id}-${index}`, kind: DECLARATION_DE_CHUTE_KIND, actorId: declarant.id,
      label: chute.suspendu === undefined ? t('fall.modale.denivele', { metres: chute.metres }) : t('fall.modale.deniveleSuspendu', { metres: chute.metres, suspendu: chute.suspendu }),
      options: voies.map(({ key, label, refus: r }) => ({ key, label, ...(r ? { refus: r } : {}) })),
      defaultChoice: voieDominante(voies).key,
      stake: flowStakeRef('chute-choix', { values: { metres: chute.metres } }),
      meta: { chute },
      ...(declarant.id === chute.initiateurId ? { annulable: {} } : {}),
    });
  }
  const tentants = chute.tombants.filter((d) => d.tenter === true);
  if (!tentants.length) return null;
  const test = testDeRegle('chute', 'tenter', s.catalogue);
  // La suspension est individuelle (EDO 01 l.231), même si tous jettent dans la même bande.
  const sauteurs = tentants.map((d) => ({
    actor: garanti(porteurParId(s, d.id), d.id, 'tombant'),
    metres: metresRetenus(chute, d),
  }));
  const stake = sauteurs.every((p) => p.metres === sauteurs[0].metres)
    ? flowStakeRef('chute-test', { values: { metres: sauteurs[0].metres } })
    : flowStakeRef('chute-test-groupe', { values: {
      hauteurs: sauteurs.map(({ actor, metres }) => t('eff.chuteDeLaCible', { name: nomDe(actor), m: metres })).join(' '),
    } });
  return (index) => buildBand(get, {
    id: `${CHUTE_VOLONTAIRE_KIND}-${chute.initiateurId}-${index}`, kind: CHUTE_VOLONTAIRE_KIND, label: dataLabel(test.label),
    difficulty: test.difficulty,
    porteurs: sauteurs.map(({ actor }) => ({ actor, ligne: { test } })),
    stake,
    meta: { chute },
  });
}

/** La déclaration de l'étape `step` jointe à la chute de son `meta`, puis la suite de la chaîne au but de la séquence
 *  en cours, ou le règlement quand personne ne tente. Sans choix, c'est l'initiateur qui annule : la chute n'a pas lieu.
 *  Patron `combatFlow.appliquerLaDeclarationDeContreSort`. LDB 15 l.82 */
function appliquerLaDeclarationDeChute(get: Get, set: Set, step: CascadeStep): void {
  const voie = VOIES_DE_CHUTE.find((v) => v.key === step.chosen);
  if (!voie) return;
  const chute = garanti(step.meta?.chute, step.id, 'chute déclarée');
  const suite: ChuteVolontaire = { ...chute, tombants: chute.tombants.map((d) => (d.id === step.actorId ? { id: d.id, tenter: voie.tenter, suspendre: voie.suspendre } : d)) };
  const fabrique = suiteDeLaChute(get, suite);
  if (fabrique) pushStep(set, fabrique, purposeDeLaCascadeEnCours);
  else reglerLaChute(get, set, suite, []);
}

/** Les TOMBANTS d'une chute volontaire : combat = l'actif seul ; exploration = le groupe
 *  (`effectTargets(s, 'groupe')`), l'initiateur en tête. */
function tombantsDe(get: Get, battle: BattleState | null, initiateur: Combatant): Combatant[] {
  if (battle) return [initiateur];
  const groupe = effectTargets(get(), 'groupe');
  return [initiateur, ...groupe.filter((c) => c.id !== initiateur.id)];
}

/** La case d'arrivée d'un franchissement (`planFranchissement`) est-elle interdite au mobile en combat ?
 *  Transit bloqué OU arrêt interdit — les deux ensembles du `MoveEnv` (on ne finit jamais sur une autre
 *  créature, `combatGeometry.ts:cannotStopOn`). */
function arriveeOccupee(battle: BattleState, mover: Combatant, to: Pt, cat: Catalogue): boolean {
  const env = moveEnv(battle, mover, cat);
  const k = tileKey(to.x, to.y, to.z ?? 0);
  return env.blocked.has(k) || !!env.noStop?.has(k);
}

/** SOLDE de l'Action/du Mouvement d'un tour à la tentative de saut (`reglerLaChute`) — nommé pour être
 *  joué AVANT l'atterrissage, là où il ne dépend d'aucun dé (LDB 13 l.86-88). `mouvement` = cases
 *  dépensées (`mouvementDeLaChute`). */
function soldeDeLAction(get: Get, set: Set, actionSpent: boolean, mouvement: number): void {
  const bB = get().battle;
  if (get().mode === 'battle' && bB) {
    set({ battle: { ...bB, acted: actionSpent ? true : bB.acted, action: null, movementUsed: (bB.movementUsed ?? 0) + mouvement, movedPreAction: bB.movedPreAction || !bB.acted, reachable: new Map(), preview: null } });
  }
  bus.emit(EVT.SCENE_DIRTY);
}

/** Le corps de chaque geste déplaçant, le geste accordé (`gesteDArete`), depuis la case du mobile. */
type CorpsDuFranchissement = (get: Get, set: Set, verdict: GesteOuvert, from: Pt, to: Pt) => void;

const CORPS_DU_FRANCHISSEMENT: Readonly<Record<GesteDeplacant, CorpsDuFranchissement>> = {
  escalade: (get, set, verdict, from, vers) => {
    const { mobile: mover, scene, battle } = verdict;
    const cat = get().catalogue;
    // L'arrivée se relit au pas (`escaladeDuPas`), comme la chute la relit à son plan (`planFranchissement`).
    const escalade = escaladeDuPas(scene, from, vers, cat);
    if (!escalade) throw new Error('franchirLArete : l’arête d’escalade ne porte pas de grimpe');
    const to = escalade.arrivee;
    // Grimpeur (LDB 15 l.57) : porté par le mobile du geste (`gesteDArete`). Grimpant
    // (LDB 85 l.160-162, créature, combat seulement) : `autoClimb` dispense de tout Test — et de la garde
    // `requiresGrimpeur`, réservée au Talent joueur (`planClimb` arbitre `autoSucceed`, réf ci-dessous).
    const hasGrimpeur = effectiveTalents(mover, cat).some((tl) => tl.talentId === 'grimpeur' && tl.times > 0);
    const autoClimb = !!battle && hasAutoClimb(mover.traits, cat);
    const appuiAdmissible = battle ? (appui: Pt) => !arriveeOccupee(battle, mover, appui, get().catalogue) : undefined;
    const plan = planClimb(scene, from, to, hasGrimpeur, { fallerId: battle ? mover.id : undefined, autoSucceed: autoClimb, appuiAdmissible }, cat);
    if (!plan) throw new Error('franchirLArete : l’arête d’escalade ne porte pas de grimpe');
    if (plan.kind === 'impossible') return void refuserGeste(get, set, t('climb.tooHard', { name: nomDe(mover) }));
    if (!isWalkable(scene, to.x, to.y, to.z ?? 0)) return void refuserGeste(get, set, t('climb.sommetInaccessible', { name: nomDe(mover) }));
    if (battle) {
      // LDB 85 l.162 · LDB 15 l.55
      const cost = hasClimbFullSpeed(mover.traits, cat) ? 1 : mouvementDEscalade(scene, from, to, sceneMetresPerTile(scene));
      if (movementRemaining(battle, mover, sceneMetresPerTile(scene)) < cost) return void refuserGeste(get, set, t('climb.mouvementInsuffisant', { name: nomDe(mover), cout: cost }));
      if (plan.kind === 'test' && battle.acted) return void refuserGeste(get, set, t('climb.actionDejaPrise', { name: nomDe(mover) }));
      if (arriveeOccupee(battle, mover, to, get().catalogue)) return void refuserGeste(get, set, t('franchir.caseOccupee', { name: nomDe(mover) }));
      if (plan.kind === 'free') placeCombatant(mover, scene, to);
      const log = plan.kind === 'free' && plan.auto
        ? [...battle.log, ev('deplacement', ligneDeTexte(t('climb.auto', { name: nomDe(mover) })), mover.id)]
        : battle.log;
      set({ battle: { ...battle, log, acted: plan.kind === 'test' || battle.acted, action: null, movementUsed: (battle.movementUsed ?? 0) + cost, movedPreAction: battle.movedPreAction || !battle.acted, reachable: new Map(), preview: null } });
      bus.emit(EVT.SCENE_DIRTY);
    } else if (plan.kind === 'free') {
      poserLeGroupe(get, set, to);
    }
    if (plan.kind === 'test') {
      const contexte = battle ? combatConditionCtx(mover, {}) : condCtx(get);
      const { flow, escalade } = plan;
      openSkillTest(get, set, flow.test, contexte, flow.reussite, flow.echec, { ...(battle ? { actorId: mover.id } : {}), escalade });
    }
  },
  /** Chute VOLONTAIRE (LDB 15 l.82) : depuis `from` (case du sauteur) vers `to` (case cardinale plus
   *  basse, `planFranchissement`) — geste JOUEUR seulement (IA hors périmètre : elle ne saute jamais). Ouvre la chaîne
   *  des déclarations au but `'test'` (`suiteDeLaChute`) : le tombant non debout chute pleine, celui qu'aucun humain ne
   *  tient prend la voie dominante, à leur naissance ; sans déclaration ni Test, la chute se règle d'emblée. Le
   *  Mouvement que `soldeDeLAction` imputera (`mouvementDeLaChute`) est vérifié ici (le pas, l'allège) et à la
   *  déclaration (la suspension, `refusDeLaSuspension`). */
  chute: (get, set, verdict, from, to) => {
    const { mobile: mover, scene, battle } = verdict;
    const cat = get().catalogue;
    const plan = planFranchissement(scene, from, to);
    if (plan.kind !== 'fall') throw new Error(`franchirLArete : l'arête de chute ne planifie pas de chute (${plan.kind})`);
    if (battle && arriveeOccupee(battle, mover, plan.to, get().catalogue)) return void refuserGeste(get, set, t('franchir.caseOccupee', { name: nomDe(mover) }));
    // Le pas, et l'allège d'une arête franchissable (`mouvementDeLaChute`, patron de l'`enjamber`).
    const cout = mouvementDeLaChute(plan, false, sceneMetresPerTile(scene));
    if (battle && movementRemaining(battle, mover, sceneMetresPerTile(scene)) < cout) return void refuserGeste(get, set, t('fall.mouvementInsuffisant', { name: nomDe(mover), cout }));
    const tombants = tombantsDe(get, battle, mover);
    // Membre VIVANT non debout : maison `chute-tombant-non-debout` (EDO 01 l.231, LDB 15 l.82).
    const nonDebout = tombants.find((c) => !estDebout(c));
    if (nonDebout && regle('chute-tombant-non-debout', cat) !== 'chute-pleine') return void refuserGeste(get, set, t('fall.refus.nonDebout', { name: nomDe(nonDebout) }));
    if (battle) set({ battle: { ...battle, action: null, preview: null } });
    const s = get();
    const saut: ChuteVolontaire = {
      to: plan.to, metres: plan.metres, initiateurId: mover.id,
      ...(plan.suspendu !== undefined ? { suspendu: plan.suspendu } : {}),
      ...(plan.allege !== undefined ? { allege: plan.allege } : {}),
      tombants: [],
    };
    const chute: ChuteVolontaire = {
      ...saut,
      tombants: tombants.map((c) => {
        if (!estDebout(c)) return { id: c.id, tenter: false, suspendre: false };
        if (tenuParUnHumain(s, c.id)) return { id: c.id };
        const { tenter, suspendre } = voieDominante(voiesDuTombant(s, saut, c.id));
        return { id: c.id, tenter, suspendre };
      }),
    };
    const fabrique = suiteDeLaChute(get, chute);
    if (!fabrique) return void reglerLaChute(get, set, chute, []);
    const etape = fabrique(compteurDeSequence(get(), 'test'));
    if (etape) openSequence(get, set, { title: testDeRegle('chute', 'tenter', cat).label, purpose: 'test', steps: [etape] });
  },
  enjamber: (get, set, verdict, from, to) => {
    const { mobile: mover, scene, battle } = verdict;
    const plan = planFranchissement(scene, from, to);
    if (plan.kind !== 'enjamber') throw new Error(`franchirLArete : l'arête franchissable ne planifie pas d'enjambée (${plan.kind})`);
    if (!battle) {
      bus.emit(EVT.ANIM_MOVE, { id: mover.id, path: [verdict.case, plan.to] });
      poserLeGroupe(get, set, plan.to);
      return;
    }
    const cout = mouvementDeLEnjambee(plan.allege, sceneMetresPerTile(scene));
    if (movementRemaining(battle, mover, sceneMetresPerTile(scene)) < cout) return void refuserGeste(get, set, t('enjamber.mouvementInsuffisant', { name: nomDe(mover), cout }));
    if (arriveeOccupee(battle, mover, plan.to, get().catalogue)) return void refuserGeste(get, set, t('franchir.caseOccupee', { name: nomDe(mover) }));
    placeCombatant(mover, scene, plan.to);
    const log = [...battle.log, ev('deplacement', ligneDeTexte(t('enjamber.fait', { name: nomDe(mover) })), mover.id)];
    set({ battle: { ...battle, log, action: null, movementUsed: (battle.movementUsed ?? 0) + cout, movedPreAction: battle.movedPreAction || !battle.acted, reachable: new Map(), preview: null } });
    bus.emit(EVT.SCENE_DIRTY);
  },
};

export function creerActionsDeFranchissement(get: Get, set: Set) {
  return {
    franchirLArete: (vers) => {
      const verdict = gesteDArete(get());
      if ('refus' in verdict) return void refuserGeste(get, set, t(verdict.refus, verdict.vars));
      const de = verdict.case;
      const capacite = capaciteDuPas(verdict.scene, de, vers);
      if (capacite && estDeplacant(capacite)) return CORPS_DU_FRANCHISSEMENT[capacite](get, set, verdict, de, vers);
      const plan = planFranchissement(verdict.scene, de, vers);
      if (plan.kind !== 'none') throw new Error(`franchirLArete : le pas planifie un franchissement (${plan.kind}) que l'arête n'offre pas`);
      refuserGeste(get, set, t(REFUS_FRANCHISSEMENT[plan.raison]));
    },
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [DECLARATION_DE_CHUTE_KIND, CHUTE_VOLONTAIRE_KIND] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [DECLARATION_DE_CHUTE_KIND]: (get, set, step) => {
      appliquerLaDeclarationDeChute(get, set, step);
      return {};
    },
    [CHUTE_VOLONTAIRE_KIND]: (get, set, step) => {
      reglerLaChute(get, set, garanti(step.meta?.chute, step.id, 'chute jetée'), step.participants ?? []);
      return {};
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
};
