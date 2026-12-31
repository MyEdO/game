/**
 * Hooks de FRANCHISSEMENT DE ROUND (`roundBoundary`), déclarés dans la table `crochetsDeCombat`
 * (`TABLES`, lue par `combatHooks`) : la séquence de fin de Round vit ICI, chaque effet
 * étant un hook ordonné par `order` (l'ordre RAW est encodé par les valeurs). Les helpers sont appelés
 * dans les closures `run()` (au RUNTIME, quand `runCombatHooks` se déclenche) → pas de souci de cycle à
 * l'import. Le golden `roundBoundary.golden.hors-store.test.ts` fige l'ordre + les tirages RNG byte-pour-byte.
 */
import { campOf } from '../../engine/relations';
import {
  dieStep,
  idDansLaSequence,
  jouerLaSequence,
  monoStep,
  choiceStep,
  pousseSi,
  surfaceDuJet,
  surfaceDuChoix,
  tableStep,
} from '../rollSeam';
import { purposeDeLaCascadeEnCours, pushStep } from '../cascade';
import { stepInteraction } from '../interactionDEtape';
import { type BuiltCascadeStep } from '../stepBrand';
import { ev, journaliser } from '../combatLog';
import { type TestDesigne } from '../../engine/skills';
import type { Difficulty } from '../../engine/types';
import { bonus, effectiveChar } from '../../engine/characteristics';
import {
  poserLEtat,
  hasCondition,
  isOutOfAction,
  COND,
  tickDeath,
  hemorragieImmediate,
  endOfRound,
  pendingPlusExtensions,
  resolvePlusExtension,
  type ProlongationEnAttente,
  removeActiveEffects,
  suffoquerDesLaPose,
} from '../../engine/conditions';
import type { OpsCtx } from '../../engine/ops/contexte';
import { findTableEntry } from '../../engine/tables';
import { prendreEpreuvesDuCumul, tickTraumaEscalation } from '../../engine/trauma';
import { clearPsychOf, refreshAllDefendedPsych } from '../../engine/psychology';
import { bordQuiSepare } from '../monde/shipPostes';
import { prisesDuRound, zonesEnJeu } from '../monde/zones';
import { aCouvertDuPoint, losClear, pointDeVueDe } from '../monde/lineOfSight';
import { voileDuLieu } from '../meteoDuLieu';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { purgeExpiredSummons } from '../summonFlow';
import type { Pt } from '../monde/path';
import {
  fireTriggers,
  sourcesDEtats,
  fireConditionEffects,
} from '../triggeredEffects';
import { regimeDesBlessures } from '../../engine/regimeDesBlessures';
import { drainPendingLog } from '../effets/journal';
import { emettreHorsSurete } from '../effets/ops';
import { emitCombatEvent } from '../combatEvents';
import { jouerLesEvenementsDuRound } from '../effets/declencheurs';
import { tenuesDuRound } from '../objectifDeBataille';
import { jouerLesAttaquesDuDebutDeRound } from './gratuites';
import type { CombatHookCtx } from '../combatHooks';
import { inBattleId } from '../monde/combatants';
import { runPureFlowLines } from './flowEval';
import { routeTriggeredTest, ancreDuDeclencheur, collectRoundEndTestSteps, jouerLaPriseDeZone, jouerLesFinsDEffet } from './triggeredTest';
import { jouerLesTourbillons } from './tourbillon';
import { touchActors } from '../combatOrParty';
import { surnombreSubi } from './surnombre';
import { attendSonDestin } from './hitModifiers';
import { crochetsDeBlessure } from './perteHorsCoup';
import { ouvrirLesTestsDuRound } from './turnHooks';
import { etapeDAgonie } from './agonie';
import {
  collectionDuCatalogue,
  regle,
  type Catalogue,
  entreeDe,
  regleActive,
} from '../../data/schemas/catalogue/catalogue';
import { desDuLieu, fluxDuLieu, rollArcaneTable } from '../../engine/magicEnvironment';
import { domainesPratiques } from '../../engine/grimoire';
import { findArcaneTableById } from '../../data/schemas/catalogue/arcanePhenomena';
import { refCouvre } from '../../data/schemas/grammaire/ref';
import { magieDuLieu } from '../magieDuLieu';
import { windsModFromRoll, hasSecondeVue } from '../../engine/windsOfMagic';
import { deDesVents } from '../../data/schemas/catalogue/vents-tourbillonnants';
import { groupAdvantage } from '../../engine/advantagePool';
import { elanDe, partenaireDElan, perdreLElan, porteLaReserve } from '../../engine/elan';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { t, deElide } from '../../i18n';
import { type Combatant } from '../../engine/types';
import type { BattleState } from '../etat';
import type { CascadeStep } from '../pendings/cascade';
import type { Get, Set as SetFn } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { stepProlonger } from '../rollSeam';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { attirerLesSuspendus } from '../combatPlacement';
import { type EntreeDuJournal } from '../../engine/journal';
import { type Applique, entreeDeFait } from '../../engine/faits';
import { tempsSuspendu } from '../../engine/suspension';
import { hasTraitKey } from '../../engine/traits/dispatch';

/** Test de prolongation de l'offre, celui que la Durée de son Sort nomme (`duration.plus`) ou celui de Force Mentale : SOURCE
 *  UNIQUE du jet PNJ inline, de l'étape héros (`sortProlongeTest`) et du libellé de son choix (`opt.tenterProlonger`).
 *  LDB 47 l.309 ; ADE3 56 l.21 */
