/** MSRC 07 l.11-17/21-41/72-105/119-166 */
import { riverNavigation, type RiverNavigationData } from '../data';
import riverPerilsJson from '../data/river-perils.json';
import { datasetDe } from '../data/schemas/datasets';
import type * as riverPerilsDef from '../data/schemas/defs/river-perils';
import type { RiverWindDirId } from '../data/schemas/defs/river-navigation';
import { RIVER_CRIT_SET, type ShipCritKey } from '../data/shipCriticals';
import { deDeLaTableTiree, findTableEntry } from './tables';
import { basculesDeForce } from './forceDuVent';
import { memoParIdentite } from '../lib/memoParIdentite';
import { garanti } from '../lib/garanti';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { d10, d100, rollDice, tirer, type RNG } from './dice';
import { bonus } from './characteristics';
import type { Combatant, Difficulty } from './types';
import { RULE_REF } from './ruleRefs';
import type { ModLine } from './combat';
import { t } from '../i18n';

// ── Types de la table des vents (l.21-41) ────────────────────────────────────────────────────────

/** Cellule d'EFFET DU VENT (l.29-33). */
export type RiverWindEffect = RiverNavigationData['windForces']['entries'][number]['effet'][RiverWindDirId];

interface CritDef { driftUntilRepair?: boolean; hole?: boolean }

const DATA: RiverNavigationData = riverNavigation;

const navigationFluviale = (cat: Catalogue) => garanti(cat['river-navigation.json'], 'river-navigation.json', 'document river-navigation.json');

/** MSRC 07 l.21-33 */
export const riverForces = memoParIdentite((cat: Catalogue): string[] => navigationFluviale(cat).windForces.entries.map((f) => f.id));
export const navBaseDifficulty = (): Difficulty => DATA.navBaseDifficulty;
export const tackDifficulty = (): Difficulty => DATA.tackDifficulty;
export const CAPSIZE = DATA.capsize;
export const OUT_OF_CONTROL = DATA.horsDeControle;
export const TEMPORARY_REPAIR = DATA.temporaryRepair;
export const driftPctOfSpeed = (): number => DATA.driftPctOfSpeed;
export const driftNavPenalty = (): number => DATA.driftNavPenalty;

/** MSRC 07 l.21-33 */
export const riverForceLabel = (id: string, cat: Catalogue): string => navigationFluviale(cat).windForces.entries.find((f) => f.id === id)?.label ?? id;

// ── Vent (l.21-41) ───────────────────────────────────────────────────────────────────────────────

/** MSRC 07 l.21-33 */
export function rollRiverWind(rng: RNG, cat: Catalogue): { force: string; dir: RiverWindDirId } {
  const { windForces, windDirections } = navigationFluviale(cat);
  return {
    force: findTableEntry(windForces.entries, rollDice(deDeLaTableTiree(windForces), rng)).id,
    dir: findTableEntry(windDirections.entries, rollDice(deDeLaTableTiree(windDirections), rng)).id,
  };
}

/** MSRC 07 l.21 */
export function tickRiverWind(current: string, rng: RNG, cat: Catalogue): string {
  return basculesDeForce(riverForces(cat), current, navigationFluviale(cat).windTickThreshold, 1, () => d10(rng));
}

/** MSRC 07 l.21 */
export function tickRiverWindDay(current: string, rng: RNG, cat: Catalogue): string {
  const { windTickThreshold, windTicksPerDay } = navigationFluviale(cat);
  return basculesDeForce(riverForces(cat), current, windTickThreshold, windTicksPerDay, () => d10(rng));
}

/** MSRC 07 l.29-41 */
export function riverWindEffect(force: string, dir: RiverWindDirId): RiverWindEffect {
  const forces = DATA.windForces.entries;
  const rangee = forces.find((f) => f.id === force);
  if (!rangee) throw new Error(`river-navigation.json : force de vent « ${force} » absente de windForces (ids : ${forces.map((f) => f.id).join(', ')}).`);
  return rangee.effet[dir];
}

// ── Navigation (l.11-17) ─────────────────────────────────────────────────────────────────────────

