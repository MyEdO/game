/**
 * Trait de créature **Taille** (LDB `85 - Traits de creature.md` l.342-344). Modélisé en INDEX ordinal
 * (0..6) car la mécanique est une COMPARAISON d'écart entre combattants, pas une valeur testée ; sous le `5e`, la
 * comparaison se fait sur les cinq crans du CRB (CRB 115 l.206-216). « Moyenne » = standard implicite des espèces
 * jouables (LDB 14 l.128), sans Trait. Cf. analyse : docs/superpowers/specs/2026-06-07-taille-analyse-reference.md
 *
 * Données règles (cranCRB, shipboardEnc, vehicleEnc, degatsDeTaille) : document `sizes.json` du catalogue.
 */
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type * as sizesDef from '../data/schemas/defs/sizes';
import { datasetDe } from '../data/schemas/datasets';
import { garanti } from '../lib/garanti';
import type { QualityId } from './qualities/ids';
import type { TraitsDesignes } from './statEntry';
import type { OpposedResult } from './tests';
import type { ActiveEffect, CharKey } from './types';
import type { Coeur } from './modeleDeProgression';
import { replier } from '../lib/ordre.mjs';
import { maxBy } from './pick';

export type SizeCategory =
  | 'minuscule'
  | 'tresPetite'
  | 'petite'
  | 'moyenne'
  | 'grande'
  | 'enorme'
  | 'monstrueuse';

export const SIZE_ORDER: Record<SizeCategory, number> = {
  minuscule: 0,
  tresPetite: 1,
  petite: 2,
  moyenne: 3,
  grande: 4,
  enorme: 5,
  monstrueuse: 6,
};

/** Le document des Tailles au catalogue `cat`. */
const taillesDe = (cat: Catalogue) => datasetDe<typeof sizesDef>(garanti(cat['sizes.json'], 'sizes.json', 'document sizes.json'));


/** Enc qu'un être occupe à bord (place d'Équipage/Contenance selon sa Taille), au catalogue `cat`. MDG 12 l.25-33 */
export const sizeShipboardEnc = (cat: Catalogue): Record<SizeCategory, number> => taillesDe(cat).shipboardEnc;

/** Enc qu'un être occupe dans le chargement d'un véhicule terrestre selon sa Taille, au catalogue `cat`. SWC 05 l.11 */
export const sizeVehicleEnc = (cat: Catalogue): Record<SizeCategory, number> => taillesDe(cat).vehicleEnc;

/** PX que chaque Taille ajoute à la valeur d'un combattant, au catalogue `cat`. MyEdO/game#6609 */
export const sizeValeur = (cat: Catalogue): Partial<Record<SizeCategory, number>> => taillesDe(cat).valeur;

/** Libellés des 7 catégories — graphies de la table du LDB 85 l.348-354. */
export const SIZE_LABEL: Record<SizeCategory, string> = {
  minuscule: 'Minuscule',
  tresPetite: 'Très petite',
  petite: 'Petite',
  moyenne: 'Moyenne',
  grande: 'Grande',
  enorme: 'Énorme',
  monstrueuse: 'Monstrueuse',
};

/** Taille effective (défaut Moyenne : standard implicite des espèces jouables, LDB 14 l.128). */
export const effectiveSize = (size?: SizeCategory): SizeCategory => size ?? 'moyenne';

/** Une possession taillée pour `sizeFor` (absent : objet ordinaire du catalogue) est-elle à la Taille de son porteur
 *  `porteur` ? ADE II 2 l.651 ; ADE II 2 l.753 ; LDB 10 l.939-943 */
export const possessionASaTaille = (sizeFor: SizeCategory | undefined, porteur: SizeCategory | undefined): boolean =>
  sizeFor === undefined ? SIZE_ORDER[effectiveSize(porteur)] <= SIZE_ORDER.moyenne : sizeFor === effectiveSize(porteur);

/** L'échelle des Tailles comparées sous chaque cœur : les sept catégories du `4e`, les cinq crans du `5e`.
 *  LDB 85 l.342-354 ; CRB 115 l.206-216 */
