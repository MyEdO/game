/**
 * Tables et bonus de la création de personnage. LDB 04 l.91-101 ; NADJ 14 l.66-75 ; ADE II 02 l.112-121 ;
 * LDB 05 l.208-212, l.337-341, l.578-583, l.701-768 ; NADJ 15 l.80-112 ; ADE II 02 l.278-315
 */
import { RNG, roll, totalDuDe, type DiceSpec } from './dice';
import { deDeLaTableTiree, findTableEntry, findTableEntryIndex, type DeDeTable } from './tables';
import { CharKey, CHAR_KEYS, Characteristics, Combatant, type CouleursDesYeux, type HeroDetails, type ReferenceDeCouleur } from './types';
import { Money, gainDeStatut, enPieces, type Status } from './money';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, ouvertParSaRegle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { tableDeCarrieres, type varianteDe } from '../data/schemas/catalogue/carrieresAleatoires';
import {
  deDAge,
  deDeTaille,
  deDuTableauDeCouleur,
  documentDeRace,
  tableDesRacesAleatoires,
  type TableauDeCouleur,
} from '../data/schemas/catalogue/creation';
import type { RefASpecialisation } from '../data/schemas/grammaire/ref';
import { garanti } from '../lib/garanti';
import type { RaisonDuRefus } from './journal';
import type { GameOp } from './ops';
import { bonus, caracDeProfil } from './characteristics';

// Bonus de PX des choix aléatoires acceptés.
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
  const especes = ouvertes ?? collectionDuCatalogue('species', cat).filter((e) => !e.horsDeLaCreation && ouvertParSaRegle(e, cat));
  const table = tableDesRacesAleatoires(new Set(especes.map((s) => s.refChar)), cat);
  return {
    die: deDeLaTableTiree(table),
    entries: table.entries.map(({ id, min, max }) => {
      const race = garanti(entreeDe('species', id, cat), id, 'espèce du Tableau des Races aléatoires').refChar;
      return { min, max, ids: [id, ...especes.filter((s) => s.refChar === race && s.id !== id).map((s) => s.id)] };
    }),
  };
}

/** Les rangées du Tableau des Races aléatoires des espèces `ouvertes` (`randomSpeciesTable`) restreintes aux espèces
 *  `admissibles`, renumérotées de 1 à leur total : la table d'un tirage d'espèce filtré, `1d(total)` ; vide si aucune
 *  n'est admise. CRB 006 l.9-17 ; CRB 013 l.7-9 */
export function rangeesAdmissibles(
  ouvertes: readonly EntreeDuDataset<'species'>[], admissibles: ReadonlySet<string>, cat: Catalogue,
): RangeeDeRaces[] {
  let total = 0;
  return randomSpeciesTable(ouvertes, cat).entries.flatMap(({ min, max, ids }) => {
    const retenus = ids.filter((id) => admissibles.has(id));
    if (!retenus.length) return [];
    const debut = total + 1;
    total += max - min + 1;
    return [{ min: debut, max: total, ids: retenus }];
  });
}

/**
 * La Carrière que le jet `jet` atteint sur le Tableau des Classes et Carrières aléatoires (LDB 05 l.214+), colonne de
 * l'espèce (`refCareer`), avec ou sans sa portion (MDG 09 l.9) : `id` la carrière de la rangée atteinte. Le dé tombe à
 * la porte des jets ; ce que ce jet offre au joueur se lit par `offreDuJet`.
 */
export function carriereAuJet(sp: EntreeDuDataset<'species'>, avecPortion: boolean, jet: number, cat: Catalogue = catalogueDuProcessus()): { roll: number; id: string } {
  return { roll: jet, id: findTableEntry(tableDeCarrieres(sp.refCareer, avecPortion, cat).entries, jet).id };
}

/** La carrière que le second lancer `jet` atteint sur la table de sa variante (`varianteDe`). AA 02 l.109-113 ;
 *  VDM 03 l.17-19 */
