/**
 * LES PIÈCES D'UN ÉCRAN EN SCÈNE (MyEdO/game#7875) : la page et sa tête, le panneau, l'appel, la carte, l'outil, la ligne qui se choisit,
 * les onglets, les modes, la tuile, les scores, les puces, les choses, les étapes d'un parcours, la bourse, les gains, la barre de Blessures, la mesure et la charge, le membre en rond
 * ou en pied, l'entrée d'un menu, le curseur, la tuile qui se règle, la recherche, la sauvegarde et la demande. Chaînes HTML que dessine
 * `piecesDeScene.css`,
 * aux teintes `--gs-*` du thème ; un texte s'y donne nu, un `corps`, un `pied` ou une `sous` en HTML.
 */
import type { SemaineQuiPasse } from '../../src/hote/bilanDeLaSemaine';
import type { ChargeDuMembre } from '../../src/hote/charge';
import type { BourseDeLaBande, MarcheurEnScene } from '../../src/hote/enScene';
import type { PrisALaReserve } from '../../src/hote/comptoirEnScene';
import type { GainEnScene } from '../../src/hote/gainsEnScene';
import type { MesureDUneChose, Pastille } from '../../src/hote/pastille';
import { argentEnPieces, type Argent } from './argent';
import { ecu } from './ecu';
import type { Bouton } from '../../src/hote/elements';
import { designe, joue, type DessinsDeLHote } from './elements';
import { apercuDe, esc, moinsPlus, picto } from './kit';
import { reglette } from './marques';
import { calque } from './paysage';

/** Le rang tenu, ou `nommable` à qui peut en prendre un. */
export type Rang = MarcheurEnScene['rang'] | 'nommable';

/** Ce qu'un joueur presse : son nom, sa touche, les attributs qui le désignent et ceux qui le jouent ; son `signe` (HTML) ; `fermee` : la raison qui le ferme. */
export interface GesteDeScene { nom: string; touche?: string; signe?: string; designe?: string; attrs: string; fermee?: string | null }
/** Un geste à sa touche ; `icone` : celle qui le montre dans une barre. */
export type OutilDeScene = GesteDeScene & { touche: string; icone?: string };
/** Des gestes rangés sous un seul bouton d'une barre, par rubriques, ce que `tete` en dit (HTML) au-dessus. */
export interface GroupeDeScene { nom: string; icone: string; tete?: string; rubriques: readonly { titre?: string; gestes: readonly OutilDeScene[] }[] }
/** Le geste du bouton `b` de l'hôte. */
export const gesteDuBoutonDeScene = (b: Bouton): GesteDeScene => ({ nom: b.libelle, designe: designe('bouton', b.id), attrs: `${joue(b.jeu)}${apercuDe(b.apercu)}`, fermee: b.refus });

const touche = (t?: string): string => (t ? `<kbd class="gs-touche">${esc(t)}</kbd>` : '');
const estFermee = (raison?: string | null): raison is string => typeof raison === 'string';
const presser = ({ touche: t, designe, attrs, fermee }: Omit<GesteDeScene, 'nom'>): string =>
  `${designe ? `${designe} ` : ''}${estFermee(fermee) ? 'aria-disabled="true"' : attrs}${t ? ` data-touche="${esc(t)}"` : ''}`;
/** Ce qui se lit au survol. */
export const auSurvol = (raison?: string | null): string => (raison ? ` data-bulle="${esc(raison)}"` : '');
const dessous = (texte?: string | null): string => (texte ? `<small>${esc(texte)}</small>` : '');

/** L'outil : un nom à sa touche. */
export const outilDeScene = (g: GesteDeScene): string => `<button type="button" class="gs-outil" ${presser(g)}${auSurvol(g.fermee)}>${touche(g.touche)}${g.signe ?? ''}${esc(g.nom)}</button>`;

/** La barre des outils `outils`. */
export const outilsDeScene = (outils: readonly GesteDeScene[]): string => (outils.length ? `<nav class="gs-outils">${outils.map(outilDeScene).join('')}</nav>` : '');

/** Le grand bouton, son `signe` (HTML) devant lui ; sa `precision` sous son nom, ou la raison qui le ferme ; au bout, le `prix` qu'il paie ou rapporte, en somme ou en texte, ou ce que `prixDeScene` en dessine (`dessine`). */
export const appelDeScene = ({ precision, prix, dessine, signe = '', ...g }: GesteDeScene & { precision?: string; prix?: Argent | string | null; dessine?: string; signe?: string }): string =>
  `<button type="button" class="gs-appel" ${presser(g)}>${signe}${touche(g.touche)}<span>${esc(g.nom)}${dessous(g.fermee ?? precision)}</span>${dessine || prix ? `<strong>${dessine || (typeof prix === 'string' ? esc(prix) : argentEnPieces(prix!))}</strong>` : ''}</button>`;