const ECHELLE_DES_TAILLES: Record<Coeur, (cat: Catalogue) => Record<SizeCategory, number>> = {
  '4e': () => SIZE_ORDER,
  '5e': (cat) => taillesDe(cat).cranCRB,
};

/** Le cran de la Taille `s` sur l'échelle que compare le cœur de `cat`. LDB 85 l.342-354 ; CRB 115 l.206-216 */
export const cranDeTaille = (s: SizeCategory | undefined, cat: Catalogue): number =>
  ECHELLE_DES_TAILLES[coeurDeLaPartie(cat)](cat)[effectiveSize(s)];

/** Écart de Taille attaquant − défenseur sur l'échelle du cœur de `cat` (> 0 si l'attaquant est plus grand). */
export const sizeGap = (a: SizeCategory | undefined, b: SizeCategory | undefined, cat: Catalogue): number =>
  cranDeTaille(a, cat) - cranDeTaille(b, cat);

/** Ce qu'une armure gagne à chaque cran de Taille sous chaque cœur : rien au `4e`, où elle suit la version des possessions
 *  (ADE II 02 l.751), le barème par cran au `5e`. CRB 087 l.56 */
const ARMURE_PAR_CRAN: Record<Coeur, (cat: Catalogue) => { enc: number; prix: number } | undefined> = {
  '4e': () => undefined,
  '5e': (cat) => taillesDe(cat).versionDePossession?.armureParCran,
};

/** Le dosage d'une menace par Taille (`sizes.json`). CRB 040 l.11, l.15-21 */
export type Dosage = NonNullable<ReturnType<typeof taillesDe>['dosage']>;

/** Le dosage par Taille sous chaque cœur : aucun au `4e`, celui de `sizes.json` au `5e`. CRB 040 l.11, l.15-21 */
const DOSAGE: Record<Coeur, (cat: Catalogue) => Dosage | undefined> = {
  '4e': () => undefined,
  '5e': (cat) => taillesDe(cat).dosage,
};

/** Le dosage par Taille au cœur de `cat`, ou rien. */
export const dosageDe = (cat: Catalogue): Dosage | undefined => DOSAGE[coeurDeLaPartie(cat)](cat);

/** Les doses que comptent `doses` doses du dosage `d` sur un être de Taille `s`, entières. CRB 040 l.11, l.15-21 */
export function dosesALaTaille(doses: number, s: SizeCategory | undefined, d: Dosage, cat: Catalogue): number {
  const { compte, pour } = d.parCran[cranDeTaille(s, cat)];
  return Math.floor((doses * compte) / pour);
}

/** Ce qui situe une possession face aux versions de Taille : est-elle une armure, quelle est sa famille (`subType`), et pour
 *  quelle Taille son entrée est-elle faite. */
export interface PossessionVersionnable { armure: boolean; famille: string | undefined; sizeFor?: SizeCategory }

/** La version à la Taille `taille` d'une possession ordinaire : son Encombrement à cette Taille et le facteur de son prix ;
 *  `undefined` quand cette Taille n'en a pas, dont la Moyenne, pour qui la possession ordinaire est faite. ADE II 02 l.751 ;
 *  CRB 087 l.56 */
function versionALaTaille(taille: SizeCategory, armure: boolean, cat: Catalogue): { enc: (enc: number) => number; prix: number } | undefined {
  if (taille === 'moyenne') return undefined;
  const parCran = armure ? ARMURE_PAR_CRAN[coeurDeLaPartie(cat)](cat) : undefined;
  if (parCran) {
    const n = cranDeTaille(taille, cat) - cranDeTaille('moyenne', cat);
    return n ? { enc: (enc) => Math.max(0, enc + n * parCran.enc), prix: parCran.prix ** n } : undefined;
  }
  const f = taillesDe(cat).versionDePossession?.facteurs[taille];
  return f && { enc: (enc) => enc * f.enc, prix: f.prix };
}

/** La Taille pour laquelle naît, chez un porteur de Taille `porteur`, un objet de l'entrée `entree` : celle de son entrée
 *  quand elle est faite pour une Taille, sinon celle du porteur quand une version existe pour elle et pour sa famille, sinon
 *  aucune (objet ordinaire). ADE II 02 l.649, l.651, l.751 ; CRB 087 l.56 ; #4091 */
