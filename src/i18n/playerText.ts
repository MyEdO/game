/**
 * MARQUE DU TEXTE JOUEUR (#1318 V8a₀) — module FEUILLE et entièrement TYPE : il n'importe rien et ne
 * déclare aucune valeur d'exécution, donc tout import s'efface à la compilation. C'est ce qui lui
 * permet d'être partagé par tous les minteurs sans cycle (leur liste : paragraphe LIMITES ci-dessous).
 *
 * Il vit sous `src/i18n/` : le texte joueur est la matière de ce seam (déjà PUR, sans React/DOM, déjà
 * importé par `engine`/`data` sans cycle), alors qu'un module d'une couche au-dessus serait importé par
 * `data` et `engine` à contresens de leur dépendance.
 *
 * MARQUE PUREMENT TYPOLOGIQUE (`declare const` — cf. le jumeau `noyau/stepBrand.ts`) : aucune valeur
 * à l'exécution, `JSON.stringify` d'un `PlayerText` rend la chaîne inchangée, et il reste assignable
 * VERS `string` (tout consommateur d'affichage continue de compiler). L'asymétrie est le murage :
 * `string` n'est PAS assignable vers `PlayerText`, donc un littéral posé sur un champ marqué ne
 * compile plus.
 *
 * LIMITES, les mêmes qu'au jumeau et pour la même raison — le lint (mur `murs/marques`,
 * `oxlint.config.mjs`, mesuré par `noyau/built-brand-lint.test.ts`) mure les routes de FORGE
 * (`x as PlayerText`, `<PlayerText>x`, sous tableau/`readonly`/générique, et l'ALIAS de type). Restent
 * hors portée : l'ANNOTATION d'une valeur déjà élargie, le RENOMMAGE à l'import, l'alias GÉNÉRIQUE ou
 * calculé. Tous les minteurs sont sous ce lint (#1709 C3c-3b, #1988), chacun par exemption AU SITE avec
 * sa raison : `t()` (`i18n/index.ts`), `composeRollLabel` (`noyau/rollSeam.ts`), le minteur (b) `dataLabel`
 * (`data/schemas/dataLabel.ts`), le nom d'un combattant `nomDe` (`engine/nom.ts`, #4017),
 * celui d'un porteur en vue `nomEnVue` (`noyau/visionDuGroupe.ts`, #4017)
 * et la fabrique de fixture `i18n/fixtureText.ts`.
 *
 * La CONCATÉNATION blanchit à l'envers : `` `${a} — ${b}` `` de deux `PlayerText` rend un `string` nu.
 * C'est VOULU — recomposer du texte est une FABRIQUE DE FORME, et une fabrique de forme est un
 * minteur nommé (`composeRollLabel`, et les gabarits de V8a₁), pas un site quelconque.
 */

declare const PLAYER_TEXT: unique symbol;

/** Texte destiné à l'ŒIL DU JOUEUR, sorti d'un des minteurs (cf. JSDoc ci-dessus). */
export type PlayerText = string & { readonly [PLAYER_TEXT]: true };

declare const NOM_DE_DONNEE: unique symbol;

/** Le NOM d'une donnée ou d'une personne (champ de nom de `RaisonDuRefus`) : un `PlayerText` sorti d'un minteur de nom,
 *  jamais d'une phrase composée par `t()`. Ses minteurs : `nomDe` et `nomOuAbsence` (`engine/nom.ts`), les nommeurs
 *  `Nommeur` et `NommeurDeLieu`, `nomEnVue` et `nomObserve` (`noyau/visionDuGroupe.ts`), `dataLabel`, les deux `refLabel`,
 *  `libelleOuAbsence`, `ammoFamilyLabel` et `libelleMunitionRequise` (`engine/items/munitions.ts`). #6853 */
export type NomDeDonnee = PlayerText & { readonly [NOM_DE_DONNEE]: true };

declare const NON_AFFICHABLE: unique symbol;

/** Marque d'une chaîne qui n'est PAS du texte joueur (une `CiblePsy`, #3045) : `Params` de `t()` la refuse.
 *  Aucun minteur propre : elle se pose par celui de son porteur (`ciblePsy`, `src/engine/psych/ciblage.ts`). */
export type NonAffichable = { readonly [NON_AFFICHABLE]: true };

/** Une chaîne qui ne porte pas la marque `NonAffichable` : `Params` de `t()`, un libellé de projection. #3045 #4017 */
export type SansMarqueNonAffichable = string & { readonly [K in keyof NonAffichable]?: never };