function testDeProlongation({ sourceSpellId }: ProlongationEnAttente, cat: Catalogue): { test: TestDesigne; difficulty: Difficulty } {
  const duree = entreeDe('spells', sourceSpellId, cat)?.duration;
  const plus = duree?.kind === 'rounds' || duree?.kind === 'clock' ? duree.plus : undefined;
  return typeof plus === 'object' ? { test: { skill: plus.skill }, difficulty: plus.difficulty } : { test: { characteristic: 'force-mentale' }, difficulty: 'intermediaire' };
}
const PERCEPTION: TestDesigne = { skill: { id: 'perception' } };

// ============================================================================================
// Séquence de franchissement de Round : crochets `onRoundEnd` ordonnés par `order`, que le golden
// `roundBoundary.golden.hors-store.test.ts` fige (ordre et tirages).
// ============================================================================================

/** Hors d'action, `c` vit-il encore ses États : Inconscient, en vie, dans la rencontre, sa mort non suspendue. */
const vitSesEtats = (get: Get, c: Combatant): boolean =>
  !c.dead && !c.outOfRencontre && !attendSonDestin(get(), c) && hasCondition(c, COND.inconscient);

/** Le Test de récupération d'un porteur piloté est collecté par `collectHeroRoundEndUpkeep`.
 *  L'Inconscient en vie ne joue que ses États (`vitSesEtats`). LDB 16 l.70-84, l.105 ; CRB 042 l.41-55, l.101-103 */
function effetsDuPorteurEnFinDeRound(get: Get, set: SetFn, c: Combatant): EntreeDuJournal[] {
  const { catalogue } = get();
  const ctx = { set, deferInteractiveTest: true };
  delete c.perteDeFinDeRound; // CRB 042 l.13
  if (!isOutOfAction(c, catalogue)) return fireTriggers(get, c, 'onRoundEnd', ctx);
  return vitSesEtats(get, c) ? fireConditionEffects(get, c, 'onRoundEnd', ctx) : [];
}

/** DÉBUT DE ROUND, chemin UNIQUE du Round 1 (`lancerLeCombat`) et du franchissement (crochet `fire-round-start-triggers`) :
 *  les évènements de la rencontre dus à ce Round `round` (`jouerLesEvenementsDuRound`), puis, pour chaque combattant en action, `onRoundStart` émis par le bus (#316) pour lui seul, l'incident d'une réserve hors de sa
 *  plage sûre (`emettreHorsSurete`), puis les entrées que ses Flows ont
 *  mises en file différée (`enfilerAuJournal`) — le journal suit l'ordre des porteurs —, enfin les attaques gratuites de ce moment
 *  (`jouerLesAttaquesDuDebutDeRound`). Un hors-combat n'y réagit pas : le
 *  dispatcher autorise `on:'soi'` sur un hors-combat. */
export function fireRoundStartTriggers(get: Get, set: SetFn, sink: CombatHookCtx['sink'], round: number): void {
  jouerLesEvenementsDuRound(get, set, round);
  const { battle: ouvert, scene, catalogue: cat } = get();
  if (ouvert) attirerLesSuspendus(ouvert, scene, cat);
  for (const { id } of get().battle?.combatants ?? []) {
    const { battle, catalogue } = get();
    const c = inBattleId(battle, id);
    if (!c || isOutOfAction(c, catalogue)) continue;
    emitCombatEvent('onRoundStart', { get, set, battle, audience: [c], sink });
    emettreHorsSurete(get, set, c);
    for (const e of drainPendingLog(get, set)) sink(e.entree, inBattleId(battle, e.actorId ?? '') ?? c);
  }
  jouerLesAttaquesDuDebutDeRound(get, set);
}

/** Sur chaque porteur d'un Trait que la table des Vents nomme, lève les effets du tirage précédent et joue ceux de la rangée
 *  de `roll`. SWC 06 l.69-79 */
function effetsDesVents(battle: BattleState, roll: number, catalogue: Catalogue, idNeuf: OpsCtx['idNeuf']): { entree: EntreeDuJournal; porteur: Combatant }[] {
  const rangees = collectionDuCatalogue('ventsTourbillonnants', catalogue);
  const tiree = findTableEntry(rangees, roll);
  const nommes = new Set(rangees.flatMap((r) => (r.effects ?? []).map((e) => e.trait.id)));
  return battle.combatants.flatMap((c) => [...nommes].filter((id) => hasTraitKey(c, id)).flatMap((id) => {
    const lignes: EntreeDuJournal[] = [];
    removeActiveEffects(c, (e) => e.source?.kind === 'trait' && e.source.id === id, lignes, catalogue);
    for (const { trait, ops } of tiree.effects ?? []) {
      if (trait.id === id) lignes.push(...runPureFlowLines(c, c, { kind: 'effet', effet: { type: 'ops', ops } }, { idNeuf, auteurId: c.id, catalogue, source: { kind: 'trait', id } }));
    }
    return lignes.map((entree) => ({ entree, porteur: c }));
  }));
}

/** Joue la force des Vents Tourbillonnants du combat, un dé du monde que le MJ seul lit, puis le Test de Perception Facile de
 *  chaque combattant en action à Seconde vue, dont une réussite la dit à son camp. LDB 46 l.182-192 */
