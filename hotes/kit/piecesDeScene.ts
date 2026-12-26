/**
 * LES PIÈCES D'UN ÉCRAN EN SCÈNE (MyEdO/game#7875) : la page et sa tête, le panneau, l'appel, l'outil, la ligne qui se choisit,
 * les onglets, les modes, la barre de Blessures, le membre en rond ou en pied. Chaînes HTML que dessine `piecesDeScene.css`,
 * aux teintes `--gs-*` du thème ; un texte s'y donne nu, un `corps`, un `pied` ou une `sous` en HTML.
 */
import type { MarcheurEnScene } from '../../src/hote/enScene';
import type { DessinsDeLHote } from './elements';
import { esc, picto } from './kit';

type Rang = MarcheurEnScene['rang'];

/** Ce qu'un joueur presse : son nom, sa touche, les attributs qui le désignent et ceux qui le jouent ; `fermee` : la raison qui le ferme. */
export interface GesteDeScene { nom: string; touche?: string; designe?: string; attrs: string; fermee?: string | null }
/** Un geste à sa touche. */
export type OutilDeScene = GesteDeScene & { touche: string };

const touche = (t?: string): string => (t ? `<kbd class="gs-touche">${esc(t)}</kbd>` : '');
const estFermee = (raison?: string | null): raison is string => typeof raison === 'string';
const presser = ({ touche: t, designe, attrs, fermee }: Omit<GesteDeScene, 'nom'>): string =>
  `${designe ? `${designe} ` : ''}${estFermee(fermee) ? 'aria-disabled="true"' : attrs}${t ? ` data-touche="${esc(t)}"` : ''}`;
const bulle = (raison?: string | null): string => (raison ? ` data-bulle="${esc(raison)}"` : '');
const dessous = (texte?: string | null): string => (texte ? `<small>${esc(texte)}</small>` : '');

/** L'outil : un nom à sa touche. */
export const outilDeScene = (g: GesteDeScene): string => `<button type="button" class="gs-outil" ${presser(g)}${bulle(g.fermee)}>${touche(g.touche)}${esc(g.nom)}</button>`;

/** La barre des outils `outils`. */
export const outilsDeScene = (outils: readonly GesteDeScene[]): string => (outils.length ? `<nav class="gs-outils">${outils.map(outilDeScene).join('')}</nav>` : '');

/** Le grand bouton ; sa `precision` sous son nom, ou la raison qui le ferme. */
export const appelDeScene = ({ precision, ...g }: GesteDeScene & { precision?: string }): string =>
  `<button type="button" class="gs-appel" ${presser(g)}>${touche(g.touche)}<span>${esc(g.nom)}${dessous(g.fermee ?? precision)}</span></button>`;

/** Le panneau sous son liseré : son titre à l'insigne de `rang`, ce qu'il est, son corps qui défile, son pied. */
export const panneauDeScene = ({ titre, rang, sousTitre, corps, pied = '' }: { titre?: string; rang?: Rang; sousTitre?: string | null; corps: string; pied?: string }, d: DessinsDeLHote): string =>
  `<section class="gs-panneau"${titre ? ` aria-label="${esc(titre)}"` : ''}><i class="gs-lisere"></i>${titre ? `<h2>${insigne(rang, d)}${esc(titre)}</h2>` : ''}${sousTitre ? `<p class="gs-sous-titre">${esc(sousTitre)}</p>` : ''}
  <div class="gs-corps">${corps}</div>${pied ? `<footer>${pied}</footer>` : ''}</section>`;

/** La ligne qui se choisit : son nom, ses `marques` à droite, sa précision dessous, ou la raison qui la ferme, en bulle quand
 *  la précision tient sa place ; sans `attrs`, elle se lit seulement. */
