/** Le battement et le désarmement. */
import { campOf, type Camp } from '../engine/relations';
import type { Get, Set as SetFn } from './flowTypes';
import type { BattleState } from './etatDeBataille';
import { Combatant, DIFFICULTE_PAR_DEFAUT, type Difficulty, type Weapon } from '../engine/types';
import { elanDe, poserLElan } from '../engine/elan';
import { nomDe } from '../engine/nom';
import { rollFrozenOpposedAttacker } from './combat/jetDuTestDeclenche';
import { conditionsTenues } from './soldeDuJet';
import { entiteDAction } from './combatLog';
import { baseTestModLines } from '../engine/modificateursDAttaque';
import { weaponSkillId, attackTestOf } from '../engine/modeDeCombat';
import { armeADesarmer, armeDeLaParadeOuDeLaMain, armeDeMainPrincipale } from '../engine/combat';
import { hasSkillAdvance, meilleurTestDe, membreAuTest, possesses, peutTenter, type TestDesigne } from '../engine/skills';
import { isOutOfAction } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { entreeDeFait, type Applique } from '../engine/faits';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { StakeRef } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDansLaSequence, monoStep, openChoice, ouvrirLEtape } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import { garanti } from '../lib/garanti';
import { sourcesEnVue } from './monde/porteurs';
import { membresDe } from './blocs';
import { chefDe } from './deroute';
import { sizeGap } from '../engine/size';
import { armeLeModeDeTouche, distraireDe, transmetLElanAuRang } from '../engine/combatFeatures/dispatch';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { distanceDeContact } from './monde/footprint';
import { type Scene } from './monde/scene';
import type { IdDIntimidation } from './designations';
import { sceneMetresPerTile } from '../geometry/grid';
import { alliesAuContactParmi } from './combat/surnombre';
import { type VoileDeVue } from './monde/lineOfSight';
import { emitCombatEvent } from './combatEvents';
import { engagesDe, isEngagedWith } from '../engine/engagement';
import { campSpend } from './combat/advantagePool';
import { groupAdvantage } from '../engine/advantagePool';
import { t } from '../i18n';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { COND } from '../engine/etatsNommes';

// ---------------------------------------------------------------------------
// TEST de l'attaquant d'une manœuvre, et des Tests de combat sans Atout d'arme
// ---------------------------------------------------------------------------

/** `c` tel que le lit son Test quand son geste engage `elanEngage` de son Avantage. LDB 85 l.290 */
export function sansLElanEngage(c: Combatant, elanEngage: number): Combatant {
  const lu = { ...c };
  if (elanEngage) poserLElan(lu, Math.max(0, elanDe(c) - elanEngage));
  return lu;
}

/** Le Test de combat « brut » de `c` à `weapon` : ce qu'il teste, et sa ligne avec l'Avantage et les États
 *  (`baseTestModLines`). `elanEngage` : l'Avantage que le geste dépense, qui n'y compte plus. SEUL constructeur des Tests de
 *  Battement, de Désarmer et d'attaquant d'une manœuvre. LDB 14 l.213 ; LDB 16 l.90 ; CRB 115 l.58 */
export function testDeCombatBrut(c: Combatant, kind: 'melee' | 'distance', weapon: Weapon | undefined, cat: Catalogue, elanEngage = 0) {
  const lu = sansLElanEngage(c, elanEngage);
  return {
    teste: attackTestOf(c, weapon, kind, { cat }),
    ligne: {
      combat: { kind, ...(weapon ? { weapon } : {}) },
      surLaCible: baseTestModLines(lu, kind === 'melee' ? 'capacite-de-combat' : 'capacite-de-tir', { skill: { id: weaponSkillId(kind) } }, cat),
    },
  };
}

// ---------------------------------------------------------------------------
// Manœuvres de TALENT liées à l'Avantage (Battement / Distraire) — LDB 10 / AA
// ---------------------------------------------------------------------------

/** Battement (`LDB 10 l.103` · `AA 86 l.15-17` · `LDB 13 l.114`) est-il déclarable par `attacker` contre
 *  `foe` ? Conditions mesurées ici : camp opposé et actif, `foe` armé, `sizeGap`, Engagement. */
