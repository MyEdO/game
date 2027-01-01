/**
 * Résolution PURE des VARIANTES réglées (#563/#564, #5069, #1816) : la valeur de chaque règle se lit par la lecture
 * `lire` et le cœur de règles par `coeur`, que l'appelant passe ; `composer` (`src/data/schemas/catalogue/catalogue.ts`)
 * les lit sur sa composition.
 */
import type { z } from 'zod';
import type { variantWhenSchema } from '../data/schemas/grammaire/valeurs/variantes';
import type { RegleOptionnelleId, RuleValue } from './policy';
import type { Coeur } from './modeleDeProgression';

/** La valeur d'une règle optionnelle, sous un jeu de règles ; `undefined` pour une règle non offerte sous son cœur. */
export type LectureDeRegle = (id: RegleOptionnelleId) => RuleValue | undefined;

/** Ce que toute variante réglée porte, quel que soit son dataset : sa garde (`variantWhenSchema`). */
export type VarianteReglee = { when: z.output<typeof variantWhenSchema> };
type Blessures = NonNullable<VarianteReglee['when']['blessures']>;

/** Première variante dont chaque condition présente de `when` est satisfaite : son cœur `when.coeur` est `coeur`, et sa
 *  règle `when.rule` est à l'état `when.equals` (défaut `true`, règle `kind:'flag'` activée) sous `lire`, sa règle `when.sauf` éteinte. `undefined`
 *  si aucune variante n'est active (forme de base). Deux variantes simultanément actives sur une même entrée sont un
 *  défaut de DONNÉE que ce `find` ne peut pas départager, gardé par `src/data/variants-integrity.test.ts`. */
export function varianteActive<V extends VarianteReglee>(variants: readonly V[] | undefined, lire: LectureDeRegle, coeur: Coeur, blessures: Blessures = 'coeur'): V | undefined {
  if (!variants) return undefined;
  return variants.find(({ when }) =>
    (when.coeur === undefined || when.coeur === coeur)
    && (when.blessures === undefined || when.blessures === blessures)
    && (when.rule === undefined || lire(when.rule) === (when.equals ?? true))
    && (when.sauf === undefined || lire(when.sauf) !== true));
}

/**
 * Entrée EFFECTIVE sous `lire` et `coeur` — PRIMITIVE UNIQUE de lecture d'une entrée à variantes (mécanique comme
 * affichage : aucun consommateur ne réimplémente la fusion). La variante active est appliquée en REPLACE par champ DÉCLARÉ, au
 * premier niveau : un champ absent de la variante est hérité de l'entrée de base, un champ présent remplace celui de
 * base EN ENTIER (le livre republie l'entrée entière — aucune fusion profonde implicite). `when` n'apparaît jamais
 * dans le résultat ; un champ déclaré `null` en est retiré (variante complète, #6165). Sans variante active, l'entrée est renvoyée TELLE QUELLE (forme de base, byte-pour-byte).
 */
export type AVariantes = { variants?: readonly VarianteReglee[] };
/** L'entrée `entry`, présente à coup sûr, sous les règles que lit `lire` et le cœur `coeur`. */
export function entreeEffective<T extends AVariantes>(entry: T, lire: LectureDeRegle, coeur: Coeur, blessures?: Blessures): T;
export function entreeEffective<T extends AVariantes>(entry: T | undefined, lire: LectureDeRegle, coeur: Coeur, blessures?: Blessures): T | undefined;
export function entreeEffective<T extends AVariantes>(entry: T | undefined, lire: LectureDeRegle, coeur: Coeur, blessures?: Blessures): T | undefined {
  if (!entry) return entry;
  const v = varianteActive(entry.variants, lire, coeur, blessures);
  return v ? sousLaVariante(entry, v) : entry;
}

/** `entry` telle que sa variante `v` la republie : la fusion d'`entreeEffective`. */
export function sousLaVariante<T extends AVariantes>(entry: T, v: VarianteReglee): T {
  const patch: Partial<VarianteReglee> = remplacerLesChamps<Partial<VarianteReglee>>(v, {});
  delete patch.when;
  return remplacerLesChamps<object>(entry, patch) as T;
}

/** Reporte sur `cible` les champs de `o` ; un accesseur s'y reporte sans se lire : la page demande son texte à la lecture
 *  (`scripts/web/complement/completer.ts`). #7810 */
function reporterLesChamps(cible: object, o: object): void {
  for (const [cle, champ] of Object.entries(Object.getOwnPropertyDescriptors(o))) {
    if (champ.enumerable) Object.defineProperty(cible, cle, champ.get ? champ : { value: champ.value, writable: true, enumerable: true, configurable: true });
  }
}

/** Ce qui change des champs de `T` : chacun remplacé en entier, ou retiré (`null`). */
export type Rechange<T> = { readonly [C in keyof T]?: T[C] | null };

/** `base` dont chaque champ DÉCLARÉ de `patch` remplace celui de base EN ENTIER, au premier niveau, ou l'en retire (`null`, #6165) ; un
 *  champ absent de `patch` est hérité. La fusion unique d'une variante active et d'une modification de composition (#5232). */
export function remplacerLesChamps<T extends object>(base: T, patch: Rechange<T>): T {
  const cible: Record<string, unknown> = {};
  reporterLesChamps(cible, base);
  reporterLesChamps(cible, patch);
  for (const [cle, { value }] of Object.entries(Object.getOwnPropertyDescriptors(patch))) if (value === null) delete cible[cle];
  return cible as T;
}
