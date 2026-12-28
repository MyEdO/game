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
import { purposeDeLaCascadeEnCours, pushStep, stepInteraction } from '../cascade';
import { type BuiltCascadeStep } from '../stepBrand';
import { battleRng } from '../battleRng';
import { ev, journaliser } from '../combatLog';
import { testValue, type TestDesigne } from '../../engine/skills';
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
import type { OpsCtx } from '../../engine/ops';
import { findTableEntry } from '../../engine/tables';
import { prendreEpreuvesDuCumul, tickTraumaEscalation } from '../../engine/trauma';
import { clearPsychOf, refreshAllDefendedPsych } from '../../engine/psychology';
import { bordQuiSepare } from '../monde/shipPostes';
import { prisesDuRound, zonesEnJeu } from '../monde/zones';
import { aCouvertDuPoint, losClear, pointDeVueDe } from '../monde/lineOfSight';
import { voileDuLieu } from '../meteoDuLieu';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { purgeExpiredSummons } from '../summonFlow';
import { rollSansPilote } from '../testSansFenetre';
import type { Pt } from '../monde/path';
import {
  fireTriggers,
  sourcesDEtats,
  fireConditionEffects,
} from '../triggeredEffects';
import { regimeDesBlessures } from '../../engine/regimeDesBlessures';
import { drainPendingLog, emettreHorsSurete } from '../combatEffects';
import { emitCombatEvent } from '../combatEvents';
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
import { fluxDuLieu, rollArcaneTable } from '../../engine/magicEnvironment';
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
import type { CascadeStep } from '../pendings';
import type { Get, Set as SetFn } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { stepProlonger } from '../rollSeam';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { attirerLesSuspendus } from '../combatPlacement';
import { nomDe } from '../../engine/nom';
import { campDuJet, type EntreeDuJournal } from '../../engine/journal';
import { type Applique, entreeDeFait } from '../../engine/faits';
import { tempsSuspendu } from '../../engine/suspension';

/** Test de prolongation de l'offre, celui que la Durée de son Sort nomme (`duration.plus`) ou celui de Force Mentale : SOURCE
 *  UNIQUE du jet PNJ inline, de l'étape héros (`sortProlongeTest`) et du libellé de son choix (`opt.tenterProlonger`).
 *  LDB 47 l.311 ; ADE3 56 l.21 */
