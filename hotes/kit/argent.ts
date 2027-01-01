/**
 * L'argent à l'écran : chaque somme en nombres, chacun à côté de sa pièce, d'or, d'argent ou de cuivre (`argentEnPieces`), et toute
 * somme écrite dans un texte mise à cette forme (`SOMME`, `enPieces`, que `mettreEnForme` de `./survols` joue sur tout ce que la page
 * montre). Une page écrit donc l'argent en texte (`formatMoney`, `argentEnMots`) ou par `argentEnPieces`. LDB 57 ; MyEdO/game#5215
 */

/** Une somme : ses couronnes, ses pistoles et ses sous, un nombre ou des dés (« 2d10 ») ; `signe` : reçue ou payée. */
export type Argent = Readonly<Partial<Record<Piece, number | string>>> & { readonly signe?: string };
type Piece = 'gold' | 'silver' | 'brass';

const METAUX = [['gold', 'or', 'couronne'], ['silver', 'argent', 'pistole'], ['brass', 'cuivre', 'sou']] as const;

/** Le nom de la pièce suit son nombre, caché sous elle : il se lit à voix haute et se copie. Une somme nulle montre son sou ; une pièce absente garde sa colonne, vide (`bourses.css`). Le signe colle à la première pièce comptée. */
export function argentEnPieces(argent: Argent): string {
  const compte = (cle: Piece) => (argent[cle] && argent[cle] !== '0' ? String(argent[cle]) : ''), premiere = METAUX.find(([cle]) => compte(cle))?.[0] ?? null;
  return `<span class="en-pieces" data-primitive="argentEnPieces">${METAUX.map(([cle, metal, nom]) => {
    const n = compte(cle) || (premiere === null && cle === 'brass' ? '0' : '');
    return `<span class="piece ${metal}">${n && `${cle === (premiere ?? 'brass') ? argent.signe ?? '' : ''}${n}<i> ${nom}${/^[01]$/.test(n) ? '' : 's'}</i>`}</span>`;
  }).join('')}</span>`;
}

/** La pièce de `metal`, seule : ce qui se compte dans un champ à côté d'elle. */
export const pieceDe = (metal: (typeof METAUX)[number][1]): string => `<span class="en-pieces"><span class="piece ${metal}"><i> ${METAUX.find(([, m]) => m === metal)![2]}s</i></span></span>`;

const N = String.raw`(\d{1,3}(?:[\s\u202f]\d{3})+|\d+(?:d\d+)?)`;
const COURONNES = String.raw`${N}\s(?:CO|couronnes?(?:\sd['’]or)?)(?!\p{L})`;
const SOUS = String.raw`${N}\s(?:sc|sous?(?:\sde\scuivre)?)(?!\p{L}|\sl['’]|\s(?:les?|la|une?|son|sa|ses|cette|ce)\s)`;
const PISTOLES = String.raw`${N}\spistoles?(?:\sd['’]argent)?(?!\p{L})`;
/** Une somme dans un texte, telle que l'écrivent `formatMoney`, `argentEnMots`, `spellMoney` et les livres : « 33 CO 15/3 », « 20/– », « 8 sc », « 2d10 pistoles d'argent ». */
export const SOMME = new RegExp(String.raw`(?<![\p{L}\d/])(?:([+−])\s?)?(?:${COURONNES}(?:\s(\d+)\/(\d+|–)(?![\d/])|(?:,?\s${PISTOLES})?(?:,?\s${SOUS})?)|(\d+)\/–|${PISTOLES}(?:,?\s${SOUS})?|${SOUS})`, 'gu');

/** L'argent que dit un mot de `SOMME`. */
export function enPieces([, signe, or, p1, c1, p2, c2, p3, p4, c4, c5]: RegExpMatchArray): Argent {
  return { signe, gold: or, silver: p1 ?? p2 ?? p3 ?? p4, brass: (c1 === '–' ? undefined : c1) ?? c2 ?? c4 ?? c5 };
}
