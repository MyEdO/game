/** Le battement et le désarmement. */
import { campOf} from '../engine/relations';
import type { Get, Set as SetFn } from './flowTypes';
import type { BattleState } from './etatDeBataille';
import { Combatant, DIFFICULTE_PAR_DEFAUT, type Weapon } from '../engine/types';
import { elanDe, poserLElan } from '../engine/elan';
import { nomDe } from '../engine/nom';
import { entiteDAction } from './combatLog';
import { baseTestModLines } from '../engine/modificateursDAttaque';
import { weaponSkillId, attackTestOf } from '../engine/modeDeCombat';
import { armeADesarmer, armeDeLaParadeOuDeLaMain, armeDeMainPrincipale } from '../engine/combat';
import { meilleurTestDe, possesses, peutTenter, type TestDesigne } from '../engine/skills';
import { isOutOfAction } from '../engine/poseDesEtats';
import { entreeDeFait, type Applique } from '../engine/faits';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef, type GenreDEnjeu } from '../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDansLaSequence, monoStep, openChoice, ouvrirLEtape } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import { garanti } from '../lib/garanti';
import { sizeGap, tailleCourante } from '../engine/size';
import { armeLeModeDeTouche, ruseDe, transmetLElanAuRang, type RuseDuTalent } from '../engine/combatFeatures/dispatch';
import { refCouvre, type RefDesignee, type Id } from '../data/schemas/grammaire/ref';
import { distanceDeContact, auContact } from './monde/footprint';
import { type Scene } from './monde/scene';
import { sceneMetresPerTile } from '../geometry/grid';
import { alliesAuContactParmi } from './combat/surnombre';
import { emitCombatEvent } from './combatEvents';
import { engagesDe, isEngagedWith } from '../engine/engagement';
import { campSpend } from './combat/advantagePool';
import { groupAdvantage } from '../engine/advantagePool';
import { t } from '../i18n';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { etapeOpposee } from './combat/testOppose';
import { seFaitEntendre, enReprise, cesserDeCraindre } from '../engine/influence';
import { issueDeMarge } from '../engine/issueDeTest';
import { refLabel } from '../data/schemas/catalogue/libelles';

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
// Manœuvres de TALENT (Battement / ruses) — LDB 10 / AA
// ---------------------------------------------------------------------------

/** Battement (`LDB 10 l.103` · `AA 86 l.15-17` · `LDB 13 l.114`) est-il déclarable par `attacker` contre
 *  `foe` ? Conditions mesurées ici : camp opposé et actif, `foe` armé, `sizeGap`, Engagement. */
