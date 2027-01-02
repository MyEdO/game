/**
 * PORTEUR D'UN GESTE D'ARÊTE (#700, #2190) — prédicat UNIQUE de « ce mobile peut-il, maintenant,
 * accomplir ce geste depuis cette case ? ». Lu par l'ACTION (`franchirLArete`, ci-dessous) et par l'OFFRE (`aretesOffertes`, `gestesDExploration.ts`) :
 * afficher et agir ne peuvent pas répondre différemment (`netOwnership.ts`, `pilotedByHuman`).
 *
 * Exploration : le mobile est le meneur DEBOUT (`meneurDeboutDuMonde`), sa case `partyPos`. Combat : le
 * PRÉFIXE du déplacement (`combat/deplacement.ts:mobileDuTour`, celui de `resolveMovement`), sa case `pos`.
 * Le coût propre à chaque geste (Mouvement, Action du Test) reste au geste.
 */
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDeSansObjet } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Jeu } from './etat';
import type { BattleState } from './etatDeBataille';
import type { Combatant } from '../engine/types';
import type { Pt } from './monde/path';
import { capacitesDuPas, caseOpposee, estDeplacant, type AreteUtilisable, type GesteDeplacant } from './aretes';
import { mouvementDeLaChute, type RefusFranchissement, metresRetenus, planFranchissement, mouvementDeLEnjambee, mouvementDEscalade } from './fallMove';
import { type Scene, isWalkable } from './monde/scene';
import { escaladeDuPas } from './monde/escalade';
import { echelleDe, echelleDuFait } from '../geometry/grid';
import { actorIn, corpsDuCouple, inBattleId, meneurDeboutDuMonde, estDebout, porteurParId } from './monde/combatants';
import { garanti } from '../lib/garanti';
import { activeCombatant } from './combat/arme';
import { mobileDuTour, refusDuTour } from './combat/deplacement';
import { gacherLaVisee } from './visee';
import {
  depenserLeMouvement,
  isMount,
  isRider,
  mountOf,
  testDuCavalier,
  echelleDeMarche,
  movementRemaining,
  refusDuMouvement,
  fuitSonAdversaire,
} from './mount';
import { gravir, libererLesMains, metresDuTourDEscalade } from './combat/paroi';
import { memeCase } from './monde/seating';
import { regle } from '../data/schemas/catalogue/catalogue';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import type { ChuteVolontaire } from './pendings/incantation';
import { buildBand } from './bandes';
import { choiceStep, openSequence } from './rollSeam';
import { compteurDeSequence, purposeDeLaCascadeEnCours } from './sequenceOuverte';
import { pushStep } from './cascade';
import type { BuiltCascadeStep } from './stepBrand';
import { tenuParUnHumain } from './sieges';
import type { PartDeTable } from './tablesPosees';
import { dataLabel } from '../data/schemas/dataLabel';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { climbMovementCost, fallFromTest, metresGravis } from '../engine/movement';
import { estJete } from '../engine/tests';
import { issueDeTest } from '../engine/issueDeTest';
import { ouvrirLesDegatsDeChute } from './effets/ops';
import { effectTargets } from './effets/cibles';
import { openSkillTest } from './effets/testDuFlux';
import { combatConditionCtx } from './combat/flowEval';
import { faitsDuLieu } from './faitsDuLieu';
import { placeCombatant, placerLeCouple } from './monde/spawn';
import { applyZoneCrossings } from './combatPlacement';
import { t } from '../i18n';
import { touchActors } from './combatOrParty';
import { arriveeOccupee } from './monde/combatGeometry';
import { bus, EVT } from './bus';
import { surfaceTientLaMain } from './modalArbiter';
import { refuserGeste } from './refusVisible';
import { avecLeContexteDEtat, type FlowTest } from '../engine/flowCore';
import { resoudreFlowTest } from '../engine/decisionDuTest';
import { hasAutoClimb, hasClimbFullSpeed } from '../engine/traits/dispatch';
import { chuteSurEchecDEscalade, planClimb, type EscaladeEnAttente } from './monde/climbMove';
import { barreAuGroupe, gesteDuPortail, poserLeGroupe, type GesteDuPortail } from './marcheDuGroupe';
import { evDuGeste, prolonger } from './combatLog';
import { testDeRegle } from '../engine/reglesChiffrees';
import { featureLevel } from '../engine/combatFeatures/dispatch';
import type { Get, Set } from './flowTypes';
import { entrepris } from './gardesDuTest';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { nomDe } from '../engine/nom';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { ontDeQuoiAccrocher } from '../engine/capabilities';
import type { GestesDe } from './classesDesActions';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Le geste d'un dénivelé : `franchirLArete`, de la case du mobile (l'ancrage) à la case d'en face, par le geste
 *  déplaçant que l'arête offre. */