export function tailleALaNaissance(entree: PossessionVersionnable, porteur: SizeCategory | undefined, cat: Catalogue): SizeCategory | undefined {
  if (entree.sizeFor) return entree.sizeFor;
  const taille = effectiveSize(porteur);
  if (!versionALaTaille(taille, entree.armure, cat)) return undefined;
  const sauf = (taillesDe(cat).versionDePossession?.sauf ?? []) as readonly string[];
  return entree.famille !== undefined && sauf.includes(entree.famille) ? undefined : taille;
}

/** La version de Taille que porte un objet fait pour `sizeFor` quand son entrée `entree` ne l'est pas pour cette Taille :
 *  son Encombrement et le facteur de son prix ; `undefined` pour un objet de la Taille de son entrée. ADE II 02 l.751 ;
 *  CRB 087 l.56 */
export function versionDeLObjet(sizeFor: SizeCategory | undefined, entree: PossessionVersionnable, cat: Catalogue): { enc: (enc: number) => number; prix: number } | undefined {
  return sizeFor && sizeFor !== entree.sizeFor ? versionALaTaille(sizeFor, entree.armure, cat) : undefined;
}

/** Ce qui situe la fiche d'objet `t` face aux versions de Taille. */
export const versionnable = (t: { categorie: string; subType?: { id: string } | null; sizeFor?: SizeCategory }): PossessionVersionnable =>
  ({ armure: t.categorie === 'armor', famille: t.subType?.id, sizeFor: t.sizeFor });

/** La version de Taille de l'objet `i`, lue sur sa fiche au catalogue `cat` (`versionDeLObjet`). ADE II 02 l.751 ; CRB 087 l.56 */
export function versionDeLInstance(i: { trappingId?: string; sizeFor?: SizeCategory }, cat: Catalogue): ReturnType<typeof versionDeLObjet> {
  const t = i.sizeFor && i.trappingId ? entreeDe('trappings', i.trappingId, cat) : undefined;
  return t && versionDeLObjet(i.sizeFor, versionnable(t), cat);
}

/** Le facteur de prix de la version de Taille de l'objet `i` ; 1 sans version. ADE II 02 l.751 ; CRB 087 l.56 */
export const facteurDePrixDeLObjet = (i: { trappingId?: string; sizeFor?: SizeCategory }, cat: Catalogue): number => versionDeLInstance(i, cat)?.prix ?? 1;

/** Le facteur de prix de l'objet de la fiche `t` qui naît chez un porteur de Taille `porteur` (`tailleALaNaissance`) ; 1 pour
 *  un objet ordinaire. ADE II 02 l.751 ; CRB 087 l.56 ; #4091 */
export function facteurDePrixALaNaissance(t: Parameters<typeof versionnable>[0], porteur: SizeCategory | undefined, cat: Catalogue): number {
  const v = versionnable(t);
  return versionDeLObjet(tailleALaNaissance(v, porteur, cat), v, cat)?.prix ?? 1;
}

/** L'objet `i` est-il impossible à utiliser pour un porteur de Taille `porteur` : hors de sa Taille (`possessionASaTaille`)
 *  et de ceux que le catalogue `cat` dit impossibles ainsi, par sa fiche, ou par son Groupe quand il est fait pour plus petit.
 *  ADE II 02 l.753 ; ADE II 04 l.306 */
export function impossibleHorsDeSaTaille(i: { trappingId?: string; sizeFor?: SizeCategory }, porteur: SizeCategory | undefined, cat: Catalogue): boolean {
  if (i.trappingId === undefined || possessionASaTaille(i.sizeFor, porteur)) return false;
  const { impossiblesHorsDeTaille = [], groupesImpossiblesTropPetits = [] } = taillesDe(cat).versionDePossession ?? {};
  if (impossiblesHorsDeTaille.some((id) => id === i.trappingId)) return true;
  const groupe = entreeDe('trappings', i.trappingId, cat)?.subType?.id;
  return SIZE_ORDER[effectiveSize(i.sizeFor)] < SIZE_ORDER[effectiveSize(porteur)] && groupesImpossiblesTropPetits.some((g) => g === groupe);
}