export function battementEligible(attacker: Combatant, foe: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (campOf(foe) === campOf(attacker) || isOutOfAction(foe, cat)) return false;
  const foeArmed = (foe.weapons ?? []).some((w) => w.type === 'melee' || w.type === 'distance');
  return foeArmed && sizeGap(tailleCourante(foe), tailleCourante(attacker), cat) < 1 && isEngagedWith(attacker, foe);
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

/** Ce que `foe` oppose à la ruse `ruse`. LDB 10 l.95, l.362, l.451 ; CRB 021 l.199 */
export const testContreLaRuse = ({ contre }: RuseDuTalent): TestDesigne => ('characteristic' in contre ? contre : { skill: structuredClone(contre) }); // #2097

/** La ruse `ruse` est-elle déclarable par `mover` contre `foe` ? Camp opposé, `foe` peut tenter ce qu'il y oppose (`peutTenter`), et ce
 *  que la ruse exige de lui : une arme tenue, ou d'entendre `mover` sans avoir déjà percé son jeu dans la rencontre (`enReprise`).
 *  LDB 10 l.95, l.362, l.451 ; AA 86 l.51 ; LDB 12 l.160 */
export function ruseEligible(mover: Combatant, foe: Combatant, ruse: RuseDuTalent, cat: Catalogue = catalogueDuProcessus()): boolean {
  return campOf(foe) !== campOf(mover) && peutTenter(foe, testContreLaRuse(ruse), cat)
    && (!ruse.contreArme || (foe.weapons ?? []).some((w) => w.type === 'melee' || w.type === 'distance'))
    && (!ruse.parLaParole || (seFaitEntendre(mover, foe, cat) && !enReprise(foe, mover, ruse.action.id)));
}

/** Les Tests que `mover` mène pour la ruse de l'action `action` (`ruseDe`) : chaque Compétence de son Talent qu'il peut tester
 *  (`possesses`), une par Spécialisation qu'il possède d'une Compétence groupée. LDB 10 l.95, l.362, l.451 ; CRB 021 l.199 */
export function testsDeLaRuse(mover: Combatant, action: string, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  return (ruseDe(mover, action, cat)?.tests ?? []).flatMap((ref) => {
    const specs = ref.spec ? [] : (mover.skills ?? []).filter((s) => !!s.spec && refCouvre(ref, s) && possesses(mover, { id: s.id, spec: s.spec }, cat));
    if (specs.length) return specs.map((s) => ({ id: s.id, spec: s.spec }));
    return possesses(mover, ref, cat) ? [ref] : [];
  });
}

/** Le Test de la ruse de `mover` qui vaut le plus (`meilleurTestDe`), celui qu'il mène par défaut. CRB 021 l.199 */
export function meilleurTestDeLaRuse(mover: Combatant, action: string, cat: Catalogue = catalogueDuProcessus()): RefDesignee | undefined {
  return meilleurTestDe(mover, testsDeLaRuse(mover, action, cat).map((skill) => ({ skill })), undefined, cat)?.test.skill;
}

/** La conséquence de la ruse `action` de `mover` sur `foe`, `gagne` au DR net `marge` : l'événement `onRuse` joue sur victoire les
 *  effets que le Talent de `mover` déclare sur `foe` ; qui a entendu le boniment ne s'y laisse plus prendre de la rencontre
 *  (`cesserDeCraindre`). Rend ce que ces effets ont appliqué. MUTE `foe`. LDB 10 l.95, l.362, l.451 ; CRB 021 l.199 */
export function jouerLaRuse(get: Get, set: SetFn, mover: Combatant, foe: Combatant, action: Id<'action'>, { gagne, marge }: { gagne: boolean; marge: number }): Applique {
  const sortie: Applique = [];
  const { source, parLaParole } = garanti(ruseDe(mover, action, get().catalogue), mover.id, 'Talent de la ruse');
  if (parLaParole) cesserDeCraindre(foe, mover, action);
  if (gagne) emitCombatEvent('onRuse', { get, set, battle: get().battle, self: mover, audience: [mover], sink: (e) => sortie.push(e), triggerCtx: { victim: foe, deLaSource: source, issue: issueDeMarge(marge) } });
  return sortie;
}

/** Adversaires ÉLIGIBLES au Battement de `attacker` (LDB 10 l.103) — SOURCE UNIQUE : gate de la case de la barre
 *  (`battement-cible-eligible`), candidats de `faireUnBattement`, choix de l'IA (`combat/`). Pur. */
export function battementFoes(attacker: Combatant, battle: BattleState, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return battle.combatants.filter((c) => battementEligible(attacker, c, cat));
}

/** Adversaires ÉLIGIBLES à la ruse `action` de `mover`, à la portée de son Talent quand il en a une (`RuseDuTalent.range`, en mètres de
 *  `scene`), au contact quand elle trompe une arme — SOURCE UNIQUE : gate de la hotbar, défaut de l'ouverture, picker de la modale,
 *  IA. LDB 10 l.95, l.362, l.451 ; AA 86 l.51 ; CRB 021 l.199. Pur. */
export function adversairesDeLaRuse(scene: Scene | null, mover: Combatant, action: string, battle: BattleState, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const ruse = ruseDe(mover, action, cat);
  if (!ruse) return [];
  const portee = ruse.range;
  return battle.combatants.filter((c) => ruseEligible(mover, c, ruse, cat) && !!c.pos
    && (!ruse.contreArme || auContact(scene, mover, c, cat))
    && (portee === undefined || distanceDeContact(scene, mover, c, cat) * sceneMetresPerTile(scene) <= portee));
}

/** Adversaires ÉLIGIBLES au désarmement de `c` : Engagés, pas de Taille supérieure, une arme tenue à perdre, celle du
 *  mode de touche que `c` arme (`armeDeLaParadeOuDeLaMain`), sinon celle de l'action (`armeADesarmer`) — SOURCE UNIQUE :
 *  gate `adversaire-a-desarmer`, candidats de `tenterDeDesarmer`, IA. LDB 10 l.306 ; CRB 021 l.195 ; CRB 115 l.204-215. Pur. */
export function adversairesADesarmer(c: Combatant, combatants: readonly Combatant[], resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const armeAPerdre = armeLeModeDeTouche(c, 'desarmement', cat)
    ? (f: Combatant) => armeDeLaParadeOuDeLaMain(f, undefined, resolveTrapping, cat)
    : (f: Combatant) => armeADesarmer(f, resolveTrapping, cat);
  return engagesDe(c, combatants, cat).filter((f) =>
    campOf(f) !== campOf(c) && sizeGap(tailleCourante(f), tailleCourante(c), cat) <= 0 && !!armeAPerdre(f));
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

/** L'étape du Test opposé de la ruse `action` de `mover` contre `foe` : ses Tests du Talent en voies (`testsDeLaRuse`), contre
 *  ce que `foe` y oppose (`testContreLaRuse`, `etapeOpposee`). LDB 10 l.95, l.362, l.451 ; CRB 021 l.199 ; LDB 12 l.160 */
export function etapeDeLaRuse(get: Get, mover: Combatant, foe: Combatant, action: Id<'action'>): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  return etapeOpposee(get, {
    id: idDansLaSequence(get, 'ruse'), kind: 'ruse', label: refLabel('actions', { id: action }, undefined, cat),
    groupe: { membres: [mover] }, test: testsDeLaRuse(mover, action, cat).map((skill) => ({ test: { skill: structuredClone(skill) } })), cadreDuTest: { action }, difficulty: DIFFICULTE_PAR_DEFAUT,
    stake: stakeRef('flux', `${action}-test` as GenreDEnjeu<'flux'>, undefined, cat),
    meta: { source: entiteDAction(action) },
    annulable: {},
  }, { adversaire: foe, sujet: testContreLaRuse(garanti(ruseDe(mover, action, cat), mover.id, 'Talent de la ruse')), difficulty: DIFFICULTE_PAR_DEFAUT });
}

/** Ouvre la ruse `action` de `mover` parmi les adversaires `candidats` (`adversairesDeLaRuse`) : l'étape de son Test contre le
 *  seul, sinon celle du choix de l'adversaire, le premier par défaut. LDB 10 l.95, l.362, l.451 ; CRB 021 l.199 */
export function ouvrirLaRuse(get: Get, set: SetFn, mover: Combatant, action: Id<'action'>, candidats: readonly Combatant[]): void {
  const [premier] = candidats;
  if (!premier) return;
  const title = refLabel('actions', { id: action }, undefined, get().catalogue);
  if (candidats.length > 1) return openChoice(get, set, {
    title, purpose: 'test', id: idDansLaSequence(get, 'adversaireDeLaRuse'), kind: 'adversaireDeLaRuse', label: title, actorId: mover.id,
    options: candidats.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: premier.id,
    meta: { source: entiteDAction(action) }, annulable: {},
  });
  const step = etapeDeLaRuse(get, mover, premier, action);
  if (step) ouvrirLEtape(get, set, step, title);
}

/** L'étape du Test opposé de Corps à corps du Désarmer de `mover` contre `foe` : le Corps à corps de `foe`
 *  (`etapeOpposee`), que `mover` doit remporter. LDB 10 l.306 ; LDB 12 l.160 */
export function etapeDuDesarmer(get: Get, mover: Combatant, foe: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const { teste, ligne } = testDeCombatBrut(mover, 'melee', armeDeMainPrincipale(mover, cat), cat);
  const tenue = armeADesarmer(foe, objetDuNarratif(get().campaignNarratif, cat), cat);
  const adverse = testDeCombatBrut(foe, 'melee', tenue?.type === 'melee' ? tenue : armeDeMainPrincipale(foe, cat), cat);
  return etapeOpposee(get, {
    id: idDansLaSequence(get, 'desarmer'), kind: 'desarmer', label: t('fenetre.desarmer'), actor: mover,
    ligne, teste, cadreDuTest: { action: 'desarmer' }, difficulty: DIFFICULTE_PAR_DEFAUT,
    stake: stakeRef('flux', 'desarmer-test', undefined, cat),
    meta: { source: entiteDAction('desarmer') },
    annulable: {},
  }, { adversaire: foe, sujet: adverse.teste, difficulty: DIFFICULTE_PAR_DEFAUT, ligne: adverse.ligne });
}

/** Ouvre le Désarmer de `mover` parmi les adversaires `candidats` (`adversairesADesarmer`) : l'étape de son Test contre le
 *  seul, sinon celle du choix de l'adversaire, le premier par défaut. LDB 10 l.306 */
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

export const CALME: TestDesigne = { skill: { id: 'calme' } };