/** Une carte : ce qu'elle fait se lit au survol (`dit`), sa `precision` sous son nom ; avec `gravure`, elle montre ce que fait son geste. */
export interface CarteDeScene extends GesteDeScene { dit?: string; precision?: string; gravure?: readonly string[]; ou?: string | null; tenue?: boolean }
/** La carte d'un geste de la page : sa touche, son nom, sa `precision` dessous, ou la raison qui le ferme, et où il mène (`ou`) ; `tenue` : celle qui se choisit, et si elle l'est. */
export const carteDeScene = ({ dit, precision, gravure, ou, tenue, ...g }: CarteDeScene, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-carte${gravure ? ' a-gravure' : ''}"${tenue === undefined ? '' : ` aria-pressed="${tenue}"`} ${presser(g)}${auSurvol(dit)}>${gravure ? `<i class="gs-gravure" aria-hidden="true">${calque(d.paysage(gravure))}</i>` : ''}${touche(g.touche)}<span><b style="--lettres:${g.nom.length}">${esc(g.nom)}</b>${dessous(g.fermee ?? precision)}${ou ? `<em class="gs-ou">${esc(ou)}</em>` : ''}</span></button>`;

/** Au-delà, le titre d'un panneau se serre pour tenir sa ligne. */
const LETTRES_D_UN_TITRE = 22;
/** Ce qu'on regarde : son dessin ou son image (HTML), son nom, ce qui le précise, son chiffre. */
export interface Regardee { dessin?: string; image?: string; nom: string; sous?: string; chiffre?: string | null }
/** Ce qu'on regarde, en tête de ce qui s'en lit, son dessin en grand. */
export const regardeeDeScene = ({ dessin, image, nom, sous, chiffre }: Regardee, d: DessinsDeLHote): string =>
  `<header class="gs-regardee" style="--lettres:${nom.length}">${image ?? (dessin ? `<i class="gs-medaillon">${peinture(dessin, d)}</i>` : '')}<h2>${esc(nom)}</h2>${chiffre ? `<em>${esc(chiffre)}</em>` : ''}${sous ? `<p>${esc(sous)}</p>` : ''}</header>`;
/** Le panneau sous son liseré : son titre à l'insigne de `rang`, ce qu'on y fait au survol (`dit`), ce qu'il est, ou la chose qu'on y regarde (`regardee`) ; son corps qui défile, gardé où il était tant que `cle` est la même, son pied. */
export const panneauDeScene = ({ regardee, titre = regardee?.nom, dit, rang, sousTitre, corps, pied = '', cle }: { regardee?: Regardee; titre?: string; dit?: string; rang?: Rang; sousTitre?: string | null; corps: string; pied?: string; cle?: string }, d: DessinsDeLHote): string =>
  `<section class="gs-panneau"${titre ? ` aria-label="${esc(titre)}"` : ''}><i class="gs-lisere"></i>${regardee ? regardeeDeScene(regardee, d) : titre ? `<h2${titre.length > LETTRES_D_UN_TITRE ? ' class="long"' : ''}${auSurvol(dit)}>${insigneDeScene(rang, d)}${esc(titre)}</h2>` : ''}${sousTitre ? `<p class="gs-sous-titre">${esc(sousTitre)}</p>` : ''}
  <div class="gs-corps"${cle === undefined ? '' : ` data-cle="${esc(cle)}"`}>${corps}</div>${pied ? `<footer>${pied}</footer>` : ''}</section>`;

/** La semaine `a` qui se joue : son jour, ce qu'on apprend des autres, et la barre qui court tant qu'elle dure. */
export const attenteDeScene = (a: SemaineQuiPasse, d: DessinsDeLHote): string =>
  panneauDeScene({ titre: a.titre, sousTitre: a.jour, corps: listeDeScene({ lignes: a.nouvelles }, d), pied: '<i class="gs-attente" role="progressbar"></i>' }, d);

/** La ligne qui se choisit : sa `tete` en HTML, son nom, ses `marques` à droite, sa précision dessous ; au survol, la raison qui la ferme, sinon ce
 *  qu'elle fait (`dit`) ; sans `attrs`, elle se lit seulement, son `apercu` au survol (`apercuDe`). */
export function ligneDeScene({ tete = '', nom, precision, dit, marques, tenue, attrs, apercu = '', ...g }: Omit<GesteDeScene, 'attrs'> & { tete?: string; attrs?: string; apercu?: string; precision?: string | null; dit?: string | null; marques?: string; tenue?: boolean }): string {
  const dedans = `${tete}${touche(g.touche)}<b>${esc(nom)}</b>${marques ? `<span class="gs-marques">${marques}</span>` : ''}${dessous(precision)}`;
  const classe = `gs-ligne${tenue ? ' tenu' : ''}`;
  const survol = auSurvol(g.fermee ?? dit);
  return attrs === undefined ? `<div class="${classe}"${g.designe ? ` ${g.designe}` : ''}${apercu}${survol}>${dedans}</div>`
    : `<button type="button" class="${classe}"${tenue === undefined ? '' : ` aria-pressed="${tenue}"`} ${presser({ ...g, attrs })}${survol}>${dedans}</button>`;
}

/** L'icône `id` peinte (`DessinsDeLHote.objet`), au trait quand l'hôte ne la peint pas. */
export const peinture = (id: string, d: DessinsDeLHote): string => d.objet?.(id) ?? picto(d.icone(id), 24);
/** Un prix : ce que la réserve de la bande donne (`reserve`), chaque nombre à côté de son image, et l'argent, tu s'il est nul à côté d'elle. */
export const prixDeScene = ({ prix, reserve = [] }: { prix?: Argent | null; reserve?: readonly PrisALaReserve[] }, d: DessinsDeLHote): string => [
  ...reserve.map(({ icone, nom, n }) => `<span class="gs-en-reserve"${auSurvol(nom)}>${n}<i>${peinture(icone, d)}</i></span>`),
  prix && (!reserve.length || prix.gold || prix.silver || prix.brass) ? argentEnPieces(prix) : '',
].join('');
const visageDuGeste = (icone: string | undefined, nom: string, d: DessinsDeLHote): string => `${icone ? `<i class="gs-medaillon">${peinture(icone, d)}</i>` : ''}<span>${esc(nom)}</span>`;
const gesteDeBarre = ({ icone, ...g }: OutilDeScene, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-icone" ${presser(g)}${auSurvol(g.fermee ?? (g.touche ? `${g.nom} (${g.touche})` : null))}>${visageDuGeste(icone, g.nom, d)}</button>`;
const groupeDeBarre = ({ nom, icone, tete = '', rubriques }: GroupeDeScene, d: DessinsDeLHote): string =>
  `<details class="gs-tiroir" name="gs-barre"><summary class="gs-icone">${visageDuGeste(icone, nom, d)}</summary>${panneauDeScene({
    titre: nom, corps: tete + rubriques.map(({ titre, gestes }) => `${titre ? `<h3>${esc(titre)}</h3>` : ''}${gestes.map((g) => ligneDeScene(g)).join('')}`).join(''),
  }, d)}</details>`;

/** La barre des gestes : chacun à son icône et son nom, sa bulle dit sa touche ou la raison qui le ferme ; un groupe s'ouvre au-dessus d'elle, un seul à la fois. */
export const barreDeScene = (gestes: readonly (OutilDeScene | GroupeDeScene)[], d: DessinsDeLHote): string =>
  (gestes.length ? `<nav class="gs-barre">${gestes.map((g) => ('rubriques' in g ? groupeDeBarre(g, d) : gesteDeBarre(g, d))).join('')}</nav>` : '');

/** Une famille de lignes, repliée sous son nom et le nombre de celles qui s'offrent ; une seule s'ouvre parmi celles du même `groupe`. */
export const familleDeScene = ({ groupe, nom, combien, precision, lignes, ouverte }: { groupe: string; nom: string; combien: number; precision: string | null; lignes: string; ouverte: boolean }): string =>
  `<details class="gs-famille" name="${esc(groupe)}"${ouverte ? ' open' : ''}><summary><span>${esc(nom)}</span><em>${combien}</em></summary>${precision ? `<p>${esc(precision)}</p>` : ''}${lignes}</details>`;

/** Une valeur parmi quelques-unes : son `signe` (HTML), son nom, ce qui y attend le joueur (`marque`), ses attributs, tenue ou non. */
export interface ValeurDeScene { signe?: string; nom: string; marque?: string; attrs: string; tenue: boolean }
const valeurs = (classe: string, toutes: readonly ValeurDeScene[]): string =>
  `<div class="${classe}">${toutes.map((v) => `<button type="button" class="${v.tenue ? 'tenu' : ''}" aria-pressed="${v.tenue}" ${v.attrs}>${v.signe ?? ''}${esc(v.nom)}${v.marque ? ` <em>${esc(v.marque)}</em>` : ''}</button>`).join('')}</div>`;
/** Les onglets d'une liste. */
export const ongletsDeScene = (onglets: readonly ValeurDeScene[]): string => valeurs('gs-onglets', onglets);
/** Les PX qu'un personnage a à dépenser, à côté de son nom ; rien à zéro. */
export const pxDeScene = (px: number): string => (px > 0 ? ` <i class="gs-px">${px} PX</i>` : '');

/** Un choix en segments. */
export const modesDeScene = (modes: readonly ValeurDeScene[]): string => valeurs('gs-modes', modes);

/** Un chiffre et ce qu'il compte, son `apercu` au survol (`apercuDe`) ; avec `attrs`, il se presse. */
export interface ScoreDeScene { valeur: string; nom: string; attrs?: string; apercu?: string; tenue?: boolean; mal?: boolean }
/** Au-delà, un score se serre pour tenir sa colonne. */
const LETTRES_D_UN_SCORE = 4;
const unScore = ({ valeur, nom, attrs, apercu = '', tenue, mal }: ScoreDeScene): string => {
  const classes = [mal ? 'mal' : '', valeur.length > LETTRES_D_UN_SCORE ? 'long' : ''].filter(Boolean).join(' '), classe = classes ? ` class="${classes}"` : '';
  return attrs === undefined ? `<span${classe}${apercu}>${esc(valeur)}<small>${esc(nom)}</small></span>`
  : `<button type="button"${classe} aria-pressed="${!!tenue}" ${attrs}>${esc(valeur)}<small>${esc(nom)}</small></button>`;
};
/** Des chiffres côte à côte, `parRang` à la ligne. */
export const scoresDeScene = (scores: readonly ScoreDeScene[], parRang: number): string =>
  (scores.length ? `<div class="gs-scores" style="--par-rang:${parRang}">${scores.map(unScore).join('')}</div>` : '');

/** La tuile qui se choisit : son nom, sa précision, à droite ses chiffres, ou son `prix` (HTML) et ce qui la distingue ; `pale` : vide ou à venir. */
export const tuileDeScene = ({ signe = '', nom, precision, scores = [], prix, mention, attrs, tenue, pale }: { signe?: string; nom: string; precision?: string | null; scores?: readonly ScoreDeScene[]; prix?: string | null; mention?: string | null; attrs: string; tenue: boolean; pale?: boolean }): string =>
  `<button type="button" class="gs-tuile${pale ? ' pale' : ''}" aria-pressed="${tenue}" ${attrs}>${signe}<span><b>${esc(nom)}</b>${dessous(precision)}</span>${scores.map(unScore).join('')}${prix || mention ? `<span class="gs-prix"><strong>${prix ?? ''}</strong>${dessous(mention)}</span>` : ''}</button>`;

/** Des PX en nombre. */
export const pxEnScene = (px: number): string => `<span class="gs-en-px">${px} <small>PX</small></span>`;
/** Un avancement en cases, `faites` sur `toutes`. */
export const casesDeScene = (faites: number, toutes: number): string => `<span class="gs-cases" role="img" aria-label="${faites} sur ${toutes}">${Array.from({ length: toutes }, (_, k) => `<i${k < faites ? ' class="faite"' : ''}></i>`).join('')}</span>`;
/** Un lieu à son signe (HTML), ce qui s'en dit au survol ; `ferme` : on n'y entre pas encore. */
export const lieuDeScene = ({ signe, nom, dit, ferme }: { signe: string; nom: string; dit?: string | null; ferme?: boolean }): string => `<span class="gs-lieu-signe${ferme ? ' ferme' : ''}"${auSurvol(dit)}>${signe}<span>${esc(nom)}</span></span>`;
/** Ce qui coche une case de carrière, à la case de la barre d'avancement (`casesDeScene`). */
export const uneCaseDeScene = (coche: boolean | undefined): string => (coche ? `<span class="gs-une-case"${auSurvol(MOTS_DE_LA_CASE)}>+1</span>` : '');
const MOTS_DE_LA_CASE = 'Coche une case vers son rang suivant';
/** Une case cochée ou non. */
export const cocheDeScene = (oui: boolean): string => `<span class="gs-coche${oui ? ' oui' : ''}">${oui ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' : ''}</span>`;

/** Une chose dite d'un mot : son `signe` (HTML), son nom, sa valeur, au survol son `apercu` (`apercuDe`) ou ce qui l'explique (`dit`) ; `mal` : elle dessert, `pale` : vide ou à venir. */
export interface PuceDeScene { signe?: string; nom: string; valeur?: string | null; attrs?: string; apercu?: string; dit?: string | null; tenue?: boolean; mal?: boolean; pale?: boolean; touche?: string; fermee?: string | null }
/** Des puces à la file ; celle qui a des `attrs` se presse, sauf `fermee`. */
export const pucesDeScene = (puces: readonly PuceDeScene[]): string => (puces.length ? `<div class="gs-puces">${puces.map(({ signe = '', nom, valeur, attrs, apercu = '', dit, tenue, mal, pale, touche: t, fermee }) => {
  const dedans = `${touche(t)}${signe}${esc(nom)}${valeur ? ` <em>${esc(valeur)}</em>` : ''}`;
  const classe = [mal ? 'mal' : '', pale ? 'pale' : ''].filter(Boolean).join(' ');
  return attrs === undefined ? `<span class="${classe}"${apercu}${auSurvol(dit)}>${dedans}</span>` : `<button type="button" class="${classe}" aria-pressed="${!!tenue}" ${presser({ touche: t, attrs, fermee })}${auSurvol(fermee ?? dit)}>${dedans}</button>`;
}).join('')}</div>` : '');

/** Ce qui se dose : combien de ses `crans` sont `pris`, les attributs qui passent au cran d'avant et au suivant, `null` au bout ; `ferme` : pourquoi le suivant l'est. */
export interface DoseDeScene { pris: number; crans: number; moins: string | null; plus: string | null; ferme?: string | null }
/** Une chose des règles ou du bagage, partout la même : son `dessin`, ou son `image` (HTML), son nom, sa valeur contre lui, le `mot` qui la précise, sa touche ; avec `attrs`, elle se presse ;
 *  `tenue` : elle est prise, `vu` : c'est elle qu'on lit, `bon` : sa valeur sert, `mal` : elle dessert, `pale` : sa place est libre ; `dose` : elle se règle d'un cran à l'autre ;
 *  `prix` (HTML) : ce qu'elle coûte, `cher` : l'argent manque, `coche` : elle coche une case de carrière, `sous` (HTML) : le lieu qui la vend, ou qui la veut. */
export interface ChoseDeScene {
  dessin?: string; image?: string; nom: string; mot?: string; valeur?: string | null; attrs?: string; designe?: string; apercu?: string; dit?: string | null;
  tenue?: boolean; vu?: boolean; bon?: boolean; mal?: boolean; pale?: boolean; touche?: string; fermee?: string | null; dose?: DoseDeScene;
  prix?: string; sous?: string; cher?: boolean; coche?: boolean; long?: boolean;
}
/** Une entrée que son livre nomme avec sa spécialité : « Langue (Bretonnien) ». */
const nomEtSpecialite = (nom: string): readonly string[] => nom.match(/^(.+?) \((.+)\)$/)?.slice(1) ?? [nom];
function uneChose({ dessin, image, nom, mot, valeur, attrs, designe: id = '', apercu = '', dit, tenue, vu, bon, mal, pale, touche: t, fermee, dose, prix, sous, cher, coche, long }: ChoseDeScene, choisir: boolean, d: DessinsDeLHote): string {
  const [tete, specialite] = nomEtSpecialite(nom), precision = [specialite, mot].filter(Boolean).join(' · ');
  const chiffres = dose && `<b class="chiffres"${auSurvol(dose.ferme)}>${esc(valeur ?? '')}</b>`;
  const face = `${image ?? `<i${choisir ? ' class="gs-medaillon"' : ''}>${dessin ? peinture(dessin, d) : dose ? chiffres : ''}</i>`}${touche(t)}<b style="--lettres:${tete.length}">${esc(tete)}</b>${valeur && !dose ? `<em>${esc(valeur)}</em>` : ''}${precision ? `<small style="--lettres:${precision.length}">${esc(precision)}</small>` : ''}${prix ? `<em>${prix}</em>` : ''}${uneCaseDeScene(coche)}${sous ? `<span>${sous}</span>` : ''}`;
  const classe = Object.entries({ vu, bon, mal, pale, cher, long }).filter(([, oui]) => oui).map(([c]) => c).join(' '), deDose = dose ? '' : `${id} `;
  const chose = attrs === undefined ? `<span class="gs-chose ${classe}" ${deDose}${apercu}${auSurvol(dit)}>${face}</span>`
    : `<button type="button" class="gs-chose ${classe}" aria-pressed="${!!tenue}" ${presser({ touche: t, attrs, fermee })} ${deDose}${apercu}${auSurvol(fermee ?? dit)}>${face}</button>`;
  return !dose ? chose : `<div class="gs-dose${dose.pris > 0 ? ' pris' : ''}" ${id} style="--pris:${dose.pris};--crans:${dose.crans}">${chose}${moinsPlus(dessin ? chiffres! : '', {
    dessins: { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') }, taille: 'petit', attrsMoins: dose.moins ?? '', attrsPlus: dose.plus ?? '', moins: dose.moins !== null, plus: dose.plus !== null,
  })}</div>`;
}
/** Des choses côte à côte : pour se lire, leur dessin nu et leur texte à côté ; pour se `choisir`, leur dessin dans son cerclage et leur texte dessous ; `ou` : l'une ou l'autre ; `chemin` : l'une après l'autre ; `parRang` : en rangs, autant à chacun ; `serrees` : des faits courts, en colonnes étroites. */
export const chosesDeScene = (choses: readonly ChoseDeScene[], d: DessinsDeLHote, { choisir = false, ou, chemin, parRang, serrees }: { choisir?: boolean; ou?: boolean; chemin?: boolean; parRang?: number; serrees?: boolean } = {}): string =>
  (choses.length ? `<div class="gs-choses${choisir ? ' a-choisir' : ''}${ou ? ' ou' : ''}${chemin ? ' en-chemin' : ''}${parRang ? ' en-rang' : ''}${serrees ? ' serrees' : ''}"${parRang ? ` style="--par-rang:${parRang}"` : ''}>${choses.map((c) => uneChose(c, choisir, d)).join('')}</div>` : '');
/** Au-delà, la valeur d'une chose lue, son nom ou sa spécialité prend toute sa rangée ; des faits serrés, plus tôt. */
const LETTRES_D_UNE_CHOSE = { valeur: 16, nom: 24, specialite: 24 }, LETTRES_D_UN_FAIT = { valeur: 12, nom: 14, specialite: 10 };
/** Des choses qui se lisent, chacune à sa valeur entière ; serrées quand ce sont des faits, dont aucun n'ouvre de fiche ; `menent` : celles qui ont leurs `attrs` mènent où elles disent. */
export function chosesLuesDeScene(choses: readonly ChoseDeScene[], d: DessinsDeLHote, { menent = false }: { menent?: boolean } = {}): string {
  const serrees = choses.some((c) => !!c.valeur && !c.apercu && c.attrs === undefined), borne = serrees ? LETTRES_D_UN_FAIT : LETTRES_D_UNE_CHOSE;
  return chosesDeScene(choses.map((c) => {
    const [tete, specialite = ''] = nomEtSpecialite(c.nom);
    return { ...c, attrs: menent ? c.attrs : undefined, long: (c.valeur ?? '').length > borne.valeur || tete.length > borne.nom || specialite.length > borne.specialite };
  }), d, { serrees });
}
/** Ce qu'une chose dit d'elle une fois choisie, chaque mesure à son dessin. */
export const mesuresDUneChose = (mesures: readonly MesureDUneChose[], d: DessinsDeLHote): string =>
  chosesLuesDeScene(mesures.map(({ icone, apercu, ...m }) => ({ ...m, dessin: icone, apercu: apercuDe(apercu) })), d);

/** Les étapes d'un parcours : une étape par médaillon, à sa place fixe ; `image` : ce qu'elle a retenu (HTML), sinon son `dessin` ; `faite`, `tenue` : celle où l'on est ; `dit`, au survol ; `attrs` y mène. */
export const etapesDeScene = (etapes: readonly { nom: string; dessin: string; image?: string; dit?: string; attrs?: string; faite: boolean; tenue: boolean }[], d: DessinsDeLHote): string => `<nav class="gs-etapes" data-rang="Étape ${etapes.findIndex((e) => e.tenue) + 1} sur ${etapes.length}" style="--etapes:${etapes.length};--faites:${etapes.findIndex((e) => e.tenue)}">${etapes.map(({ nom, dessin, image, dit, attrs, faite, tenue }) => {
  const dedans = `${image ?? `<i class="gs-medaillon">${peinture(dessin, d)}</i>`}<b>${esc(nom)}</b>`;
  return attrs === undefined ? `<span>${dedans}</span>` : `<button type="button"${faite ? ' class="faite"' : ''} aria-pressed="${tenue}" ${attrs}${auSurvol(dit)}>${dedans}</button>`;
}).join('')}</nav>`;

/** Ce qui ne dit que oui ou non : son nom, ce que le oui donnerait, et le loquet qui va de l'un à l'autre. */
export const basculeDeScene = ({ nom, valeur, allumee, attrs, touche: t, fermee, seule }: GesteDeScene & { valeur?: string | null; allumee: boolean; seule?: boolean }): string =>
  `<button type="button" role="switch" class="gs-bascule${seule ? ' seule' : ''}"${seule ? ` aria-label="${esc(nom)}"` : ''} aria-checked="${allumee}" ${presser({ touche: t, attrs, fermee })}${auSurvol(fermee)}>${seule ? '' : `<span>${esc(nom)}</span>`}${valeur ? `<em>${esc(valeur)}</em>` : ''}<i></i></button>`;

type Localisation = NonNullable<Bouton['localisation']>;
/** Où chaque Localisation se lit : son point sur une figure debout, en centièmes de son cadre, la zone qui la prend, le côté et la rangée de son nom. */
const SUR_LE_CORPS: Readonly<Record<Localisation, { x: number; y: number; zone: readonly [x: number, y: number, l: number, h: number]; aGauche: boolean; rang: number }>> = {
  tete: { x: 50, y: 20, zone: [34, 3, 32, 30], aGauche: true, rang: 1 }, corps: { x: 50, y: 47, zone: [37, 34, 26, 27], aGauche: false, rang: 1 },
  brasD: { x: 30, y: 52, zone: [14, 34, 22, 34], aGauche: true, rang: 2 }, brasG: { x: 70, y: 52, zone: [64, 34, 22, 34], aGauche: false, rang: 2 },
  jambeD: { x: 41, y: 80, zone: [25, 68, 24, 30], aGauche: true, rang: 3 }, jambeG: { x: 59, y: 80, zone: [51, 68, 24, 30], aGauche: false, rang: 3 },
};
/** La hauteur, en centièmes, où se lit le nom d'une rangée. */
const HAUTEUR_DU_RANG = (rang: number): number => (rang * 2 - 1) * 100 / 6;
/** Une Localisation que l'on vise : son nom, ce qu'on y risque. */
export interface LieuDuCorps { localisation: Localisation; nom: string; valeur?: string | null; tenue: boolean; attrs: string }
/** Le corps `figure` (HTML) où l'on vise, sous le `nom` de ce qu'on y choisit : chaque Localisation, son nom relié à sa place, se prend à l'un ou à l'autre ; en tête, celle que
 *  l'on tient et ce qu'on y risque, ou une seule fois ce qu'on risque à toutes, puis `ailleurs` (HTML) : ce qui ne vise rien. */
const MOT_DE_LA_VISEE = 'Viser';
export const corpsDeScene = ({ nom, figure, lieux, ailleurs = '' }: { nom: string; figure: string; lieux: readonly LieuDuCorps[]; ailleurs?: string }): string => {
  const places = lieux.map((l) => ({ ...l, ...SUR_LE_CORPS[l.localisation] })), tenu = lieux.find((l) => l.tenue), egales = new Set(lieux.map((l) => l.valeur)).size === 1;
  const enTete = tenu ?? (egales && lieux[0].valeur ? { nom: MOT_DE_LA_VISEE, valeur: lieux[0].valeur } : undefined);
  return `<header class="gs-en-tete-de-choix"><h3>${esc(nom)}</h3>${enTete ? `<b${tenu ? ' class="tenu"' : ''}>${esc(enTete.nom)}${enTete.valeur ? ` <em>${esc(enTete.valeur)}</em>` : ''}</b>` : ''}${ailleurs}</header><div class="gs-corps-vise"><div class="gs-vise">${figure}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${places.map((l) => `<path class="${l.tenue ? 'tenu' : ''}" d="M${l.aGauche ? 0 : 100},${HAUTEUR_DU_RANG(l.rang).toFixed(1)}L${l.x},${l.y}"/>`).join('')}</svg>${
    places.map((l) => `<span aria-hidden="true" class="${l.tenue ? 'tenu' : ''}" style="left:${l.zone[0]}%;top:${l.zone[1]}%;width:${l.zone[2]}%;height:${l.zone[3]}%" ${l.attrs}><i style="left:${((l.x - l.zone[0]) / l.zone[2] * 100).toFixed(0)}%;top:${((l.y - l.zone[1]) / l.zone[3] * 100).toFixed(0)}%"></i></span>`).join('')}</div>${
    places.map((l) => `<button type="button" class="${l.aGauche ? 'a-gauche' : 'a-droite'}" style="grid-row:${l.rang}" aria-pressed="${l.tenue}" ${l.attrs}>${esc(l.nom)}${l.valeur && !egales ? ` <em>${esc(l.valeur)}</em>` : ''}</button>`).join('')}</div>`;
};

/** Des faits, un par rangée. */
export const faitsDeScene = (faits: readonly { libelle: string; valeur: string }[]): string =>
  (faits.length ? `<dl class="gs-faits">${faits.map((f) => `<div><dt>${esc(f.libelle)}</dt><dd>${esc(f.valeur)}</dd></div>`).join('')}</dl>` : '');

/** L'icône d'une pastille, ou l'écu qui en tient lieu. */
export const signeDeScene = (icone: Pastille['icone'], d: DessinsDeLHote): string => (icone === undefined ? '' : typeof icone === 'string' ? peinture(icone, d) : ecu(icone, d));
/** Des choses dites une par ligne, sous leur `titre` : à chacune son signe ou le visage de qui l'offre, son nom, dessous sa mesure ; ce qu'elle fait, au survol. */
export const listeDeScene = ({ titre, lignes }: { titre?: string; lignes: readonly Pastille[] }, d: DessinsDeLHote): string => (lignes.length ? `${titre ? `<h3>${esc(titre)}</h3>` : ''}<ul class="gs-lignes">${lignes.map((l) =>
  `<li class="${[l.precieux ? 'precieux' : '', l.mal ? 'mal' : '', l.pale ? 'pale' : ''].filter(Boolean).join(' ')}"${apercuDe(l.apercu)}${auSurvol(l.dit)}><i>${l.visage === undefined ? signeDeScene(l.icone, d) : d.portrait(l.visage, 'petit')}</i><span>${esc(l.nom)}</span>${l.valeur ? `<em>${esc(l.valeur)}</em>` : ''}</li>`).join('')}</ul>` : '');

/** L'entrée d'un menu : son `signe` (HTML), son nom en grand, dessous sa `precision` ou la raison qui la ferme, sa touche à droite. */
export const entreeDeScene = ({ nom, precision, signe = '', ...g }: GesteDeScene & { precision?: string | null; signe?: string }): string =>
  `<button type="button" class="gs-entree" ${presser(g)}>${signe}<span><b>${esc(nom)}</b>${dessous(g.fermee ?? precision)}</span>${touche(g.touche)}</button>`;

/** Un nombre qui se tire entre ses bornes, dit `texte` ; `attrs` le jouent. */
export interface CurseurDeScene { nom: string; valeur: number; min: number; max: number; pas: number; texte: string; attrs: string; ferme: boolean }
export const curseurDeScene = ({ nom, valeur, min, max, pas, texte, attrs, ferme }: CurseurDeScene): string =>
  `<span class="gs-curseur" ${attrs}>${reglette((valeur - min) / (max - min), null, { prise: `min="${min}" max="${max}" step="${pas}" value="${valeur}" aria-label="${esc(nom)}" aria-valuetext="${esc(texte)}"${ferme ? ' disabled' : ''}` })}<output>${esc(texte)}</output></span>`;

/** La tuile qui se règle : son nom, ce qu'il en dit, à la place que tiendraient aussi les `autres` précisions qu'il peut prendre, son
 *  `reglage` en HTML ; avec `attrs`, elle se choisit. */
export const reglageDeScene = ({ nom, precision, autres = [], reglage, attrs, tenue }: { nom: string; precision?: string | null; autres?: readonly string[]; reglage: string; attrs?: string; tenue?: boolean }): string =>
  `<div class="gs-reglage${tenue ? ' tenu' : ''}">${attrs === undefined ? `<b>${esc(nom)}</b>` : `<button type="button" aria-pressed="${!!tenue}" ${attrs}>${esc(nom)}</button>`}${reglage}${autres.length ? `<div class="gs-precisions">${dessous(precision)}${autres.map((x) => `<small aria-hidden="true">${esc(x)}</small>`).join('')}</div>` : dessous(precision)}</div>`;

/** Le champ où chercher, sous son nom et sa touche. */
export const rechercheDeScene = ({ nom, valeur, attrs, touche: t }: { nom: string; valeur: string; attrs: string; touche?: string }): string =>
  `<label class="gs-recherche"${t ? ` data-touche="${esc(t)}"` : ''}>${touche(t)}<input type="search" placeholder="${esc(nom)}" aria-label="${esc(nom)}" value="${esc(valeur)}" ${attrs}></label>`;

/** Une sauvegarde : l'image de son lieu, son nom, ce qui s'en dit. */
export const sauvegardeDeScene = ({ nom, faits, image, attrs, tenue }: { nom: string; faits: readonly string[]; image: string | null; attrs: string; tenue: boolean }): string =>
  `<button type="button" class="gs-sauvegarde" aria-pressed="${tenue}" ${attrs}><span class="gs-vue">${image ? `<img src="${esc(image)}" alt="">` : ''}</span><span><b>${esc(nom)}</b>${faits.map(dessous).join('')}</span></button>`;

/** Ce qui se demande avant de perdre quelque chose. */
export const demandeDeScene = ({ question, oui, non }: { question: string; oui: GesteDeScene; non: GesteDeScene }): string =>
  `<div class="gs-demande" role="alertdialog" aria-label="${esc(question)}"><p>${esc(question)}</p>${outilsDeScene([non])}${appelDeScene(oui)}</div>`;

/** Des comptes, une ligne par montant : son nom, son signe, et son ton. */
export const comptesDeScene = (lignes: readonly { nom: string; montant: Argent; signe?: string; ton?: 'depense' | 'recette' | 'reste' }[]): string => (lignes.length
  ? `<table class="gs-comptes">${lignes.map(({ nom, montant, signe, ton }) => `<tr${ton ? ` class="${ton}"` : ''}><th scope="row">${esc(nom)}</th><td>${argentEnPieces({ ...montant, signe })}</td></tr>`).join('')}</table>` : '');
/** L'argent `argent` en grand à côté de sa pièce, en rouge quand il ne suffit pas (`manque`), et ce qu'on en dit au survol (`dit`) ; sa `fin` de semaine au survol, ses couronnes seules et la bourse en rouge si elle ne la tient pas ; à sa suite, ce que tient la réserve de la bande (`reserve`). */
export const bourseDeScene = ({ argent, dit, manque, fin, reserve = [] }: Partial<BourseDeLaBande> & { argent: Argent; reserve?: readonly PrisALaReserve[]; dit?: string | null; manque?: boolean }, d: DessinsDeLHote): string =>
  `<div class="gs-bourse${manque || fin?.manque ? ' manque' : ''}"${apercuDe(fin?.comptes)}${auSurvol(dit)}><i>${peinture('ressource/bourse', d)}</i><b>${argentEnPieces(fin && argent.gold ? { gold: argent.gold } : argent)}</b>${reserve.map(({ icone, nom, n }) => `<i${auSurvol(nom)}>${peinture(icone, d)}</i><b>${n}</b>`).join('')}</div>`;

/** Ce qui vient d'être gagné : une grande image par chose, combien, et son nom. */
export const gainsDeScene = (gains: readonly GainEnScene[], d: DessinsDeLHote): string => (gains.length ? `<ul class="gs-gains">${gains.map((g) =>
  `<li${g.precieux ? ' class="precieux"' : ''}><i>${peinture(g.icone, d)}</i><b>${g.argent ? argentEnPieces(g.argent) : `× ${g.nombre}`}</b><span>${esc(g.nom)}</span></li>`).join('')}</ul>` : '');

/** Un chiffre à droite d'un membre, l'écart à ce qu'il a déjà devant : il monte, il descend, ou (« = ») rien ne change. */
export const chiffreDeScene = ({ valeur, nom, ecart = null, ton = null }: { valeur: string; nom: string; ecart?: string | null; ton?: 'mieux' | 'mal' | null }): string =>
  `<span class="gs-chiffre">${ecart === null ? '' : `<em${ton ? ` class="${ton}"` : ''}>${ton ? esc(ecart) : '='}</em> `}${esc(valeur)}<small>${esc(nom)}</small></span>`;

/** Un membre sur sa ligne : sa tête, son nom et combien d'autres, ce qui se dit de lui (`dits`, puis `mal`), sa `mesure` et, à droite, sa `fin` (HTML) ; avec
 *  `attrs`, il se presse. */
export function membreDeScene({ id, rang, nom, combien = 1, dits = [], mal, mesure = '', fin = '', attrs, tenu, fermee }: {
  id: string; rang?: Rang; nom: string; combien?: number; dits?: readonly string[]; mal?: string | null; mesure?: string; fin?: string; attrs?: string; tenu?: boolean; fermee?: boolean;
}, d: DessinsDeLHote): string {
  const dedans = `${rondDeScene(id, rang, d)}<span class="gs-elu"><b>${esc(nom)}${combien > 1 ? ` <em>× ${combien}</em>` : ''}</b>${dits.map(dessous).join('')}${mesure}${mal ? `<small class="mal">${esc(mal)}</small>` : ''}</span>${fin}`;
  const classe = `gs-essai${tenu ? ' tenu' : ''}`;
  return attrs === undefined ? `<div class="${classe}">${dedans}</div>` : `<button type="button" class="${classe}" aria-pressed="${!!tenu}" ${fermee ? 'aria-disabled="true"' : attrs}>${dedans}</button>`;
}

/** La barre des Blessures qui restent. */
export function vieDeScene([courant, max]: Readonly<MarcheurEnScene['vie']>): string {
  const part = Math.round((100 * Math.max(0, courant)) / Math.max(1, max));
  return `<span class="gs-vie${courant <= 0 ? ' perdue' : 2 * courant < max ? ' blesse' : ''}"><i style="width:${part}%"></i></span>`;
}

/** Une mesure : son `nom`, sa `valeur` et sa barre ; avec `attrs`, son nom se presse ; `passee` : au-delà de sa limite, à la couleur de ce qui dessert, `cout` dessous. */
export const mesureDeScene = ({ nom, valeur, barre, attrs, passee, cout, bulle: dit }: { nom: string; valeur: string; barre: string; attrs?: string; passee?: boolean; cout?: string | null; bulle?: string }): string =>
  `<span class="gs-mesure${passee ? ' passee' : ''}"${auSurvol(dit)}>${attrs === undefined ? `<b>${esc(nom)}</b>` : `<button type="button" ${attrs}>${esc(nom)}</button>`}<em>${esc(valeur)}</em>${barre}${dessous(cout)}</span>`;
/** La barre de `courant` sur `max`. */
export const jaugeDeScene = (courant: number, max: number): string => `<span class="gs-jauge"><i style="width:${Math.min(100, Math.round((100 * Math.max(0, courant)) / Math.max(1, max)))}%"></i></span>`;
/** Les Blessures qui restent à quelqu'un, ou à plusieurs ensemble, sur ce qu'il peut en avoir ; avec `attrs`, leur nom se presse. */
export const blessuresDeScene = (vie: Readonly<MarcheurEnScene['vie']>, attrs?: string): string =>
  mesureDeScene({ nom: 'Blessures', valeur: `${Math.max(0, vie[0])} / ${vie[1]}`, barre: vieDeScene(vie), attrs });
/** L'Encombrement d'un membre sur sa limite, ce que sa charge lui coûte dessous quand elle la dépasse, en bulle sinon. */
export const chargeDeScene = ({ porte, limite, cout, bulle: dit }: Omit<ChargeDuMembre, 'immobile'>): string =>
  mesureDeScene({ nom: 'Encombrement', valeur: `${porte} / ${limite}`, barre: jaugeDeScene(porte, limite), passee: porte > limite, cout, bulle: dit });

const INSIGNES = { chef: 'objet/couronne', lieutenant: 'interface/etoile', nommable: 'interface/etoile' } as const;
/** L'insigne du rang `rang` dans la bande, vide sans rang. */
export const insigneDeScene = (rang: Rang, d: DessinsDeLHote): string => (rang ? `<i class="gs-insigne ${rang}">${picto(d.icone(INSIGNES[rang]))}</i>` : '');

/** Les places de lieutenant `tenues` sur `max`, à leur insigne. */
export const placesDeLieutenantDeScene = ({ tenues, max }: { tenues: number; max: number }, d: DessinsDeLHote): string =>
  `<span class="gs-commandement" data-bulle="Vos lieutenants">${insigneDeScene('lieutenant', d)}<b>${tenues}/${max}</b></span>`;

const desChevrons = (n: number, classe: string, bulle: string | null): string =>
  `<i class="gs-chevrons${classe}" data-rang="${n}"${auSurvol(bulle)}><svg viewBox="0 0 20 ${8 + 6 * n}" aria-hidden="true">${Array.from({ length: n }, (_, k) => `<path d="M1 ${8 + 6 * k} 10 ${1 + 6 * k} 19 ${8 + 6 * k}v5l-9-7-9 7z"/>`).join('')}</svg></i>`;
/** Les chevrons du rang `n`, à côté de son nom ; `a` : à venir, ou à prendre. */
export const chevronsDuRangDeScene = (n: number, a?: 'venir' | 'prendre'): string => desChevrons(n, ` seuls${a ? ` a-${a}` : ''}`, null);
/** Les chevrons du combattant `id`, autant que son rang de carrière, à la teinte de ce rang, allumés quand il est prêt à passer au suivant ; rien de qui n'en a pas. */
export function chevronsDeScene(id: string, d: DessinsDeLHote): string {
  const n = d.chevrons?.(id);
  if (!n) return '';
  return d.pret?.(id) ? desChevrons(n, ' a-prendre', 'Prêt à passer de rang') : desChevrons(n, '', `Rang ${n} de sa carrière`);
}

/** Le portrait rond du combattant `id`, à son insigne et ses chevrons. */
export const rondDeScene = (id: string, rang: Rang, d: DessinsDeLHote): string => `<span class="gs-rond">${d.portrait(id, 'grand')}${insigneDeScene(rang, d)}${chevronsDeScene(id, d)}</span>`;
/** Les visages des combattants `ids`, l'un sur l'autre. */
export const visagesDeScene = (ids: readonly string[], d: DessinsDeLHote): string => `<span class="gs-visages">${ids.map((id) => `<span class="gs-rond">${d.portrait(id, 'grand')}</span>`).join('')}</span>`;
/** La figurine en pied du combattant `id`, à son insigne et ses chevrons. */
export const piedDeScene = (id: string, rang: Rang, d: DessinsDeLHote): string => `<span class="gs-pied">${d.figurine?.(id) ?? ''}${insigneDeScene(rang, d)}${chevronsDeScene(id, d)}</span>`;

/** La gravure des `couches` en plein écran, derrière ce que la page en dit. */
export const gravureDeScene = (couches: string | readonly string[], d: DessinsDeLHote): string => `<div class="gs-gravure" aria-hidden="true">${calque(d.paysage(typeof couches === 'string' ? [couches] : couches))}</div>`;
/** Le fond d'une page qu'aucune partie ne porte : le Reik au couchant. */
export const fondDeLEmpire = (d: DessinsDeLHote): string => gravureDeScene('accueil-couchant', d);

/** Les combattants `ids` debout côte à côte, le premier devant, tournés vers la droite ou `versLaGauche` : `parRang` au plus par rang, `RANGS` rangs. */
const RANGS = 2;
export function troupeDeScene(ids: readonly string[], d: DessinsDeLHote, { versLaGauche = false, parRang = 6 } = {}): string {
  const montres = ids.slice(0, parRang * RANGS), par = montres.length > parRang ? Math.ceil(montres.length / RANGS) : montres.length;
  const rangs = Array.from({ length: Math.ceil(montres.length / Math.max(1, par)) }, (_, k) => montres.slice(k * par, (k + 1) * par));
  return `<div class="gs-troupe-en-pied${versLaGauche ? ' vers-la-gauche' : ''}" style="--n:${par}" aria-hidden="true">${rangs.reverse().map((rang) => `<div>${rang.map((id) => `<span>${d.figurine?.(id, versLaGauche) ?? ''}</span>`).join('')}</div>`).join('')}</div>`;
}

/** Le titre d'une page qui se récrit : sa valeur, ce qu'il nomme, et les attributs qui le jouent. */
export interface TitreDeScene { valeur: string; nomme: string; attrs: string }

/** La page d'un écran en scène, de classe `classe` : son titre, qui se récrit au besoin, son `insigne` devant lui, et la ligne `sous`, ce qui vient d'y être refusé ou fait (`dit`), ses outils, puis son corps. */
export const pageDeScene = ({ classe, titre, insigne = '', sous = '', outils = [], refus, dit, corps }: { classe: string; titre: string | TitreDeScene; insigne?: string; sous?: string; outils?: readonly GesteDeScene[]; refus: string | null; dit?: string | null; corps: string }): string =>
  `<div class="gs-chrome gs-ecran ${classe}">
    <header><h1>${insigne}${typeof titre === 'string' ? esc(titre) : `<input class="gs-titre" value="${esc(titre.valeur)}" aria-label="${esc(titre.nomme)}" ${titre.attrs}>`}</h1>${sous}${refus ? `<p class="gs-refus" role="alert">${esc(refus)}</p>` : dit ? `<p class="gs-dit" role="status">${esc(dit)}</p>` : ''}${outilsDeScene(outils)}</header>
    ${corps}
  </div>`;
