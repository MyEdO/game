/**
 * Tables et bonus de la création de personnage. LDB 04 l.91-101 ; NADJ 14 l.66-75 ; ADE II 02 l.112-121 ;
 * LDB 05 l.208-212, l.337-341, l.578-583, l.701-768 ; NADJ 15 l.80-112 ; ADE II 02 l.278-315
 */
import { totalDuDe, type DiceSpec, type SourceDeDes } from './dice';
import { deDeLaTableTiree, findTableEntry, findTableEntryIndex, type DeDeTable } from './tables';
import { CharKey, CHAR_KEYS, Characteristics, Combatant, type HeroDetails, type ReferenceDeCouleur } from './types';
import { Money, gainDeStatut, enPieces, type Status } from './money';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  ouvertParSaRegle,
  regleOffertePour,
  type Catalogue,
  type EntreeDuDataset,
} from '../data/schemas/catalogue/catalogue';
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
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import type { RaisonDuRefus } from './journal';
import type { Coeur } from './modeleDeProgression';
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

/** Le jet d'un trait chiffré du physique : le total naturel de ses dés, ou la face de chacun, lancés un à un
 *  (`seLanceUnAUn`). LDB 05 l.701-728 */
type JetChiffre = number | readonly number[];

/** Le jet de chaque trait du physique tiré : le total naturel de ses dés, un par tirage des yeux. */
export interface JetsDuPhysique { age: JetChiffre; height: JetChiffre; eyes: readonly number[]; hair: number }

/** Le jet d'une race où se lit chaque trait chiffré du physique. */
const JET_DE_LA_RACE = { age: 'age', height: 'taille' } as const;
/** Un trait chiffré du physique. */
export type TraitChiffre = keyof typeof JET_DE_LA_RACE;
/** Les traits chiffrés du physique, dans l’ordre où leurs dés se jettent. */
export const TRAITS_CHIFFRES = Object.keys(JET_DE_LA_RACE) as TraitChiffre[];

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

/** Les dés du trait chiffré `trait` de la race `race` se lancent-ils un à un : son jet porte un dé en plus (`deEnPlus`),
 *  dont la règle est offerte sous l'édition `coeur` et active. LDB 05 l.724 */
export function seLanceUnAUn(trait: TraitChiffre, race: string, coeur: Coeur, cat: Catalogue): boolean {
  const { deEnPlus } = documentDeRace(race, cat)[JET_DE_LA_RACE[trait]];
  const regle = deEnPlus && entreeDe('reglesOptionnelles', deEnPlus.gatedByRule.id, cat);
  return !!regle && regleOffertePour(regle, coeur) && ouvertParSaRegle(deEnPlus, cat);
}

/** Les dés de chaque jet du trait `trait` de la race `race`, au jet `tombe` : autant que son tableau en tire pour les yeux ;
 *  un trait chiffré lancé un à un (une liste de faces), chacun de ses dés, puis un seul de plus quand l'un d'eux est tombé
 *  sur la face de son dé en plus (`deEnPlus`) ; sinon un seul jet. LDB 05 l.701-768 */
export function desDuTrait(trait: keyof JetsDuPhysique, race: string, tombe: number | readonly number[] | undefined, cat: Catalogue): DiceSpec[] {
  const de = traitsDuPhysique[trait].de(race, cat);
  if (trait === 'eyes') return Array.from({ length: documentDeRace(race, cat).eyes.tirages }, () => de);
  if (trait === 'hair' || typeof tombe !== 'object') return [de];
  const { deEnPlus } = documentDeRace(race, cat)[JET_DE_LA_RACE[trait]];
  const enPlus = tombe.length >= de.n && !!deEnPlus && tombe.slice(0, de.n).includes(deEnPlus.face);
  return Array.from({ length: de.n + (enPlus ? 1 : 0) }, () => ({ n: 1, sides: de.sides }));
}

/** Ce que donne le jet `jet` du trait chiffré `trait` de la race `race` ; `undefined` tant qu'il reste un de ses dés à
 *  lancer (`desDuTrait`). LDB 05 l.701-728 */
export function valeurDuJet(trait: TraitChiffre, race: string, jet: JetChiffre, cat: Catalogue): number | undefined {
  if (typeof jet === 'number') return traitsDuPhysique[trait].lire(race, jet, cat);
  return jet.length < desDuTrait(trait, race, jet, cat).length ? undefined : traitsDuPhysique[trait].lire(race, jet.reduce((a, f) => a + f, 0), cat);
}

/** Âge, taille, yeux et cheveux de l'individu `id` de la race `race`, tirés dans cet ordre sur le flux `details:<id>` de
 *  `des` (`details`), et le total naturel des dés de chacun (`jets`). LDB 05 l.701-768 ; NADJ 15 l.80-112 ;
 *  ADE II 02 l.278-315 */
export function tirerLesDetails(race: string, id: string, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus()): { details: Required<Pick<HeroDetails, 'age' | 'height' | 'eyes' | 'hair'>>; jets: JetsDuPhysique } {
  const flux = des(`details:${id}`);
  const chiffre = (trait: TraitChiffre, quoi: PlayerText): JetChiffre => {
    if (!seLanceUnAUn(trait, race, coeurDeLaPartie(cat), cat)) return flux(traitsDuPhysique[trait].de(race, cat), quoi);
    const faces: number[] = [];
    const suivant = () => desDuTrait(trait, race, faces, cat)[faces.length];
    for (let de = suivant(); de; de = suivant()) faces.push(flux(de, quoi));
    return faces;
  };
  const age = chiffre('age', t('crea.vue.age'));
  const height = chiffre('height', t('crea.vue.taille'));
  const eyes = desDuTrait('eyes', race, undefined, cat).map((de) => flux(de, t('crea.vue.yeux')));
  const hair = flux(traitsDuPhysique.hair.de(race, cat), t('crea.vue.cheveux'));
  const [premiere, seconde] = eyes.map((jet) => traitsDuPhysique.eyes.lire(race, jet, cat));
  return {
    details: {
      age: garanti(valeurDuJet('age', race, age, cat), race, 'âge tiré'),
      height: garanti(valeurDuJet('height', race, height, cat), race, 'taille tirée'),
      eyes: seconde ? [premiere, seconde] : [premiere],
      hair: traitsDuPhysique.hair.lire(race, hair, cat),
    },
    jets: { age, height, eyes, hair },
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
