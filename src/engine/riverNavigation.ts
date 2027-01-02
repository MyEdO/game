/** MSRC 27 l.5-11, MSRC 28 l.5-25, MSRC 29 l.29-61, MSRC 31 l.3-33, MSRC 32 l.3-17 */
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

// ── Types de la table des vents (MSRC 28 l.5-25) ────────────────────────────────────────────────────────

type RiverNavigationData = Catalogue['river-navigation.json'];

/** Cellule d'EFFET DU VENT (MSRC 28 l.13-17). */
export type RiverWindEffect = RiverNavigationData['windForces']['entries'][number]['effet'][RiverWindDirId];

/** Le document de navigation fluviale du catalogue `cat`. */
export const navigationFluviale = (cat: Catalogue) => garanti(cat['river-navigation.json'], 'river-navigation.json', 'document river-navigation.json');

/** MSRC 28 l.5-17 */
export const riverForces = memoParIdentite((cat: Catalogue): string[] => navigationFluviale(cat).windForces.entries.map((f) => f.id));
/** MSRC 27 l.9 */
export const navBaseDifficulty = (cat: Catalogue): Difficulty => navigationFluviale(cat).navBaseDifficulty;
/** MSRC 28 l.23 */
export const tackDifficulty = (cat: Catalogue): Difficulty => navigationFluviale(cat).tackDifficulty;
/** MSRC 28 l.24 */
export const chavirageDe = (cat: Catalogue) => navigationFluviale(cat).capsize;
/** MSRC 28 l.25 */
export const horsDeControleDe = (cat: Catalogue) => navigationFluviale(cat).horsDeControle;
/** MSRC 28 l.22 */
export const driftPctOfSpeed = (cat: Catalogue): number => navigationFluviale(cat).driftPctOfSpeed;
/** MSRC 28 l.22 */
export const driftNavPenalty = (cat: Catalogue): number => navigationFluviale(cat).driftNavPenalty;

/** MSRC 28 l.5-17 */
export const riverForceLabel = (id: string, cat: Catalogue): string =>
  garanti(navigationFluviale(cat).windForces.entries.find((f) => f.id === id), id, 'force du vent fluvial').label;

// ── Vent (MSRC 28 l.5-25) ───────────────────────────────────────────────────────────────────────────────

/** MSRC 28 l.13-25 */
export function riverWindEffect(force: string, dir: RiverWindDirId, cat: Catalogue): RiverWindEffect {
  const forces = navigationFluviale(cat).windForces.entries;
  const rangee = forces.find((f) => f.id === force);
  if (!rangee) throw new Error(`river-navigation.json : force de vent « ${force} » absente de windForces (ids : ${forces.map((f) => f.id).join(', ')}).`);
  return rangee.effet[dir];
}

type Voilure = NonNullable<EntreeDuDataset<'navalTraits'>['ventDuFleuve']>;

/** `effet`, le vent de direction `dir`, sous les `voilures` d'un bateau : leurs avantages ne se cumulent pas, la meilleure
 *  compte ; un vent sans pourcentage ne leur donne rien. MSRC 39 l.125, l.133. PUR. */
export function ventSousVoilure(effet: RiverWindEffect, dir: RiverWindDirId, voilures: readonly Voilure[]): RiverWindEffect {
  const { pourcentage } = effet;
  if (pourcentage === undefined || !voilures.length) return effet;
  return { ...effet, pourcentage: Math.max(...voilures.map(({ [dir]: v }) => pourcentage * (v?.facteur ?? 1) + (v?.ajout ?? 0))) };
}

// ── Navigation (MSRC 27 l.5-11) ─────────────────────────────────────────────────────────────────────────

/** La Compétence qui aide à naviguer sur les fleuves, les rivières et les canaux. MSRC 27 l.7 */
const VOIES_FLUVIALES = { id: 'savoir', spec: 'voies-fluviales' } as const;

/** Le DR que Savoir (Voies fluviales) donne aux Tests de Navigation de `c`. MSRC 27 l.7 */
export function drDuSavoirFluvial(c: Combatant, cat: Catalogue): LigneDeDR[] {
  if (!hasSkillAdvance(c, VOIES_FLUVIALES, cat)) return [];
  return [{ label: refLabel('skills', VOIES_FLUVIALES, undefined, cat), famille: 'jet', dr: navigationFluviale(cat).savoirVoiesFluvialesDR, ref: { category: 'skills', id: VOIES_FLUVIALES.id } }];
}

/** Km parcourus dans la part `part` d'une journée : la distance de base `baseKmPerDay` sous l'effet du vent. Plancher 0. PUR.
 *  MSRC 27 l.9, MSRC 28 l.13-17 */
export function riverDayKm(baseKmPerDay: number, pourcentageDuVent: number, part: number): number {
  return Math.max(0, baseKmPerDay * (1 + pourcentageDuVent / 100) * part);
}

/** Le Test d'Agilité du matin d'un voilier dont le barreur n'a pas la Compétence. MSRC 27 l.11 */
export const barreurSansVoileDe = (cat: Catalogue) => navigationFluviale(cat).barreurSansVoile;

/** Ce que ce Test, d'issue `issue`, change en % à la vitesse du jour. PUR. MSRC 27 l.11 */
export function ralentissementSansVoile(issue: { success: boolean; sl: number }, cat: Catalogue): number {
  if (issue.success) return 0;
  const { echecPct, echecSpectaculaire } = barreurSansVoileDe(cat);
  return issue.sl <= echecSpectaculaire.maxDR ? echecSpectaculaire.pct : echecPct;
}