export function battementEligible(attacker: Combatant, foe: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (campOf(foe) === campOf(attacker) || isOutOfAction(foe, cat)) return false;
  const foeArmed = (foe.weapons ?? []).some((w) => w.type === 'melee' || w.type === 'distance');
  return foeArmed && sizeGap(foe.size, attacker.size, cat) < 1 && isEngagedWith(attacker, foe);
}

/** Avantage retiré à l'adversaire par un Battement RÉUSSI de `dr` DR : LDB (l.103) « −1 et −1 par DR » ;
 *  variante « Avantage de groupe » (AA 86 l.17) « −1, et −1 de plus si 6 DR ». PUR — SOURCE UNIQUE du barème. */
export function battementRemoval(dr: number, cat: Catalogue = catalogueDuProcessus()): number {
  return groupAdvantage(cat) ? 1 + (dr >= 6 ? 1 : 0) : 1 + Math.max(0, dr);
}

/** La conséquence d'un Battement sur `foe`, au Test `jet` : sur une réussite, l'Avantage adverse retiré
 *  (`battementRemoval`) par `campSpend`, dit par son fait. MUTE `foe` (et la réserve du camp). LDB 10 l.103 ; AA 86 l.17 */
export function resolveBattement(get: Get, foe: Combatant, jet: { success: boolean; sl: number }): Applique {
  if (!jet.success) return [];
  const fait = campSpend(get, foe, battementRemoval(jet.sl, get().catalogue));
  return fait ? [entreeDeFait(foe, fait, { entite: { kind: 'action', id: 'battement' } })] : [];
}

/** Distraire (`LDB 10 l.362` · `AA 86 l.51`) est-il déclarable par `attacker` contre `foe` ? Conditions
 *  mesurées ici : camp opposé, `foe` peut tenter le Calme du Test opposé (`peutTenter`). LDB 12 l.160 */
export function distraireEligible(attacker: Combatant, foe: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return campOf(foe) !== campOf(attacker) && peutTenter(foe, CALME, cat);
}

/** Les Tests que `mover` mène pour son Distraire (`distraireDe`) : chaque Compétence de son Talent qu'il peut tester
 *  (`possesses`), une par Spécialisation qu'il possède d'une Compétence groupée. LDB 10 l.362 ; CRB 021 l.199 */
export function testsDuDistraire(mover: Combatant, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  return (distraireDe(mover, cat)?.tests ?? []).flatMap((ref) => {
    const specs = ref.spec ? [] : (mover.skills ?? []).filter((s) => !!s.spec && refCouvre(ref, s) && possesses(mover, { id: s.id, spec: s.spec }, cat));
    if (specs.length) return specs.map((s) => ({ id: s.id, spec: s.spec }));
    return possesses(mover, ref, cat) ? [ref] : [];
  });
}

/** Le Test du Distraire de `mover` qui vaut le plus (`meilleurTestDe`), celui qu'il mène par défaut. CRB 021 l.199 */
export function meilleurTestDuDistraire(mover: Combatant, cat: Catalogue = catalogueDuProcessus()): RefDesignee | undefined {
  return meilleurTestDe(mover, testsDuDistraire(mover, cat).map((skill) => ({ skill })), undefined, cat)?.test.skill;
}

/** La conséquence du Distraire de `mover` sur `foe` (`gagne` : le Test opposé l'emporte) : l'événement `onDistraction`
 *  joue sur victoire les effets que le Talent de `mover` déclare sur `foe`. Rend ce que ces effets ont appliqué. MUTE
 *  `foe`. LDB 10 l.362 ; CRB 021 l.199 */
export function resolveDistraire(get: Get, set: SetFn, mover: Combatant, foe: Combatant, gagne: boolean): Applique {
  const sortie: Applique = [];
  if (gagne) emitCombatEvent('onDistraction', { get, set, battle: get().battle, self: mover, audience: [mover], sink: (e) => sortie.push(e), triggerCtx: { victim: foe } });
  return sortie;
}