/** Bonus de **Savoir (Voies fluviales)** aux Tests de Navigation (l.13 : « +1 DR … fleuves, rivières et
 *  canaux »). 0 si la Compétence n'est pas ACQUISE (le +1 DR récompense la formation, pas l'Int nue). PUR. */
export function savoirVoiesFluvialesBonus(c: Combatant): number {
  const adv = (c.skills ?? []).find((s) => s.id === 'savoir' && s.spec === 'voies-fluviales')?.advances ?? 0;
  return adv > 0 ? DATA.savoirVoiesFluvialesDR : 0;
}

/** Le barreur garde-t-il le CONTRÔLE à l'issue du Test de Navigation de l'étape (l.15) ? Une réussite garde
 *  toujours le cap ; un ÉCHEC de peu est rattrapé par le +1 DR de **Savoir (Voies fluviales)** (l.13 :
 *  `navSL + savoir ≥ 0`). Sinon le contrôle est perdu → le courant emporte le bateau (dérive, note 2 l.38). PUR. */
export function riverControlKept(navSuccess: boolean, navSL: number, savoirBonus: number): boolean {
  return navSuccess || (savoirBonus > 0 && navSL + savoirBonus >= 0);
}

/** Km parcourus dans la JOURNÉE : distance de base (barge M × heures, EDOC — l.15) modulée par l'effet du
 *  vent (% l.29-33) et le facteur d'Agilité (l.17). Plancher 0. PUR. */
export function riverDayKm(baseKmPerDay: number, pourcentageDuVent: number, agilityFactor: number): number {
  return Math.max(0, baseKmPerDay * (1 + pourcentageDuVent / 100) * agilityFactor);
}

/** Distance de DÉRIVE en aval (note 2, l.38 ; hors de contrôle note 5, l.41) : 25 % de la vitesse de base. PUR. */
export function riverDriftKm(baseKmPerDay: number): number {
  return baseKmPerDay * (DATA.driftPctOfSpeed / 100);
}

/** MODIFICATEURS NOMMÉS du Test de Navigation du jour — MSRC 7 l.38 (dérive : « les Tests de
 *  **Navigation** subissent un malus de –10 ») et l.41 (« Les Tests de **Navigation** pour tenter de
 *  diriger le bateau subissent un malus de -20 »). Ce sont des MALUS, pas des Difficultés : la
 *  Difficulté du Test reste `navBaseDifficulty` (MSRC 7 l.15 demande le Test sans en fixer la
 *  Difficulté — le défaut Intermédiaire +0 est celui de la table, LDB 12 l.148). PUR. */
export function navPenaltyMods(state: { derive?: boolean; horsDeControle?: boolean }): ModLine[] {
  const mods: ModLine[] = [];
  if (state.derive) mods.push({ label: t('fleuve.modificateurDeDerive'), value: driftNavPenalty(), famille: 'circonstance', ref: RULE_REF['navigation-derive'] });
  if (state.horsDeControle) mods.push({ label: t('fleuve.modificateurHorsDeControle'), value: OUT_OF_CONTROL.navPenalty, famille: 'circonstance', ref: RULE_REF['navigation-greement'] });
  return mods;
}

// ── Chavirage (note 4, l.40) ─────────────────────────────────────────────────────────────────────


/** Difficulté RAW du Test de redressement (note 4, l.40 — Accessible). */
export const capsizeRightDifficulty = (): Difficulty => DATA.capsize.rightDifficulty;

/** Malus CUMULATIF par Round échoué du redressement (note 4, l.40) — chip NOMMÉE de la ligne. */
export const capsizeRightCumulative = (): number => DATA.capsize.rightCumulativePenalty;

/** Tours avant naufrage d'un bateau renversé non redressé (note 4, l.40) : Bonus d'Endurance de la coque. PUR. */
export function capsizeSinkTurns(hullEndurance: number): number {
  return bonus(hullEndurance);
}

/** Minutes avant naufrage d'une coque PERCÉE (« Y a un trou », l.103 : « coule en un nombre de minutes égal
 *  à son Endurance »). PUR. */
export function holeSinkMinutes(hullEndurance: number): number {
  return hullEndurance;
}

// ── Critiques de bateau (l.72-94) ────────────────────────────────────────────────────────────────