export function varianteAuJet(variante: NonNullable<ReturnType<typeof varianteDe>>, jet: number): { roll: number; id: string } {
  return { roll: jet, id: findTableEntry(variante.entries, jet).id };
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
): { ok: true } | { ok: false; reason: RaisonDuRefus } {
  for (const car of cles) {
    const v = alloc[car];
    if (v == null || !Number.isInteger(v)) return { ok: false, reason: { motif: 'pointsManquants', car } };
    if (v < min) return { ok: false, reason: { motif: 'pointsSousLeMinimum', car, min } };
    if (v > max) return { ok: false, reason: { motif: 'pointsAuDelaDuMaximum', car, max } };
  }
  const pose = cles.reduce((a, k) => a + alloc[k], 0);
  if (pose !== total) return { ok: false, reason: { motif: 'totalDesPoints', pose, total } };
  return { ok: true };
}

/** Un tirage de richesse : la face de chaque dé, et le montant qu'elles font. */
export interface TirageDeRichesse { faces: number[]; montant: Money }

/** Richesse initiale aux faces tombées `faces` : la grille de `gainDeStatut`, plus `termeFixe` pièces, en pièces de son
 *  Échelon. LDB 05 l.576-578 ; CRB 016 l.15-21 */
export function richesseAuxFaces(status: Status, faces: number[], termeFixe = 0): TirageDeRichesse {
  const { de, unite } = gainDeStatut(status.tier, status.standing);
  return { faces, montant: enPieces(unite, faces.reduce((a, f) => a + f, (de.plus ?? 0) + termeFixe)) };
}

/** Richesse initiale tirée à `rng` (`richesseAuxFaces`). LDB 05 l.576-578 ; CRB 016 l.15-21 */
export function rollInitialWealth(status: Status, rng: RNG, termeFixe = 0): TirageDeRichesse {
  const { de } = gainDeStatut(status.tier, status.standing);
  return richesseAuxFaces(status, Array.from({ length: de.n }, () => roll(1, de.sides, rng)), termeFixe);
}

/** Un trait du physique tiré : ce qu'il donne (`valeur`), le total naturel de ses dés (`jet`). LDB 05 l.701-768 */
export interface TraitTire<T> { valeur: T; jet: number }

/** Le total naturel des dés de chaque trait du physique tiré, un par tirage des yeux. */
export interface JetsDuPhysique { age: number; height: number; eyes: number[]; hair: number }

/** Un trait du physique d'une race : ses dés, et ce que donne leur total naturel `jet`. */
interface TraitDuPhysique<T> { de: (race: string, cat: Catalogue) => DiceSpec; lire: (race: string, jet: number, cat: Catalogue) => T }

const traitChiffre = (de: TraitDuPhysique<number>['de']): TraitDuPhysique<number> => ({ de, lire: (race, jet, cat) => totalDuDe(de(race, cat), jet) });
const traitDeCouleur = (tableau: TableauDeCouleur): TraitDuPhysique<ReferenceDeCouleur> => ({
  de: (_race, cat) => deDuTableauDeCouleur(tableau, cat),
  lire: (race, jet, cat) => {
    const rangees = documentDeRace(race, cat)[tableau].entries;
    return { id: garanti(rangees[findTableEntryIndex(rangees, jet)], jet, `${tableau}, race ${race}`).id, colonne: race };
  },
});

/** Chaque trait du physique, lu au total naturel de ses dés. LDB 05 l.701-768 ; NADJ 15 l.80-112 ; ADE II 02 l.278-315 */
export const traitsDuPhysique = {
  age: traitChiffre(deDAge),
  height: traitChiffre(deDeTaille),
  eyes: traitDeCouleur('eyes'),
  hair: traitDeCouleur('hairs'),
} satisfies Record<keyof JetsDuPhysique, TraitDuPhysique<number> | TraitDuPhysique<ReferenceDeCouleur>>;