export function ligneDeScene({ nom, precision, marques, tenue, attrs, ...g }: Omit<GesteDeScene, 'attrs'> & { attrs?: string; precision?: string | null; marques?: string; tenue?: boolean }): string {
  const dedans = `${touche(g.touche)}<b>${esc(nom)}</b>${marques ? `<span class="gs-marques">${marques}</span>` : ''}${dessous(precision ?? g.fermee)}`;
  const classe = `gs-ligne${tenue ? ' tenu' : ''}`;
  return attrs === undefined ? `<div class="${classe}">${dedans}</div>`
    : `<button type="button" class="${classe}"${tenue === undefined ? '' : ` aria-pressed="${tenue}"`} ${presser({ ...g, attrs })}${bulle(precision && g.fermee)}>${dedans}</button>`;
}

/** Une famille de lignes, repliée sous son nom et le nombre de celles qui s'offrent ; une seule s'ouvre parmi celles du même `groupe`. */
export const familleDeScene = ({ groupe, nom, combien, precision, lignes, ouverte }: { groupe: string; nom: string; combien: number; precision: string | null; lignes: string; ouverte: boolean }): string =>
  `<details class="gs-famille" name="${esc(groupe)}"${ouverte ? ' open' : ''}><summary><span>${esc(nom)}</span><em>${combien}</em></summary>${precision ? `<p>${esc(precision)}</p>` : ''}${lignes}</details>`;

/** Une valeur parmi quelques-unes : son nom, ses attributs, tenue ou non. */
export interface ValeurDeScene { nom: string; attrs: string; tenue: boolean }
const valeurs = (classe: string, toutes: readonly ValeurDeScene[]): string =>
  `<div class="${classe}">${toutes.map((v) => `<button type="button" class="${v.tenue ? 'tenu' : ''}" aria-pressed="${v.tenue}" ${v.attrs}>${esc(v.nom)}</button>`).join('')}</div>`;
/** Les onglets d'une liste. */
export const ongletsDeScene = (onglets: readonly ValeurDeScene[]): string => valeurs('gs-onglets', onglets);
/** Un choix en segments. */
export const modesDeScene = (modes: readonly ValeurDeScene[]): string => valeurs('gs-modes', modes);

/** La barre des Blessures qui restent. */
export function vieDeScene([courant, max]: MarcheurEnScene['vie']): string {
  const part = Math.round((100 * Math.max(0, courant)) / Math.max(1, max));
  return `<span class="gs-vie${courant <= 0 ? ' perdue' : 2 * courant < max ? ' blesse' : ''}"><i style="width:${part}%"></i></span>`;
}

const INSIGNES = { chef: 'objet/couronne', lieutenant: 'interface/etoile' } as const;
/** L'insigne du rang `rang` dans la bande, vide sans rang. */
const insigne = (rang: Rang, d: DessinsDeLHote): string => (rang ? `<i class="gs-insigne ${rang}">${picto(d.icone(INSIGNES[rang]))}</i>` : '');

/** Le portrait rond du combattant `id`, à son insigne. */
export const rondDeScene = (id: string, rang: Rang, d: DessinsDeLHote): string => `<span class="gs-rond">${d.portrait(id, 'grand')}${insigne(rang, d)}</span>`;
/** La figurine en pied du combattant `id`, à son insigne. */
export const piedDeScene = (id: string, rang: Rang, d: DessinsDeLHote): string => `<span class="gs-pied">${d.figurine?.(id) ?? ''}${insigne(rang, d)}</span>`;

/** La page d'un écran en scène, de classe `classe` : son titre et la ligne `sous`, ce qui vient d'y être refusé, ses outils, puis son corps. */
export const pageDeScene = ({ classe, titre, sous = '', outils = [], refus, corps }: { classe: string; titre: string; sous?: string; outils?: readonly GesteDeScene[]; refus: string | null; corps: string }): string =>
  `<div class="gs-chrome gs-ecran ${classe}">
    <header><h1>${esc(titre)}</h1>${sous}${refus ? `<p class="gs-refus" role="alert">${esc(refus)}</p>` : ''}${outilsDeScene(outils)}</header>
    ${corps}
  </div>`;