/** Le compte au Surnombre de chaque Taille sous chaque cœur. LDB 14 l.110 ; CRB 115 l.246-252 */
const COMPTE_AU_SURNOMBRE: Record<Coeur, (s: SizeCategory, cat: Catalogue) => number> = {
  '4e': () => 1,
  '5e': (s, cat) => taillesDe(cat).compteAuSurnombre[s],
};

/** Le nombre de créatures que compte un être de Taille `s` au Surnombre, au cœur de `cat`. LDB 14 l.110 ; CRB 115 l.246-252 */
export const compteAuSurnombre = (s: SizeCategory | undefined, cat: Catalogue): number =>
  COMPTE_AU_SURNOMBRE[coeurDeLaPartie(cat)](effectiveSize(s), cat);

const SIZE_BY_NORM: Record<string, SizeCategory> = {
  minuscule: 'minuscule',
  trespetite: 'tresPetite',
  petite: 'petite',
  moyenne: 'moyenne',
  grande: 'grande',
  enorme: 'enorme',
  monstrueuse: 'monstrueuse',
};

/**
 * Catégorie depuis un libellé libre (« Énorme », « de Petite à Énorme »…). Une plage narrative
 * est résolue vers sa **borne HAUTE** : un statbloc attribue UNE catégorie de Taille, une fourchette
 * de libellé est un artefact d'authoring que ce parseur rabat sur sa borne haute. Renvoie
 * null si aucune catégorie n'est reconnue.
 */
export function parseSizeLabel(raw: string): SizeCategory | null {
  const tokens = replier(raw).match(
    /minuscule|tres\s*petite|petite|moyenne|grande|enorme|monstrueuse/g,
  );
  if (!tokens) return null;
  let best: SizeCategory | null = null;
  for (const tok of tokens) {
    const cat = SIZE_BY_NORM[tok.replace(/\s+/g, '')];
    if (cat && (best === null || SIZE_ORDER[cat] > SIZE_ORDER[best])) best = cat;
  }
  return best;
}

/** Ce que la Taille ajoute aux Dégâts d'un coup : un multiplicateur, un ajout et des Atouts, en ids. */
export interface PartDeTaille { multiplicateur: number; ajout: number; atouts: readonly QualityId[] }

/** La part d'un coup auquel la Taille n'ajoute rien. */
export const SANS_PART_DE_TAILLE: PartDeTaille = { multiplicateur: 1, ajout: 0, atouts: [] };

/** Les Dégâts de Taille du barème, au catalogue `cat` ; rien quand il n'en porte pas. LDB 85 l.358-362 ; CRB 115 l.218-226 */
const degatsDeTailleDe = (cat: Catalogue) => (cat['sizes.json'] ? taillesDe(cat).degatsDeTaille : undefined);

/** Ce que la Taille ajoute aux Dégâts d'un coup de `attaquant` sur `cible`, au Bonus de Force `bf` du coup : selon l'écart,
 *  ou en Bonus de Force au seul coup `normal`, de mêlée, ni gratuit ni supplémentaire (`sizes.json`, `degatsDeTaille`).
 *  LDB 85 l.360-361 ; CRB 115 l.218-226 */
export function partDeTaille(attaquant: SizeCategory | undefined, cible: SizeCategory | undefined, { bf, normal }: { bf: number; normal: boolean }, cat: Catalogue): PartDeTaille {
  const d = degatsDeTailleDe(cat);
  if (!d) return SANS_PART_DE_TAILLE;
  if ('enBonusDeForce' in d) return { multiplicateur: 1, ajout: normal ? bf * (d.enBonusDeForce[effectiveSize(attaquant)] ?? 0) : 0, atouts: [] };
  const ecart = sizeGap(attaquant, cible, cat);
  const palier = maxBy(d.parEcart.filter((p) => p.ecart <= ecart), (p) => p.ecart)?.item;
  return { multiplicateur: Math.max(1, ecart), ajout: 0, atouts: palier?.atouts ?? [] };
}

/** Une touche de `attaquant` sur `cible` active-t-elle la Frappe mortelle par sa Taille, ou par sa Nuée ?
 *  LDB 85 l.253, l.362 ; CRB 115 l.218-226, l.308 */
