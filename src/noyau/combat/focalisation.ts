import type { Get, Set as SetFn } from '../flowTypes';
import { voileDuLieu } from '../meteoDuLieu';
import type { Combatant, Weapon } from '../../engine/types';
import type { AttackResult } from '../../engine/modeDeCombat';
import { enJet, toucheNonIgnoree } from '../../engine/toucheResolue';
import { jetPourToucherDe } from '../../engine/combat';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { faitsDeLArmeAdverse } from '../triggeredEffects';
import type { LaissezPasser } from '../../engine/actesReconnus';
import { focaliseEncore } from '../../engine/canauxDeMagie';
import { EMPTY_FLOW, testFlow } from '../../engine/flowCore';
import { politiqueDIncantation, reserveGardeeParTest } from '../../engine/politiqueDIncantation';
import { ECHEC_SANS_JET } from '../../engine/tests';
import { jetSansSaCible } from '../../engine/drDeLEchange';
import { porteurParId } from '../monde/combatants';
import { hasActiveFlag } from '../../engine/activeFlags';
import { incidentAChaqueTir, testMaladroit } from '../../engine/oups';
import { issueDeTest } from '../../engine/issueDeTest';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { opsDuPorteur } from '../../engine/trauma';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { distanceDeCombat } from '../monde/lineOfSight';
import { emitCombatEvent } from '../combatEvents';
import { massBattleTrackHit } from '../chocDeBataille';
import { resolveWeaponArea } from '../combatArea';
import { eprouverUneFois } from './testsSubis';
import { runCombatFlow } from './triggeredTest';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { DepenseDuTir } from '../pendings/coup';
import type { CoupPorte } from '../pendings/suiteDuCoup';
import type { EntreeDuJournal } from '../../engine/journal';
import type { LigneDuCoup } from './critique';
import { creatureAttackKind } from './gratuites';
import { opposantDuCoup } from './deroulementDesCritiques';
import { battleAreaTargets } from './critique';
import { echangeDevie } from './coup';

/** Les événements d'une touche qui porte : l'attaquant touche, son arme ou celle qui pare gagne son Test, le touché réagit, et
 *  la Scène de combat d'une bataille la compte. LDB 85 l.98, l.278 ; LDB 14 l.157 ; DPG 34 l.85 ; LRCC 23 l.245 ; ADE II 29 l.30, l.36 */
export function emettreLaTouche(get: Get, set: SetFn, { weapon, res }: CoupPorte, attacker: Combatant, target: Combatant): LigneDuCoup[] {
  const { battle, catalogue: cat } = get();
  const lignes: LigneDuCoup[] = [];
  const auJournal = (de: string) => (entree: EntreeDuJournal): void => { lignes.push({ entree, de }); };
  const attackKind = creatureAttackKind(weapon);
  const issues = issuesDuCoup(attacker, opposantDuCoup(get(), target, res), weapon, res, cat);
  if (toucheNonIgnoree(res)) emitCombatEvent('onHit', { get, set, battle, self: attacker, sink: auJournal(target.id), triggerCtx: { ...faitsDeLArmeAdverse(weapon, cat), victim: target, weapon, jet: jetPourToucherDe(res), woundsDealt: res.woundsLost, blessuresRecues: res.woundsLost, issue: issues.attaquant, location: res.location, ...(res.emplacement ? { emplacement: res.emplacement.id } : {}), attackKind, attackType: weapon.type } });
  if (res.parryWeapon && (res.hit || (res.advantageTo === 'defenseur' && weapon.type !== 'distance'))) {
    const [gagnant, perdant, arme, employee] = res.hit ? [attacker, target, weapon, res.parryWeapon] : [target, attacker, res.parryWeapon, weapon];
    emitCombatEvent('onTestDArmeGagne', { get, set, battle, self: gagnant, audience: [gagnant], sink: auJournal(perdant.id), triggerCtx: { victim: perdant, weapon: arme, armeVisee: perdant.weapons.find((w) => w.uid === employee.uid) ?? employee } });
  }
  if (toucheNonIgnoree(res)) emitCombatEvent('onHitTaken', { get, set, battle, self: target, audience: [target], location: res.location, sink: auJournal(attacker.id), triggerCtx: { victim: attacker, woundsDealt: res.woundsLost, issue: issues.vise, location: res.location, ...faitsDeLArmeAdverse(weapon, cat) } });
  if (res.hit) massBattleTrackHit(get, set, attacker, target);
  return lignes;
}

