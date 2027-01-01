/** Une table Markdown d'un livre : ses rangées, leurs cellules et leurs clés. */
import { cleanTitle, estLigneDeTable, RANGE_KEY } from './bloc.ts';

/** Cellules d'une ligne de table markdown (barres de bord retirées, cellules détourées). */
export const cellulesDe = (l: string): string[] =>
  l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

/** Ligne DÉLIMITEUSE de table GFM : `|` initial, chaque cellule faite d'au moins un tiret, bordé ou
 *  non de `:` (`| --- | :-: |`, `|-|-|`). Une cellule vide la refuse (`|--||`). */
export function estSeparateur(ligne: string): boolean {
  return estLigneDeTable(ligne) && cellulesDe(ligne).every((c) => /^:?-+:?$/.test(c));
}

/** Texte d'une rangée-BANNIÈRE — ≥ 2 cellules dont exactement UNE est non vide —, ou `null`. */
function texteDeBanniere(cells: string[]): string | null {
  const pleines = cells.filter((c) => c !== '');
  return cells.length >= 2 && pleines.length === 1 ? pleines[0] : null;
}

/** Texte TOUT EN MAJUSCULES d'au moins deux lettres (l'habillage markdown ne compte pas). */
function estMajuscule(s: string): boolean {
  const lettres = [...cleanTitle(s)].filter((c) => /\p{L}/u.test(c));
  return lettres.length >= 2 && lettres.every((c) => c === c.toUpperCase() && c !== c.toLowerCase());
}

/** Cette clé de ligne est-elle trop POSITIONNELLE pour adresser (fourchette d100, numéro nu) ?
 *  Prédicat UNIQUE : `cellRefFor` s'en sert pour reléguer ces clés en dernier recours, `parseTable`
 *  pour refuser d'absorber une bannière devant une table SANS en-têtes, et le détecteur de tables
 *  cassées pour reconnaître une continuation de table après saut de page (une telle clé en
 *  `headers[0]` n'est pas un en-tête). */
export const estCleDePlage = (s: string): boolean => RANGE_KEY.test(s);

/** Une table parsée : ses en-têtes, ses rangées de données, et ce que sa PREMIÈRE ligne portait. */
export interface TableParse {
  headers: string[];
  rows: string[][];
  /** TITRE de la table : bannière ABSORBÉE (titre imprimé en bandeau devant les en-têtes) ; `tablesOf` y
   *  porte aussi la légende `**X**` du paragraphe qui précède la table (#1739). */
  titre?: string;
  /** Bannière RECONNUE mais NON absorbée (texte non majuscule, ou table sans donnée après le saut) :
   *  la première ligne reste les en-têtes, exactement comme avant. C'est un résidu à trier au PDF —
   *  `scripts/raw/check-source-tables.mjs` le NOMME (famille `banniere-suspecte`). */
  banniereRefusee?: string;
}

/**
 * Parse un bloc-table markdown. Rend `null` si le bloc n'est pas une table.
 *
 * BANNIÈRE : l'extraction Marker rend le titre imprimé EN BANDEAU d'une table comme une rangée de
 * plus, devant les en-têtes (`| | TABLEAU DE PROGRESSION D'UN PERSONNAGE | | |`). Sans absorption,
 * les en-têtes RÉELS tombent en première rangée de données et la table entière est inadressable.
 * Elle est ABSORBÉE (sautée, gardée en `titre`) SOUS GARDE, précédent `recollable` : texte en
 * MAJUSCULES d'au moins deux lettres, ET au moins une rangée de données restante après le saut.
 * Sans la garde, un folio capté (`| | | 159 | |`), un séparateur d'index (`| A | |`) et l'en-tête
 * RÉEL d'une table à une seule colonne (`| Effet | |`) seraient sautés à tort.
 * Le bandeau porte son PROPRE séparateur (`| | TABLEAU DES MOUVEMENTS | |` puis `|--|--|--|` puis
 * `| Mouvement | … |`, `15 - Deplacement.md:18-20`) : le saut passe donc la bannière ET les
 * séparateurs qui la suivent, sans quoi les en-têtes seraient la ligne de tirets.
 * TROISIÈME volet de la garde : une bannière suivie DIRECTEMENT de données, sans rangée d'en-têtes
 * (`46 - Les regles magiques.md:34-36`, « TABLEAU DES INCANTATIONS IMPARFAITES MINEURES » puis
 * `| 01-05 | Signe de Sorcière… |`) n'est pas absorbable : la sauter promeut une FOURCHETTE en
 * en-tête et fait perdre à la table sa première rangée. `estCleDePlage` le reconnaît.
 * Seuil « ≥ 2 lettres » : le plancher mesuré du corpus est épinglé par le test
 * « tout titre absorbé du corpus a au moins 3 lettres (bandeaux de statbloc CAT, FOX, OWL : ADE3 67) » (`tables-de-section.test.ts`).
 */
export function parseTable(md: string): TableParse | null {
  const lignes = md.split('\n').filter(estLigneDeTable);
  if (lignes.length < 2) return null;
  const corps = (from: number) => ({
    headers: cellulesDe(lignes[from]),
    rows: lignes.slice(from + 1).filter((l) => !estSeparateur(l)).map(cellulesDe),
  });
  const banniere = texteDeBanniere(cellulesDe(lignes[0]));
  if (banniere == null) return corps(0);
  let apresBandeau = 1;
  while (apresBandeau < lignes.length && estSeparateur(lignes[apresBandeau])) apresBandeau++;
  const apres = apresBandeau < lignes.length ? corps(apresBandeau) : null;
  if (apres && estMajuscule(banniere) && apres.rows.length >= 1 && !estCleDePlage(apres.headers[0] ?? '')) {
    return { ...apres, titre: banniere };
  }
  return { ...corps(0), banniereRefusee: banniere };
}