/** Le trait `trait` de la race `race`, ses dés roulés sur `rng`. */
function tirerAuDe<T>(trait: TraitDuPhysique<T>, race: string, rng: RNG, cat: Catalogue): TraitTire<T> {
  const { n, sides } = trait.de(race, cat);
  const jet = roll(n, sides, rng);
  return { valeur: trait.lire(race, jet, cat), jet };
}

/** Âge, au document de la race `race`. LDB 05 l.711 ; NADJ 15 l.80 ; ADE II 02 l.278 */
export function rollAge(race: string, rng: RNG, cat: Catalogue = catalogueDuProcessus()): TraitTire<number> {
  return tirerAuDe(traitsDuPhysique.age, race, rng, cat);
}

/** Taille en cm, au document de la race `race`. LDB 05 l.724, l.728 ; NADJ 15 l.112 ; ADE II 02 l.315 */
export function rollHeight(race: string, rng: RNG, cat: Catalogue = catalogueDuProcessus()): TraitTire<number> {
  return tirerAuDe(traitsDuPhysique.height, race, rng, cat);
}

/** Couleur des yeux, au document de la race `race`. LDB 05 l.742-754 ; NADJ 15 l.86-92 ; ADE II 02 l.286-297 */
export function rollEyes(race: string, rng: RNG, cat: Catalogue = catalogueDuProcessus()): TraitTire<ReferenceDeCouleur> {
  return tirerAuDe(traitsDuPhysique.eyes, race, rng, cat);
}

/** Couleur des cheveux, au document de la race `race`. LDB 05 l.756-768 ; NADJ 15 l.98-104 ; ADE II 02 l.305-311 */
export function rollHair(race: string, rng: RNG, cat: Catalogue = catalogueDuProcessus()): TraitTire<ReferenceDeCouleur> {
  return tirerAuDe(traitsDuPhysique.hair, race, rng, cat);
}

/** Âge, taille, yeux et cheveux de la race `race`, tirés dans cet ordre sur `rng` (`details`), et le total naturel des
 *  dés de chacun (`jets`). LDB 05 l.701-768 */
export function tirerLesDetails(race: string, rng: RNG, cat: Catalogue = catalogueDuProcessus()): { details: Required<Pick<HeroDetails, 'age' | 'height' | 'eyes' | 'hair'>>; jets: JetsDuPhysique } {
  const age = rollAge(race, rng, cat);
  const height = rollHeight(race, rng, cat);
  const yeux = documentDeRace(race, cat).eyes.tirages === 2 ? [rollEyes(race, rng, cat), rollEyes(race, rng, cat)] as const : [rollEyes(race, rng, cat)] as const;
  const hair = rollHair(race, rng, cat);
  const eyes: CouleursDesYeux = yeux.length === 2 ? [yeux[0].valeur, yeux[1].valeur] : [yeux[0].valeur];
  return {
    details: { age: age.valeur, height: height.valeur, eyes, hair: hair.valeur },
    jets: { age: age.jet, height: height.jet, eyes: yeux.map((y) => y.jet), hair: hair.jet },
  };
}

/** La rangée imprimée du Tableau des Signes astrologiques que le jet `jet` atteint (`id`). ADE II 03 l.42-63 */
export function rangeeDuSigneAuJet(jet: number, cat: Catalogue = catalogueDuProcessus()): string {
  const rangees = collectionDuCatalogue('stars', cat).filter((s) => !s.sub);
  return garanti(rangees[findTableEntryIndex(rangees, jet)], jet, 'tableau des signes astrologiques').id;
}

/** La rangée imprimée du signe astral `signe` : elle-même, ou la rangée de sa variante, qui porte son nom, ses dates, ses
 *  dieux et sa description. ADE II 03 l.42-63 */
export const rangeeDuSigne = (signe: { min: number }, cat: Catalogue = catalogueDuProcessus()) =>
  garanti(entreeDe('stars', rangeeDuSigneAuJet(signe.min, cat), cat), signe.min, 'tableau des signes astrologiques');

