import { avecSigne } from '../lib/avecSigne';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';

/**
 * Générateur aléatoire injectable (seedable) — indispensable pour des tests
 * déterministes et, plus tard, pour une coop réseau reproductible.
 */
export interface RNG {
  /** Entier dans [min, max] inclus. */
  int(min: number, max: number): number;
}

/** Hash FNV-1a 32 bits → graine entière stable pour un id (variation déterministe rejouable :
 *  mutations/caractéristiques aléatoires au spawn LDB 77/85). PUR. */
export function hashSeed(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Un RNG dont la suite se reprend : `graine()` rend la graine qui, semée par `makeRNG`, poursuit sa suite au tirage
 *  suivant. */
export interface RNGAGraine extends RNG {
  graine(): number;
}

/** RNG déterministe (mulberry32) à partir d'une graine. */
export function makeRNG(seed: number): RNGAGraine {
  let a = seed >>> 0;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    int(min: number, max: number) {
      return min + Math.floor(next() * (max - min + 1));
    },
    graine: () => a >>> 0,
  };
}

/** Un dé de pourcentage, de 1 à 100. */
export const d100 = (rng: RNG) => rng.int(1, 100);
/** La somme de `n` dés à `sides` faces, tirés sur `rng`. */
export const roll = (n: number, sides: number, rng: RNG) => {
  let total = 0;
  for (let i = 0; i < n; i++) total += rng.int(1, sides);
  return total;
};

/** Flux RNG DÉRIVÉ d'une graine racine : un flux par chemin de segments (`${graine}:${segment}…`), si
 *  bien que deux étapes ne se partagent jamais un tirage et qu'un tirage ne dépend pas de ceux d'avant. */
export function fluxDerive(graine: number, ...segments: readonly (string | number)[]): RNGAGraine {
  return makeRNG(hashSeed([graine, ...segments].join(':')));
}

/** La graine de reprise du flux que sèment ces segments (`fluxDerive`). */
export const graineDerivee = (...cle: Parameters<typeof fluxDerive>): number => fluxDerive(...cle).graine();

/** Descripteur de jet de dés en DONNÉE (forme canonique partagée : « NdM(×F)(+P) » — `n`d`sides`,
 *  multiplié par `fois`, plus `plus`). Source UNIQUE réutilisée par la Formula `{dice}` (ops), les
 *  maladies (incubation/durée), les Imparfaites (miscast) et les détails de création (Âge, Taille). */
export interface DiceSpec {
  n: number;
  sides: number;
  /** Multiplicateur du total des dés, avant `plus` (NADJ 51 l.112). */
  fois?: number;
  plus?: number;
  /** Plancher du total. LRCC 65 l.70 */
  minimum?: number;
  /** Un dé seul : sur sa plus haute face, un autre s'ajoute, et ainsi de suite. CRB 067 l.436 */
  relanceAuMax?: true;
}

/** La plage des dés NATURELS que `spec` peut sortir, `n` dés de `sides` faces totalisés. PURE. */
export function plageNaturelle(spec: DiceSpec): { min: number; max: number } {
  return { min: spec.n, max: spec.n * spec.sides };
}

/** Le résultat d'un `DiceSpec` pour un total NATUREL de ses dés : `naturel × fois + plus`, jamais sous `minimum`. PUR. */
export const totalDuDe = (dc: DiceSpec, naturel: number): number => Math.max(dc.minimum ?? -Infinity, naturel * (dc.fois ?? 1) + (dc.plus ?? 0));
/** Le total moyen d'un `DiceSpec`. PUR. */
export const moyenneDuDe = (dc: DiceSpec): number => totalDuDe(dc, dc.n * (dc.sides + 1) / 2) * (dc.relanceAuMax ? dc.sides / (dc.sides - 1) : 1);
/** La valeur que l'exemplaire `cle` garde de `spec` : la même à chaque lecture, sans qu'un dé tombe. */
export function valeurDeLExemplaire(spec: DiceSpec, cle: string): number {
  const { min, max } = plageNaturelle(spec);
  return totalDuDe(spec, min + (hashSeed(cle) % (max - min + 1)));
}
/** L'un des deux dés du d100 `roll`, lu de 01 à 00, montre-t-il `chiffre` ? EDOC 101 l.13 */
export const leDeMontre = (roll: number, chiffre: number): boolean => String(roll % 100).padStart(2, '0').includes(String(chiffre));
/** Un dé qui tombe, à la porte de l'appelant : son total. */
export type LancerUnDe = (de: DiceSpec) => number;
/** Un dé à cent faces. */
export const DE_CENT: DiceSpec = { n: 1, sides: 100 };
/** Un dé à dix faces. */
export const DE_DIX: DiceSpec = { n: 1, sides: 10 };
/** Roule un `DiceSpec` (n dés à `sides` faces, × `fois`, + `plus`). PUR (RNG injecté). */
export function rollDice(dc: DiceSpec, rng: RNG): number {
  const naturel = roll(dc.n, dc.sides, rng);
  return totalDuDe(dc, naturel) + (appelleUnAutreDe(dc, naturel) ? rollDice(dc, rng) : 0);
}
/** Le dé `dc` tombé sur `naturel` en appelle-t-il un autre (`relanceAuMax`) ? CRB 067 l.436 */
export const appelleUnAutreDe = (dc: DiceSpec, naturel: number): boolean => !!dc.relanceAuMax && naturel === dc.sides;