export type GesteDeDenivele = { verbe: 'franchirLArete'; args: [vers: Pt, geste: GesteDeplacant] };

/** Le geste d'une arête qui déplace le mobile, `null` pour une autre capacité. */
export const gesteDeDenivele = (a: AreteUtilisable): GesteDeDenivele | null =>
  estDeplacant(a.capacite) ? { verbe: 'franchirLArete', args: [caseOpposee(a), a.capacite] } : null;

/** Le geste qu'une arête offre, en verbe du noyau : un dénivelé (`gesteDeDenivele`), le geste de l'accès
 *  (`gesteDuPortail`). */
export function gesteDeLArete(s: Jeu, a: AreteUtilisable): GesteDeDenivele | GesteDuPortail | null {
  const denivele = gesteDeDenivele(a);
  if (denivele) return denivele;
  return a.portail ? gesteDuPortail(s, a.portail) : null;
}

/** Les arêtes offertes : un geste déplaçant n'est offert que si le mobile peut le jouer maintenant (`ouverts`,
 *  `gestesDeplacantsOuverts`). */
export const aretesOffertes = (aretes: readonly AreteUtilisable[], ouverts: boolean): AreteUtilisable[] =>
  ouverts ? [...aretes] : aretes.filter((a) => !estDeplacant(a.capacite));

export type VerdictGeste = { mobile: Combatant; case: Pt } | { refus: RaisonDuRefus };
/** Geste accordé : le mobile, sa case, et le monde où il se joue — `battle` nul hors combat. */
export type GesteOuvert = { mobile: Combatant; case: Pt; scene: Scene; battle: BattleState | null };

/** Le geste d'arête exige d'être à pied : ni monté, ni à bord ; seule la chute à dessein se joue en selle. */
const PIED_A_TERRE = { motif: 'piedATerreRequis', action: { id: 'pied-a-terre' } } as const satisfies RaisonDuRefus;

/** Le motif d'un plan de franchissement refusé (`fallMove.ts:RefusFranchissement`). */
const REFUS_FRANCHISSEMENT = {
  'non-adjacente': 'caseNonVoisine',
  'aucune-surface': 'sansReceptionDuSaut',
  muree: 'passageMure',
  marche: 'simplePas',
} as const satisfies Record<RefusFranchissement, RaisonDuRefus['motif']>;

/** Exploration : le meneur DEBOUT, sur `partyPos`, hors dialogue, aucune fenêtre ne tenant la main (`surfaceTientLaMain`, #4123) — porteur de tout geste d'exploration
 *  du groupe (gestes d'arête, `fouillerLaPiece`). */
export function porteurDExploration(s: Jeu, cat: Catalogue = catalogueDuProcessus()): VerdictGeste {
  if (s.dialogue) return { refus: { motif: 'dialogueEnCours' } };
  if (surfaceTientLaMain(s)) return { refus: { motif: 'mainTenue' } };
  const meneur = meneurDeboutDuMonde(s, cat);
  if (!meneur) return { refus: { motif: 'personneNePeutAgir' } };
  return { mobile: meneur, case: s.partyPos };
}

/** Combat : le préfixe de tout déplacement (`mobileDuTour`), ses refus nommés. */
function porteurDeCombat(s: Jeu & Partial<CatalogueDeLaPartie>, battle: BattleState, enGrimpant: boolean): VerdictGeste {
  const tour = mobileDuTour(s, battle, enGrimpant);
  return 'refus' in tour ? { refus: refusDuTour(tour) } : tour;
}

/** Le corps que le geste déplace : la monture du mobile monté, sinon lui. LDB 14 l.177 */
export const corpsDuGeste = ({ battle, mobile }: GesteOuvert): Combatant => (battle && mountOf(battle, mobile)) ?? mobile;

/** Le geste `geste` du mobile ; sans lui, tout geste déplaçant. */
export function gesteDArete(s: Jeu & Partial<CatalogueDeLaPartie>, geste?: GesteDeplacant): GesteOuvert | { refus: RaisonDuRefus } {
  const { scene } = s;
  if (!scene) return { refus: { motif: 'sansScene' } };
  const battle = s.mode === 'battle' ? s.battle : null;
  const v: VerdictGeste = s.mode === 'exploration'
    ? porteurDExploration(s, catalogueDu(s))
    : battle ? porteurDeCombat(s, battle, geste === 'escalade') : { refus: { motif: 'niExplorationNiCombat' } };
  if ('refus' in v) return v;
  // LDB 14 l.177 ; CRB 032 l.53 ; #2205
  if ((isRider(v.mobile) && geste !== 'chute') || isMount(v.mobile)) return { refus: PIED_A_TERRE };
  return { ...v, scene, battle };
}

/** Le Test de chute tenté consomme l'Action (LDB 13 l.86-88) : refusé quand elle est déjà prise. `tombantId` = le
 *  tombant qui déclare ; lu par les voies qui tentent le Test (`voiesDuTombant`). */
