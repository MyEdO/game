import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { formatDice, totalDuDe, type DiceSpec } from './dice';

/**
 * Lecture PARTAGÉE d'une rangée par fourchette `[min, max]`, bornes incluses.
 * Signale le jet qui ne tombe dans aucune rangée.
 */
export function findTableEntry<T extends { min: number; max: number }>(table: readonly T[], roll: number): T {
  return garanti(table.find((e) => roll >= e.min && roll <= e.max), roll, 'rangée de table');
}

/** Le dé `de` divisé par `diviseur`, arrondi au supérieur ; tel quel sans diviseur. ADE II 04 l.293 */
export const deDivise = (de: number, diviseur: number | undefined): number => (diviseur === undefined ? de : Math.ceil(de / diviseur));

/**
 * Lookup PARTAGÉ d'une table à PALIERS (`palierSchema`, `src/data/schemas/grammaire/valeurs/plages.ts`) —
 * SOURCE UNIQUE du « plus haut palier atteint » : la rangée de plus grand `seuil` ≤ `valeur`,
 * indépendante de l'ordre d'authoring. `undefined` sous le plus bas palier : le repli est celui de
 * l'appelant, qui le nomme. PUR.
 */
export function findTierEntry<T extends { seuil: number }>(table: readonly T[], valeur: number): T | undefined {
  let atteint: T | undefined;
  for (const r of table) if (r.seuil <= valeur && (atteint === undefined || r.seuil > atteint.seuil)) atteint = r;
  return atteint;
}

/**
 * Bande d'une table dont une borne EXTRÊME n'est pas imprimée — `null` (JSON n'a pas d'Infinity) :
 * `max: null` pour la DERNIÈRE bande (« 71 et + », LDB 07 l.70 ; « 4 ou plus », MDG 15 l.383 ;
 * « 81+ », MDG 12 l.131 ; « 96 ou plus », AA 10 l.127 ; « 101 ou plus », MDG 14 l.188), `min: null`
 * pour la PREMIÈRE (« 50 ou moins », MDG 14 l.199 ; « –5 ou moins », MDG 13 l.75). Aussi la DERNIÈRE bande qu'un
 * modificateur porte au-delà de la dernière face : la Météo d'Étape, EDOC 08 l.230 (lue comme LDB 40 l.89, MDG 15 l.175).
 */
export interface BandeOuverte { min: number | null; max: number | null }

/**
 * La table telle que `findTableEntry` la lit : la borne que le livre n'écrit pas s'ouvre à l'infini
 * (`min: null` → −∞, `max: null` → +∞). Une borne ÉCRITE reste FERMÉE.
 *
 * SOURCE UNIQUE des tables ouvertes du moteur et de leurs lecteurs : la forme ouverte est déclarée
 * UNE fois en grammaire (`plageOuverteSchema`), elle s'ouvre UNE fois ici. PUR.
 */
export function tableOuverte<T extends BandeOuverte>(bandes: readonly T[]): (T & { min: number; max: number })[] {
  return bandes.map((b) => ({ ...b, min: b.min ?? Number.NEGATIVE_INFINITY, max: b.max ?? Number.POSITIVE_INFINITY }));
}

/** L'issue `{ reussi, sl }` tombe-t-elle dans la bande de DR `bande`, bornes incluses, au verdict `on` si elle en exige un ?
 *  PUR. */
export function estDansLaBande(bande: { readonly on?: string; readonly drMin?: number; readonly drMax?: number }, { reussi, sl }: { readonly reussi: boolean; readonly sl: number }): boolean {
  return (bande.on === undefined || bande.on === (reussi ? 'reussite' : 'echec'))
    && (bande.drMin === undefined || sl >= bande.drMin) && (bande.drMax === undefined || sl <= bande.drMax);
}