/** Adversaires ÉLIGIBLES au Battement de `attacker` (LDB 10 l.103) — SOURCE UNIQUE : gate de la case de la barre
 *  (`battement-cible-eligible`), candidats de `faireUnBattement`, choix de l'IA (`combat/`). Pur. */
export function battementFoes(attacker: Combatant, battle: BattleState, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return battle.combatants.filter((c) => battementEligible(attacker, c, cat));
}

/** Adversaires ÉLIGIBLES au Distraire de `mover`, à la portée de son Talent quand il en a une (`DistraireDuTalent.portee`,
 *  en mètres de `scene`) — SOURCE UNIQUE : gate de la hotbar, défaut de l'ouverture, picker de la modale, IA. LDB 10 l.362 ;
 *  AA 86 l.51 ; CRB 021 l.199. Pur. */
export function distraireFoes(scene: Scene | null, mover: Combatant, battle: BattleState, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const portee = distraireDe(mover, cat)?.range;
  return battle.combatants.filter((c) => distraireEligible(mover, c, cat) && !!c.pos
    && (portee === undefined || distanceDeContact(scene, mover, c, cat) * sceneMetresPerTile(scene) <= portee));
}

/** Adversaires ÉLIGIBLES au désarmement de `c` : Engagés, pas de Taille supérieure, une arme tenue à perdre, celle du
 *  mode de touche que `c` arme (`armeDeLaParadeOuDeLaMain`), sinon celle de l'action (`armeADesarmer`) — SOURCE UNIQUE :
 *  gate `adversaire-a-desarmer`, candidats de `tenterDeDesarmer`, IA. LDB 10 l.304 ; CRB 021 l.195 ; CRB 115 l.204-215. Pur. */
export function adversairesADesarmer(c: Combatant, combatants: readonly Combatant[], resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const armeAPerdre = armeLeModeDeTouche(c, 'desarmement', cat)
    ? (f: Combatant) => armeDeLaParadeOuDeLaMain(f, undefined, resolveTrapping, cat)
    : (f: Combatant) => armeADesarmer(f, resolveTrapping, cat);
  return engagesDe(c, combatants, cat).filter((f) =>
    campOf(f) !== campOf(c) && sizeGap(f.size, c.size, cat) <= 0 && !!armeAPerdre(f));
}

/** Les alliés au contact de `c` (`alliesAuContactParmi`) qui portent comme lui le Talent qui transmet le Momentum au rang
 *  (`transmetLElanAuRang`) ; aucun quand `c` ne le porte pas. CRB 021 l.228 ; #6163 (lecture maison : « shoulder to
 *  shoulder » lu au contact) */
export function alliesDuRang(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  if (!transmetLElanAuRang(c, cat)) return [];
  return alliesAuContactParmi(scene, battle.combatants, c, cat).filter((a) => transmetLElanAuRang(a, cat));
}

/** L'étape du Test de Corps à corps, non opposé, du Battement de `attacker` contre `foe`. LDB 10 l.103 ; AA 86 l.17 ;
 *  LDB 14 l.213 ; LDB 16 l.90 */
export function etapeDeBattement(get: Get, attacker: Combatant, foe: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  return monoStep({
    id: idDansLaSequence(get, 'battement'), kind: 'battement', label: t('fenetre.battement'), actor: attacker,
    ...testDeCombatBrut(attacker, 'melee', undefined, cat), cadreDuTest: { action: 'battement' }, difficulty: DIFFICULTE_PAR_DEFAUT,
    stake: stakeRef('flux', 'battement-test', undefined, cat),
    meta: { source: entiteDAction('battement'), adversaire: foe.id },
    annulable: {},
  }, cat);
}

/** Ouvre le Battement de `attacker` parmi les adversaires `candidats` (`battementFoes`) : l'étape de son Test contre le
 *  seul, sinon celle du choix de l'adversaire, le premier par défaut. LDB 10 l.103 ; AA 86 l.17 */