export function frappeMortelleDeTaille(attaquant: { size?: SizeCategory; swarm?: boolean }, cible: SizeCategory | undefined, cat: Catalogue): boolean {
  const d = degatsDeTailleDe(cat);
  return !!d && 'frappeMortelle' in d && (!!attaquant.swarm || sizeGap(attaquant.size, cible, cat) >= d.frappeMortelle);
}

/** Issue d'un Test de Force opposé selon la Taille, du point de vue de `a`. LDB 85 l.378 ; CRB 115 l.242 */
export function forceOpposedOutcome(a: SizeCategory | undefined, b: SizeCategory | undefined, cat: Catalogue): 'autoWin' | 'needCrit' | 'normal' {
  const gap = sizeGap(a, b, cat);
  if (gap >= 2) return 'autoWin';
  if (gap <= -1) return 'needCrit';
  return 'normal';
}

/** Ce que la Taille impose à chaque camp d'un Test opposé de Force. LDB 85 l.378 ; CRB 115 l.242 */
export type IssuesSelonLaTaille = Readonly<Record<'attaquant' | 'defenseur', ReturnType<typeof forceOpposedOutcome>>>;

/** L'issue `o` d'un Test opposé de Force sous les `issues` de la Taille : le plus grand l'emporte d'office, ou faute d'un
 *  Critique du plus petit. LDB 85 l.378 ; CRB 115 l.242 */
export function trancherParLaTaille(o: OpposedResult, issues: IssuesSelonLaTaille): OpposedResult {
  const camp = { attaquant: o.attacker, defenseur: o.defender };
  const cede = (c: keyof typeof camp): boolean => issues[c] === 'needCrit' && !(camp[c].success && camp[c].isDouble);
  const gagnant = (['attaquant', 'defenseur'] as const).find((c) => issues[c] === 'autoWin' || cede(c === 'attaquant' ? 'defenseur' : 'attaquant'));
  if (!gagnant || o.winner === gagnant) return o;
  return { ...o, winner: gagnant, attackerWins: gagnant === 'attaquant', netSL: 0, decidedBy: 'force' };
}

/** Un terme des Blessures de base : `n` fois le Bonus de la Caractéristique `bonus`, ou `n` seul. */
export type TermeDesBlessures = { readonly n: number; readonly bonus?: Extract<CharKey, 'force' | 'endurance' | 'force-mentale'> };

/** Les termes des Blessures de base d'une Taille Moyenne et au-delà. LDB 85 l.399 */
const TERMES_DE_LA_MOYENNE: readonly TermeDesBlessures[] = [{ n: 1, bonus: 'force' }, { n: 2, bonus: 'endurance' }, { n: 1, bonus: 'force-mentale' }];

/** Les Blessures de base de chaque catégorie de Taille : la somme de ses termes, fois son facteur. LDB 85 l.393-401 */
export const BLESSURES_PAR_TAILLE: Readonly<Record<SizeCategory, { readonly termes: readonly TermeDesBlessures[]; readonly facteur: number }>> = {
  minuscule: { termes: [{ n: 1 }], facteur: 1 },
  tresPetite: { termes: [{ n: 1, bonus: 'endurance' }], facteur: 1 },
  petite: { termes: [{ n: 2, bonus: 'endurance' }, { n: 1, bonus: 'force-mentale' }], facteur: 1 },
  moyenne: { termes: TERMES_DE_LA_MOYENNE, facteur: 1 },
  grande: { termes: TERMES_DE_LA_MOYENNE, facteur: 2 },
  enorme: { termes: TERMES_DE_LA_MOYENNE, facteur: 4 },
  monstrueuse: { termes: TERMES_DE_LA_MOYENNE, facteur: 8 },
};

/** Points de Blessure de base à la Taille `size` (`BLESSURES_PAR_TAILLE`). bf/be/bfm = Bonus de F/E/FM ; `avantTaille`
 *  s'ajoute avant le facteur de Taille (Endurant, LDB 85 l.130 ; `bonusWoundsBFM`, ADE3 68 l.9). */
