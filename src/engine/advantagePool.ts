/**
 * L'Avantage de groupe : une réserve par bloc de camps, projetée sur l'élan de chaque combattant (`mirrorPools`), orchestrées
 * par `noyau/combat/advantagePool`. AA 84 l.3-65
 */
import { poserLElan } from './elan';
import { adverseAuGroupe, campOf, type CampDeLaRencontre } from './relations';
import type { Combatant } from './types';
import { entreeDe, regle, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueBranche, rule } from './policy';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';

/** Les réserves d'Avantage de la bataille, une par bloc qui se bat (`campOf`), dans leur ordre. AA 84 l.11 */
export type AdvantagePools = Partial<Record<CampDeLaRencontre, number>>;

/** AA 84 l.5 */
export function groupAdvantage(cat?: Catalogue): boolean {
  const lu = cat ?? catalogueBranche();
  if (lu && regleActive('combat-aa-avantage-groupe', lu) === undefined) return false;
  return cat === undefined ? rule('combat-aa-avantage-groupe') : regle('combat-aa-avantage-groupe', cat);
}

/** Le bloc à la réserve de qui verse `c` : le sien (`campOf`) ; un neutre, le premier adverse au groupe. AA 84 l.11-13 */
export function reserveOuVerse(pools: Readonly<AdvantagePools>, c: Pick<Combatant, 'camp' | 'bloc' | 'activeEffects'>): CampDeLaRencontre {
  const bloc = campOf(c);
  return bloc === 'neutre' ? (Object.keys(pools) as CampDeLaRencontre[]).find(adverseAuGroupe) ?? 'ennemis' : bloc;
}

/** La réserve de `c`. */
export const reserveDuCombattant = (pools: Readonly<AdvantagePools>, c: Pick<Combatant, 'camp' | 'bloc' | 'activeEffects'>): number => pools[reserveOuVerse(pools, c)] ?? 0;

/** Ajoute (ou retire) `n` Avantages à la réserve du bloc `bloc`, jamais sous 0. */
export function addToPool(pools: AdvantagePools, bloc: CampDeLaRencontre, n: number): void {
  pools[bloc] = Math.max(0, (pools[bloc] ?? 0) + n);
}

/** Projette la réserve de son bloc sur l'élan de chaque combattant de `combatants`. AA 84 l.11-13 */
export function mirrorPools(pools: AdvantagePools, combatants: Combatant[]): void {
  for (const c of combatants) poserLElan(c, reserveDuCombattant(pools, c));
}

// ── Table d'Avantage initial (AA 84 l.49-63) ─────────────────────────────────────────────────────
// « Seul le modificateur le plus élevé applicable à une circonstance donnée doit être accordé pour
//   cette circonstance. Les Avantages sont générés dans la réserve du camp qui en bénéficie. »

/** Niveau de Menace d'un camp. AA 84 l.55-57 */
export type ThreatTier = 'dangereuse' | 'tresDangereuse' | 'extreme';
/** Ce que chaque circonstance du départ donne. AA 84 l.51-63 */
const avantageInitial = (cat: Catalogue) => garanti(entreeDe('regles', 'avantage-initial', cat)?.avantageInitial, 'avantage-initial', 'Avantages du départ');

/** Les circonstances qui donnent une réserve d'Avantage au début d'un combat. AA 84 */
export interface InitialAdvantageCircumstances {
  /** Manœuvrabilité (monté, araignées dans les arbres…). AA 84 l.54. */
  maneuverability?: CampDeLaRencontre;
  /** Menace (ogre / manticore / dragon…), selon le palier. AA 84 l.55-57. */
  threat?: { camp: CampDeLaRencontre; tier: ThreatTier };
  /** Surnombre, au camp le plus nombreux. AA 84 l.58-60 */
  outnumber?: { camp: CampDeLaRencontre; ratio: number };
  /** Surprise : un camp a déclenché un assaut inattendu. AA 84 l.61 */
  surprise?: CampDeLaRencontre;
  /** Terrain : couvert léger ou position tenue ; couvert lourd ou pont (`heavy`). AA 84 l.62-63 */
  terrain?: { camp: CampDeLaRencontre; heavy: boolean };
}

