/** MSRC 07 l.11-17/21-41/72-105/119-166 */
import type { RiverWindDirId } from '../data/schemas/defs/voyage/river-navigation';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { memoParIdentite } from '../lib/memoParIdentite';
import { garanti } from '../lib/garanti';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { bonus } from './characteristics';
import { hasSkillAdvance } from './skills';
import type { Combatant, Difficulty, LigneDeDR } from './types';
import { RULE_REF } from './ruleRefs';
import type { ModLine } from './combat';
import { t } from '../i18n';

// ── Types de la table des vents (l.21-41) ────────────────────────────────────────────────────────

type RiverNavigationData = Catalogue['river-navigation.json'];

/** Cellule d'EFFET DU VENT (l.29-33). */
export type RiverWindEffect = RiverNavigationData['windForces']['entries'][number]['effet'][RiverWindDirId];

export const navigationFluviale = (cat: Catalogue) => garanti(cat['river-navigation.json'], 'river-navigation.json', 'document river-navigation.json');

/** MSRC 07 l.21-33 */
export const riverForces = memoParIdentite((cat: Catalogue): string[] => navigationFluviale(cat).windForces.entries.map((f) => f.id));
/** MSRC 07 l.15 */
export const navBaseDifficulty = (cat: Catalogue): Difficulty => navigationFluviale(cat).navBaseDifficulty;
/** MSRC 07 l.39 */
export const tackDifficulty = (cat: Catalogue): Difficulty => navigationFluviale(cat).tackDifficulty;
/** MSRC 07 l.40 */
export const chavirageDe = (cat: Catalogue) => navigationFluviale(cat).capsize;
/** MSRC 07 l.41 */
export const horsDeControleDe = (cat: Catalogue) => navigationFluviale(cat).horsDeControle;
/** MSRC 07 l.38 */
export const driftPctOfSpeed = (cat: Catalogue): number => navigationFluviale(cat).driftPctOfSpeed;
/** MSRC 07 l.38 */
export const driftNavPenalty = (cat: Catalogue): number => navigationFluviale(cat).driftNavPenalty;

/** MSRC 07 l.21-33 */
export const riverForceLabel = (id: string, cat: Catalogue): string =>
  garanti(navigationFluviale(cat).windForces.entries.find((f) => f.id === id), id, 'force du vent fluvial').label;

// ── Vent (l.21-41) ───────────────────────────────────────────────────────────────────────────────

/** MSRC 07 l.29-41 */
export function riverWindEffect(force: string, dir: RiverWindDirId, cat: Catalogue): RiverWindEffect {
  const forces = navigationFluviale(cat).windForces.entries;
  const rangee = forces.find((f) => f.id === force);
  if (!rangee) throw new Error(`river-navigation.json : force de vent « ${force} » absente de windForces (ids : ${forces.map((f) => f.id).join(', ')}).`);
  return rangee.effet[dir];
}

// ── Navigation (l.11-17) ─────────────────────────────────────────────────────────────────────────

/** La Compétence qui aide à naviguer sur les fleuves, les rivières et les canaux. MSRC 07 l.13 */
const VOIES_FLUVIALES = { id: 'savoir', spec: 'voies-fluviales' } as const;

/** Le DR que Savoir (Voies fluviales) donne aux Tests de Navigation de `c`. MSRC 07 l.13 */
export function drDuSavoirFluvial(c: Combatant, cat: Catalogue): LigneDeDR[] {
  if (!hasSkillAdvance(c, VOIES_FLUVIALES, cat)) return [];
  return [{ label: refLabel('skills', VOIES_FLUVIALES, undefined, cat), famille: 'jet', dr: navigationFluviale(cat).savoirVoiesFluvialesDR, ref: { category: 'skills', id: VOIES_FLUVIALES.id } }];
}

/** Km parcourus dans la JOURNÉE : distance de base (barge M × heures, EDOC — l.15) modulée par l'effet du
 *  vent (% l.29-33) et le facteur d'Agilité (l.17). Plancher 0. PUR. */
export function riverDayKm(baseKmPerDay: number, pourcentageDuVent: number, agilityFactor: number): number {
  return Math.max(0, baseKmPerDay * (1 + pourcentageDuVent / 100) * agilityFactor);
}

/** Le sens d'un trajet dans le courant de son eau. */
export type SensDuCourant = 'aval' | 'amont';

/** Le pourcentage de sa vitesse normale auquel un bateau dérive, négatif quand il s'éloigne du but : vers l'aval, au courant de son
 *  eau, le vent `duVent` d'un bateau hors de contrôle en plus, sans qu'il remonte le courant ; au vent seul sur une eau sans courant.
 *  MSRC 07 l.38, l.41 */