/** L'issue de chaque camp du coup `res`, à son jet et à son DR net ; une Maladresse que son porteur ignore (l'après-coup la
 *  consomme) n'est pas lue. LDB 12 l.164 ; LDB 14 l.15 ; CRB 024 l.81 ; CRB 036 l.96 ; CRB 047 l.21 */
export function issuesDuCoup(attacker: Combatant, vise: Combatant, weapon: Weapon, res: AttackResult, cat: Catalogue): { attaquant: IssueDeTest; vise: IssueDeTest } {
  const ignore = hasActiveFlag(attacker, 'maladresseIgnoree');
  const jetDuVise = hasActiveFlag(vise, 'maladresseIgnoree') ? undefined : res.defenderDetail;
  const net = res.defenderDetail && !res.hit ? -res.netSL : res.netSL;
  return {
    attaquant: issueDeTest((ignore ? undefined : res.attackerDetail) ?? ECHEC_SANS_JET, { gagne: res.hit, net, maladroit: !ignore && attackerFumbled(res, weapon, attacker, cat) }, cat),
    vise: issueDeTest(jetDuVise ?? ECHEC_SANS_JET, { gagne: !res.hit, net: -net }, cat),
  };
}

/** Fait encaisser à ceux que l'aire du tir `res` prend (`resolveWeaponArea`) ce qu'elle leur fait, sa cible `target` tombée ou non.
 *  Un projectile détruit n'a pas d'aire (LDB 47 l.28). LDB 62 l.252 ; CRB 086 l.212 ; AA 49 l.17 ; EW 19 l.66 ; ADE I 41 l.82 */
export function encaisserLAire(get: Get, set: SetFn, passe: LaissezPasser, attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, { ciblesPayees, firedAmmo }: DepenseDuTir = {}): EntreeDuJournal[] {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || weapon.type !== 'distance' || !attacker.pos || !target.pos || res.sansPrise === 'bouclier-anti-fleches') return [];
  const devieDe = echangeDevie(res);
  const { attackerDetail: attaque } = devieDe ?? res;
  const jet = attaque && enJet(weapon, cat) ? { test: jetSansSaCible(attaque, cat), compares: new Set([target.id, ...(devieDe ? [devieDe.cibleId] : [])]) } : undefined; // EW 19 l.66
  if (!jet && !(res.hit && res.damage != null)) return [];
  return resolveWeaponArea(get, set, {
    passe, attacker, primaryTarget: target, weapon, damage: res.damage ?? 0, ...(jet ? { attaque: jet } : {}), jet: jetPourToucherDe(res), location: res.location ?? 'corps', ...(res.emplacement ? { emplacement: res.emplacement.id } : {}), distanceTiles: distanceDeCombat(scene, attacker, target, cat, voileDuLieu(get(), attacker)), issue: issuesDuCoup(attacker, target, weapon, res, cat).attaquant,
    ...(ciblesPayees !== undefined ? { ciblesPayees } : {}), ...(firedAmmo ? { munition: firedAmmo } : {}),
  }, battleAreaTargets(get)).lines;
}

/** Rien n'interrompt la Focalisation de `c`. HEPG 46 l.71 */
export const sansInterruption = (c: Combatant, cat: Catalogue): boolean => opsDuPorteur(c, 'magieSure', cat).some((o) => o.contre === 'interruption');

/**
 * Interruption de Focalisation (LDB 46 l.147), Test de la fiche `interruption-de-focalisation`.
 *
 * Le Test du focaliseur est ROUTÉ par l'exécuteur de Flow CADENCE-AWARE (`runCombatFlow`) : héros en
 * cadence MANUELLE → étape de cascade INFLUENÇABLE (il PEUT dépenser sa Chance / sa Résilience pour garder son
 * sort) ; ennemi / cadence auto → jet inline. La branche d'ÉCHEC porte le marqueur `interruptFocus`, dont la
 * conséquence PROCÉDURALE (perte des DR + Imparfaite Mineure) s'exécute APRÈS le Test résolu, via le hook
 * `focusInterrupt` (→ `applyFocusInterruption`). Le résultat est porté par l'étape de cascade (manuel) ou la
 * ligne inline (auto). Le journal inline part dans la file différée (`pendingLogQueue`,
 * drainée par l'appelant — `applyAttackResult` / `applyCast`). Un seul Test par événement
 * (`dansUnEvenement`). CRB 070 l.65
 */
