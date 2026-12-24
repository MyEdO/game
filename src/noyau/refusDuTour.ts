/**
 * Les REFUS ÉLÉMENTAIRES du tour, purs : chacun rend `null` (ouvert) ou sa raison. Les gates du registre
 * (`actionRegistry.ts`) et les verdicts de geste (`refusDeCourse`, `combat/desengagement.ts`) les composent :
 * chaque condition n'a qu'un site. Purs, ils ne lisent que l'acteur, son combat et sa scène ; imports du noyau :
 * `mount.ts` (`mountMovement`, `mountOf`, `isControlledMount`, l'Action de la monture), `monde/combatants.ts` (`inBattleId`), `combat/surnombre.ts`
 * (`bouclierDuBinome`).
 */
import { vehiculeDeBord } from './monde/shipPostes';
import type { Combatant, EffectSource } from '../engine/types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { BattleState } from './etat';
import { type Scene } from './monde/scene';
import { echelleDe } from '../geometry/grid';
import { canTakeAction, conditionGating, isActionLocked, isOutOfAction, refusVerrouDAction } from '../engine/conditions';
import { effetsAgissants } from '../engine/suspension';
import { hasNoRun } from '../engine/traits/dispatch';
import { adversairesEngages, bouclierDuBinome } from './combat/surnombre';
import { isVehicle } from '../engine/coque';
import { castInfoIsPrayer, prayerForActionBy, type SpellLike } from '../engine/magic';
import { niDIncantationLibre } from '../engine/combatFeatures/dispatch';
import { isFrenzied } from '../engine/psychology';
import { spendableAdvantage } from './combat/advantagePool';
import {
  isControlledMount,
  mountMovement,
  mountOf,
  actionDeLaMonturePrise,
  courtSansAction,
  refusDuMouvement,
} from './mount';
import { inBattleId } from './monde/combatants';
import { nomDe } from '../engine/nom';
import type { RaisonDuRefus } from '../engine/journal';
import { dataLabel } from '../data/schemas/dataLabel';

/** Ce que l'action `def` prend à `c` dans l'économie du Tour : `coutDuCavalier` à qui est monté, sinon `coutAction`.
 *  SOURCE UNIQUE de ce coût, du verdict comme de l'affichage. CRB 036 l.239 */
export const coutDeLAction = (def: Pick<EntreeDuDataset<'actions'>, 'coutAction' | 'coutDuCavalier'>, c: Pick<Combatant, 'mountId'>): EntreeDuDataset<'actions'>['coutAction'] =>
  (c.mountId ? def.coutDuCavalier : undefined) ?? def.coutAction;

/** La Course de `c` ne lui prend-elle rien du Tour (`coutDeLAction` de l'action `course`) ? CRB 036 l.239 */
export function courseGratuite(c: Combatant, cat: Catalogue): boolean {
  const def = entreeDe('actions', 'course', cat);
  return !!def && coutDeLAction(def, c) === 'gratuit';
}

/** L'Action du Tour est dépensée. */
export function refusActionDepensee(battle: Pick<BattleState, 'acted'>): RaisonDuRefus | null {
  return battle.acted ? { motif: 'actionSpent' } : null;
}

/** Le set d'armes a déjà changé ce Tour (plafond MAISON de 1×/tour, `panoplie`, `actions.json`). */
export function refusSetDejaChange(battle: Pick<BattleState, 'loadoutSwapped'>): RaisonDuRefus | null {
  return battle.loadoutSwapped ? { motif: 'loadoutSwapped' } : null;
}

/** Le porteur est hors de combat (`isOutOfAction`) : la porte d'un geste gratuit, qu'un État qui prive d'Action laisse ouvert. LDB 13 l.106 */
export const refusHorsDAction = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null =>
  (isOutOfAction(c, cat) ? { motif: 'unableToAct' } : null);

/** Le porteur ne peut pas agir : hors de combat (`refusHorsDAction`), ou privé de son Action (`canTakeAction`). La porte de tout
 *  geste qu'un héros accomplit lui-même sans Test ; un Test a la sienne (`peutTenter`). LDB 16 l.113, l.125 */
export function refusHorsDEtatDAgir(c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return refusHorsDAction(c, cat) ?? (canTakeAction(c, cat) ? null : { motif: 'unableToAct' });
}

/** Les sources DONNÉE d'une attaque d'Arme gratuite « DISPONIBLE » (`grantFreeAttack when:'available'`) sur SON tour,
 *  plafonnées à 1 /Round chacune : les États PSY, seuls passifs que la grammaire ouvre à l'attaque gratuite
 *  (`defs/psychology.ts`). L'état Frénésie porte LUI-MÊME son `grantFreeAttack` (LDB 21 l.33) → HÉROS comme ENNEMI, MÊME
 *  donnée ; le frappeur la joue par l'offre `arme`. */