export function pourcentageDeDerive(sens: SensDuCourant | undefined, cat: Catalogue, duVent = 0): number {
  const auCourant = driftPctOfSpeed(cat);
  return sens === 'aval' ? Math.max(0, auCourant + duVent) : sens === 'amont' ? Math.min(0, duVent - auCourant) : duVent;
}

/** Les kilomètres vers le but d'une dérive au pourcentage `pourcentageDeDerive`. MSRC 07 l.38, l.41 */
export const riverDriftKm = (kmParJour: number, sens: SensDuCourant | undefined, cat: Catalogue, duVent = 0): number => kmParJour * (pourcentageDeDerive(sens, cat, duVent) / 100);

/** Le malus de Navigation d'un bateau à la dérive ; hors de contrôle, le sien le remplace, valeur maison (MyEdO/game#6880).
 *  MSRC 07 l.38, l.41 */
export function navPenaltyMods({ derive, horsDeControle }: { derive?: boolean; horsDeControle?: boolean }, cat: Catalogue): ModLine[] {
  if (horsDeControle) return [{ label: t('fleuve.modificateurHorsDeControle'), value: horsDeControleDe(cat).navPenalty, famille: 'circonstance', ref: RULE_REF['navigation-greement'] }];
  return derive ? [{ label: t('fleuve.modificateurDeDerive'), value: driftNavPenalty(cat), famille: 'circonstance', ref: RULE_REF['navigation-derive'] }] : [];
}

// ── Chavirage (note 4, l.40) ─────────────────────────────────────────────────────────────────────


/** MSRC 07 l.40 */
export const capsizeRightDifficulty = (cat: Catalogue): Difficulty => chavirageDe(cat).rightDifficulty;

/** MSRC 07 l.40 */
export const capsizeRightCumulative = (cat: Catalogue): number => chavirageDe(cat).rightCumulativePenalty;

/** Tours avant naufrage d'un bateau renversé non redressé (note 4, l.40) : Bonus d'Endurance de la coque. PUR. */
export function capsizeSinkTurns(hullEndurance: number): number {
  return bonus(hullEndurance);
}

/** Minutes avant naufrage d'une coque PERCÉE (« Y a un trou », l.103 : « coule en un nombre de minutes égal
 *  à son Endurance »). PUR. */
export function holeSinkMinutes(hullEndurance: number): number {
  return hullEndurance;
}

// ── Dangers (l.119-166) ──────────────────────────────────────────────────────────────────────────

export type RiverPerilDef = EntreeDuDataset<'riverPerils'>;
export type RiverPerilKind = RiverPerilDef['kind'];

export const findRiverPeril = (id: string, cat: Catalogue): RiverPerilDef | undefined => entreeDe('riverPerils', id, cat);

/** Les heures que prend à la main le déblaiement de `enc` Points d'Encombrement, au débit `encPerHour`, au moins une.
 *  MSRC 7 l.128 */
export const heuresDeDeblaiement = (clear: NonNullable<RiverPerilDef['clear']>, enc: number): number =>
  Math.max(1, Math.ceil(enc / clear.encPerHour));

type EcluseDuFleuve = NonNullable<RiverPerilDef['ecluse']>;

/** L'écluse du catalogue, et la manœuvre qui y fait entrer un bateau. MSRC 06 l.69-85 */
export function ecluseDuFleuve(cat: Catalogue): RiverPerilDef & { ecluse: EcluseDuFleuve } {
  const peril = cat['river-perils.json'].perils.find((p) => p.ecluse);
  return { ...garanti(peril, 'river-perils.json', 'écluse'), ecluse: garanti(peril?.ecluse, 'river-perils.json', 'manœuvre d’écluse') };
}

/** Le palier d'un échec au DR `dr` : le premier de `paliers` que ce DR atteint. MSRC 06 l.80-85 */
export const palierDeLEcluse = ({ paliers }: EcluseDuFleuve, dr: number): EcluseDuFleuve['paliers'][number] =>
  garanti(paliers.find(({ drMin }) => drMin === undefined || dr >= drMin), String(dr), 'palier d’échec à l’écluse');

/** Les Blessures que `degats` coûtent à une porte de l'écluse, son Bonus d'Endurance ôté. MSRC 06 l.73 ; EDO 11 l.95 */
export const degatsALaPorte = ({ bonusDEndurance }: EcluseDuFleuve, degats: number): number => Math.max(0, degats - bonusDEndurance);

/** MSRC 07 l.99 */
export const echouageDamage = (cat: Catalogue): number => navigationFluviale(cat).echouage.hullDamage;