/** Avantage de Surnombre (AA 84 l.58-60) selon le ratio de combattants. */
export function outnumberAdvantage(ratio: number, cat: Catalogue): number {
  const { surnombre } = avantageInitial(cat);
  if (ratio >= 3) return surnombre.triple;
  if (ratio >= 2) return surnombre.double;
  if (ratio > 1) return surnombre.plus;
  return 0;
}

/** Réserves de départ des blocs `blocs` selon le positionnement tactique initial (AA 84 l.45-65). Chaque circonstance
 *  crédite la réserve du bloc qui en bénéficie. */
export function initialAdvantagePools(blocs: readonly CampDeLaRencontre[], circ: InitialAdvantageCircumstances, cat: Catalogue): AdvantagePools {
  const vaut = avantageInitial(cat);
  const pools: AdvantagePools = tableTotale(blocs, () => 0);
  if (circ.maneuverability) addToPool(pools, circ.maneuverability, vaut.manoeuvrabilite);
  if (circ.threat) addToPool(pools, circ.threat.camp, vaut.menace[circ.threat.tier]);
  if (circ.outnumber) addToPool(pools, circ.outnumber.camp, outnumberAdvantage(circ.outnumber.ratio, cat));
  if (circ.surprise) addToPool(pools, circ.surprise, vaut.surprise);
  if (circ.terrain) addToPool(pools, circ.terrain.camp, circ.terrain.heavy ? vaut.terrain.lourd : vaut.terrain.leger);
  return pools;
}

// ── Transfert de fin de Round (AA 84 l.43) ───────────────────────────────────────────────────────

/** Les combattants `combatants` que `active` retient, comptés à la réserve où chacun verse, au poids que `weightOf` leur donne. */
export function effectifsParReserve(pools: Readonly<AdvantagePools>, combatants: readonly Combatant[], active: (c: Combatant) => boolean, weightOf: (c: Combatant) => number = () => 1): Map<CampDeLaRencontre, number> {
  const comptes = new Map<CampDeLaRencontre, number>();
  for (const c of combatants) if (active(c)) {
    const bloc = reserveOuVerse(pools, c);
    comptes.set(bloc, (comptes.get(bloc) ?? 0) + weightOf(c));
  }
  return comptes;
}

/** Le transfert d'Avantage de fin de Round : le bloc le plus nombreux au combat, à égalité celui qui tient l'avantage tactique
 *  (`tactique`), en prend 1 à la réserve du dernier au même ordre, la plus fournie à égalité, ou en gagne 1 si elle est vide ;
 *  personne à égalité de tête. `weightOf` pondère chaque combattant (AA 86 l.43). Mute `pools`. AA 84 l.43 ; MyEdO/game#5210 ;
 *  MyEdO/game#2871 */
export function dominationTransfer(
  pools: AdvantagePools,
  combatants: Combatant[],
  active: (c: Combatant) => boolean,
  weightOf: (c: Combatant) => number,
  tactique: (bloc: CampDeLaRencontre) => number,
): { dominant: CampDeLaRencontre; faible: CampDeLaRencontre; pris: boolean } | null {
  const comptes = effectifsParReserve(pools, combatants, active, weightOf);
  const effectif = (bloc: CampDeLaRencontre): number => comptes.get(bloc) ?? 0;
  const blocs = [...new Set([...Object.keys(pools) as CampDeLaRencontre[], ...comptes.keys()])];
  const ecart = (a: CampDeLaRencontre, b: CampDeLaRencontre): number => effectif(a) - effectif(b) || tactique(a) - tactique(b);
  const [dominant, second] = [...blocs].sort((a, b) => ecart(b, a));
  if (dominant === undefined || (second === undefined ? !effectif(dominant) : !ecart(dominant, second))) return null;
  const enLice = blocs.filter((bloc) => bloc !== dominant && (effectif(bloc) > 0 || blocs.length === 2));
  const faible = enLice.sort((a, b) => ecart(a, b) || (pools[b] ?? 0) - (pools[a] ?? 0))[0];
  if (faible === undefined) return null;
  const pris = (pools[faible] ?? 0) > 0;
  if (pris) addToPool(pools, faible, -1);
  addToPool(pools, dominant, 1);
  return { dominant, faible, pris };
}