function refusDuTestDeChute(s: Jeu, tombantId: string): RaisonDuRefus | null {
  const b = s.mode === 'battle' ? s.battle : null;
  if (!b?.acted) return null;
  return { motif: 'testSansAction', qui: nomDe(garanti(inBattleId(b, tombantId), tombantId, 'sauteur')), test: 'chute' };
}

/** Se suspendre d'abord coûte, en combat, le Mouvement de `mouvementDeLaChute` : refusé quand le Mouvement restant ne le
 *  couvre pas. Lu par les voies qui se suspendent (`voiesDuTombant`). */
function refusDeLaSuspension(s: Jeu & Partial<CatalogueDeLaPartie>, chute: ChuteVolontaire, tombantId: string): RaisonDuRefus | null {
  const b = s.mode === 'battle' ? s.battle : null;
  if (!b || !s.scene) return null;
  const c = garanti(inBattleId(b, tombantId), tombantId, 'sauteur');
  const echelle = echelleDe(s.scene);
  const cout = mouvementDeLaChute(chute, true, echelleDeMarche(b, c, echelle, catalogueDu(s)), catalogueDu(s));
  return movementRemaining(b, c, echelle, catalogueDu(s), fuitSonAdversaire(b, c, chute.to, echelle)) < cout ? { motif: 'mouvementInsuffisant', qui: nomDe(c), cout, ...echelleDuFait(s.scene), geste: 'seSuspendre' } : null;
}

/** Le mobile peut-il accomplir un geste déplaçant MAINTENANT ? (sélecteur de store, valeur primitive). */
export function gestesDeplacantsOuverts(s: Jeu & Partial<CatalogueDeLaPartie>): boolean {
  return !('refus' in gesteDArete(s));
}

/**
 * Atterrissage d'une chute VOLONTAIRE (LDB 15 l.82 ; CRB 032 l.43 ; EDO 09 l.151) : chaque TOMBANT subit SA hauteur — chute pleine
 * (`metresRetenus`) sans Test, celle de sa rangée jetée dans `rangees` sinon (`fallFromTest`) ; à 0 m ou moins, AUCUN
 * Dégât (bypass EXPLICITE : `applyFall(c,0,rng)` ne garantit PAS 0 dégât seul, cf. son d10). Le Test TENTÉ consomme
 * l'Action (LDB 13 l.86-88, patron de l'`escalade` « surface »). Exploration : le PAS du groupe (`poserLeGroupe`, ses
 * déclencheurs) d'abord, puis une chute par tombant ; combat : le seul tombant, et sa monture avec lui, du même Test. LDB 14 l.177
 */
function reglerLaChute(get: Get, set: Set, chute: ChuteVolontaire, rangees: readonly BatchParticipant[]): void {
  const { scene, mode, battle, catalogue } = get();
  if (!scene) return;
  const chutes = chute.tombants.flatMap((d) => {
    const c = actorIn(get(), d.id);
    const retenus = metresRetenus(chute, d);
    const jet = rangees.find((r) => r.id === d.id)?.result;
    const m = d.tenter && estJete(jet) ? fallFromTest(jet, retenus, catalogue).effectiveMetres : retenus;
    return c ? corpsDuCouple(battle, c).map((corps) => ({ c: corps, m: Math.max(0, m) })) : [];
  });
  // Le tour se solde À LA TENTATIVE (LDB 13 l.86-88 : c'est le Test tenté qui consomme l'Action), donc
  // AVANT l'atterrissage : ce coût ne dépend pas de ce que dira le 1d10 de chute (#1508). Combat : le
  // seul tombant est l'initiateur, son Mouvement est `mouvementDeLaChute`.
  const initiateur = chute.tombants.find((x) => x.id === chute.initiateurId);
  if (mode === 'battle' && battle) {
    const mobile = garanti(inBattleId(battle, chute.initiateurId), chute.initiateurId, 'sauteur');
    const cout = mouvementDeLaChute(chute, initiateur?.suspendre === true, echelleDeMarche(battle, mobile, echelleDe(scene), catalogue), catalogue);
    soldeDeLAction(set, battle, mobile, chute.tombants.some((x) => x.tenter === true), cout, fuitSonAdversaire(battle, mobile, chute.to, echelleDe(scene)), get().catalogue);
  }
  bus.emit(EVT.SCENE_DIRTY);
  if (mode === 'battle') {
    const sauteur = garanti(inBattleId(battle, chute.initiateurId), chute.initiateurId, 'sauteur');
    const depart = { ...garanti(sauteur.pos, sauteur.id, 'case du sauteur') };
    placerLeCouple(battle, scene, sauteur, chute.to, catalogue);
    set(touchActors(get()));
    applyZoneCrossings(get, set, sauteur, depart, [{ ...chute.to }]);
  } else poserLeGroupe(get, set, { ...chute.to });
  // Les 1d10 de TOUS les tombants s'ouvrent ENSEMBLE (`ouvrirLesDegatsDeChute`, patron de l'Effet `fall` à plusieurs
  // cibles et de `collapseStructure`) : la séquence compte d'emblée chaque dé de la chute.
  for (const { c, m } of chutes) {
    if (m > 0) ouvrirLesDegatsDeChute(get, set, c, m);
    else get().ecrireAuJournal(entreeDeSansObjet(nomDe(c), { motif: 'chuteSansDegat' }));
  }
}

