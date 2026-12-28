/**
 * Les listes du kit (#5220) : la puce, la ligne de liste, la mention, le séparateur et le filet. Chaînes HTML que dessine
 * `lignes.css`. Une chose de règle (Talent, Compétence, Trait, Sort, objet, État, séquelle, Mutation, maladie, Caractéristique) n'a que deux formes,
 * les mêmes sur tout écran (#7066) : citée, sa `mention` ; possédée, offerte ou achetée, sa `ligneDeListe`.
 */
import { apercuDe, esc, picto, type Apercu, type DessinDIcone } from './kit';
import { releve } from './textes';

/** La puce d'une ligne, de la teinte de son texte : le losange, ou la coche de la ligne choisie, son dessin
 *  (`interface/fait`) passé. */
export const puce = (coche?: DessinDIcone) =>
  (coche ? `<i class="coche" data-primitive="puce">${picto(coche, 15, '', 2)}</i>` : '<i class="losange" data-primitive="puce"></i>');

/** La ligne d'une liste, 28 de haut : sa `marque` devant le nom (une `puce`, un pictogramme, un portrait, un sceau) ; sa
 *  `precision`, sous le nom, la porte à 44 ; `fin` au bout (chiffres, étiquette, plaques) ; `choisie` : bordure de laiton ;
 *  `refus` la pâlit et se dit au survol (`caseObjet`) ; `apercu` : son détail au survol ; `cle` : le rôle du nom au relevé ; `attrs`, ceux du geste
 *  qu'elle joue. */
export interface LigneDeListe { marque?: string; nom: string; precision?: string; fin?: string; choisie?: boolean; refus?: string | null; apercu?: Apercu; cle?: string; attrs?: string }
export const ligneDeListe = ({ marque = '', nom, precision = '', fin = '', choisie = false, refus, apercu, cle = '', attrs = '' }: LigneDeListe) =>
  `<div class="ligne-de-liste${precision ? ' a-precision' : ''}${choisie ? ' choisie' : ''}${refus ? ' refusee' : ''}"${refus ? ` data-bulle="${esc(refus)}"` : ''}${apercuDe(apercu)}${attrs ? ` ${attrs}` : ''} data-primitive="ligneDeListe">${marque}<span class="n"${releve(cle)}>${precision ? `<span>${nom}</span><small class="precision">${precision}</small>` : nom}</span>${fin}</div>`;

/** Le genre d'une chose de règle. */
export type GenreDeChose = 'talent' | 'competence' | 'trait' | 'sort' | 'objet' | 'etat' | 'sequelle' | 'mutation' | 'maladie' | 'caracteristique';
/** Les genres de ce qui frappe son porteur, à la cire. */
const A_LA_CIRE: ReadonlySet<GenreDeChose> = new Set(['etat', 'sequelle', 'mutation', 'maladie']);

/** La mention d'une chose de règle, citée dans une rangée ou sous une rubrique : son `nom` et son `rang` (un niveau, un
 *  nombre, une variation) à sa suite ; en pastille, une Caractéristique en rectangle (son abréviation), un État, une
 *  séquelle, une Mutation et une maladie à la cire ;
 *  `malus` : ce qui dessert (un Défaut, une variation négative), au sang ; `choisie` : son détail est montré, au laiton ;
 *  `refus` la ferme et se dit au survol ; `apercu` : son détail au survol ; `attrs`, ceux du geste qui l'ouvre. */
export interface Mention { genre: GenreDeChose; nom: string; rang?: string | number | null; malus?: boolean; choisie?: boolean; refus?: string | null; apercu?: Apercu; attrs?: string }
export const mention = ({ genre, nom, rang, malus = false, choisie = false, refus, apercu, attrs = '' }: Mention) =>
  `<span class="etiquette ${genre === 'caracteristique' ? 'rectangle' : 'pastille'} mention${choisie ? ' or choisie' : refus ? ' fer refusee' : A_LA_CIRE.has(genre) ? ' cire' : malus ? ' malus' : ''}" data-genre="${genre}"${refus ? ` data-bulle="${esc(refus)}"` : ''}${apercuDe(apercu)}${attrs ? ` ${attrs}` : ''} data-primitive="mention">${nom}${rang == null ? '' : `<em>${rang}</em>`}</span>`;