/** Vue « voyage » d'un Coup Critique de bateau fluvial (l.72-94), DÉRIVÉE de l'unique source
 *  `river-criticals.json` (la même que le combat lit via `RIVER_CRIT_SET`) — un seul fait RAW, deux vues.
 *  Chaque table MSRC n'a qu'une entrée (effet déterministe par Localisation, pas de sous-jet d10).
 *
 *  PÉRIMÈTRE (#1657 B3-2) : uniquement ce que la COQUE encaisse (États navals de `ops`), que le flux
 *  de voyage persiste dans son propre état (`river.broken`, `river.holed`). Ce que le coup fait à
 *  l'ÉQUIPAGE ne se dérive pas ici : voyage et combat lisent la même rangée par le même résolveur
 *  (`rollShipCritical` → `applyCrewHit`), qui rend son nœud `test` à la porte canonique. PUR. */
export function riverCritical(location: string): CritDef | undefined {
  const e = RIVER_CRIT_SET.tables[location as ShipCritKey]?.[0];
  if (!e) return undefined;
  const hasCond = (id: string) => e.ops?.some((o) => o.op === 'condition' && o.id.id === id) ?? false;
  return {
    driftUntilRepair: hasCond('derive') || undefined,
    hole: hasCond('voie-d-eau') || undefined,
  };
}

// ── Dangers (l.119-166) ──────────────────────────────────────────────────────────────────────────

export const RIVER_PERILS = datasetDe<typeof riverPerilsDef>(riverPerilsJson).perils;
export type RiverPerilDef = (typeof RIVER_PERILS)[number];
export type RiverPerilKind = RiverPerilDef['kind'];
export const findRiverPeril = (id: string): RiverPerilDef | undefined => RIVER_PERILS.find((p) => p.id === id);

export interface RiverImpact {
  hullDamage: number;
  /** Coque percée (« Y a un trou ») — l.140 : rochers 50 % de chance. */
  holed: boolean;
  /** Le bateau s'échoue (l.140/144) : coque +12 Dégâts, à renflouer (Test de Force). */
  echoue: boolean;
}

/** Résout l'IMPACT sur un rocher / des eaux peu profondes (l.138-144) : Dégâts fixes à la coque, puis
 *  d100 de percée et d100 d'échouage selon les chances RAW. PUR (RNG injecté). */
export function resolveRiverImpact(onHit: NonNullable<RiverPerilDef['onHit']>, rng: RNG): RiverImpact {
  return {
    hullDamage: onHit.hullDamage,
    holed: onHit.holeChancePct != null && d100(rng) <= onHit.holeChancePct,
    echoue: onHit.echouageChancePct != null && d100(rng) <= onHit.echouageChancePct,
  };
}

/** Endurance & Blessures d'un barrage de débris (l.128 : « Endurance de 1d10 × 10 et 2d10 de Blessures »). PUR. */
export function rollBarrage(obstacle: NonNullable<RiverPerilDef['obstacle']>, rng: RNG): { endurance: number; wounds: number } {
  return { endurance: tirer(obstacle.endurance, rng) * obstacle.enduranceMult, wounds: tirer(obstacle.wounds, rng) };
}

/** Déblayage à la main d'un barrage (l.128 : « il faut déblayer 3d10 objets. Chaque élément a 4d10 Points
 *  d'Encombrement ») : `objects` éléments tirés, Encombrement TOTAL halé, converti en HEURES par le débit
 *  maison `encPerHour` (l.128, règle stricte 7 — plancher 1 h). PUR (RNG injecté). */
export function rollBarrageClearing(clear: NonNullable<RiverPerilDef['clear']>, rng: RNG): { objects: number; enc: number; hours: number } {
  const objects = tirer(clear.objects, rng);
  let enc = 0;
  for (let i = 0; i < objects; i++) enc += tirer(clear.encPerObject, rng);
  return { objects, enc, hours: Math.max(1, Math.ceil(enc / clear.encPerHour)) };
}

/** Dégâts d'un bateau qui s'échoue (l.99 : « sa coque subit 12 Dégâts »). PUR. */
export const echouageDamage = (): number => DATA.echouage.hullDamage;