/** Le genre d'étape de la déclaration d'un tombant. LDB 15 l.82 ; EDO 09 l.151 */
const DECLARATION_DE_CHUTE_KIND = 'declaration-de-chute';
/** Le genre d'étape de la bande des tombants qui tentent le Test. LDB 15 l.82 */
const CHUTE_VOLONTAIRE_KIND = 'chute-volontaire';

/** Le genre d'étape de la bande des grimpeurs du groupe, hors combat. LDB 15 l.57 */
const ESCALADE_DU_GROUPE_KIND = 'escalade-du-groupe';

/** Les voies d'une déclaration de chute, la DOMINANTE d'abord (celle que prend d'office un tombant qu'aucun humain ne
 *  tient, valeur d'ingénierie : la moindre hauteur, `soldeDeLAction`). LDB 15 l.82 ; EDO 09 l.151 */
const VOIES_DE_CHUTE = [
  { key: 'suspendreTenter', tenter: true, suspendre: true },
  { key: 'tenter', tenter: true, suspendre: false },
  { key: 'suspendreSauter', tenter: false, suspendre: true },
  { key: 'sauter', tenter: false, suspendre: false },
] as const;

/** Les voies offertes au tombant `id` : celles qui se suspendent quand la croisée l'offre, chacune avec son refus
 *  (`refusDuTestDeChute`, `refusDeLaSuspension`) ; « sauter » n'en a jamais. */
function voiesDuTombant(s: Jeu & Partial<CatalogueDeLaPartie>, chute: ChuteVolontaire, id: string) {
  return VOIES_DE_CHUTE.filter((v) => !v.suspendre || chute.suspendu !== undefined).map((v) => {
    const r = (v.tenter ? refusDuTestDeChute(s, id) : null) ?? (v.suspendre ? refusDeLaSuspension(s, chute, id) : null);
    const metres = v.suspendre ? chute.suspendu : chute.metres;
    return { ...v, label: t(`fall.option.${v.key}`, { metres: metres ?? chute.metres }), ...(r ? { refus: r } : {}) };
  });
}

/** La voie dominante ouverte d'une liste de voies (`VOIES_DE_CHUTE`) : « sauter » n'est jamais refusé. */
const voieDominante = <V extends { refus?: RaisonDuRefus }>(voies: readonly V[]): V => garanti(voies.find((v) => !v.refus), 'chute', 'voie ouverte');

/** L'étape suivante de la chaîne de la chute, en fabrique indexée : la déclaration du premier tombant qui n'a pas déclaré
 *  (son « Annuler » sur la seule étape de l'initiateur), sinon la bande de ceux qui tentent le Test ; `null` s'il n'y a
 *  plus rien à déclarer ni à jeter. Patron `combat/contreSort.pousserLaSuiteDuContreSort`. LDB 15 l.82 ; EDO 09 l.151 */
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
      stake: stakeRef('flux', 'chute-choix', { values: { metres: chute.metres } }, s.catalogue),
      meta: { chute },
      ...(declarant.id === chute.initiateurId ? { annulable: {} } : {}),
    });
  }
  const tentants = chute.tombants.filter((d) => d.tenter === true);
  if (!tentants.length) return null;
  const test = testDeRegle('chute', 'tenter', s.catalogue);
  // La suspension est individuelle (EDO 09 l.151), même si tous jettent dans la même bande.
  const sauteurs = tentants.map((d) => ({
    actor: garanti(porteurParId(s, d.id), d.id, 'tombant'),
    metres: metresRetenus(chute, d),
  }));
  const stake = sauteurs.every((p) => p.metres === sauteurs[0].metres)
    ? stakeRef('flux', 'chute-test', { values: { metres: sauteurs[0].metres } }, s.catalogue)
    : stakeRef('flux', 'chute-test-groupe', { values: {
      hauteurs: sauteurs.map(({ actor, metres }) => t('eff.chuteDeLaCible', { name: nomDe(actor), m: metres })).join(' '),
    } }, s.catalogue);
  return (index) => buildBand(get, {
    id: `${CHUTE_VOLONTAIRE_KIND}-${chute.initiateurId}-${index}`, kind: CHUTE_VOLONTAIRE_KIND, label: dataLabel(test.label),
    difficulty: test.difficulty,
    porteurs: sauteurs.map(({ actor }) => ({ actor, ligne: { test: s.battle ? testDuCavalier(s.battle, actor, test, s.catalogue) : test } })),
    stake,
    meta: { chute },
  });
}