export function tirerLesVents(get: Get, set: SetFn): void {
  const { battle, catalogue } = get();
  if (!battle) return;
  const icon = 'magie/puissance';
  const steps: BuiltCascadeStep[] = [];
  pousseSi(steps, dieStep({
    id: idDansLaSequence(get, 'forceDesVents', 'combat'), kind: 'forceDesVents', worldOwner: true, auMJ: true, icon, label: t('step.ventsDuLancement'),
    spec: deDesVents(catalogue), stake: combatStakeRef('vents-tourbillonnants-table', undefined, catalogue), meta: { differeLaSuite: true },
  }));
  for (const c of battle.combatants) {
    if (isOutOfAction(c, catalogue) || !hasSecondeVue(c, catalogue)) continue;
    pousseSi(steps, monoStep({
      id: idDansLaSequence(get, `ventsReperes-${c.id}`, 'combat'), kind: 'ventsReperes', actor: c, icon, label: t('step.ventsReperes'), difficulty: 'facile',
      ligne: { test: { ...PERCEPTION, contexte: 'secondeVue' } }, stake: combatStakeRef('vents-reperes', undefined, catalogue), meta: { differeLaSuite: true },
    }, catalogue));
  }
  jouerLaSequence(get, set, { title: t('step.ventsDuLancement'), icon, purpose: 'combat', steps });
}

/** Tire le dé du Round de chaque phénomène du lieu dont le DR en dépend (`desDuLieu`) pour l'un des combattants en action. VDM 87 l.63, l.69 */
export function tirerLesDesDuLieu(get: Get, set: SetFn): void {
  const { battle, catalogue } = get();
  if (!battle) return;
  if (battle.desDuLieu) set({ battle: { ...battle, desDuLieu: undefined } });
  const dus = new Map(battle.combatants.flatMap((c) => (isOutOfAction(c, catalogue) ? [] : desDuLieu(magieDuLieu(get(), c), catalogue).map((d) => [d.id, d] as const))));
  if (!dus.size) return;
  const icon = 'magie/puissance';
  const steps: BuiltCascadeStep[] = [];
  for (const { id, label, faces } of dus.values()) {
    pousseSi(steps, dieStep({
      id: idDansLaSequence(get, `deDuLieu-${id}`, 'combat'), kind: 'deDuLieu', worldOwner: true, icon, label: dataLabel(label),
      spec: { n: 1, sides: faces }, stake: combatStakeRef('de-du-lieu', undefined, catalogue), meta: { differeLaSuite: true, phenomene: id },
    }));
  }
  jouerLaSequence(get, set, { title: t('step.deDuLieu'), icon, purpose: 'combat', steps });
}

/** Tire le Flux magique du Round où souffle une Tempête de Magie (`fluxDuLieu`), puis ouvre le Test de Focalisation de chaque combattant
 *  en action qui tient un appui arcanique. VDM 85 l.84 */
export function tirerLeFlux(get: Get, set: SetFn): void {
  const { battle, catalogue } = get();
  if (!battle) return;
  if (battle.fluxMagique !== undefined) set({ battle: { ...battle, fluxMagique: undefined } });
  const sousLeFlux = battle.combatants.flatMap((c) => {
    const lieu = isOutOfAction(c, catalogue) ? null : fluxDuLieu(magieDuLieu(get(), c), catalogue);
    return lieu ? [{ c, ...lieu }] : [];
  });
  if (!sousLeFlux.length) return;
  const icon = 'magie/puissance';
  const steps: BuiltCascadeStep[] = [];
  pousseSi(steps, tableStep({
    id: idDansLaSequence(get, 'fluxMagique', 'combat'), kind: 'fluxMagique', worldOwner: true, icon, label: t('step.fluxMagique'),
    table: { tableId: sousLeFlux[0].tableId }, stake: combatStakeRef('flux-magique', undefined, catalogue), meta: { differeLaSuite: true },
  }));
  for (const { c, controle } of sousLeFlux) {
    const [forte] = (c.skills ?? []).filter((x) => refCouvre({ id: 'focalisation' }, x)).sort((a, b) => b.advances - a.advances);
    if (!controle || !forte) continue;
    pousseSi(steps, monoStep({
      id: idDansLaSequence(get, `fluxControle-${c.id}`, 'combat'), kind: 'fluxControle', actor: c, icon, label: t('step.fluxControle'), difficulty: controle,
      ligne: { test: { skill: { id: forte.id, spec: forte.spec } } }, stake: combatStakeRef('flux-controle', undefined, catalogue), meta: { differeLaSuite: true },
    }, catalogue));
  }
  jouerLaSequence(get, set, { title: t('step.fluxMagique'), icon, purpose: 'combat', steps });
}

/** Le choix du Flux magique que `porteur` tient de son appui arcanique ; à défaut, celui de l'un de ses Domaines. VDM 85 l.84 */
function choixDuFlux(get: Get, porteur: Combatant): BuiltCascadeStep | undefined {
  const { battle, catalogue } = get();
  const lieu = fluxDuLieu(magieDuLieu(get(), porteur), catalogue);
  if (!lieu) return undefined;
  const rangees = findArcaneTableById(lieu.tableId, catalogue).entries;
  const siens = domainesPratiques(porteur, catalogue);
  const favorise = ({ domains }: (typeof rangees)[number]): boolean => !!domains?.some((d) => siens.includes(d));
  const tire = battle?.fluxMagique === undefined ? undefined : rollArcaneTable(lieu.tableId, battle.fluxMagique, catalogue);
  return choiceStep({
    id: idDansLaSequence(get, `fluxChoisi-${porteur.id}`, 'combat'), kind: 'fluxChoisi', icon: 'magie/puissance', label: t('step.fluxControle'), actorId: porteur.id,
    options: [{ key: 'garder', label: t('step.fluxGarde') }, ...rangees.map((x) => ({ key: String(x.min), label: dataLabel(x.label) }))],
    defaultChoice: tire && favorise(tire) ? 'garder' : String(rangees.find(favorise)?.min ?? 'garder'),
    stake: combatStakeRef('flux-controle', undefined, catalogue), meta: { differeLaSuite: true },
  });
}