export function startBattement(get: Get, set: SetFn, attacker: Combatant, candidats: readonly Combatant[]): void {
  const [premier] = candidats;
  if (!premier) return;
  if (candidats.length > 1) return openChoice(get, set, {
    title: t('fenetre.battement'), purpose: 'test', id: idDansLaSequence(get, 'adversaireDuBattement'), kind: 'adversaireDuBattement', label: t('fenetre.battement'), actorId: attacker.id,
    options: candidats.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: premier.id,
    meta: { source: entiteDAction('battement') }, annulable: {},
  });
  const step = etapeDeBattement(get, attacker, premier);
  if (step) ouvrirLEtape(get, set, step, t('fenetre.battement'));
}

/** L'étape du Test opposé de Distraire de `mover` contre `foe` : ses Tests du Talent en voies (`testsDuDistraire`), contre
 *  le Test `contre` de `foe`, figé à la construction. LDB 10 l.360, l.362 ; CRB 021 l.199 ; LDB 12 l.160 */
export function etapeDeDistraire(get: Get, mover: Combatant, foe: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const sujet: TestDesigne = { skill: structuredClone(garanti(distraireDe(mover, cat), mover.id, 'Talent du Distraire').contre) }; // #2097
  const aT = rollFrozenOpposedAttacker(foe, sujet, 'intermediaire', conditionsTenues(get()), cat);
  return monoStep({
    id: idDansLaSequence(get, 'distraire'), kind: 'distraire', label: t('fenetre.distraire'),
    groupe: { membres: [mover] }, test: testsDuDistraire(mover, cat).map((skill) => ({ test: { skill: structuredClone(skill) } })), cadreDuTest: { action: 'distraire' }, difficulty: 'intermediaire',
    stake: stakeRef('flux', 'distraire-test', undefined, cat),
    meta: { source: entiteDAction('distraire'), opposed: { aT, attackerId: foe.id, attackerName: nomDe(foe), test: sujet, difficulty: 'intermediaire', defenderMustWin: true, issueDuFige: true } },
    annulable: {},
  }, cat);
}

/** Ouvre le Distraire de `mover` parmi les adversaires `candidats` (`distraireFoes`) : l'étape de son Test contre le seul,
 *  sinon celle du choix de l'adversaire, le premier par défaut. LDB 10 l.362 ; CRB 021 l.199 */
export function startDistraire(get: Get, set: SetFn, mover: Combatant, candidats: readonly Combatant[]): void {
  const [premier] = candidats;
  if (!premier) return;
  if (candidats.length > 1) return openChoice(get, set, {
    title: t('fenetre.distraire'), purpose: 'test', id: idDansLaSequence(get, 'adversaireADistraire'), kind: 'adversaireADistraire', label: t('fenetre.distraire'), actorId: mover.id,
    options: candidats.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: premier.id,
    meta: { source: entiteDAction('distraire') }, annulable: {},
  });
  const step = etapeDeDistraire(get, mover, premier);
  if (step) ouvrirLEtape(get, set, step, t('fenetre.distraire'));
}

/** L'étape du Test opposé de Corps à corps du Désarmer de `mover` contre `foe` : le Corps à corps de `foe`
 *  figé à la construction, que `mover` doit remporter. LDB 10 l.304 ; LDB 12 l.160 */
export function etapeDuDesarmer(get: Get, mover: Combatant, foe: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const { teste, ligne } = testDeCombatBrut(mover, 'melee', armeDeMainPrincipale(mover, cat), cat);
  const tenue = armeADesarmer(foe, objetDuNarratif(get().campaignNarratif, cat), cat);
  const adverse = testDeCombatBrut(foe, 'melee', tenue?.type === 'melee' ? tenue : armeDeMainPrincipale(foe, cat), cat);
  const aT = rollFrozenOpposedAttacker(foe, adverse.teste, DIFFICULTE_PAR_DEFAUT, conditionsTenues(get()), cat, adverse.ligne);
  return monoStep({
    id: idDansLaSequence(get, 'desarmer'), kind: 'desarmer', label: t('fenetre.desarmer'), actor: mover,
    ligne, teste, cadreDuTest: { action: 'desarmer' }, difficulty: DIFFICULTE_PAR_DEFAUT,
    stake: stakeRef('flux', 'desarmer-test', undefined, cat),
    meta: { source: entiteDAction('desarmer'), opposed: { aT, attackerId: foe.id, attackerName: nomDe(foe), test: adverse.teste, difficulty: DIFFICULTE_PAR_DEFAUT, defenderMustWin: true, issueDuFige: true } },
    annulable: {},
  }, cat);
}