/** La déclaration de l'étape `step` jointe à la chute de son `meta`, puis la suite de la chaîne au but de la séquence
 *  en cours, ou le règlement quand personne ne tente. Sans choix, c'est l'initiateur qui annule : la chute n'a pas lieu.
 *  Patron `combat/contreSort.appliquerLaDeclarationDeContreSort`. LDB 15 l.82 */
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

/** La bande de l'escalade du groupe hors combat : le Test de chacun de ceux qui sont debout, de ceux-là seuls qui en ont les moyens quand la paroi
 *  l'exige (`requiertGrimpeur`). LDB 15 l.57 ; MyEdO/game#2217 */
function ouvrirLEscaladeDuGroupe(get: Get, set: Set, meneur: Combatant, test: FlowTest, escalade: EscaladeEnAttente, requiertGrimpeur: boolean): void {
  const { catalogue: cat } = get();
  const grimpeurs = tombantsDe(get, null, meneur).filter((c) => estDebout(c, cat) && (!requiertGrimpeur || aDeQuoiGravir(c, get().party, cat)));
  const label = dataLabel(garanti(test.label, meneur.id, 'libellé de l’escalade'));
  const difficulteDe = (c: Combatant) => resoudreFlowTest(test, { cc: combatConditionCtx(c, {}, faitsDuLieu(get)), sujet: c, catalogue: cat }).difficulty;
  const etape = buildBand(get, {
    id: `${ESCALADE_DU_GROUPE_KIND}-${compteurDeSequence(get(), 'test')}`, kind: ESCALADE_DU_GROUPE_KIND, label,
    difficulty: difficulteDe(meneur),
    porteurs: grimpeurs.map((actor) => ({ actor, difficulty: difficulteDe(actor), ligne: { test } })),
    stake: garanti(test.stake, meneur.id, 'enjeu de l’escalade'),
    meta: { escaladeDuGroupe: escalade },
  });
  if (etape) openSequence(get, set, { title: label, purpose: 'test', steps: [etape] });
}

/** L'issue de l'escalade du groupe : une réussite l'amène à l'arrivée (elle hisse les siens) ; sans réussite, il rejoint
 *  au bas de sa chute celui qui tombe, ou reste à son départ. Chacun de ceux qui tombent subit la sienne, et lui seul.
 *  LDB 15 l.57, l.80-84 ; arbitrage #4188 ; MyEdO/game#2217 */
function denouerLEscaladeDuGroupe(get: Get, set: Set, escalade: EscaladeEnAttente, rangees: readonly BatchParticipant[]): void {
  const { catalogue: cat } = get();
  const issues = rangees.flatMap(({ id, result }) => (estJete(result) ? [{ c: garanti(porteurParId(get(), id), id, 'grimpeur'), roll: result.roll, ...issueDeTest(result, { requis: 0 }, cat) }] : []));
  const chutes = issues.flatMap(({ c, roll, reussi, sl }) => {
    const chute = reussi ? undefined : chuteSurEchecDEscalade(escalade, sl, roll, c, cat);
    return chute ? [{ c, ...chute }] : [];
  });
  if (issues.some((i) => i.reussi)) poserLeGroupe(get, set, escalade.arrivee);
  else if (chutes.length) poserLeGroupe(get, set, chutes[0].to);
  for (const { c, metres } of chutes) ouvrirLesDegatsDeChute(get, set, c, metres);
}

/** SOLDE de l'Action/du Mouvement d'un tour à la tentative de saut (`reglerLaChute`) — nommé pour être
 *  joué AVANT l'atterrissage, là où il ne dépend d'aucun dé (LDB 13 l.86-88). `mouvement` = cases
 *  dépensées (`mouvementDeLaChute`), dont le Move de fuite quand le pas `fuit`. */
function soldeDeLAction(set: Set, battle: BattleState, mobile: Combatant, actionSpent: boolean, mouvement: number, fuit: boolean, cat: Catalogue): void {
  if (actionSpent) gacherLaVisee(battle, activeCombatant(battle), 'action', cat);
  set({ battle: { ...battle, ...depenserLeMouvement(battle, mobile, mouvement, cat, fuit), acted: actionSpent || battle.acted, action: null, reachable: new Map(), preview: null } });
}

/** `c` ouvre-t-il une paroi qui exige Grimpeur : par son Talent, ou par ce que porte l'un des `porteurs` (`ontDeQuoiAccrocher`) ?
 *  LDB 15 l.57 ; LDB 74 l.45 ; CRB 100 l.52 */
const aDeQuoiGravir = (c: Combatant, porteurs: readonly Combatant[], cat: Catalogue): boolean =>
  featureLevel(c, 'grimpeLesParoisReservees', cat) > 0 || ontDeQuoiAccrocher(porteurs);