export function sourcesDesGratuitesDArme(c: Combatant, cat: Catalogue): EffectSource[] {
  const out: EffectSource[] = [];
  for (const p of c.psychState ?? [])
    for (const op of entreeDe('psychologies', p.type, cat)?.passive ?? [])
      if (op.op === 'grantFreeAttack' && op.when === 'available')
        out.push({ kind: 'psychologie', id: p.type });
  return out;
}

/** La clé d'imputation (`freeAttacksThisRound`) d'un Tir rapide qui prend l'unique attaque du Round. */
export const TIR_RAPIDE = 'tir-rapide';

/** `c` a pris avant le premier tour l'unique attaque de son Round (`attaqueAvantLeRound`). CRB 021 l.254 */
export const refusAttaqueDuRound = (c: Combatant): RaisonDuRefus | null =>
  (c.freeAttacksThisRound?.[TIR_RAPIDE] ? { motif: 'attaqueDuRoundPrise', qui: nomDe(c) } : null);

/** Une attaque d'Arme GRATUITE est-elle ENCORE disponible ce Round ? (compteur partagé `freeAttacksThisTurn
 *  ['arme']` sous le plafond de 1 d'une source). Lue par `availableAttacks` + CombatConsole/IsoStage/turnEconomy. */
export const hasFreeWeaponAttack = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean =>
  !refusAttaqueDuRound(c) && (c.freeAttacksThisTurn?.['arme'] ?? 0) < 1 && sourcesDesGratuitesDArme(c, cat).length > 0;

/** Aucune attaque d'Arme jouable : l'unique attaque du Round prise (`refusAttaqueDuRound`), ou ni l'Action du Tour (`refusActionIndisponible`), ni une attaque d'Arme gratuite qui
 *  reste (`hasFreeWeaponAttack`). LDB 13 l.14 ; LDB 21 l.33 */
export function refusSansFrappeDArme(battle: Pick<BattleState, 'acted'>, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return refusAttaqueDuRound(c) ?? (hasFreeWeaponAttack(c, cat) ? null : refusActionIndisponible(battle, c, cat));
}

/** L'Action du Tour n'est pas à prendre : dépensée, ou le porteur hors d'état d'agir. LDB 13 l.14 ; LDB 16 l.125 */
export function refusActionIndisponible(battle: Pick<BattleState, 'acted'>, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return refusActionDepensee(battle) ?? refusHorsDEtatDAgir(c, cat);
}

/** Le porteur doit effectuer des Tests de Prière pour son Action (`prayerForActionBy`) : un geste qui
 *  coûte l'Action sans être une Prière est refusé. LDB 40 l.74 */
export function refusPriereImposee(c: Combatant): RaisonDuRefus | null {
  const source = prayerForActionBy(c);
  return source ? { motif: 'priereImposee', qui: nomDe(c), source: dataLabel(source) } : null;
}

/** Un Test de magie est clos ce Tour : l'actif a incanté en Action gratuite ; `spell`, une Prière, reste ouvert.
 *  CRB 021 l.728 */
export function refusDeMagieDuTour(battle: Pick<BattleState, 'magieDuTour'>, spell?: SpellLike): RaisonDuRefus | null {
  return battle.magieDuTour === 'libre' && !(spell && castInfoIsPrayer(spell)) ? { motif: 'magieDuTourClose' } : null;
}

/** `spell` est-il de ceux que `c` incante en Action gratuite : ni Prière ni Rituel, d'un NI au plus celui de sa capacité ?
 *  CRB 021 l.728 */
export const sIncanteEnActionGratuite = (c: Combatant, spell: SpellLike & { isRitual?: boolean }, cat: Catalogue): boolean =>
  !castInfoIsPrayer(spell) && !spell.isRitual && (spell.cn ?? 0) <= niDIncantationLibre(c, cat) && niDIncantationLibre(c, cat) > 0;

/** Verdict UNIQUE de l'incantation de `spell` par `c` en Action gratuite : l'offre, le geste et l'IA. CRB 021 l.728 */
export function refusDIncantationLibre(battle: BattleState, c: Combatant, spell: SpellLike & { isRitual?: boolean }, cat: Catalogue): RaisonDuRefus | null {
  if (!sIncanteEnActionGratuite(c, spell, cat)) return { motif: 'sortHorsDeLActionGratuite', ni: niDIncantationLibre(c, cat) };
  if (battle.magieDuTour) return { motif: 'magieDuTourClose' };
  if (isFrenzied(c)) return { motif: 'frenzyOnly' };
  return refusHorsDAction(c, cat) ?? (spendableAdvantage(battle, c) > 0 ? null : { motif: 'noMomentum' });
}