/** Ouvre le Désarmer de `mover` parmi les adversaires `candidats` (`adversairesADesarmer`) : l'étape de son Test contre le
 *  seul, sinon celle du choix de l'adversaire, le premier par défaut. LDB 10 l.304 */
export function startDesarmer(get: Get, set: SetFn, mover: Combatant, candidats: readonly Combatant[]): void {
  const [premier] = candidats;
  if (!premier) return;
  if (candidats.length > 1) return openChoice(get, set, {
    title: t('fenetre.desarmer'), purpose: 'test', id: idDansLaSequence(get, 'adversaireADesarmer'), kind: 'adversaireADesarmer', label: t('fenetre.desarmer'), actorId: mover.id,
    options: candidats.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: premier.id,
    meta: { source: entiteDAction('desarmer') }, annulable: {},
  });
  const step = etapeDuDesarmer(get, mover, premier);
  if (step) ouvrirLEtape(get, set, step, t('fenetre.desarmer'));
}

export const INTIMIDATION: TestDesigne = { skill: { id: 'intimidation' } };
export const CALME: TestDesigne = { skill: { id: 'calme' } };
const COMMANDEMENT: TestDesigne = { skill: { id: 'commandement' } };
export const FORCE_MENTALE: TestDesigne = { characteristic: 'force-mentale' };
export const DRESSAGE = 'dressage';
/** La clé de choix d'Intimider qui désigne la bande `camp` en entier. */
export const CLE_DE_BANDE = 'bande:';

/** Les adversaires de `mover` en vue qui peuvent tenter le Calme du Test opposé (`peutTenter`) : ceux qu'Intimider peut
 *  viser. CRB 037 l.33 ; LDB 09 l.273 */
export function adversairesAIntimider(battle: BattleState, scene: Scene | null, voile: VoileDeVue, mover: Combatant, cat: Catalogue): Combatant[] {
  if (!scene) return [];
  return [...sourcesEnVue(battle, scene, voile, mover, (s) => campOf(s) !== campOf(mover) && campOf(s) !== 'neutre' && peutTenter(s, CALME, cat), cat)];
}

/** L'opposant du Test d'Intimider le groupe `cibles` de la bande `camp` : son chef s'il la mène bien, debout, ni Brisé ni
 *  Inconscient, avec des Augmentations en Commandement, au Commandement ; sinon le plus faible Calme du groupe. CRB 037 l.35-37 ; A50 de #6165 */
export function opposantDuGroupe(get: Get, camp: Camp, cibles: readonly Combatant[]): { opposant: Combatant; test: TestDesigne } {
  const { battle, catalogue: cat } = get();
  const aptes = membresDe(garanti(battle, camp, 'combat d’Intimider'), camp).filter((c) => !isOutOfAction(c, cat) && !stacks(c, COND.brise, cat));
  const chef = chefDe(get(), camp, aptes);
  if (chef && hasSkillAdvance(chef, COMMANDEMENT.skill!, cat)) return { opposant: chef, test: COMMANDEMENT };
  return { opposant: garanti(membreAuTest(cibles, CALME, 'plusFaible', cat), camp, 'groupe d’Intimider'), test: CALME };
}

/** L'intimidation que l'opposant tenu par un siège doit encore opposer (genre `defenseDIntimidation`), portée par son étape : son
 *  meneur, son action, ses cibles, son Test et la Difficulté de celui-ci. */
export interface IntimidationEngagee {
  mover: string;
  action: IdDIntimidation;
  cibles: string[];
  test: TestDesigne;
  difficulty: Difficulty;
  stake: StakeRef;
}