/** Seuil de la règle optionnelle « Se fatiguer » (LDB 16 l.97). Inerte tant que `combat-se-fatiguer` est
 *  inactive (aucun tirage RNG consommé → franchissement de Round iso-comportement). */
function fatigueThreshold(c: Combatant, catalogue: Catalogue): number {
  return bonus(effectiveChar(c, 'endurance', catalogue));
}
/** Conséquence d'un Test de Résistance « se-fatiguer ». LDB 16 l.97 */
function fatigueApply(c: Combatant, success: boolean, sl: number, catalogue: Catalogue): Applique {
  if (success) {
    c.effortRounds = Math.max(0, (c.effortRounds ?? 0) - Math.max(0, sl));
    return [];
  }
  c.effortRounds = 0;
  return poserLEtat(c, COND.extenue, 1, catalogue);
}

// ============================================================================================
// JETS D'UPKEEP de fin de Round concernant un HÉROS → étapes de CASCADE influençable (Chance/
// Résilience), fusionnées dans la cascade de fin de Round (cf. combat/passageDuTour `openRoundEndCascade`).
// Les ENNEMIS restent résolus sans fenêtre dans les hooks ci-dessus (IA, en masse). Le JET d'une étape
// est kind-agnostique (`FLOWS.cascade` → Test +0 sur `step.target`) ; l'APPLIER ci-dessous interprète
// `step.result` par `kind`. Module feuille : il n'importe aucun module du flux (`enchainement`, `coup`…).
// ============================================================================================

/**
 * Tests d'upkeep de fin de Round DUS pour le héros `c` ce Round, en ÉTAPES de cascade (jumeau des
 * collecteurs de Psychologie). Ordre : Empoisonné → récupération du Brisé → se-fatiguer (du plus
 * mécanique au plus optionnel). Le retrait « caché » du Brisé et l'Exténué SANS-Test sont appliqués par le
 * hook `end-of-round` ; seuls les Tests réellement dus deviennent ici des étapes influençables.
 *
 * Étapes MINTÉES par la porte (#1262) : `monoStep`/`choiceStep` posent la possession (`actorId`), la
 * surface (`interactive`) et la ligne (`rollStep`).
 */
export function collectHeroRoundEndUpkeep(get: Get, c: Combatant): BuiltCascadeStep[] {
  // Étapes de cascade SEULEMENT pour un porteur SURFACÉ : ses Tests sous `surfaceDuJet`, ses choix sous `surfaceDuChoix`.
  // Sinon il est auto-résolu COMME un monstre, sans fenêtre, dans les hooks ci-dessus, qui portent le prédicat MIROIR.
  const { catalogue } = get();
  const siennes = (etapes: BuiltCascadeStep[]) => etapes.filter((st) => attendSonPorteur(get, st, c));
  if (vitSesEtats(get, c)) return siennes(collectRoundEndTestSteps(get, c, sourcesDEtats(c, catalogue)));
  if (isOutOfAction(c, catalogue)) return [];
  const steps: BuiltCascadeStep[] = [];
  // 0) Récupération d'États en DONNÉES (Empoisonné Résistance LDB 16 l.70-72 ; plus tard En Flammes/Sonné) —
  //    chaque État porté dont la donnée déclare un `effects: onRoundEnd` à nœud `test` devient une étape
  //    `testDeclenche` INFLUENÇABLE, bâtie depuis la MÊME donnée que la voie inline (ennemi/auto) et hors-combat
  //    (`simpleTriggeredTestStep`). Les DÉGÂTS périodiques ont DÉJÀ été appliqués par le dispatcher (hook
  //    `end-of-round`) ; seul le TEST passe en cascade. En TÊTE (physiologique).
  steps.push(...collectRoundEndTestSteps(get, c));
  // (Mâchoires d'acier n'est PAS un Test de fin de Round : c'est un effet `onGainCondition` data-driven,
  //  déclenché à l'acquisition du Sonné — cf. talents.json + brique `combat/triggeredTest`.)
  // (Récupération du Brisé : en DONNÉES — son retrait « caché » + Exténué SANS-Test sont appliqués
  //  par le hook `end-of-round` (effet A), et son Test de Calme arrive ci-dessus via collectConditionRecoverySteps.)
  pousseSi(steps, etapeDeFatigue(get, c));
  if (aSonPilote(get, c)) steps.push(...etapesDeProlongation(get, c, pendingPlusExtensions(c)));
  return siennes(steps);
}

// (La Résistance à l'Empoisonné passe par l'applier GÉNÉRIQUE : son étape est de kind `testDeclenche`,
//  résolue par l'applier `testDeclenche` de la brique cadence-aware — la branche `success`/`fail` de la donnée
//  (retire 1+DR, puis Exténué si vidé) y est rejouée.)