/** Plie chaque ligne de liste posée sous `racine` dont le nom ne tient pas sur une ligne : libre de se couper, il en
 *  prend deux, et la ligne passe à 44 de haut (`a-deux-lignes`). */
export function plierLesLignes(racine: ParentNode): void {
  for (const l of racine.querySelectorAll<HTMLElement>('.ligne-de-liste:not(.a-precision)')) {
    const n = l.querySelector<HTMLElement>(':scope>.n')!;
    l.classList.add('a-deux-lignes');
    l.classList.toggle('a-deux-lignes', n.offsetHeight > 1.5 * parseFloat(getComputedStyle(n).lineHeight));
  }
}

/** Fait défiler chaque liste posée sous `racine` qui ne défile qu'au besoin (`defile-au-besoin`) et dépasse sa hauteur :
 *  elle devient une liste défilante (`defile`, `data-defile="liste"`), que `montrerLesCochees` amène à sa ligne cochée. */
export function defilerAuBesoin(racine: ParentNode): void {
  for (const liste of racine.querySelectorAll<HTMLElement>('.defile-au-besoin')) {
    if (liste.scrollHeight <= liste.clientHeight) continue;
    liste.classList.add('defile');
    liste.dataset.defile = 'liste';
  }
}

/** Montre de sa fin chaque défilé posé sous `racine` qui se lit depuis son pied (`au-pied`) : le journal à sa dernière
 *  ligne, l'ordre du tour à qui joue ensuite ; en largeur aussi quand il y défile. */
export function defilerAuPied(racine: ParentNode): void {
  for (const d of racine.querySelectorAll<HTMLElement>('.defile.au-pied')) {
    d.scrollTop = d.scrollHeight;
    // Rangé à rebours, son pied est à gauche.
    if (getComputedStyle(d).overflowX !== 'hidden') d.scrollLeft = d.firstElementChild && getComputedStyle(d.firstElementChild).flexDirection === 'row-reverse' ? 0 : d.scrollWidth;
  }
}

/** Amène en vue, dans chaque liste défilante posée sous `racine` (`defile`, `data-defile="liste"`), sa première ligne
 *  cochée (`choisie`) ou l'étape ouverte (`aria-current`) : la liste défile au plus court pour la montrer entière, à
 *  l'échelle où la scène est posée. */
export function montrerLesCochees(racine: ParentNode): void {
  for (const liste of racine.querySelectorAll<HTMLElement>('[data-defile="liste"]')) {
    const cochee = liste.querySelector<HTMLElement>('.ligne-de-liste.choisie, [aria-current="step"]');
    if (!cochee) continue;
    const cadre = liste.getBoundingClientRect();
    const echelle = cadre.height / liste.offsetHeight || 1;
    const ligne = cochee.getBoundingClientRect();
    const haut = (ligne.top - cadre.top) / echelle + liste.scrollTop;
    const bas = haut + ligne.height / echelle;
    if (haut < liste.scrollTop) liste.scrollTop = haut;
    else if (bas > liste.scrollTop + liste.clientHeight) liste.scrollTop = bas - liste.clientHeight;
  }
}

/** Entre deux textes d'une même ligne : le point médian entre deux espaces, où la ligne peut se couper. */
export const separateur = () => '<span class="separateur median" data-primitive="separateur"> · </span>';
/** Le texte `texte` de l'hôte, ses points médians en séparateurs (`separateur`). */
export const auxSeparateurs = (texte: string) => esc(texte).split(' · ').join(separateur());

/** Le filet : `fondu` s'éteint vers les bords, `losange` au milieu, `or` sur un fond sombre. */
export const filet = ({ fondu = false, losange = false, or = false } = {}) =>
  `<div class="filet${fondu ? ' fondu' : ''}${or ? ' or' : ''}" data-primitive="filet">${losange ? puce() : ''}</div>`;