export function woundsForSize(bf: number, be: number, bfm: number, size: SizeCategory = 'moyenne', avantTaille = 0): number {
  const bonus = { force: bf, endurance: be, 'force-mentale': bfm };
  const { termes, facteur } = BLESSURES_PAR_TAILLE[size];
  return (termes.reduce((s, t) => s + t.n * (t.bonus ? bonus[t.bonus] : 1), 0) + avantTaille) * facteur;
}

/**
 * Taille conférée par une liste de talents (LDB 10 l.943, ADE II 02 l.257, #572) : la catégorie du
 * PREMIER talent qui en porte une (`sizeOf`, lecture de `TalentData.size` injectée par l'appelant : cette
 * feuille n'importe pas le catalogue), sinon null. Générique — aucun id de talent nommé ici.
 */
export function sizeFromTalents(talentIds: readonly string[], sizeOf: (talentId: string) => SizeCategory | undefined): SizeCategory | null {
  for (const id of talentIds) {
    const size = sizeOf(id);
    if (size) return size;
  }
  return null;
}

/** L'`arg` du trait d'`id` donné dans une liste de traits structurés. */
const argDuTrait = (traits: TraitsDesignes | undefined, id: string): string | undefined =>
  traits?.find((t) => t.id === id)?.arg;

/** Catégorie du Trait « Taille (X) » (LDB 85 l.342-344), son argument lu par `parseSizeLabel` (une plage
 *  à sa borne haute). null si absent ou argument non reconnu. */
export function sizeFromTraits(traits: TraitsDesignes | undefined): SizeCategory | null {
  const arg = argDuTrait(traits, 'taille');
  return arg ? parseSizeLabel(arg) : null;
}

/** Taille courante d'un porteur : celle du dernier Trait « Taille (X) » qu'un effet actif lui accorde
 *  (`grantedTrait`, Forme bestiale, lu par `sizeFromTraits`), sinon sa Taille de naissance (`effectiveSize`). LDB 85 l.342-344, LDB 48 l.23. */
export function tailleCourante(c: { readonly size?: SizeCategory; readonly activeEffects?: readonly ActiveEffect[] }): SizeCategory {
  for (const e of [...(c.activeEffects ?? [])].reverse()) {
    const taille = e.grantedTrait ? sizeFromTraits([e.grantedTrait]) : null;
    if (taille) return taille;
  }
  return effectiveSize(c.size);
}

/** Catégorie de Taille d'un PROFIL (créature, statbloc) : son Trait Taille (`sizeFromTraits`), sinon celle
 *  d'un Talent (`sizeFromTalents`, lecture du catalogue injectée), sinon null (LDB 10 l.943). */
export function sizeFromProfile(
  traits: TraitsDesignes | undefined,
  talents: readonly { readonly id: string }[] | undefined,
  sizeOf: (talentId: string) => SizeCategory | undefined,
): SizeCategory | null {
  return sizeFromTraits(traits) ?? sizeFromTalents((talents ?? []).map((t) => t.id), sizeOf);
}

/** Décale une catégorie de Taille de `steps` crans (positif = agrandir), bornée Minuscule..Monstrueuse. */
export function stepSize(size: SizeCategory | undefined, steps: number): SizeCategory {
  const next = Math.max(0, Math.min(6, SIZE_ORDER[effectiveSize(size)] + steps));
  return (Object.keys(SIZE_ORDER) as SizeCategory[]).find((k) => SIZE_ORDER[k] === next)!;
}

/**
 * « Utiliser les Tailles » (LDB 85 l.340) : agrandir une créature de `steps` catégories augmente
 * **F** et **E** de +10 et réduit **Ag** de −5 PAR catégorie ; réduire (`steps` < 0) inverse le procédé.
 * Générique (carac. complètes OU statbloc partiel : une carac. absente part de `def`, défaut 30).
 * Retourne un NOUVEL objet (les autres carac. inchangées). Outil de construction d'une variante.
 */
export function resizeBySteps<T extends { force?: number; endurance?: number; agilite?: number }>(chars: T, steps: number, def = 30): T {
  if (!steps) return { ...chars };
  return { ...chars, force: (chars.force ?? def) + 10 * steps, endurance: (chars.endurance ?? def) + 10 * steps, agilite: (chars.agilite ?? def) - 5 * steps };
}