// (La récupération du Brisé passe par l'applier GÉNÉRIQUE : son étape est de kind `testDeclenche`,
//  résolue par l'applier `testDeclenche` de la brique cadence-aware — la branche `success`/`fail` de la donnée
//  (retire 1+DR, puis Exténué si vidé) y est rejouée.)

/** L'étape de fin de Round `etape` attend-elle son porteur `c` : son choix (`surfaceDuChoix`) ou son jet (`surfaceDuJet`) ? Sinon
 *  les crochets de fin de Round la jouent. */
const attendSonPorteur = (get: Get, etape: CascadeStep, c: Combatant): boolean => (stepInteraction(etape) === 'choix' ? surfaceDuChoix : surfaceDuJet)(get, c.id);

/** Le Test de Résistance de `c` au seuil de l'effort soutenu, compté par le crochet `se-fatiguer`. LDB 16 l.97 */
function etapeDeFatigue(get: Get, c: Combatant): BuiltCascadeStep | undefined {
  const { catalogue } = get();
  if (!regle('combat-se-fatiguer', catalogue) || isOutOfAction(c, catalogue) || tempsSuspendu(c) || (c.effortRounds ?? 0) < fatigueThreshold(c, catalogue)) return undefined;
  return monoStep({
    id: `fatigue-${c.id}`, kind: 'fatigue', icon: 'etat/extenue', label: t('step.effortSoutenu'),
    actor: c, ligne: { test: { skill: { id: 'resistance' }, contexte: 'etat' } }, difficulty: 'intermediaire',
    stake: combatStakeRef('combat-fatigue', undefined, catalogue),
  }, catalogue);
}

/** Le Test qui prolonge le Sort de `offre` sur `c`. LDB 47 l.309 */
function etapeDuTestDeProlongation(c: Combatant, offre: ProlongationEnAttente, rang: number, catalogue: Catalogue): BuiltCascadeStep | undefined {
  const { test, difficulty } = testDeProlongation(offre, catalogue);
  const { sourceSpellId, casterId } = offre;
  return monoStep({
    id: `sortProlongeTest-${c.id}-${cleDuSort(offre)}-${rang}`, kind: 'sortProlongeTest',
    actor: c, ligne: { test }, difficulty,
    icon: 'navigation/des', label: stepProlonger(dataLabel(offre.label)),
    meta: { sourceSpellId, casterId, differeLaSuite: true }, stake: combatStakeRef('combat-sort-prolonge', { entryId: sourceSpellId }, catalogue),
  }, catalogue);
}

/** `c` garde (`tenue`) ou perd le Sort de `offre` ; rend le journal et les fins d'effet. LDB 47 l.309 */
function trancherLaProlongation(get: Get, set: SetFn, c: Combatant, offre: ProlongationEnAttente, tenue: boolean): EntreeDuJournal[] {
  const { journal, echus } = resolvePlusExtension(c, offre, tenue, get().catalogue);
  const fins = jouerLesFinsDEffet(get, set, c, echus);
  set(touchActors(get()));
  return [...journal, ...fins];
}

/** Le porteur `c` tranche-t-il lui-même ses offres de fin de Round : son choix attend un siège (`surfaceDuChoix`) et il est en
 *  action. Sinon ses offres de prolongation se tranchent sans lui (`prolongerSansPilote`). LDB 16 l.113 */
function aSonPilote(get: Get, c: Combatant): boolean {
  return surfaceDuChoix(get, c.id) && !isOutOfAction(c, get().catalogue);
}

/** Les étapes de CHOIX « Durée + », une par Sort (sort, lanceur) de `offres` ; « Oui » pousse le Test de Force Mentale
 *  (`sortProlongeChoix`). LDB 47 l.309 */
function etapesDeProlongation(get: Get, c: Combatant, offres: readonly ProlongationEnAttente[]): BuiltCascadeStep[] {
  const { catalogue } = get();
  const steps: BuiltCascadeStep[] = [];
  for (const offre of offres) {
    const { sourceSpellId, casterId, label } = offre;
    pousseSi(steps, choiceStep({
      id: `sortProlongeChoix-${c.id}-${cleDuSort(offre)}`, kind: 'sortProlongeChoix', actorId: c.id,
      icon: 'interface/reflexion', label: stepProlonger(dataLabel(label), true),
      options: [{ key: 'oui', label: t('opt.tenterProlonger', { de: deElide(testSkillLabel(testDeProlongation(offre, catalogue).test, catalogue)!), quoi: label }) }, { key: 'non', label: t('opt.renoncer') }],
      defaultChoice: 'non',
      meta: { sourceSpellId, casterId, differeLaSuite: true },
    }));
  }
  return steps;
}

/** Les offres de `c` tranchées sans pilote : refusées s'il est hors d'action, sinon tentées. Rend les refus. LDB 47 l.309 ; LDB 16 l.113 */
function prolongerSansPilote(get: Get, set: SetFn, c: Combatant, offres: readonly ProlongationEnAttente[]): EntreeDuJournal[] {
  const { catalogue } = get();
  if (isOutOfAction(c, catalogue)) return offres.flatMap((offre) => trancherLaProlongation(get, set, c, offre, false));
  const steps = offres.flatMap((offre, rang) => etapeDuTestDeProlongation(c, offre, rang, catalogue) ?? []);
  jouerLaSequence(get, set, { title: t('step.finDeRound'), icon: 'temps/heure', purpose: get().battle ? 'combat' : 'upkeep', steps });
  return [];
}