export function checkFocusInterruption(get: Get, set: SetFn, target: Combatant): void {
  if (!focaliseEncore(target)) return; // LDB 46 l.147
  if (sansInterruption(target, get().catalogue)) return;
  if (!eprouverUneFois(target.id)) return;
  // Branche d'échec : marqueur `interruptFocus` sur la cible (le focaliseur) → hook injecté. Succès = rien
  // (concentration maintenue, DR conservés). Le nœud `test` est résolu cadence-aware par `runCombatFlow`.
  const test = testDeRegle('interruption-de-focalisation', 'maintenir', get().catalogue);
  const flow = testFlow<Effect>(
    { ...test, stake: combatStakeRef('focalisation-interrompue', undefined, get().catalogue) },
    EMPTY_FLOW,
    { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'interruptFocus' }] } },
  );
  runCombatFlow({ get, set, target, caster: target, label: test.label }, flow); // le journal voyage par la cascade (manuel) ou la file différée (inline)
}

/** Les Blessures que `c` vient de perdre, par quelque voie que ce soit (`setWoundsLostHook`), interrompent sa Focalisation.
 *  LDB 46 l.147 ; CRB 070 l.65 */
export function interrompreParUnePerte(get: Get, set: SetFn, c: Combatant): void {
  if (c.focus && porteurParId(get(), c.id) === c) checkFocusInterruption(get, set, c);
}

/** L'État du livre `etat`, gagné par `c`, interrompt sa Focalisation comme le feraient des Dégâts. CRB 070 l.65 */
export function interrompreParUnEtat(get: Get, set: SetFn, c: Combatant, etat: string): void {
  const cat = get().catalogue;
  if (c.focus && politiqueDIncantation('etatInterrompt', cat) && entreeDe('etats', etat, cat)?.condition) checkFocusInterruption(get, set, c);
}

/** Le Test qui garde la réserve de `c` à la fin d'un Tour sans Focalisation ; raté, elle est perdue sans contrecoup.
 *  CRB 070 l.59 */
export function eprouverLaGardeDeLaReserve(get: Get, set: SetFn, c: Combatant): void {
  const test = testDeRegle('garde-de-la-focalisation', 'garder', get().catalogue);
  runCombatFlow({ get, set, target: c, caster: c, label: test.label }, testFlow<Effect>(
    { ...test, stake: combatStakeRef('focalisation-gardee', undefined, get().catalogue) },
    EMPTY_FLOW,
    { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'interruptFocus', sansContrecoup: true }] } },
  ));
}

/** Un Round passe hors combat sur la réserve sans borne de `c` (`reserveSansBorne`) : focalisée ce Round, elle reste ; sinon `c` a
 *  fait autre chose, et le Test qui la garde ou celui de l'Interruption se joue, comme à la fin d'un tour. VDM 10 l.139, l.153 ; CRB 070 l.59 */
export function passerUnRoundSurLaReserve(get: Get, set: SetFn, c: Combatant): void {
  if (c.focus?.tenue) delete c.focus.tenue;
  else if (reserveGardeeParTest(get().catalogue)) eprouverLaGardeDeLaReserve(get, set, c);
  else checkFocusInterruption(get, set, c);
}

/** Le genre de l'étape qui tire les DR qu'une Focalisation perd. */
export const PERTE_DE_FOCALISATION_KIND = 'perteDeFocalisation';

/** Une Maladresse de l'attaquant dans un résultat d'attaque ? Lue sur l'échange visé d'un tir porté sur un autre. (jet propre raté + double, LDB 14 l.19, l.114 ;
 *  arme Dangereuse : aussi tout jet raté incluant un 9, LDB 62 l.313 ; Doigts amputés : escalade par
 *  chiffre des unités si `attacker` fourni, LDB 18 l.249 — réutilise `maxFingersLostForWeapon`, #144 ; arme dont chaque tir
 *  cause un Incident de Tir, ADE I 41 l.99). */
export function attackerFumbled(res: AttackResult, weapon: Weapon | undefined = undefined, attacker: Combatant | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  const { attackerDetail } = res.echangeVise ?? res;
  return !!attackerDetail && (testMaladroit(attackerDetail, weapon, attacker, cat) || (!!weapon && incidentAChaqueTir(weapon, cat)));
}