/** Le sens d'un trajet dans le courant de son eau. */
export type SensDuCourant = 'aval' | 'amont';

/** Le pourcentage de sa vitesse normale auquel un bateau dérive, négatif quand il s'éloigne du but : vers l'aval, au courant de son
 *  eau, le vent `duVent` d'un bateau hors de contrôle en plus, sans qu'il remonte le courant ; au vent seul sur une eau sans courant.
 *  MSRC 28 l.22, l.25 */
export function pourcentageDeDerive(sens: SensDuCourant | undefined, cat: Catalogue, duVent = 0): number {
  const auCourant = driftPctOfSpeed(cat);
  return sens === 'aval' ? Math.max(0, auCourant + duVent) : sens === 'amont' ? Math.min(0, duVent - auCourant) : duVent;
}

/** Les kilomètres vers le but d'une dérive au pourcentage `pourcentageDeDerive`. MSRC 28 l.22, l.25 */
export const riverDriftKm = (kmParJour: number, sens: SensDuCourant | undefined, cat: Catalogue, duVent = 0): number => kmParJour * (pourcentageDeDerive(sens, cat, duVent) / 100);

/** Le malus de Navigation d'un bateau à la dérive ; hors de contrôle, le sien le remplace, valeur maison (MyEdO/game#6880).
 *  MSRC 28 l.22, l.25 */
export function navPenaltyMods({ derive, horsDeControle }: { derive?: boolean; horsDeControle?: boolean }, cat: Catalogue): ModLine[] {
  if (horsDeControle) return [{ label: t('fleuve.modificateurHorsDeControle'), value: horsDeControleDe(cat).navPenalty, famille: 'circonstance', ref: RULE_REF['navigation-greement'] }];
  return derive ? [{ label: t('fleuve.modificateurDeDerive'), value: driftNavPenalty(cat), famille: 'circonstance', ref: RULE_REF['navigation-derive'] }] : [];
}

// ── Chavirage (note 4, MSRC 28 l.24) ─────────────────────────────────────────────────────────────────────


/** MSRC 28 l.24 */
export const capsizeRightDifficulty = (cat: Catalogue): Difficulty => chavirageDe(cat).rightDifficulty;

/** MSRC 28 l.24 */
export const capsizeRightCumulative = (cat: Catalogue): number => chavirageDe(cat).rightCumulativePenalty;

/** Tours avant naufrage d'un bateau renversé non redressé (note 4, MSRC 28 l.24) : Bonus d'Endurance de la coque. PUR. */
export function capsizeSinkTurns(hullEndurance: number): number {
  return bonus(hullEndurance);
}

/** Minutes avant naufrage d'une coque PERCÉE (« Y a un trou », MSRC 29 l.59 : « coule en un nombre de minutes égal
 *  à son Endurance »). PUR. */
export function holeSinkMinutes(hullEndurance: number): number {
  return hullEndurance;
}

// ── Dangers (MSRC 31 l.3-33, MSRC 32 l.3-17) ──────────────────────────────────────────────────────────────────────────

/** Un péril fluvial du catalogue. */
export type RiverPerilDef = EntreeDuDataset<'riverPerils'>;
/** La sorte d'un péril fluvial. */
export type RiverPerilKind = RiverPerilDef['kind'];

/** Le péril fluvial `id` du catalogue `cat`. */
export const findRiverPeril = (id: string, cat: Catalogue): RiverPerilDef | undefined => entreeDe('riverPerils', id, cat);

/** Les heures que prend à la main le déblaiement de `enc` Points d'Encombrement, au débit `encPerHour`, au moins une.
 *  MSRC 31 l.11 */
export const heuresDeDeblaiement = (clear: NonNullable<RiverPerilDef['clear']>, enc: number): number =>
  Math.max(1, Math.ceil(enc / clear.encPerHour));

type EcluseDuFleuve = NonNullable<RiverPerilDef['ecluse']>;

/** L'écluse du catalogue, et la manœuvre qui y fait entrer un bateau. MSRC 24 l.21-36 */
export function ecluseDuFleuve(cat: Catalogue): RiverPerilDef & { ecluse: EcluseDuFleuve } {
  const peril = cat['river-perils.json'].perils.find((p) => p.ecluse);
  return { ...garanti(peril, 'river-perils.json', 'écluse'), ecluse: garanti(peril?.ecluse, 'river-perils.json', 'manœuvre d’écluse') };
}

/** Le palier d'un échec au DR `dr` : le premier de `paliers` que ce DR atteint. MSRC 24 l.31-36 */
export const palierDeLEcluse = ({ paliers }: EcluseDuFleuve, dr: number): EcluseDuFleuve['paliers'][number] =>
  garanti(paliers.find(({ drMin }) => drMin === undefined || dr >= drMin), String(dr), 'palier d’échec à l’écluse');

/** Les Blessures que `degats` coûtent à une porte de l'écluse, son Bonus d'Endurance ôté. MSRC 24 l.25 ; EDO 80 l.17 */
export const degatsALaPorte = ({ bonusDEndurance }: EcluseDuFleuve, degats: number): number => Math.max(0, degats - bonusDEndurance);

/** MSRC 29 l.55 */
export const echouageDamage = (cat: Catalogue): number => navigationFluviale(cat).echouage.hullDamage;