/** GRAPHIE UNIQUE d'une bande, telle qu'elle se lit sur le tableau imprimé : bornes cadrées sur les
 *  faces du dé quand la table se tire au dé (d100 → « 01–50 », sa face 100 en « 00 » ; d10 → « 1–5 »), « 96+ » pour la bande
 *  ouverte en haut, « ≤50 » pour la bande ouverte en bas (`null` ou `tableOuverte`). Une ligne à
 *  borne unique ne s'écrit pas « 7–7 ». Une borne négative prend le signe moins « − » et la bande
 *  le séparateur « à » (« −4 à −3 », MDG 13 l.74). docs/ajouter-un-flux-de-jet.md, « Bande de table ». PUR. */
export function fourchette(min: number | null, max: number | null, dieMax = 0): string {
  const borne = (n: number) => (n < 0 ? `−${-n}` : dieMax === 100 && n === 100 ? '00' : dieMax >= 100 ? String(n).padStart(2, '0') : String(n));
  const bas = min ?? Number.NEGATIVE_INFINITY;
  const haut = max ?? Number.POSITIVE_INFINITY;
  const basOuvert = bas === Number.NEGATIVE_INFINITY;
  const hautOuvert = haut === Number.POSITIVE_INFINITY;
  if (basOuvert && hautOuvert) throw new Error('fourchette : une bande porte au moins une borne écrite');
  if (basOuvert) return `≤${borne(haut)}`;
  if (hautOuvert) return `${borne(bas)}+`;
  if (bas === haut) return borne(bas);
  return bas < 0 || haut < 0 ? t('nombre.bandeSignee', { bas: borne(bas), haut: borne(haut) }) : `${borne(bas)}–${borne(haut)}`;
}

declare const DE_DE_TABLE: unique symbol;
/** Le dé d'une table tirée, LU SUR SA TABLE (#1667) : seul `deDeLaTableTiree` le forge, depuis le nœud
 *  qui le porte. Le type refuse le dé nu (chaîne, `DiceSpec` littéral) ; le lint `murs/marques`
 *  (`oxlint.config.mjs`) refuse le cast qui NOMME la marque. */
export type DeDeTable = DiceSpec & { readonly [DE_DE_TABLE]: true };

/** Le nœud qui porte le dé d'une table, sous sa clé `die` (`deDeTirageSchema`) : la table elle-même, ou le
 *  sous-tirage qui départage ses rangées (`stars.json › sub`). */
export type PorteurDeDe = { readonly die: DiceSpec };

/** LE constructeur du dé d'une table tirée : il le lit sur son nœud. PUR. */
export function deDeLaTableTiree(table: PorteurDeDe): DeDeTable {
  // eslint-disable-next-line murs/marques -- #1667 : l'unique cast de ce module — forger la marque EST le corps de métier de `deDeLaTableTiree` (cf. JSDoc de `DeDeTable`).
  return table.die as DeDeTable;
}

/** SOURCE UNIQUE du plus grand total du dé d'une table : `d10` → 10, `d100` → 100, `2d10` → 20. PUR. */
export function facesDuDe(de: DeDeTable): number {
  return totalDuDe(de, de.n * de.sides);
}

/** GRAPHIE UNIQUE d'une bande précédée de son dé (« 1d100 01–35 », « 1d10 9–10 ») : libellé du dé
 *  par `formatDice`, bande par `fourchette` cadrée sur `facesDuDe`. docs/ajouter-un-flux-de-jet.md,
 *  « Bande de table ». PUR. */
export function bandeAuDe(de: DeDeTable, min: number | null, max: number | null): string {
  return `${formatDice(de)} ${fourchette(min, max, facesDuDe(de))}`;
}

/** Variante INDEX de `findTableEntry` — pour les appelants qui doivent ensuite décaler l'entrée
 *  trouvée dans la table (crans de bonus/malus). Renvoie −1 si aucune rangée ne couvre le jet. */
export function findTableEntryIndex<T extends { min: number; max: number }>(table: T[], roll: number): number {
  return table.findIndex((e) => roll >= e.min && roll <= e.max);
}