function testDeProlongation({ sourceSpellId }: ProlongationEnAttente, cat: Catalogue): { test: TestDesigne; difficulty: Difficulty } {
  const duree = entreeDe('spells', sourceSpellId, cat)?.duration;
  const plus = duree?.kind === 'rounds' || duree?.kind === 'clock' ? duree.plus : undefined;
  return typeof plus === 'object' ? { test: { skill: plus.skill }, difficulty: plus.difficulty } : { test: { characteristic: 'force-mentale' }, difficulty: 'intermediaire' };
}
const PERCEPTION: TestDesigne = { skill: { id: 'perception' } };
const RESISTANCE: TestDesigne = { skill: { id: 'resistance' } };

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
 *  pour chaque combattant en action, `onRoundStart` émis par le bus (#316) pour lui seul, l'incident d'une réserve hors de sa
 *  plage sûre (`emettreHorsSurete`), puis les entrées que ses Flows ont
 *  mises en file différée (`enfilerAuJournal`) — le journal suit l'ordre des porteurs —, enfin les attaques gratuites de ce moment
 *  (`jouerLesAttaquesDuDebutDeRound`). Un hors-combat n'y réagit pas : le
 *  dispatcher autorise `on:'soi'` sur un hors-combat. */
export function fireRoundStartTriggers(get: Get, set: SetFn, sink: CombatHookCtx['sink']): void {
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
  const nommes = new Set(rangees.flatMap((r) => (r.effets ?? []).map((e) => e.trait.id)));
  return battle.combatants.flatMap((c) => [...nommes].filter((id) => c.traits?.some((tr) => tr.id === id)).flatMap((id) => {
    const lignes: EntreeDuJournal[] = [];
    removeActiveEffects(c, (e) => e.source?.kind === 'trait' && e.source.id === id, lignes, catalogue);
    for (const { trait, ops } of tiree.effets ?? []) {
      if (trait.id === id) lignes.push(...runPureFlowLines(c, c, { kind: 'effet', effet: { type: 'ops', ops } }, { idNeuf, auteurId: c.id, catalogue, source: { kind: 'trait', id } }));
    }
    return lignes.map((entree) => ({ entree, porteur: c }));
  }));
}

/** Joue la force des Vents Tourbillonnants du combat, un dé du monde que le MJ seul lit, puis le Test de Perception Facile de
 *  chaque combattant en action à Seconde vue, dont une réussite la dit à son camp. LDB 46 l.179-190 */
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

/** Tire le Flux magique du Round où souffle une Tempête de Magie (`fluxDuLieu`), puis ouvre le Test de Focalisation de chaque combattant
 *  en action qui tient un appui arcanique. VDM 14 l.94 */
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

/** Le choix du Flux magique que `porteur` tient de son appui arcanique ; à défaut, celui de l'un de ses Domaines. VDM 14 l.94 */
function choixDuFlux(get: Get, porteur: Combatant): BuiltCascadeStep | undefined {
  const { battle, catalogue } = get();
  const lieu = fluxDuLieu(magieDuLieu(get(), porteur), catalogue);
  if (!lieu) return undefined;
  const rangees = findArcaneTableById(lieu.tableId, catalogue).entries;
  const siens = domainesPratiques(porteur, catalogue);
  const favorise = ({ domainIds }: (typeof rangees)[number]): boolean => !!domainIds?.some((d) => siens.includes(d));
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
/** Conséquence d'un Test de Résistance « se-fatiguer » (LDB 16 l.97) — partagée par le hook (ENNEMIS)
 *  et l'applier (HÉROS). */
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
// Résilience), fusionnées dans la cascade de fin de Round (cf. combat/enchainement `openRoundEndCascade`).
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
  const siennes = (etapes: BuiltCascadeStep[]) => etapes.filter((st) => (stepInteraction(st) === 'choix' ? surfaceDuChoix : surfaceDuJet)(get, c.id));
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
  // 3) Se-fatiguer (règle optionnelle) — l'incrément du compteur a déjà eu lieu dans le hook ; ici on
  //    n'émet l'étape que si le seuil est atteint (Test de Résistance différé).
  if (regle('combat-se-fatiguer', catalogue) && !tempsSuspendu(c) && (c.effortRounds ?? 0) >= fatigueThreshold(c, catalogue)) {
    const step = monoStep({
      id: `fatigue-${c.id}`, kind: 'fatigue', icon: 'etat/extenue', label: t('step.effortSoutenu'),
      actor: c, ligne: { test: { skill: { id: 'resistance' }, contexte: 'etat' } }, difficulty: 'intermediaire',
      stake: combatStakeRef('combat-fatigue', undefined, catalogue),
    }, catalogue);
    pousseSi(steps, step);
  }
  if (aSonPilote(get, c)) steps.push(...etapesDeProlongation(get, c, pendingPlusExtensions(c)));
  return siennes(steps);
}

// (La Résistance à l'Empoisonné passe par l'applier GÉNÉRIQUE : son étape est de kind `testDeclenche`,
//  résolue par l'applier `testDeclenche` de la brique cadence-aware — la branche `success`/`fail` de la donnée
//  (retire 1+DR, puis Exténué si vidé) y est rejouée.)

// (La récupération du Brisé passe par l'applier GÉNÉRIQUE : son étape est de kind `testDeclenche`,
//  résolue par l'applier `testDeclenche` de la brique cadence-aware — la branche `success`/`fail` de la donnée
//  (retire 1+DR, puis Exténué si vidé) y est rejouée.)

/** Le porteur `c` tranche-t-il lui-même ses offres de fin de Round : son choix attend un siège (`surfaceDuChoix`) et il est en
 *  action. Sinon ses offres de prolongation se tranchent sans lui (`prolongerSansPilote`). LDB 16 l.113 */
function aSonPilote(get: Get, c: Combatant): boolean {
  return surfaceDuChoix(get, c.id) && !isOutOfAction(c, get().catalogue);
}

/** Les étapes de CHOIX « Durée + », une par Sort (sort, lanceur) de `offres` ; « Oui » pousse le Test de Force Mentale
 *  (`sortProlongeChoix`). LDB 47 l.311 */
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

/** Les offres de `c` tranchées sans pilote : refusées s'il est hors d'action, sinon tentées (l'IA tente toujours le
 *  Test). Rend le journal et les fins d'effet. LDB 47 l.311 ; LDB 16 l.113 */
function prolongerSansPilote(get: Get, set: SetFn, c: Combatant, offres: readonly ProlongationEnAttente[]): EntreeDuJournal[] {
  const { catalogue } = get();
  const lignes: EntreeDuJournal[] = [];
  for (const offre of offres) {
    const trancher = (tenue: boolean): EntreeDuJournal[] => {
      const { journal, echus } = resolvePlusExtension(c, offre, tenue, catalogue);
      return [...journal, ...jouerLesFinsDEffet(get, set, c, echus)];
    };
    const { test, difficulty } = testDeProlongation(offre, catalogue);
    lignes.push(...(isOutOfAction(c, catalogue)
      ? trancher(false)
      : rollSansPilote(get, c, test, testValue(c, test, undefined, catalogue), difficulty, battleRng(), (jet) => [
        { sorte: 'jet', camp: campDuJet(nomDe(c), { teste: test, difficulte: difficulty }, jet), reussi: jet.success },
        ...trancher(jet.success),
      ])));
  }
  return lignes;
}

/** Les offres de prolongation dues de `c` hors combat : poussées en étapes à son siège s'il a son pilote (`aSonPilote`),
 *  tranchées sans lui sinon ; rend le journal de ce qui s'est tranché. LDB 47 l.311 ; LRCC 23 l.107 */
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
  const spellId = typeof step.meta?.sourceSpellId === 'string' ? step.meta.sourceSpellId : undefined;
  if (!spellId) return undefined;
  const casterId = typeof step.meta?.casterId === 'string' ? step.meta.casterId : undefined;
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
export const GENRES_D_ETAPE = ['forceDesVents', 'ventsReperes', 'fluxMagique', 'fluxControle', 'fluxChoisi', 'fatigue', 'sortProlongeChoix', 'sortProlongeTest'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** LDB 46 l.183-190 ; SWC 06 l.69-79 */
    forceDesVents: (get, set, step) => {
      const { battle, catalogue, forgerUnId } = get();
      const roll = step.de?.result?.total;
      if (!battle || roll === undefined) return;
      const lignes = effetsDesVents(battle, roll, catalogue, forgerUnId);
      set({ battle: { ...battle, windsOfMagic: { roll, mod: windsModFromRoll(roll, catalogue), connusDe: [] } } });
      journaliser(get, set, [], 'etat', { extra: lignes.map(({ entree, porteur }) => ev('etat', entree, porteur.id)) });
    },
    /** LDB 46 l.181 */
    ventsReperes: (get, set, step, porteur) => {
      const { battle } = get();
      const vents = battle?.windsOfMagic;
      if (vents && porteur && step.result?.success) set({ battle: { ...battle, windsOfMagic: { ...vents, connusDe: [...new Set([...vents.connusDe, campOf(porteur)])] } } });
    },
    /** VDM 14 l.94 */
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
    fatigue: (get, set, step, hero) => {
      if (!hero || !step.result) return;
      const applique = fatigueApply(hero, step.result.success, step.result.sl, get().catalogue);
      set(touchActors(get()));
      return { applique };
    },
    /** Étape de CHOIX « Durée + » (LDB 47 l.311, #543) — « vous POUVEZ effectuer un Test de Force Mentale » :
     *  sur Oui, pousse le Test dans la MÊME cascade (`sortProlongeTest`, réappendu = `liveMerge`) ; sur Renoncer
     *  (défaut), les effets du sort expirent NORMALEMENT (`resolvePlusExtension(…, false)` — mêmes réversions que
     *  `removeActiveEffects`). L'offre est retrouvée par l'id STABLE du sort (`sourceSpellId`, #142) parmi les
     *  effets GELÉS (`awaitingExtension`) du héros, avec son lanceur (`casterId`) — jamais de closure sur l'`ActiveEffect` (coop). */
    sortProlongeChoix: (get, set, step, hero) => {
      if (!hero) return;
      const offre = findAwaitingExtension(hero, step);
      if (!offre) return;
      const { sourceSpellId: spellId, casterId } = offre;
      const { catalogue } = get();
      if (step.chosen === 'oui') {
        // Ligne montée par le MONTEUR CANONIQUE, canal HORS combat (`testValue`) comme son jumeau inline
        // (hook `end-of-round`) : les pénalités que le canal `combat` ajouterait visent les Tests de combat
        // qui engagent la perception (`LDB 16 l.45`), ce qu'un Test de prolongation n'est pas.
        const { test, difficulty } = testDeProlongation(offre, catalogue);
        pushStep(set, (index) => monoStep({
          id: `sortProlongeTest-${hero.id}-${cleDuSort(offre)}-${index}`, kind: 'sortProlongeTest',
          actor: hero, ligne: { test }, difficulty,
          icon: 'navigation/des', label: stepProlonger(dataLabel(offre.label)),
          meta: { sourceSpellId: spellId, casterId, differeLaSuite: true }, stake: combatStakeRef('combat-sort-prolonge', { entryId: spellId }, catalogue),
        }, catalogue), purposeDeLaCascadeEnCours);
        return;
      }
      const { journal, echus } = resolvePlusExtension(hero, offre, false, catalogue);
      const fins = jouerLesFinsDEffet(get, set, hero, echus);
      set(touchActors(get()));
      return { applique: [...journal, ...fins] };
    },
    /** Étape-JET « Durée + » (LDB 47 l.311, #543) — Test de Force Mentale poussé par `sortProlongeChoix` sur
     *  « Oui » : succès → +1 Round (dégelé) ; échec → expiration NORMALE. Fonction PARTAGÉE avec la
     *  résolution PNJ inline (hook `end-of-round`) — `resolvePlusExtension`. */
    sortProlongeTest: (get, set, step, hero) => {
      if (!hero || !step.result) return;
      const offre = findAwaitingExtension(hero, step);
      if (!offre) return;
      const { journal, echus } = resolvePlusExtension(hero, offre, step.result.success, get().catalogue);
      const fins = jouerLesFinsDEffet(get, set, hero, echus);
      set(touchActors(get()));
      return { applique: [...journal, ...fins] };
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
          // LDB 47 l.311 : le porteur qui a son pilote tranche à la cascade de fin de Round (`collectHeroRoundEndUpkeep`).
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
      // LDB 46 l.179-190
      id: 'winds-of-magic-round',
      phase: 'onRoundEnd',
      order: 21,
      run: ({ get, set }) => {
        if (regleActive('vents-tourbillonnants', get().catalogue) === 'round') tirerLesVents(get, set);
      },
    },
    {
      // VDM 14 l.94
      id: 'flux-magique-round',
      phase: 'onRoundEnd',
      order: 22,
      run: ({ get, set }) => tirerLeFlux(get, set),
    },
    {
      id: 'fire-round-start-triggers', // effets « début de Round » authorés du Round qui s'ouvre (`fireRoundStartTriggers`)
      phase: 'onRoundEnd',
      order: 25,
      run: ({ get, set, sink }) => fireRoundStartTriggers(get, set, sink),
    },
    {
      id: 'outnumbered', // LDB 14 l.110
      phase: 'onRoundEnd',
      order: 55,
      run: ({ get, battle, sink }) => {
        const { catalogue } = get();
        if (groupAdvantage(catalogue)) return; // AA 11 l.44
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
        // LDB 16 l.105 ; AA 07 l.7 ; #1595 c.6240485441
        const { catalogue } = get();
        battle.bleedDoomed = battle.combatants.filter((c) => hemorragieImmediate(c, catalogue)).map((c) => c.id);
        const steps = battle.combatants.map((c) => etapeDAgonie(get, c)).filter((e) => e !== undefined);
        jouerLaSequence(get, set, { title: t('fenetre.agonie'), icon: steps[0]?.icon, purpose: 'combat', steps });
      },
    },
    {
      // AA 07 l.127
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
      id: 'zones-round-tick', // VDM 10 l.278, l.481 ; VDM 15 l.359 ; LDB 48 l.100 ; EDOC 13 l.321-325
      phase: 'onRoundEnd',
      order: 77, // la Suffocation qu'une zone pose joue ce Round (`suffoquerDesLaPose`). VDM 09 l.301
      run: ({ get, set, battle, sink }) => {
        const { scene, catalogue } = get();
        const voit = (c: Combatant, p: Pt): boolean => !!scene && !!c.pos && losClear(scene, pointDeVueDe(c, c.pos), p, voileDuLieu(get(), c), catalogue);
        const aCouvert = (c: Combatant, p: Pt): boolean => !!scene && aCouvertDuPoint(scene, c, p, catalogue);
        const suffocations = suffoquerDesLaPose(battle.combatants, catalogue, () => {
          for (const zone of zonesEnJeu({ battle, scene })) {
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
      run: ({ get, battle, sink }) => {
        const { catalogue } = get();
        for (const c of battle.combatants) {
          if (isOutOfAction(c, catalogue)) continue;
          // L'incrément du compteur d'effort est DÉTERMINISTE (RNG-free) : il a lieu pour TOUT le monde,
          // héros compris (le collecteur de cascade lit `effortRounds` ≥ seuil pour émettre l'étape).
          c.effortRounds = (c.effortRounds ?? 0) + 1;
          if (c.effortRounds < fatigueThreshold(c, catalogue)) continue;
          // Porteur SURFACÉ au seuil : différé à la cascade influençable (MIROIR du collecteur).
          if (surfaceDuJet(get, c.id)) continue;
          const cible = testValue(c, { ...RESISTANCE, contexte: 'etat' }, undefined, catalogue);
          for (const e of rollSansPilote(get, c, RESISTANCE, cible, 'intermediaire', battleRng(), (jet) => [
            { sorte: 'jet', camp: campDuJet(nomDe(c), { teste: RESISTANCE, difficulte: 'intermediaire' }, jet), reussi: jet.success },
            ...fatigueApply(c, jet.success, jet.sl, catalogue),
          ], { contexte: 'etat' })) sink(e, c);
        }
      },
    },
  ],
} satisfies FragmentDeTables;