/** Les offres de prolongation dues de `c` hors combat : poussées en étapes à son siège s'il a son pilote (`aSonPilote`),
 *  tranchées sans lui sinon ; rend le journal de ce qui s'est tranché. LDB 47 l.309 ; LRCC 23 l.107 */
export function offrirLesProlongations(get: Get, set: SetFn, c: Combatant, offres: readonly ProlongationEnAttente[]): EntreeDuJournal[] {
  if (!aSonPilote(get, c)) return prolongerSansPilote(get, set, c, offres);
  for (const etape of etapesDeProlongation(get, c, offres)) pushStep(set, (i) => ({ ...etape, id: `${etape.id}-${i}` }), ancreDuDeclencheur);
  return [];
}

/** Clé d'id d'étape d'UN Sort (sort, lanceur), au séparateur de `sortsActifs` (`engine/dispel`). */
function cleDuSort(o: ProlongationEnAttente): string {
  return o.casterId !== undefined ? `${o.sourceSpellId}@${o.casterId}` : o.sourceSpellId;
}

/** Retrouve l'offre de prolongation (effets GELÉS d'un Sort) visée par une étape « Durée + », par les ids STABLES
 *  du sort et de son lanceur (`sourceSpellId`, `casterId`, #142 — jamais le `label`, affichage). */
function findAwaitingExtension(hero: Combatant, step: CascadeStep): ProlongationEnAttente | undefined {
  const spellId = step.meta?.sourceSpellId;
  if (!spellId) return undefined;
  const casterId = step.meta?.casterId;
  return pendingPlusExtensions(hero).find((o) => o.sourceSpellId === spellId && o.casterId === casterId);
}

