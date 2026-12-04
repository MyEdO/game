/**
 * Tables & bonus de la création de personnage — LDB chapitres 04/05 « Personnage ».
 *
 *  - Races aléatoires (LDB 04 l.91-101 ; NADJ 14 l.66-75 ; ADE II 02 l.112-121) : au dé de la table de
 *    `especes-aleatoires.json` qui s'applique ; +20 PX si le PREMIER tirage est accepté.
 *  - Classes et Carrières aléatoires (LDB 05 l.208-212) : 1er jet accepté = +50 PX ; sinon
 *    2 jets de plus et choix parmi les 3 = +25 PX ; sinon choix libre / relances = 0 PX.
 *  - Caractéristiques (LDB 05 l.337-341) : tirage 2d10 gardé = +50 PX ; réassignation des dix
 *    jets = +25 PX ; relance ou répartition de 100 Points (min 4, max 18 par Caractéristique,
 *    + bonus d'espèce) = 0 PX.
 *  - Richesse initiale (LDB 05 l.578-583) : Bronze 2d10 sous × Standing ; Argent 1d10 pistoles
 *    × Standing ; Or 1 couronne d'or × Standing.
 *  - Détails (LDB 05 l.701-768) : âge Humain 15+1d10, Nain 15+10d10, Halfling 15+5d10,
 *    Elfe 30+10d10 ; taille Humain 145+5d10 cm, Nain 130+3d10, Halfling 90+2d10,
 *    Elfe 180+2d10 ; yeux/cheveux : au dé de leur table (eyes.json / hairs.json).
 */
import { RNG, roll, rollDice } from './dice';
import { deDeLaTableTiree, findTableEntry, findTableEntryIndex, type DeDeTable } from './tables';
import { CharKey, CHAR_KEYS, Characteristics, Combatant, type CouleursDesYeux, type ReferenceDeCouleur } from './types';
import { Money, gainDeStatut, enPieces, type Status } from './money';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, ouvertParSaRegle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { tableDeCarrieres, type varianteDe } from '../data/schemas/catalogue/carrieresAleatoires';
import { deDAge, deDesCheveux, deDesYeux, deDeTaille, deDuSousTirageDesSignes, starDie, tableDesRacesAleatoires } from '../data/schemas/catalogue/creation';
import type { RefASpecialisation } from '../data/schemas/grammaire/ref';
import { plageDeCouleur, type RaceKey } from '../data/schemas/grammaire/valeurs';
import { garanti } from '../lib/garanti';
import { bonus } from './characteristics';
import { baseWithTalents } from './talentEffects';

// Bonus de PX des choix aléatoires acceptés (citations en tête de fichier).
export const XP_SPECIES_ACCEPTED = 20; // LDB 04 l.91
export const XP_CAREER_FIRST = 50; // LDB 05 l.210
export const XP_CAREER_TOP3 = 25; // LDB 05 l.211
export const XP_CHARS_KEPT = 50; // LDB 05 l.337
export const XP_CHARS_REASSIGNED = 25; // LDB 05 l.339
export const XP_STAR_ROLLED = 25; // ADE II 3 l.36 (signe astral tiré et accepté)

/** Une rangée du Tableau des Races aléatoires : sa fourchette, l'espèce nominale de sa race puis les autres
 *  espèces ouvertes de la même race, au choix du joueur. LDB 04 l.91 ; ADE I 02 l.257 */
export interface RangeeDeRaces { min: number; max: number; ids: string[] }

/** Le Tableau des Races aléatoires qui s'applique : la table dont les races égalent celles des espèces
 *  ouvertes (`tableDesRacesAleatoires`), et son dé. LDB 04 l.93-101 ; NADJ 14 l.66-75 ; ADE II 02 l.112-121 */