/** Les variantes de la rangée que le jet `jet` atteint, chacune à sa plage du sous-tirage ; aucune quand la rangée est
 *  un signe. ADE II 03 l.63 */
export function variantesDuSigneAuJet(jet: number, cat: Catalogue = catalogueDuProcessus()): { id: string; min: number; max: number }[] {
  return collectionDuCatalogue('stars', cat).flatMap(({ id, min, max, sub }) => (sub && jet >= min && jet <= max ? [{ ...sub, id }] : []));
}

/** Le signe astral (`id`) au jet `jet` du Tableau des Signes astrologiques, et au sous-jet `sousJet` quand sa rangée a
 *  des variantes. ADE II 03 l.36-63 */
export function signeAuJet(jet: number, sousJet: number | undefined, cat: Catalogue = catalogueDuProcessus()): string {
  const variantes = variantesDuSigneAuJet(jet, cat);
  if (!variantes.length) return rangeeDuSigneAuJet(jet, cat);
  const s = garanti(sousJet, jet, 'sous-jet des signes astrologiques');
  return garanti(variantes[findTableEntryIndex(variantes, s)], s, 'sous-tirage des signes astrologiques').id;
}

/** Les signes astraux que la création offre au choix : chaque rangée simple et chaque variante, jamais la rangée de
 *  variantes seule. ADE II 03 l.36, l.63 */
export const signesAuChoix = (cat: Catalogue = catalogueDuProcessus()) =>
  collectionDuCatalogue('stars', cat).filter((s) => s.sub || !variantesDuSigneAuJet(s.min, cat).length);

/** Le montant d'un `charMod` de naissance, un nombre écrit : aucun porteur n'existe encore pour résoudre une Formule. ADE II 03 l.38 */
export function montantDeNaissance(op: Extract<GameOp, { op: 'charMod' }>): number {
  if (typeof op.mod !== 'number') throw new Error(`[création] « ${op.characteristic} » : un \`charMod\` de naissance s'écrit en nombre.`);
  return op.mod;
}

/** Applique AUX ATTRIBUTS DE DÉPART les `ops` de naissance d'un signe astral ou d'une option de création : `charMod` ajuste
 *  une Caractéristique de départ parmi `caracs`, celles de l'espèce (LDB 77 l.108), `grantTalent` octroie son emplacement de Talent (`talent`, un `choix`
 *  pour une spécialisation « Au choix ») via `addTalent`, avec le rang `k` de l'op dans son porteur
 *  (l'adresse de son emplacement). Effet baked une fois à la création — PAS un passif. ADE II 03 l.38 ; HEPG 19 l.23 */
export function appliquerLesOpsDeNaissance(ops: readonly GameOp[], chars: Characteristics, caracs: readonly CharKey[], addTalent: (ref: RefASpecialisation, k: number) => void): void {
  ops.forEach((op, k) => {
    if (op.op === 'charMod' && caracs.includes(op.characteristic)) chars[op.characteristic] += montantDeNaissance(op);
    else if (op.op === 'grantTalent') addTalent(op.talent, k);
  });
}

/** Quota de Sorts de Magie mineure INCLUS AU TALENT (LDB 10 l.714 : « vous mémorisez… un nombre de
 *  Sorts égal à votre Bonus de Force Mentale ») — 0 sans un Talent de `castingKind:'mineure'`
 *  (Magie mineure/Béni…) parmi ceux du héros. Le BFM passe par `caracDeProfil` (source unique des
 *  +5 de Talent), jamais une relecture manuelle des Caractéristiques brutes. Fonction PURE partagée
 *  par `createHero`, les sorts d'un PNJ (`sortsDuPnj`) et le créateur joueur (`src/noyau/creation/brouillon.ts`). */
export function pettySpellQuotaFor(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  if (!(hero.talents ?? []).some((t) => entreeDe('talents', t.talentId, cat)?.combat?.castingKind === 'mineure')) return 0;
  return bonus(caracDeProfil(hero, 'force-mentale', cat));
}