/** CRB 038 l.92+144+252. L'épreuve d'amputation reste une conséquence de la plaie. */
export function jouerLEscaladeDesTraumas(get: Get, set: SetFn, c: Combatant, phase: 'combat' | 'horsCombat' = 'combat'): EntreeDuJournal[] {
  const { catalogue, forgerUnId } = get();
  if (tempsSuspendu(c)) return []; // ADE3 47 l.57
  const lignes = tickTraumaEscalation(c, catalogue, phase);
  for (const { flow, critiqueId, regenerable, location } of prendreEpreuvesDuCumul(c)) {
    routeTriggeredTest(get, set, c, c, flow, {
      idNeuf: forgerUnId, auteurId: null, regenerable,
      ...(critiqueId ? { critiqueId, location, origineDuCoup: 'critique' } : {}),
    }, true);
  }
  return lignes;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['forceDesVents', 'ventsReperes', 'fluxMagique', 'fluxControle', 'fluxChoisi', 'deDuLieu', 'fatigue', 'sortProlongeChoix', 'sortProlongeTest'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** LDB 46 l.186-192 ; SWC 06 l.69-79 */
    forceDesVents: (get, set, step) => {
      const { battle, catalogue, forgerUnId } = get();
      const roll = step.de?.result?.total;
      if (!battle || roll === undefined) return;
      const lignes = effetsDesVents(battle, roll, catalogue, forgerUnId);
      set({ battle: { ...battle, windsOfMagic: { roll, mod: windsModFromRoll(roll, catalogue), connusDe: [] } } });
      journaliser(get, set, [], 'etat', { extra: lignes.map(({ entree, porteur }) => ev('etat', entree, porteur.id)) });
    },
    /** LDB 46 l.184 */
    ventsReperes: (get, set, step, porteur) => {
      const { battle } = get();
      const vents = battle?.windsOfMagic;
      if (vents && porteur && step.result?.success) set({ battle: { ...battle, windsOfMagic: { ...vents, connusDe: [...new Set([...vents.connusDe, campOf(porteur)])] } } });
    },
    /** VDM 85 l.84 */
    fluxMagique: (get, set, step) => {
      const { battle } = get();
      const roll = step.table?.result?.roll;
      if (battle && roll != null) set({ battle: { ...battle, fluxMagique: roll } });
    },
    fluxControle: (get, set, step, porteur) => {
      if (porteur && step.result?.success) pushStep(set, () => choixDuFlux(get, porteur), purposeDeLaCascadeEnCours);
    },
    fluxChoisi: (get, set, step) => {
      const { battle } = get();
      if (battle && step.chosen !== undefined && step.chosen !== 'garder') set({ battle: { ...battle, fluxMagique: Number(step.chosen) } });
    },
    /** VDM 87 l.63, l.69 */
    deDuLieu: (get, set, step) => {
      const { battle } = get();
      const de = step.de?.result?.total, id = step.meta?.phenomene;
      if (battle && de !== undefined && id !== undefined) set({ battle: { ...battle, desDuLieu: { ...battle.desDuLieu, [id]: de } } });
    },
    fatigue: (get, set, step, hero) => {
      if (!hero || !step.result) return;
      const applique = fatigueApply(hero, step.result.success, step.result.sl, get().catalogue);
      set(touchActors(get()));
      return { applique };
    },
    /** Étape de CHOIX « Durée + » (LDB 47 l.309, #543) — « vous POUVEZ effectuer un Test de Force Mentale » :
     *  sur Oui, pousse le Test dans la MÊME cascade (`sortProlongeTest`, réappendu = `liveMerge`) ; sur Renoncer
     *  (défaut), les effets du sort expirent NORMALEMENT (`resolvePlusExtension(…, false)` — mêmes réversions que
     *  `removeActiveEffects`). L'offre est retrouvée par l'id STABLE du sort (`sourceSpellId`, #142) parmi les
     *  effets GELÉS (`awaitingExtension`) du héros, avec son lanceur (`casterId`) — jamais de closure sur l'`ActiveEffect` (coop). */
    sortProlongeChoix: (get, set, step, hero) => {
      if (!hero) return;
      const offre = findAwaitingExtension(hero, step);
      if (!offre) return;
      if (step.chosen === 'oui') {
        pushStep(set, (index) => etapeDuTestDeProlongation(hero, offre, index, get().catalogue), purposeDeLaCascadeEnCours);
        return;
      }
      return { applique: trancherLaProlongation(get, set, hero, offre, false) };
    },
    /** Étape-JET « Durée + » (LDB 47 l.309, #543) — Test de Force Mentale poussé par `sortProlongeChoix` sur
     *  « Oui », ou joué sans lui par qui n'a pas de pilote : succès → +1 Round (dégelé) ; échec → expiration NORMALE. */
    sortProlongeTest: (get, set, step, hero) => {
      if (!hero || !step.result) return;
      const offre = findAwaitingExtension(hero, step);
      if (!offre) return;
      return { applique: trancherLaProlongation(get, set, hero, offre, step.result.success) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  crochetsDeCombat: [
    {
      id: 'end-of-round', // frontière de Round — RNG. endOfRound : rejeu des ops RÉCURRENTES portées par les
      // effets actifs, puis décrément des durées (effets, États de sort, contrecoups). Ce que les ÉTATS font
      // en fin de Round (dégâts d'Empoisonné/En Flammes/Hémorragique, Test du Sonné, auto-dissipation
      // d'Aveuglé/Assourdi/Surpris) vit en DONNÉE (`etats.json`, effects: onRoundEnd) et passe par le
      // DISPATCHER UNIQUE ci-dessous, pas par `endOfRound`.
      phase: 'onRoundEnd',
      order: 10,
      run: ({ get, set, battle, sink }) => {
        const { forgerUnId, campaignNarratif, catalogue } = get();
        const resolveTrapping = objetDuNarratif(campaignNarratif, catalogue);
        for (const c of battle.combatants) {
          const fin = endOfRound(c, forgerUnId, resolveTrapping, catalogue, get().gameTime, crochetsDeBlessure(get, set)); // machinerie : ops récurrentes + décrément des durées
          [...fin.journal, ...jouerLesFinsDEffet(get, set, c, fin.echus)].forEach((e) => sink(e, c));
          effetsDuPorteurEnFinDeRound(get, set, c).forEach((e) => sink(e, c));
          for (const e of drainPendingLog(get, set)) sink(e.entree, inBattleId(battle, e.actorId ?? '') ?? c);
          // LDB 47 l.309 : le porteur qui a son pilote tranche à la cascade de fin de Round (`collectHeroRoundEndUpkeep`).
          if (!aSonPilote(get, c)) prolongerSansPilote(get, set, c, pendingPlusExtensions(c)).forEach((l) => sink(l, c));
        }
        // Après les fins d'effet et les effets de ce Round, avant ceux du Round qui s'ouvre (`fire-round-start-triggers`).
        for (const c of get().battle?.combatants ?? []) {
          if (c.loseNextAction?.ceRound) c.loseNextAction = c.loseNextAction.ceRound === 'aussi' ? { ...c.loseNextAction, ceRound: undefined } : undefined;
          if (c.loseNextMovement?.ceRound) c.loseNextMovement = c.loseNextMovement.ceRound === 'aussi' ? { ...c.loseNextMovement, ceRound: undefined } : undefined;
        }
      },
    },
    {
      // LDB 46 l.182-192
      id: 'winds-of-magic-round',
      phase: 'onRoundEnd',
      order: 21,
      run: ({ get, set }) => {
        if (regleActive('vents-tourbillonnants', get().catalogue) === 'round') tirerLesVents(get, set);
      },
    },
    {
      // VDM 85 l.84
      id: 'flux-magique-round',
      phase: 'onRoundEnd',
      order: 22,
      run: ({ get, set }) => tirerLeFlux(get, set),
    },
    {
      // VDM 87 l.63, l.69
      id: 'des-du-lieu-round',
      phase: 'onRoundEnd',
      order: 23,
      run: ({ get, set }) => tirerLesDesDuLieu(get, set),
    },
    {
      id: 'zones-tenues', // MyEdO/game#5210
      phase: 'onRoundEnd',
      order: 24,
      run: ({ get }) => {
        const s = get(), { battle } = s;
        if (battle) battle.tenues = tenuesDuRound(s, battle, s.scene, s.catalogue);
      },
    },
    {
      id: 'fire-round-start-triggers', // effets « début de Round » authorés du Round qui s'ouvre (`fireRoundStartTriggers`)
      phase: 'onRoundEnd',
      order: 25,
      run: ({ get, set, battle, sink }) => fireRoundStartTriggers(get, set, sink, battle.round + 1),
    },
    {
      id: 'outnumbered', // LDB 14 l.108
      phase: 'onRoundEnd',
      order: 55,
      run: ({ get, battle, sink }) => {
        const { catalogue } = get();
        if (groupAdvantage(catalogue)) return; // AA 84 l.43
        for (const c of battle.combatants) {
          if (isOutOfAction(c, catalogue) || elanDe(c) <= 0 || !porteLaReserve(c)) continue;
          const surnombre = [c, partenaireDElan(c)].some((x) => x && surnombreSubi(battle.combatants, x, catalogue));
          if (!surnombre) continue;
          const perte = perdreLElan(c, 1, 'surnombre', catalogue);
          if (perte) sink(entreeDeFait(c, perte, { entite: { kind: 'regle', id: 'superiorite-numerique' } }), c);
        }
      },
    },
    // --- Derniers blocs du franchissement de Round : leurs lignes passent par `ctx.sink`. Pas de hook
    //     suspensif (aucun pending). ---
    {
      id: 'tick-death', // LDB 18 l.15, dans les deux modes : #1595 c.6219559935
      phase: 'onRoundEnd',
      order: 76,
      run: ({ get, battle, sink }) => {
        const { catalogue } = get();
        if (regimeDesBlessures(catalogue).regime === 'crb') return; // CRB 038 l.92, décompté avant les effets
        for (const c of battle.combatants) {
          const a: Applique = [];
          tickDeath(c, a, catalogue);
          a.forEach((e) => sink(e, c));
        }
      },
    },
    {
      id: 'bleed-death',
      phase: 'onRoundEnd',
      order: 77,
      run: ({ get, set, battle }) => {
        // LDB 16 l.105 ; AA 42 l.7 ; #1595 c.6240485441
        const { catalogue } = get();
        battle.bleedDoomed = battle.combatants.filter((c) => hemorragieImmediate(c, catalogue)).map((c) => c.id);
        const steps = battle.combatants.map((c) => etapeDAgonie(get, c)).filter((e) => e !== undefined);
        jouerLaSequence(get, set, { title: t('fenetre.agonie'), icon: steps[0]?.icon, purpose: 'combat', steps });
      },
    },
    {
      // AA 46 l.59
      id: 'finger-loss-escalation',
      phase: 'onRoundEnd',
      order: 76.7,
      run: ({ get, set, battle, sink }) => {
        for (const c of battle.combatants) jouerLEscaladeDesTraumas(get, set, c).forEach((e) => sink(e, c));
      },
    },
    {
      id: 'perte-de-sang', // CRB 042 l.53-55
      phase: 'onRoundEnd',
      order: 76.9,
      run: ouvrirLesTestsDuRound,
    },
    {
      id: 'zones-round-tick', // VDM 63 l.29, l.230 ; VDM 97 l.124 ; LDB 48 l.100 ; EDOC 103 l.60-64
      phase: 'onRoundEnd',
      order: 77, // la Suffocation qu'une zone pose joue ce Round (`suffoquerDesLaPose`). VDM 57 l.64
      run: ({ get, set, battle, sink }) => {
        const { scene, catalogue } = get();
        const voit = (c: Combatant, p: Pt): boolean => !!scene && !!c.pos && losClear(scene, pointDeVueDe(c, c.pos), p, voileDuLieu(get(), c), catalogue);
        const aCouvert = (c: Combatant, p: Pt): boolean => !!scene && aCouvertDuPoint(scene, c, p, catalogue);
        const suffocations = suffoquerDesLaPose(battle.combatants, catalogue, () => {
          for (const enJeu of zonesEnJeu({ battle, scene })) {
            const zone = enJeu.parRoundDes !== undefined && battle.round < enJeu.parRoundDes ? { ...enJeu, perRound: undefined } : enJeu;
            const auteur = inBattleId(battle, zone.casterId);
            const aDecouvert = battle.combatants.filter((c) => !bordQuiSepare(battle.combatants, auteur, c, get().catalogue)); // EW 19 l.11-15
            for (const prise of prisesDuRound(zone, aDecouvert, scene, catalogue, voit, aCouvert)) for (const e of jouerLaPriseDeZone(get, set, prise)) sink(e.entree, prise.cible);
          }
        });
        for (const { c, journal } of suffocations) for (const e of journal) sink(e, c);
        jouerLesTourbillons(get, set);
      },
    },
    {
      id: 'clear-psych-of-dead', // LDB 21 l.25, l.75 ; #3045
      phase: 'onRoundEnd',
      order: 79.3,
      run: ({ get, battle }) => {
        const { catalogue } = get();
        for (const c of battle.combatants) if (isOutOfAction(c, catalogue)) clearPsychOf(battle.combatants, c.id, catalogue);
        refreshAllDefendedPsych(battle.combatants, catalogue);
      },
    },
    {
      id: 'purge-expired-summons', // invocations à durée écoulée OU lanceur tombé ; round = battle.round+1 (set après le dispatch)
      phase: 'onRoundEnd',
      order: 79.5,
      run: ({ get, set, battle, sink }) => { purgeExpiredSummons(get, set, battle, battle.round + 1).forEach((e) => sink(e)); },
    },
    {
      id: 'se-fatiguer',
      phase: 'onRoundEnd',
      order: 80, // après tous les effets de Round RAW, avant la révélation héros
      enabledIf: 'combat-se-fatiguer',
      run: ({ get, set, battle }) => {
        for (const c of battle.combatants) {
          if (isOutOfAction(c, get().catalogue)) continue;
          c.effortRounds = (c.effortRounds ?? 0) + 1;
          const etape = etapeDeFatigue(get, c);
          if (etape && !attendSonPorteur(get, etape, c)) jouerLaSequence(get, set, { title: t('step.effortSoutenu'), icon: etape.icon, purpose: 'combat', steps: [etape] });
        }
      },
    },
  ],
} satisfies FragmentDeTables;