export function randomSpeciesTable(
  ouvertes: readonly EntreeDuDataset<'species'>[] | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { die: DeDeTable; entries: RangeeDeRaces[] } {
  const especes = ouvertes ?? collectionDuCatalogue('species', cat).filter((e) => ouvertParSaRegle(e, cat));
  const table = tableDesRacesAleatoires(new Set(especes.map((s) => s.refChar)), cat);
  return {
    die: deDeLaTableTiree(table),
    entries: table.entries.map(({ id, min, max }) => {
      const race = garanti(entreeDe('species', id, cat), id, 'espèce du Tableau des Races aléatoires').refChar;
      return { min, max, ids: [id, ...especes.filter((s) => s.refChar === race && s.id !== id).map((s) => s.id)] };
    }),
  };
}

type TirageDEspece = { roll: number; ids: string[] };

/** LDB 04 l.91 ; CRB 006 l.7-17 */
export function rollSpecies(rng: RNG, ouvertes?: readonly EntreeDuDataset<'species'>[], admissibles?: undefined, cat?: Catalogue): TirageDEspece;
export function rollSpecies(rng: RNG, ouvertes: readonly EntreeDuDataset<'species'>[] | undefined, admissibles: ReadonlySet<string> | undefined, cat?: Catalogue): TirageDEspece | null;
export function rollSpecies(
  rng: RNG, ouvertes: readonly EntreeDuDataset<'species'>[] | undefined = undefined,
  admissibles: ReadonlySet<string> | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): TirageDEspece | null {
  const table = randomSpeciesTable(ouvertes, cat);
  if (!admissibles) {
    const r = rollDice(table.die, rng);
    return { roll: r, ids: findTableEntry(table.entries, r).ids };
  }

  let total = 0;
  const rangees = table.entries.flatMap(({ min, max, ids }) => {
    const retenus = ids.filter((id) => admissibles.has(id));
    if (!retenus.length) return [];
    const debut = total + 1;
    total += max - min + 1;
    return [{ min: debut, max: total, ids: retenus }];
  });
  if (!total) return null;
  const r = rng.int(1, total);
  return { roll: r, ids: findTableEntry(rangees, r).ids };
}

/**
 * Tire une Carrière sur le Tableau des Classes et Carrières aléatoires (LDB 05 l.214+), colonne de
 * l'espèce (`refCareer`), avec ou sans sa portion (MDG 09 l.9) : le dé de la colonne, puis la rangée
 * atteinte, `id` la carrière tirée. Ce que ce jet offre au joueur se lit par `offreDuJet`.
 */
export function rollCareer(sp: EntreeDuDataset<'species'>, avecPortion: boolean, rng: RNG, cat: Catalogue = catalogueDuProcessus()): { roll: number; id: string } {
  const table = tableDeCarrieres(sp.refCareer, avecPortion, cat);
  const r = rollDice(table.die, rng);
  return { roll: r, id: findTableEntry(table.entries, r).id };
}

/** Le second lancer d'une carrière tirée, au dé de sa table de variante (`varianteDe`), puis la rangée atteinte.
 *  AA 02 l.109-113 ; VDM 03 l.17-19 */
export function rollVariante(variante: NonNullable<ReturnType<typeof varianteDe>>, rng: RNG): { roll: number; id: string } {
  const r = rollDice(deDeLaTableTiree(variante), rng);
  return { roll: r, id: findTableEntry(variante.entries, r).id };
}

/** Répartition manuelle : 100 Points. LDB 05 l.341 ; CRB 014 l.17 */
export const POINT_BUY_TOTAL = 100;
/** Bornes des Points d'une Caractéristique. */
export interface BornesDesPoints { min: number; max: number }
/** LDB 05 l.341 */
export const BORNES_DES_POINTS_LDB: BornesDesPoints = { min: 4, max: 18 };

/** Les Caractéristiques que portent les Points, et leur total à atteindre. */
export interface PointsARepartir { cles: readonly CharKey[]; total: number }

/** La répartition `alloc` tient-elle les bornes sur chacune des `cles` et atteint-elle le `total` ? LDB 05 l.341 ;
 *  CRB 014 l.17 */
export function validatePointBuy(
  alloc: Record<CharKey, number>, { min, max }: BornesDesPoints = BORNES_DES_POINTS_LDB, { cles, total }: PointsARepartir = { cles: CHAR_KEYS, total: POINT_BUY_TOTAL },
): { ok: true } | { ok: false; reason: string } {
  for (const k of cles) {
    const v = alloc[k];
    if (v == null || !Number.isInteger(v)) return { ok: false, reason: `${k} : valeur manquante` };
    if (v < min) return { ok: false, reason: `${k} : minimum ${min} Points` };
    if (v > max) return { ok: false, reason: `${k} : maximum ${max} Points` };
  }
  const pose = cles.reduce((a, k) => a + alloc[k], 0);
  if (pose !== total) return { ok: false, reason: `total ${pose}/${total} Points` };
  return { ok: true };
}

/** Un tirage de richesse : la face de chaque dé, et le montant qu'elles font. */
export interface TirageDeRichesse { faces: number[]; montant: Money }

/** Richesse initiale : la grille de `gainDeStatut`, plus `termeFixe` pièces, en pièces de son Échelon. LDB 05 l.576-578 ;
 *  CRB 016 l.15-21 */
export function rollInitialWealth(status: Status, rng: RNG, termeFixe = 0): TirageDeRichesse {
  const { de, unite } = gainDeStatut(status.tier, status.standing);
  const faces = Array.from({ length: de.n }, () => roll(1, de.sides, rng));
  return { faces, montant: enPieces(unite, faces.reduce((a, f) => a + f, (de.plus ?? 0) + termeFixe)) };
}

/** Âge, colonne de la race `race`. LDB 05 l.711 ; NADJ 15 l.80 ; ADE II 02 l.278 */
export function rollAge(race: RaceKey, rng: RNG, cat: Catalogue = catalogueDuProcessus()): number {
  return rollDice(deDAge(race, cat), rng);
}

/** Taille en cm, colonne de la race `race`. LDB 05 l.724, l.728 ; NADJ 15 l.112 ; ADE II 02 l.315 */
export function rollHeight(race: RaceKey, rng: RNG, cat: Catalogue = catalogueDuProcessus()): number {
  return rollDice(deDeTaille(race, cat), rng);
}

/** Couleur des yeux, colonne de la race `race`. LDB 05 l.742-754 */
export function rollEyes(race: RaceKey, rng: RNG, cat: Catalogue = catalogueDuProcessus()): ReferenceDeCouleur {
  return rollDetail(collectionDuCatalogue('eyes', cat), rollDice(deDesYeux(cat), rng), race, 'tableau de couleur des yeux');
}

/** LDB 05 l.716 */
export function nombreDeTiragesDesYeux(race: RaceKey): 1 | 2 {
  return race === 'haut-elfe' || race === 'elfe-sylvain' ? 2 : 1;
}

/** Couleur des cheveux, colonne de la race `race`. LDB 05 l.756-768 */
export function rollHair(race: RaceKey, rng: RNG, cat: Catalogue = catalogueDuProcessus()): ReferenceDeCouleur {
  return rollDetail(collectionDuCatalogue('hairs', cat), rollDice(deDesCheveux(cat), rng), race, 'tableau de couleur des cheveux');
}

/** Âge, taille, yeux et cheveux de la race `race`, tirés dans cet ordre sur `rng`. LDB 05 l.701-768 */
export function tirerLesDetails(race: RaceKey, rng: RNG, cat: Catalogue = catalogueDuProcessus()) {
  const age = rollAge(race, rng, cat);
  const height = rollHeight(race, rng, cat);
  const premiereCouleur = rollEyes(race, rng, cat);
  const eyes: CouleursDesYeux = nombreDeTiragesDesYeux(race) === 2
    ? [premiereCouleur, rollEyes(race, rng, cat)]
    : [premiereCouleur];
  return { age, height, eyes, hair: rollHair(race, rng, cat) };
}

function rollDetail(table: readonly EntreeDuDataset<'eyes'>[], r: number, race: RaceKey, nom: string): ReferenceDeCouleur {
  const index = findTableEntryIndex(table.map((e) => plageDeCouleur(e, race)), r);
  const entry = garanti(table[index], r, `${nom}, colonne ${race}`);
  return { id: entry.id, colonne: race };
}

/** ADE II 03 l.36-63. */
export function rollStar(rng: RNG, cat: Catalogue = catalogueDuProcessus()): { roll: number; id: string } {
  const starsTable = collectionDuCatalogue('stars', cat);
  const r = rollDice(starDie(cat), rng);
  const hit = garanti(starsTable[findTableEntryIndex(starsTable, r)], r, 'tableau des signes astrologiques');
  if (!hit.sub) return { roll: r, id: hit.id };

  const variantes = starsTable.flatMap(({ id, min, max, sub }) =>
    min === hit.min && max === hit.max && sub ? [{ ...sub, id }] : []);
  const sousJet = rollDice(deDuSousTirageDesSignes(cat), rng);
  const variante = garanti(variantes[findTableEntryIndex(variantes, sousJet)], sousJet, 'sous-tirage des signes astrologiques');
  return { roll: r, id: variante.id };
}

/** Applique les `ops` ADE II d'un signe astral AUX ATTRIBUTS DE DÉPART (ch.03 l.38) : `charMod` ajuste
 *  une Caractéristique de départ parmi `caracs`, celles de l'espèce (LDB 77 l.108), `grantTalent` octroie son emplacement de Talent (`talent`, un `choix`
 *  pour une spécialisation « Au choix ») via `addTalent`, avec le rang `k` de l'op dans le signe
 *  (l'adresse de son emplacement). Effet baked une fois à la création — PAS un passif. */
export function applyStarOps(starId: string, chars: Characteristics, caracs: readonly CharKey[], addTalent: (ref: RefASpecialisation, k: number) => void, cat: Catalogue = catalogueDuProcessus()): void {
  (entreeDe('stars', starId, cat)?.ops ?? []).forEach((op, k) => {
    if (op.op === 'charMod' && caracs.includes(op.characteristic)) chars[op.characteristic] += op.mod;
    else if (op.op === 'grantTalent') addTalent(op.talent, k);
  });
}

/** Quota de Sorts de Magie mineure INCLUS AU TALENT (LDB 10 l.714 : « vous mémorisez… un nombre de
 *  Sorts égal à votre Bonus de Force Mentale ») — 0 sans un Talent de `castingKind:'mineure'`
 *  (Magie mineure/Béni…) parmi ceux du héros. Le BFM passe par `baseWithTalents` (source unique des
 *  +5 de Talent), jamais une relecture manuelle des Caractéristiques brutes. Fonction PURE partagée
 *  par `createHero`, les sorts d'un PNJ (`sortsDuPnj`) et le créateur joueur (`src/noyau/creation/brouillon.ts`). */
export function pettySpellQuotaFor(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  if (!(hero.talents ?? []).some((t) => entreeDe('talents', t.talentId, cat)?.combat?.castingKind === 'mineure')) return 0;
  return bonus(baseWithTalents(hero, 'force-mentale', cat));
}