/** Une coque n'a pas de corps de fantassin (`engine/vehicle.ts`). */
export function refusCoque(c: Combatant): RaisonDuRefus | null {
  return isVehicle(c) ? { motif: 'hullHasNoBody' } : null;
}

/** Le porteur ou l'autre corps de son couple est déjà Engagé (`adversairesEngages`). LDB 15 l.43-49 ; CRB 035 l.45-51 */
export function refusEngage(roster: readonly Combatant[], c: Combatant): RaisonDuRefus | null {
  return adversairesEngages({ active: c, battle: { combatants: roster } }).length ? { motif: 'alreadyEngaged' } : null;
}

/** Le porteur tient une station à bord d'un véhicule sans ponts (`vehiculeDeBord`) : il n'y marche pas. #7491 */
export function refusABord(roster: readonly Combatant[], c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return vehiculeDeBord(roster, c, cat) ? { motif: 'piedATerreRequis', action: { id: 'pied-a-terre' } } : null;
}

/** Aucun Mouvement à dépenser ce Tour (`mountMovement`, celui de la monture si cavalier), ou la monture l'emporte
 *  (`refusDeLaMontureEmportee`). */
export function refusSansMouvement(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return mountMovement(battle, c, echelleDe(scene), cat) <= 0 ? { motif: 'cannotMove' } : refusDeLaMontureEmportee(battle, c, cat);
}

/** La monture du cavalier `c`, qui joue son propre tour (`isControlledMount`), est sous un État qui lui impose de fuir
 *  (`isActionLocked`) : le cavalier ne mène pas le couple. CRB 032 l.55 ; CRB 042 l.67 ; #6793 */
export function refusDeLaMontureEmportee(battle: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const monture = inBattleId(battle, c.mountId);
  return monture && !isControlledMount(monture, cat) && isActionLocked(monture, cat) ? { motif: 'montureEmportee', qui: nomDe(c) } : null;
}

/** `c`, ou la monture qui partage son tour (`isControlledMount`), est sous un État qui lui impose de fuir (`isActionLocked`).
 *  LDB 16 l.52 ; AA 09 l.63 */
export function doitFuir(battle: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue): boolean {
  const monture = inBattleId(battle, c.mountId);
  return isActionLocked(c, cat) || (!!monture && isControlledMount(monture, cat) && isActionLocked(monture, cat));
}

/** Le porteur ne peut pas marcher maintenant : à bord (`refusABord`), emporté par sa monture (`refusDeLaMontureEmportee`), ou
 *  sans Mouvement à prendre (`refusDuMouvement`). */
export function refusDeMarcher(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  const mouvement = refusDuMouvement(battle, c, echelleDe(scene), cat);
  return refusABord(battle.combatants, c, cat) ?? refusDeLaMontureEmportee(battle, c, cat)
    ?? (mouvement && mouvement !== 'piedATerreRequis' ? { motif: mouvement, qui: nomDe(c) } : null);
}

/** Un effet actif retient le porteur au combat (`fleeForbidden`). VDM 09 l.354 */
export function refusDeFuirSousEffet(c: Combatant): RaisonDuRefus | null {
  return effetsAgissants(c).some((effect) => effect.fleeForbidden) ? { motif: 'retenuAuCombat' } : null;
}

/** Le Mouvement du Tour est déjà entamé. */
export function refusMouvementEntame(battle: Pick<BattleState, 'movementUsed'>): RaisonDuRefus | null {
  return (battle.movementUsed ?? 0) > 0 ? { motif: 'movementStarted' } : null;
}

/** Le Mouvement du Tour n'est pas à donner tout entier : aucun à dépenser, ou déjà entamé. */
export function refusSansMouvementIntact(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  return refusSansMouvement(scene, battle, c, cat) ?? refusMouvementEntame(battle);
}

/** Un statut ne laisse que ramper (`gating.movement: 'crawl'`, LDB 16 l.35). */
export function refusRampe(c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return conditionGating(c, cat).movement === 'crawl' ? { motif: 'prone' } : null;
}

/** Un trait interdit la Course (`hasNoRun`, Rampant : MSRC 15 l.171). */
export function refusSansCourse(c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return hasNoRun(c.traits, cat) ? { motif: 'cannotRun' } : null;
}

/** Le porteur est en binôme au bouclier (`bouclierDuBinome`) : ni Course ni Fuite volontaires, sauf fuite forcée par un
 *  État (`isActionLocked`, LDB 16 l.52). ZI 13 l.193 ; #4202 */