/** Écriture canonique d'un `DiceSpec` (« 1d10 », « 3d10+5 », « 1d10×2,5+100 », « 1d10−5 (minimum de 1) ») — formateur
 *  d'affichage. */
export const formatDice = (dc: DiceSpec): string => {
  const valeur = `${dc.n}d${dc.sides}${dc.fois !== undefined ? `×${String(dc.fois).replace('.', ',')}` : ''}${dc.plus ? avecSigne(dc.plus) : ''}`;
  return dc.minimum === undefined ? valeur : t('codex.f.minimum', { valeur, min: dc.minimum });
};

/** Valeur authorée TIRÉE au dé (`tirageSchema`, `src/data/schemas/grammaire/valeurs/des.ts`). #1652 */
export interface Tirage { dice: DiceSpec }
/** Un nombre OU un tirage. */
export type QuantiteTiree = number | Tirage;
/** La valeur d'une `QuantiteTiree` : le nombre tel quel, le tirage au dé `lancer`. PUR. */
export const tirer = (v: QuantiteTiree, lancer: LancerUnDe): number => (typeof v === 'number' ? v : lancer(v.dice));

/** Un élément de `liste` tiré sur `rng`, `undefined` d'une liste vide. */
export const tirerUn = <T>(liste: readonly T[], rng: RNG): T | undefined => (liste.length ? liste[rng.int(0, liste.length - 1)] : undefined);

/** Un flux de dés d'une `SourceDeDes` : chaque appel est UN jet, un `DiceSpec` entier et ce qu'il décide (`quoi`), qui
 *  rend le total NATUREL de ses dés. */
export interface FluxDeDes {
  (de: DiceSpec, quoi: PlayerText): number;
  /** Un élément de `liste`, au 1dN de son effectif ; `undefined` d'une liste vide. */
  parmi<T>(liste: readonly T[], quoi: PlayerText): T | undefined;
}

declare const SOURCE_DE_DES: unique symbol;

/** La source des dés d'une fiche de PNJ : pour une clé de flux, son `FluxDeDes`. Seule la porte la frappe
 *  (`sourceDeLaGraine`, `sourceAuxFaces`, `sourceSansDe`, `noyau/rollSeam.ts`) ; le lint `murs/marques` refuse le cast qui
 *  nomme la marque. #7589 */
export type SourceDeDes = ((flux: string) => FluxDeDes) & { readonly [SOURCE_DE_DES]: true };

/** Les faces tombées des jets d'une source, chacune le total naturel de son jet, par sa clé (`cleDeDe`). #7589 */
export type FacesDeNaissance = Readonly<Record<string, number>>;

/** Modificateur de dés SIGNÉ (`effetSigneSchema`) : `n` vaut 0 quand seul `plus` compte. */
export interface EffetSigne { sign: 1 | -1; dice: DiceSpec }
/** Le total signé d'un `EffetSigne`, `lancer` rendant celui de ses dés ; sans dé, son seul `plus`. */
export const totalSigne = ({ sign, dice }: EffetSigne, lancer: (de: DiceSpec) => number): number => sign * (dice.n ? lancer(dice) : totalDuDe(dice, 0));
/** Écriture d'un `EffetSigne` (« +2d10 », « −1d10 », « +2d10+5 », « +5 ») — affichage. */
export const formatEffetSigne = (e: EffetSigne): string =>
  (e.dice.n > 0 ? avecSigne(e.sign, () => formatDice(e.dice)) : avecSigne(e.sign * (e.dice.plus ?? 0)));
