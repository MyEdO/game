/**
 * Noyade et Suffocation. LDB 18 l.342-344 ; MDG 82 l.19 ; LDB 41 ; LDB 13 l.13 ; #497
 */
import { effectRef, type Combatant, type EffectSource } from './types';
import { memeSource, passifsRecus, tempsSuspendu } from './suspension';
import { hasActiveFlag } from './activeFlags';
import { loseWounds } from './conditions';
import { poserLEtat } from './poseDesEtats';
import { entreeDeFait, type Applique } from './faits';
import { campOf } from './relations';
import { bonusDe } from './characteristics';
import { enPlusParNiveau } from './combatFeatures/talents';
import { seNoie } from './nage';
import { offTerrainSuffocates } from './ops/passifs';
import { porteLOp } from './trauma';
import { itemCapability } from './capabilities';
import { t } from '../i18n';
import type { EntreeDuJournal } from './journal';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';

/** Une main porte-t-elle un contenant d'eau (Outre à eau, LDB 64 l.33 / Seau, LDB 67 l.59) ? Capacité par-OBJET
 *  `waterContainer`, NON gatée sur le port — on le sort du sac pour asperger, comme `isRation`
 *  (`engine/provisions.ts`). Gate de l'Action « Asperger d'eau » (#497). */
export function hasWaterContainer(c: Combatant): boolean {
  return (c.items ?? []).some((it) => itemCapability(it, 'waterContainer'));
}

/** Cible ÉLIGIBLE à « Asperger d'eau » (#497) : Créature marine hors de l'eau et en train de
 *  suffoquer pour cette raison — MÊME prédicat que `suffocationTick` (`offTerrainSuffocates`),
 *  jamais une re-dérivation. */
export function isWaterSprayTarget(target: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return offTerrainSuffocates(target, cat);
}

/** Candidats à « Asperger d'eau » (#497) dans `pool`, que l'appelant borne à ce que l'aspergeur atteint : une
 *  Créature marine hors de l'eau (`isWaterSprayTarget`), jamais l'aspergeur. */
export function waterSprayCandidates(active: Combatant, pool: Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return pool.filter((t) => t.id !== active.id && isWaterSprayTarget(t, cat));
}

/** Durée d'un Round de combat en secondes, règle maison `combat-round-secondes`. LDB 13 l.13 */
const secondsPerRound = (cat: Catalogue): number => Number(regle('combat-round-secondes', cat));

/** Souffle retenable sans Test : Bonus d'Endurance × 10 secondes. Pur. LDB 18 l.344 ; LDB 10 l.800 */
export function breathHoldSeconds(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.max(0, bonusDe(c, 'endurance', undefined, cat) + enPlusParNiveau(c, 'souffleEnPlus', cat)) * 10;
}

/** Anticipation d'une privation d'air (plongée volontaire, apnée préparée) : pose le crédit de souffle
 *  BE×10 s (LDB 18 l.344). À appeler AVANT que le combattant se retrouve privé d'air pour qu'il ne
 *  suffoque pas immédiatement. Mute `c`. Sans cet appel, la privation brutale suffoque tout de suite. */
export function prepareBreathHold(c: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  c.breathHoldSeconds = breathHoldSeconds(c, cat);
}

/** L'Inconscient de la suffocation, émis dans `a`, et le décompte de `be` Rounds qu'il ouvre : LDB 18 l.344. */
function perdreConnaissance(c: Combatant, a: Applique, be: number, cat: Catalogue): number {
  a.push(...poserLEtat(c, 'inconscient', 1, cat, { auteur: null }));
  return (c.suffocationCountdown = be);
}

/** `c` manque-t-il d'air : un effet ou la zone où il est l'asphyxie, il se noie (`seNoie`), ou il est hors de son terrain sans arrosage, et il a besoin de respirer (`porteLOp`).
 *  LDB 18 l.342-344 ; LDB 09 l.372 ; CRB 032 l.47 ; LDB 85 l.329 ; MDG 82 l.19 ; LDB 46 l.120 ; VDM 57 l.64 */
export function manqueDAir(c: Readonly<Combatant>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (hasActiveFlag(c, 'suffocates') || passifsRecus(c).some(({ op }) => op.op === 'suffocate') || seNoie(c, cat) || (offTerrainSuffocates(c, cat) && !c.wateredThisRound)) && !porteLOp(c, 'noBreath', cat);
}

/** `c` a-t-il un Round de suffocation à jouer (`suffocationTick`) : il suffoque sans `noBreath`, ou porte un décompte,
 *  un souffle retenu ou un arrosage à solder. LDB 18 l.342-344 ; MDG 82 l.19 */
export function suffocationAuRound(c: Readonly<Combatant>, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (c.dead || tempsSuspendu(c)) return false; // ADE3 47 l.57
  return !!c.wateredThisRound || c.suffocationCountdown != null || c.breathHoldSeconds != null || manqueDAir(c, cat);
}

/** Tick de fin de Round d'un combattant qui suffoque. Mute `c`, retourne le journal. LDB 18 l.342-344 ; MDG 82 l.19 */
export function suffocationTick(c: Combatant, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal[] {
  if (!suffocationAuRound(c, cat)) return [];
  const suffoque = manqueDAir(c, cat);
  if (c.wateredThisRound) delete c.wateredThisRound; // drapeau maison, MDG 82 l.19 ; #497
  if (!suffoque) {
    if (c.suffocationCountdown != null) delete c.suffocationCountdown;
    if (c.breathHoldSeconds != null) delete c.breathHoldSeconds;
    return [];
  }
  const air = { genre: 'privation', cible: c.id, camp: campOf(c), besoin: 'air' } as const;
  if ((c.breathHoldSeconds ?? 0) > 0) {
    c.breathHoldSeconds = Math.max(0, c.breathHoldSeconds! - secondsPerRound(cat));
    return [entreeDeFait(c, c.breathHoldSeconds > 0 ? { ...air, valeur: 0, souffle: c.breathHoldSeconds } : { ...air, valeur: 1 })];
  }
  const lines: EntreeDuJournal[] = [];
  if (c.wounds.current > 0) {
    loseWounds(c, 1, null, lines, 'sans', cat, undefined, { libelle: t('suff.libelle') }); // LDB 18 l.344
    if (c.wounds.current > 0) return lines;
  }
  const reste = c.suffocationCountdown == null ? perdreConnaissance(c, lines, bonusDe(c, 'endurance', undefined, cat), cat) : (c.suffocationCountdown -= 1);
  if (reste > 0) lines.push(entreeDeFait(c, { ...air, valeur: 0, roundsAvantMort: reste }));
  return lines;
}

/** Rend l'air à `c`, que `source` étouffait. Mute `c`. AA 83 l.88 ; LDB 18 l.342-344 */
export function reprendreSonSouffle(c: Combatant, source: EffectSource): void {
  c.activeEffects = c.activeEffects?.filter((e) => !(e.suffocates && memeSource(effectRef(e), effectRef({ source }))));
  if (hasActiveFlag(c, 'suffocates')) return;
  delete c.suffocationCountdown;
  delete c.breathHoldSeconds;
}