export function refusDuBinome(scene: Scene | null, battle: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const bouclier = bouclierDuBinome(scene, battle.combatants, c, cat);
  if (!bouclier || isActionLocked(c, cat)) return null;
  return { motif: 'binomeAuBouclier', bouclier: dataLabel(bouclier.label), tientLeBouclier: c.weapons.includes(bouclier) };
}

/** Ce que la Course exige du PORTEUR (LDB 15 l.41 ; Brisé : LDB 16 l.52), et du corps qui court, sa monture s'il est
 *  monté, hors de l'économie du Tour ; `gratuite` : elle ne prend pas l'Action qu'une Prière imposée retient. */
function refusDeCourseDuPorteur(battle: BattleState, c: Combatant, gratuite: boolean, cat: Catalogue): RaisonDuRefus | null {
  return refusCoque(c) ?? refusHorsDEtatDAgir(c, cat) ?? (gratuite ? null : refusPriereImposee(c)) ?? refusABord(battle.combatants, c, cat) ?? refusEngage(battle.combatants, c) ?? refusRampe(c, cat) ?? refusSansCourse(mountOf(battle, c) ?? c, cat);
}

/** Une Course gratuite a déjà été courue ce Tour : une seule par Tour (`maison`, action `course`). CRB 034 l.39 */
const refusCourseCourue = (battle: Pick<BattleState, 'reserveDeMouvement'>): RaisonDuRefus | null =>
  battle.reserveDeMouvement ? { motif: 'courseDejaCourue' } : null;

/** L'Action de la monture de `c` est déjà prise ce Round (`actionDeLaMonturePrise`). AA 09 l.27-30 */
function refusDeLActionDeLaMonture(battle: Pick<BattleState, 'combatants'>, c: Combatant): RaisonDuRefus | null {
  const monture = inBattleId(battle, c.mountId);
  return monture && actionDeLaMonturePrise(monture) ? { motif: 'actionDeLaMonturePrise', qui: nomDe(monture) } : null;
}

/** La raison qu'a `c` de ne pas pouvoir diriger l'attaque de sa monture : elle joue son propre tour, son Action est prise, ou elle
 *  n'est pas en état d'agir. AA 09 l.27-30, l.44-46 */
export function refusDeDirigerLaMonture(battle: BattleState, c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  const monture = inBattleId(battle, c.mountId);
  if (!monture) return { motif: 'notMounted' };
  if (!isControlledMount(monture, cat)) return { motif: 'montureASonTour', qui: nomDe(monture) };
  return refusDeLActionDeLaMonture(battle, c) ?? refusHorsDEtatDAgir(monture, cat) ?? refusVerrouDAction(monture, cat);
}

/** Verdict de la Course (LDB 15 l.41 ; AA 09 l.27-30 ; CRB 035 l.37 ; CRB 036 l.239), lu par le gate `course-possible`, `ouvrirLaCourse` et `computeRunReach`. */
export function refusDeCourse(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const gratuite = courseGratuite(c, cat);
  return refusCourseCourue(battle) ?? (gratuite || courtSansAction(battle, c, cat) ? null : refusActionDepensee(battle)) ?? refusDeLActionDeLaMonture(battle, c)
    ?? refusDeCourseDuPorteur(battle, c, gratuite, cat) ?? refusDuBinome(scene, battle, c, cat) ?? refusSansMouvement(scene, battle, c, cat);
}

/** Verdict de la Charge (LDB 15 l.35-37), lu par le gate `charge-possible`, `computeChargeReach` et `attackPlan`. */
export function refusDeCharge(scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return refusABord(battle.combatants, c, cat) ?? refusEngage(battle.combatants, c) ?? refusRampe(c, cat) ?? refusHorsDEtatDAgir(c, cat) ?? refusSansFrappeDArme(battle, c, cat) ?? refusPriereImposee(c) ?? refusSansMouvementIntact(scene, battle, c, cat)
    ?? (doitFuir(battle, c, cat) ? { motif: 'montureEmportee', qui: nomDe(c) } : null);
}

/** Les budgets d'allure `budgets` que la porte du joueur laisse à `c` : la Charge et la Course, `null` quand elle les
 *  refuse (`refusDeCharge`, `refusDeCourse`). LDB 15 l.35-41 */
export function budgetsDAllure(scene: Scene | null, battle: BattleState, c: Combatant, budgets: { charge: number; course: number }, cat: Catalogue = catalogueDuProcessus()): { charge: number | null; course: number | null } {
  return { charge: refusDeCharge(scene, battle, c, cat) ? null : budgets.charge, course: refusDeCourse(scene, battle, c, cat) ? null : budgets.course };
}