/** Le corps de chaque geste déplaçant, le geste accordé (`gesteDArete`), depuis la case du mobile. */
type CorpsDuFranchissement = (get: Get, set: Set, verdict: GesteOuvert, from: Pt, to: Pt) => void;

const CORPS_DU_FRANCHISSEMENT: Readonly<Record<GesteDeplacant, CorpsDuFranchissement>> = {
  escalade: (get, set, verdict, from, vers) => {
    const { mobile: mover, scene, battle } = verdict;
    const cat = get().catalogue;
    // L'arrivée se relit au pas (`escaladeDuPas`), comme la chute la relit à son plan (`planFranchissement`).
    const retour = !!mover.escalade && memeCase(vers, from), gravis = mover.escalade?.gravis ?? 0;
    const escalade = escaladeDuPas(scene, from, retour ? mover.escalade!.arrivee : vers, cat);
    if (!escalade) throw new Error('franchirLArete : l’arête d’escalade ne porte pas de grimpe');
    const to = escalade.arrivee;
    // Grimpeur (LDB 15 l.57) : porté par le mobile du geste (`gesteDArete`). Grimpant
    // (LDB 85 l.160-162, créature, combat seulement) : `autoClimb` dispense de tout Test — et de la garde
    // `requiresGrimpeur`, réservée au Talent joueur (`planClimb` arbitre `autoSucceed`, réf ci-dessous).
    const sesMoyens = featureLevel(mover, 'grimpeLesParoisReservees', cat) > 0 || ontDeQuoiAccrocher(battle ? [mover] : get().party);
    const autoClimb = !!battle && hasAutoClimb(mover, cat);
    const appuiAdmissible = battle ? (appui: Pt) => !arriveeOccupee(scene, battle, mover, appui, get().catalogue) : undefined;
    const surEchelle = escalade.seg.climb?.kind === 'ladder';
    const echelle = echelleDe(scene), fuit = !!battle && fuitSonAdversaire(battle, mover, to, echelle);
    const marche = battle ? echelleDeMarche(battle, mover, echelle, cat) : echelle;
    // LDB 85 l.162 · LDB 15 l.55 · CRB 032 l.13
    const cost = !battle ? 0 : hasClimbFullSpeed(mover, cat) ? 1 : retour ? climbMovementCost(gravis, marche) : mouvementDEscalade(scene, from, to, marche) - climbMovementCost(gravis, marche);
    const reste = !battle || refusDuMouvement(battle, mover, echelle, cat, true) ? 0 : movementRemaining(battle, mover, echelle, cat, fuit);
    const parAction = !!battle && !autoClimb && (!surEchelle || (reste <= 0 && cost > 0));
    const plan = planClimb(scene, from, to, sesMoyens, {
      autoSucceed: autoClimb, appuiAdmissible,
      ...(parAction ? { tour: { gain: metresDuTourDEscalade(get, mover, surEchelle), gravis, ...(retour ? { retour: true as const } : {}) } } : {}),
    }, cat);
    if (!plan) throw new Error('franchirLArete : l’arête d’escalade ne porte pas de grimpe');
    if (plan.kind === 'impossible') return void refuserGeste(get, set, { motif: 'paroiTropDifficile', qui: nomDe(mover) });
    if (!isWalkable(scene, to.x, to.y, to.z ?? 0, undefined, cat)) return void refuserGeste(get, set, { motif: 'sommetInaccessible', qui: nomDe(mover) });
    if (battle) {
      const enPartie = surEchelle && !autoClimb && plan.kind === 'free' && reste < cost;
      if (plan.kind === 'free' && !enPartie && reste < cost) return void refuserGeste(get, set, { motif: 'mouvementInsuffisant', qui: nomDe(mover), cout: cost, ...echelleDuFait(scene), geste: 'grimper' });
      if (plan.kind === 'test' && battle.acted) return void refuserGeste(get, set, { motif: 'testSansAction', qui: nomDe(mover), test: 'escalade' });
      if (!retour && arriveeOccupee(scene, battle, mover, to, get().catalogue)) return void refuserGeste(get, set, { motif: 'arriveeOccupee', qui: nomDe(mover) });
      if (plan.kind === 'test' && !surEchelle && !libererLesMains(get, set, mover)) return void refuserGeste(get, set, { motif: 'mainsPrises', qui: nomDe(mover) });
      const accroche = plan.kind === 'free' && (enPartie || !!mover.escalade);
      if (plan.kind === 'test') gacherLaVisee(battle, activeCombatant(battle), 'action', cat);
      else if (!accroche) placeCombatant(mover, scene, to, cat, battle);
      const log = plan.kind === 'free' && plan.auto && !accroche
        ? prolonger(get(), battle.log, [evDuGeste('deplacement', { id: mover.id, nom: nomDe(mover) }, { verbe: 'franchir', passage: 'escalade' })])
        : get().battle!.log;
      set({ battle: { ...get().battle!, ...(plan.kind === 'test' ? { acted: true } : depenserLeMouvement(battle, mover, enPartie ? reste : cost, cat, fuit)), log, action: null, reachable: new Map(), preview: null } });
      if (accroche) return void gravir(get, set, mover, to, enPartie ? metresGravis(reste, marche) : Infinity, retour);
      bus.emit(EVT.SCENE_DIRTY);
      if (plan.kind === 'free') applyZoneCrossings(get, set, mover, from, [to]);
    } else if (plan.kind === 'free') {
      poserLeGroupe(get, set, to);
    }
    if (plan.kind === 'test') {
      const { flow, escalade: tentee } = plan;
      const { test } = avecLeContexteDEtat(flow, cat);
      if (battle) openSkillTest(get, set, test, combatConditionCtx(mover, {}, faitsDuLieu(get)), flow.reussite, flow.echec, { actorId: mover.id, escalade: tentee });
      else ouvrirLEscaladeDuGroupe(get, set, mover, test, tentee, escalade.seg.climb?.requiresGrimpeur === true);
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
    const corps = corpsDuGeste(verdict);
    const plan = planFranchissement(scene, from, to, cat, corps);
    if (plan.kind !== 'fall') throw new Error(`franchirLArete : l'arête de chute ne planifie pas de chute (${plan.kind})`);
    if (battle && arriveeOccupee(scene, battle, corps, plan.to, get().catalogue)) return void refuserGeste(get, set, { motif: 'arriveeOccupee', qui: nomDe(mover) });
    // Le pas, et l'allège d'une arête franchissable (`mouvementDeLaChute`, patron de l'`enjamber`).
    const echelle = echelleDe(scene);
    const cout = battle ? mouvementDeLaChute(plan, false, echelleDeMarche(battle, mover, echelle, cat), cat) : 0;
    if (battle && movementRemaining(battle, mover, echelle, cat, fuitSonAdversaire(battle, mover, plan.to, echelle)) < cout) return void refuserGeste(get, set, { motif: 'mouvementInsuffisant', qui: nomDe(mover), cout, ...echelleDuFait(scene), geste: 'sauter' });
    const tombants = tombantsDe(get, battle, mover);
    // Membre VIVANT non debout : maison `chute-tombant-non-debout` (EDO 09 l.151, LDB 15 l.82).
    const nonDebout = tombants.find((c) => !estDebout(c, cat));
    if (nonDebout && regle('chute-tombant-non-debout', cat) !== 'chute-pleine') return void refuserGeste(get, set, { motif: 'sauteurPasDebout', qui: nomDe(nonDebout) });
    if (battle) set({ battle: { ...battle, action: null, preview: null } });
    const s = get();
    const saut: ChuteVolontaire = {
      to: plan.to, metres: plan.metres, initiateurId: mover.id,
      ...(plan.suspendu !== undefined && corps === mover ? { suspendu: plan.suspendu } : {}),
      ...(plan.allege !== undefined ? { allege: plan.allege } : {}),
      tombants: [],
    };
    const chute: ChuteVolontaire = {
      ...saut,
      tombants: tombants.map((c) => {
        if (!estDebout(c, cat)) return { id: c.id, tenter: false, suspendre: false };
        if (tenuParUnHumain(s, c.id)) return { id: c.id };
        const { tenter, suspendre } = voieDominante(voiesDuTombant(s, saut, c.id));
        return { id: c.id, tenter, suspendre };
      }),
    };
    const fabrique = suiteDeLaChute(get, chute);
    if (!fabrique) return void reglerLaChute(get, set, chute, []);
    const etape = fabrique(compteurDeSequence(get(), 'test'));
    if (etape) openSequence(get, set, { title: dataLabel(testDeRegle('chute', 'tenter', cat).label), purpose: 'test', steps: [etape] });
  },
  enjamber: (get, set, verdict, from, to) => {
    const { mobile: mover, scene, battle } = verdict;
    const { catalogue: cat } = get();
    const plan = planFranchissement(scene, from, to, cat);
    if (plan.kind !== 'enjamber') throw new Error(`franchirLArete : l'arête franchissable ne planifie pas d'enjambée (${plan.kind})`);
    if (!battle) {
      bus.emit(EVT.ANIM_MOVE, { id: mover.id, path: [verdict.case, plan.to] });
      poserLeGroupe(get, set, plan.to);
      return;
    }
    const echelle = echelleDe(scene);
    const cout = mouvementDeLEnjambee(plan.allege, echelleDeMarche(battle, mover, echelle, cat));
    const fuit = fuitSonAdversaire(battle, mover, plan.to, echelle);
    if (movementRemaining(battle, mover, echelle, cat, fuit) < cout) return void refuserGeste(get, set, { motif: 'mouvementInsuffisant', qui: nomDe(mover), cout, ...echelleDuFait(scene), geste: 'enjamber' });
    if (arriveeOccupee(scene, battle, mover, plan.to, get().catalogue)) return void refuserGeste(get, set, { motif: 'arriveeOccupee', qui: nomDe(mover) });
    placeCombatant(mover, scene, plan.to, cat, battle);
    const log = prolonger(get(), battle.log, [evDuGeste('deplacement', { id: mover.id, nom: nomDe(mover) }, { verbe: 'franchir', passage: 'rebord' })]);
    set({ battle: { ...battle, ...depenserLeMouvement(battle, mover, cout, cat, fuit), log, action: null, reachable: new Map(), preview: null } });
    bus.emit(EVT.SCENE_DIRTY);
    applyZoneCrossings(get, set, mover, from, [plan.to]);
  },
};

/** Les actions que `creerActionsDeFranchissement` joue. */
export interface ActionsDeFranchissement {
  /** FRANCHIT l'arête de la case du mobile vers `vers` (case cardinale d'en face) par le `geste` que le joueur choisit
   *  parmi ceux qu'elle offre (`capacitesDuPas`, `aretes.ts`) : du haut d'une escalade, l'escalade ou la chute.
   *  Porteur = le mobile de `gesteDArete`, dont la case se lit dans l'état (exploration : le meneur, le groupe suit ;
   *  combat : l'actif que ce siège mène, héros ou ennemi mené par le siège MJ) ; tout refus est NOMMÉ (`refuserGeste`),
   *  dont un geste que l'arête n'offre pas depuis cette case.
   *  - `escalade` (`WallSeg.climb`, LDB 15 l.53-57) : `ladder` monte d'office (pas de Test) au coût du Mouvement à
   *    ½ vitesse ; `surface` déclenche un Test d'Escalade influençable (cascade RollShell) du mobile, dont l'échec
   *    fait chuter, et consomme l'Action en combat (LDB 13 l.86-88).
   *  - `chute` (LDB 15 l.82) : vers une case plus basse, croisée franchissable comprise, ouvre le choix pré-jet
   *    (Sauter / Tenter le Test `chute`).
   *  - `enjamber` (#700 ; LDB 15 l.55, allège `WallSeg.allege`) : enjamber une croisée de plain-pied ; exploration =
   *    le pas du groupe ; combat = Mouvement seul (1 case + l'allège à ½ vitesse), aucun Test, aucune Action. */
  franchirLArete: (vers: Pt, geste: GesteDeplacant) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  franchirLArete: { classe: 'invité', qui: 'main' },
} as const satisfies GestesDe<ActionsDeFranchissement>;

export function creerActionsDeFranchissement(get: Get, set: Set) {
  return {
    franchirLArete: (vers, geste) => {
      const verdict = gesteDArete(get(), geste);
      if ('refus' in verdict) return void refuserGeste(get, set, verdict.refus);
      const de = verdict.case;
      const { escalade } = verdict.mobile;
      if (escalade) return memeCase(vers, de) || (vers.x === escalade.arrivee.x && vers.y === escalade.arrivee.y) ? CORPS_DU_FRANCHISSEMENT.escalade(get, set, verdict, de, vers) : void refuserGeste(get, set, { motif: 'surLaParoi', qui: nomDe(verdict.mobile) });
      if (!verdict.battle && barreAuGroupe(get(), vers)) return void refuserGeste(get, set, { motif: 'horsDePas' });
      if (capacitesDuPas(verdict.scene, de, vers, get().catalogue, corpsDuGeste(verdict)).includes(geste)) return CORPS_DU_FRANCHISSEMENT[geste](get, set, verdict, de, vers);
      const plan = planFranchissement(verdict.scene, de, vers, get().catalogue, corpsDuGeste(verdict));
      refuserGeste(get, set, { motif: plan.kind === 'none' ? REFUS_FRANCHISSEMENT[plan.raison] : 'franchissementNonOffert' });
    },
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [DECLARATION_DE_CHUTE_KIND, CHUTE_VOLONTAIRE_KIND, ESCALADE_DU_GROUPE_KIND] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [DECLARATION_DE_CHUTE_KIND]: (get, set, step) => {
      appliquerLaDeclarationDeChute(get, set, step);
      return {};
    },
    [CHUTE_VOLONTAIRE_KIND]: entrepris((get, set, step) => {
      reglerLaChute(get, set, garanti(step.meta?.chute, step.id, 'chute jetée'), step.participants ?? []);
      return {};
    }),
    [ESCALADE_DU_GROUPE_KIND]: entrepris((get, set, step) => {
      denouerLEscaladeDuGroupe(get, set, garanti(step.meta?.escaladeDuGroupe, step.id, 'escalade tentée'), step.participants ?? []);
      return {};
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
};
