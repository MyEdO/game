/**
 * L'ÉCRAN DE COMBAT DE L'HÔTE 2D (#5200, #5220), le seul (#6036), depuis les relevés de l'hôte (`IssueDuCombat`,
 * `src/hote/combat.ts`) : chaque pas posé sur le plateau des pions (`poserLePas`), chaque pion à sa case avec son
 * apparence projetée, gisant s'il est tombé hors de combat (`horsDAction`), estompé s'il est sorti de la rencontre, le
 * plateau redessiné quand le terrain du pas change d'objet (`Pas.terrain`) ; et l'écran qui le joue au kit commun
 * (`ouvrirLeCombat`) : ce que chaque pas donne à voir (`Pas.effets`), peint
 * par les effets du kit (`hotes/kit/effets.ts`), la traînée d'un déplacement le long de son chemin pendant que le pion le
 * parcourt, le son de chaque effet et de chaque phase et celui de chaque marque en boucle tant qu'elle dure, joués par le
 * lecteur du kit (`hotes/kit/sons.ts`, #5792), la coupure du son et ses réglages (`./son`, #6000), le plateau ouvert sur
 * l'emprise de ses pions, que le joueur rapproche, éloigne et glisse (`reconnaitreLesGestes`, #6549), le chrome du combat du
 * kit (`chromeDuCombat` : le round, l'ordre du tour, le journal) dans sa scène fixe, la vitesse, les annonces et l'issue. Sa file de pas a deux sources (`CombatDuProjet`) : figée, l'`IssueDuCombat`
 * d'un combat déjà joué, close par le récit de son issue (`recitDeLIssue`) ; vivante, la rencontre ouverte d'une partie,
 * ses pas relevés à mesure que chaque résultat tombe (`releveDuCombat`, écoute de `jouerLeJeu`), un pas d'avance sur l'écran (`menerLaPartie`), la queue qu'un résultat fusionne dans le pas déjà posé
 * jouée à sa suite, la main du joueur posée quand la file est rattrapée (`poserLaMain`), la cadence au menu, la main
 * rendue au projet avec l'issue du combat à la sortie de l'écran de fin du noyau (`temoinDeLaRencontre`), ou sans elle
 * quand le joueur quitte le combat (`SourceVivante.quitter`). Le projet lui donne ses mots, le
 * stockage de ses préférences et sa fin. Aucune règle n'y entre.
 */
import { offreDePasser, recitDeLIssue, releveDuCombat, type Coup, type FaitDuCombat, type IssueDuCombat, type Pas } from '../../src/hote/combat';
import { bouton, choix, type Appel, type Bouton, type Choix, type Entite, type Jeu, type PanneauDeLHote } from '../../src/hote/elements';
import { jouerLAppel } from '../../src/hote/geste';
import { jouerLeJeu, resultatParReprise, type CoupJoue, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { temoinDeLaRencontre, type RencontreClose } from '../../src/hote/rencontre';
import type { Stockage } from '../../src/lib/stockage';
import { brancherLesElements, dessinerLesElements, joue, type DessinsDeLHote } from '../kit/elements';
import { ajusterLaScene, place, type Rect } from '../kit/ecran';
import { monterLeGabarit } from '../kit/gabarits';
import { teteDeScene, tourDeScene } from '../kit/combatDeScene';
import { chromeDuCombat, tourDeCombat } from '../kit/tour';
import { defilerAuPied } from '../kit/listes';
import { gloserUneFois, poserLesInsecables } from '../kit/survols';
import { combatAutomatique } from './cadence';
import { combatOuvert, tenirLeCombat } from './combatALEcran';
import {
  FICHE_NEUVE,
  idDuRang,
  montrerLaZone,
  pageAuClic,
  type PageDeLaFiche,
  porteurDuClicDroit,
  poserLaMain,
  RANGS_A_JOUER,
  retirerLaMain,
} from './mainDuJoueur';
import { poserCeQuiCache, retirerCeQuiCache } from './devantLesPions';
import { offrirLesAretes, offrirLesPortes, porterLesOffresDuChamp } from './offresDuChamp';
import {
  ARRET_MS,
  CONTACT_MS,
  court,
  CRENEAU_MS,
  deLuiMeme,
  ailleurs,
  dureeDeLaMarche,
  finDuChemin,
  sansElan,
  elanDe,
  avantDeFrapper,
  dureeDuVol,
  ECART_DES_FLOTTANTS_MS,
  ECLAIR_MS,
  dUnEclatALAutre,
  dUnSeulJet,
  zoneDuCoup,
  ensemble,
  fileDesEffets,
  impactsDe,
  GLISSE_DU_PION_MS,
  LE_CRI_ARRIVE_MS,
  LE_CRI_PART_MS,
  approcheDe,
  metresDuChemin,
  peurDuCri,
  prepareDe,
  prisEnsemble,
  quandIlsCedent,
  reponseAuCri,
  rugitSurEux,
  LE_CHAMP_SE_POSE_MS,
  viseDeLaMarche,
  DEJA_A_TERRE_MS,
  VOL_AU_LOIN_MS,
  volDe,
  type CaseDEffet,
  type DuCoup,
  type DuDeplacement,
  type DuGeste,
  type Effet,
  type Joues,
  type ReponseAuCri,
  type Trajet,
  type VisuelDuRendu,
} from './tempsDesEffets';
import { auDoigt, encore, montrerLaCase } from './toucherDesCases';
import {
  avantLeTir,
  confier,
  courir,
  emoiDe,
  eprouver,
  estJoue,
  TOUCHE_LE_SOL_MS,
  frapper,
  gueuleDe,
  immobiliser,
  recevoir,
  armePardevant,
  auChoc,
  depiter,
  regardDe,
  ouIlPare,
  rugir,
  seRetourne,
  sElance,
  tirer,
} from './figurants';
import {
  animer,
  auDessusDuCorps,
  decouvrir,
  devant,
  dire,
  partentDe,
  ecarter,
  entamer,
  fendre,
  figer,
  flottantsSur,
  flotterSur,
  glisserLesNavires,
  poserLEtat,
  relancer,
  seDresser,
  quiCachent,
  seRetirer,
  planter,
  soulever,
  surplomber,
  tenirLaScene,
  taire,
  teindre,
} from './gestesDesPions';
import { RUGIT_MS } from '../kit/animation/assauts';
import { cleDuJeu } from '../../src/hote/fenetreDeCombat';
import { texteDeLaMarque } from '../../src/hote/journal';
import { poserLeCamp } from './campDuPion';
import { mimer } from './gestesDesActions';
import { seCouche } from './pionCouche';
import { dessinDeLaCorde } from './cordeDuGrappin';
import { deploiementEnVue, solDuTourEnVue, type CombattantProjete, type SolDuTourEnVue, type ViseeDuSol } from '../../src/hote/projection';
import { esc, jauge, plaque, portrait, rondsDuZoom, ruban } from '../kit/kit';
import { adoucie } from '../kit/peinture';
import { reconnaitreLesGestes, zoomDuChamp } from '../kit/gestes';
import { poserLeDialogue } from '../kit/pose';
import {
  calqueDEffets,
  densiteDeLEcran,
  mouvementReduit,
  PROJECTILES,
  secouer,
  TRAINEES,
  vignetteDuGeste,
  VISUELS,
  type Boite,
  type CalqueDEffets,
  type Dessin,
  type Point,
  passageDuCri,
} from '../kit/effets';
import { ecarterLesNoms, poserLesMarques, voilerLesNomsCoupes } from '../kit/etats';
import { glose } from '../kit/textes';
import { OUVRIR_LE_MENU, rondDuMenu } from '../kit/ouverture';
import {
  JAUGE_AU_DESSUS,
  auxIdsPropres,
  bornesDuZoom,
  dessinerLePlateau,
  ECHELLE_DES_FIGURINES,
  PIED_DU_PION,
  placeDuPion,
  PLUS_PRES,
  poserALEchelle,
  type SolDuCombat,
} from './plateau';
import { CALQUES_DU_SOL, villeVueDeHaut } from './villeVueDeHaut';
import { figurine, hauteurDeLaFigurine, jeton } from './figures';
import { dessinDeLIcone } from '../../src/hote/icones';
import { dessinsDeLaPage, gloserLeLivre, STOCKAGE_DE_LA_PAGE } from './page';
import { gainDuSon, vitesseDuCombat } from '../../src/hote/preferences';
import { ErreurDeGeste } from '../../src/hote/partie';
import { jouerUnReglage } from '../../src/hote/reglages';
import { reglesDuStockage } from '../../src/hote/reglesMaison';
import { lecteurDeSons, type Son } from '../kit/sons';
import { musique } from './musique';
import {
  adversairesDe,
  aLaMesure,
  annonceDuCoupSurUnAllie,
  emporteContreLesSiens,
  AU_CANON,
  auDessusDe,
  bouscules,
  busteDuPion,
  clocheDe,
  COEUR,
  coeurDe,
  corpsDe,
  deSesPiedsASaRage,
  ecartDe,
  echelleDe,
  grainePar,
  hautDe,
  figuresDuCalque,
  hautDuMot,
  impactDe,
  L_ARME_LEVEE,
  laisserLaPlace,
  milieuDe,
  motDuGeste,
  orienterLeCoup,
  partDuChemin,
  piedDe,
  piedEnRoute,
  piedEtTete,
  placesDe,
  poserALaPlace,
  poserAuPlan,
  pionsDu,
  pionsDuPlateau,
  placeDeLActif,
  placeDuChiffre,
  type PionDuPlateau,
  aCote,
  resteApres,
  surLeGisant,
} from './mesuresDesPions';
import { clicAuxOptions, menuDeLaPage, poserLeMenu, poserLesOptions, refermeLeMenu, repriseDuMenu, type OptionsTenues } from './pause';
import { ouvrirLaPauseDeScene, type PartieEnPause } from './pauseDeScene';
import { tenirLesEcheances, type Echeances } from './echeances';
import {
  arreterLaVue,
  auBordDuChamp,
  cadrerLePlateau,
  defilementPour,
  glisserVers,
  poserLeChampSousLOrdre,
  seVoit,
  tenirEnVue,
  type Fenetre,
} from './champDegage';
import { t } from '../../src/i18n';
import { gesteALaTouche, nomDeLaTouche, presserDevant } from './touches';

/** Le lecteur des sons de l'écran de combat, au gain que les préférences du joueur donnent à chacun (`gainDuSon`). */
const sons = lecteurDeSons(gainDuSon);

/** Le sol posé dans chaque conteneur. */
const dessines = new WeakMap<HTMLElement, SolDuCombat>();
/** Ce dont est dessinée la figurine de chaque pion (`poserLaFigurine`). */
const sourcesDesFigurines = new WeakMap<HTMLElement, string>();

/** Ce qu'un plateau posé montre, en combat (`Pas`) ou hors de lui (`ecranDeScene.ts`) : ses pions, leurs marques, son terrain et son actif. */
export type PlateauDuPas = Pick<Pas, 'plateau' | 'marques' | 'terrain' | 'actif'>;

/** Pose sur le pion `el` la figurine de `c`, ou son jeton si le monde le porte, redessinée quand change ce dont elle se dessine. */
function poserLaFigurine(el: HTMLElement, c: CombattantProjete, parLeMonde: boolean, enJeu: boolean): void {
  const source = parLeMonde ? jeton(c) : JSON.stringify([c.camp, c.portee, c.forme, c.vue]);
  if (sourcesDesFigurines.get(el) === source) return;
  const dessin = parLeMonde ? source : figurine(c, c.camp), svg = el.querySelector(':scope > svg.figurine');
  if (svg) svg.outerHTML = dessin; else el.insertAdjacentHTML('afterbegin', dessin);
  sourcesDesFigurines.set(el, source);
  confier(el, enJeu && !parLeMonde ? c : null, c.camp === 'groupe' ? 1 : -1);
}

/** Le sol posé `sol` (`Plateau.svg`) devenu le dessin `svg` d'un plateau redessiné, sans reposer ce qui n'a pas changé :
 *  ses attributs repris, puis les enfants de ses définitions et ceux de son corps réconciliés (`reconcilier`). Le
 *  navigateur ne recalcule et ne repeint que les nœuds changés, quand le terrain que le groupe connaît change d'un pas à
 *  l'autre. */
function reposerLeSol(sol: SVGSVGElement, svg: string): void {
  const modele = document.createElement('template');
  modele.innerHTML = svg;
  const neuf = modele.content.firstElementChild as SVGSVGElement;
  for (const { name } of [...sol.attributes]) if (!neuf.hasAttribute(name)) sol.removeAttribute(name);
  for (const { name, value } of [...neuf.attributes]) if (sol.getAttribute(name) !== value) sol.setAttribute(name, value);
  const [defs, defsNeuves] = [sol, neuf].map((s) => s.querySelector(':scope > defs')!);
  reconcilier(defs, [...defsNeuves.children]);
  reconcilier(sol, [defs, ...[...neuf.children].filter((e) => e !== defsNeuves)]);
}

/** Les enfants de `parent` devenus `neufs`, dans leur ordre : chaque neuf garde à sa place l'enfant posé de même balisage
 *  (`outerHTML`), sinon entre ; l'enfant posé qui n'en garde aucun sort. Un neuf déjà enfant de `parent` y reste. */
function reconcilier(parent: Element, neufs: readonly Element[]): void {
  const deja = new Set(neufs);
  const poses = new Map<string, Element[]>();
  for (const e of parent.children) if (!deja.has(e)) (poses.get(e.outerHTML) ?? poses.set(e.outerHTML, []).get(e.outerHTML)!).push(e);
  const gardes = neufs.map((n) => (n.parentElement === parent ? n : poses.get(n.outerHTML)?.shift() ?? n));
  for (const restes of poses.values()) for (const e of restes) e.remove();
  let curseur = parent.firstElementChild;
  for (const e of gardes) {
    if (e === curseur) curseur = curseur.nextElementSibling;
    else parent.insertBefore(e, curseur);
  }
}

/** La clé des ids de chaque plateau de la page (`auxIdsPropres`), par conteneur. */
const cles = new WeakMap<HTMLElement, string>();
let plateaux = 0;
const cleDuPlateau = (conteneur: HTMLElement): string => {
  const cle = cles.get(conteneur) ?? `p${++plateaux}`;
  cles.set(conteneur, cle);
  return cle;
};

/** Pose dans `conteneur` ce qui porte les pions du `terrain`, à la place de ce que `avant` y montrait : la ville 3D vue de
 *  haut d'un terrain libre (`villeVueDeHaut`), sinon la carte à cases (`dessinerLePlateau`), dont l'écran peint lui-même
 *  l'image s'il n'en veut pas le dessin (`dessine`). */
function poserLeSol(conteneur: HTMLElement, terrain: Pas['terrain'], avant: SolDuCombat | undefined, dessine: boolean): SolDuCombat {
  avant?.demonter?.();
  if (terrain.libre) {
    if (!avant?.libre) conteneur.innerHTML = `${CALQUES_DU_SOL}<div class="pions"></div>`;
    return villeVueDeHaut(terrain);
  }
  const plateau = dessinerLePlateau(terrain);
  if (!dessine) {
    if (!avant || avant.libre) conteneur.innerHTML = '<div class="pions"></div>';
    return plateau;
  }
  const sol = conteneur.querySelector<SVGSVGElement>(':scope > svg.plateau-sol');
  const svg = auxIdsPropres(plateau.svg, cleDuPlateau(conteneur));
  if (sol) reposerLeSol(sol, svg);
  else conteneur.innerHTML = `${svg}<div class="pions"></div>`;
  if (avant) glisserLesNavires(conteneur, avant, plateau);
  return plateau;
}

/** Pose le pas `pas` dans le conteneur `conteneur` (un `.plateau`) : son plateau, redessiné si
 *  le terrain a changé (`SolDuCombat.reprendre`), puis chaque pion à sa case (`data-id`, `data-px`/`data-py` : son centre au sol), créé à sa
 *  première pose, retiré quand le pas ne le montre plus, réduit à son jeton (`jeton`) pour un corps que le plateau
 *  montre lui-même (`TerrainEnVue.parLeMonde`), sa corde tendue s'il est une ligne tenue (`dessinDeLaCorde`), avec son nom en bulle, sa jauge de Blessures et sa marque
 *  d'actif, sans jauge pour un corps qui n'a pas de Blessures (`pb` à 0 au plus), estompé derrière les autres à un étage que
 *  la coupe ne montre pas (`SolDuCombat.auPlan`) ; sans le dessin de la carte si `dessine` est faux ; joué par le studio
 *  d'animation s'il le peut (`figurants.ts`) quand il est `enJeu` ; rend le sol posé. */
export function poserLePas(conteneur: HTMLElement, pas: PlateauDuPas, { dessine = true, enJeu = false, retenus = new Map() as ReadonlyMap<string, number> } = {}): SolDuCombat {
  let plateau = dessines.get(conteneur);
  if (plateau?.terrain !== pas.terrain && !plateau?.reprendre?.(pas.terrain)) {
    plateau = poserLeSol(conteneur, pas.terrain, plateau, dessine);
    dessines.set(conteneur, plateau);
  }
  const calque = conteneur.querySelector<HTMLElement>(':scope > .pions')!;
  const pions = pionsDu(pas);
  plateau.suivre?.(pions.map((c) => c.pos!), pions.find((c) => c.id === pas.actif)?.pos ?? null);
  const figures = figuresDuCalque(calque);
  for (const [id, el] of figures) if (!pions.some((c) => c.id === id)) {
    retirerCeQuiCache(el);
    el.remove();
  }
  for (const c of pions) {
    let el = figures.get(c.id);
    if (!el) {
      el = document.createElement('div');
      el.dataset.id = c.id;
      el.className = 'pion';
      calque.append(el);
    }
    poserLeCamp(el, c);
    if (!retenus.has(c.id) || !el.firstChild) poserLaFigurine(el, c, pas.terrain.parLeMonde.includes(c.id), enJeu);
    const [x, y, z] = c.pos!;
    const place = placeDuPion(plateau, x, y, c.empreinte, z, c.rayonM, c.avance);
    el.style.transition = '';
    poserALaPlace(el, place, z);
    poserAuPlan(plateau, el);
    const echelle = c.vue ? ECHELLE_DES_FIGURINES : place.echelle;
    el.style.setProperty('--s', String(echelle));
    if (dessine && !pas.terrain.parLeMonde.includes(c.id)) poserCeQuiCache(calque, plateau, el, c, echelle, cleDuPlateau(conteneur), c.id === pas.actif);
    const tenue = pions.find((l) => l.id === c.lanceur);
    const mains = tenue && placeDuPion(plateau, tenue.pos![0], tenue.pos![1], tenue.empreinte, tenue.pos![2], tenue.rayonM, tenue.avance);
    el.querySelector(':scope > svg.corde')?.remove();
    if (mains) el.insertAdjacentHTML('afterbegin', dessinDeLaCorde(c, [(mains.px - place.px) / place.echelle, (mains.py - place.py) / place.echelle]));
    el.classList.toggle('inapercu', c.inapercu !== null);
    if (!retenus.has(c.id)) poserLEtat(el, c, pas, vitesseDuCombat());
    el.classList.toggle('actif', c.id === pas.actif);
    el.dataset.bulle = c.banniere ? `${c.nom} · ${c.banniere.nom}` : c.nom;
    el.style.setProperty('--haut', `${hauteurDeLaFigurine(c) + JAUGE_AU_DESSUS}px`);
  }
  return plateau;
}

// ─── L'écran de combat ─────────────────────────────────────────────────────────────────────────────────────────

/** La source figée : l'`issue` d'un combat déjà joué, `suite`, ce qu'elle laisse (le butin), dit sous sa bannière, et
 *  `fin`, qui reprend la main. */
export interface SourceFigee {
  issue: IssueDuCombat;
  suite: string;
  fin: () => void;
}

/** La source vivante : la `partie` dont la rencontre est ouverte, les résultats `recus` de son lancement, pas encore
 *  repris (aucun : l'écran relève l'état de la partie, `Partie.relever`) ; les `dessins` des éléments de la main ; `fin`, qui reprend la main avec l'issue du combat, la rencontre close
 *  et ses pas relevés (`releveDuCombat`) ; `quitter`, qui la reprend du combat laissé sans issue avec ce qui s'y est écrit, quand le projet l'offre. */
export interface SourceVivante {
  partie: PartieDeLHote;
  recus: CoupJoue['resultats'];
  dessins: DessinsDeLHote;
  fin: (issue: IssueDuCombat & RencontreClose) => void;
  quitter?: (faits: FaitDuCombat[]) => void;
  /** Les règles que règle un jeu qui se joue en scène : la pause du combat est celle de la scène (`ouvrirLaPauseDeScene`). */
  enScene?: PartieEnPause['reglesDuJeu'];
  /** Joue un geste à la table en ligne d'où vient la partie. */
  aLaTable?: (jeu: Extract<Jeu, { table: unknown }>) => void;
}

/** L'écran d'une source vivante que des vues venues d'ailleurs mettent à jour (`./reflet`). MyEdO/game#6358 */
export interface EcranDuReflet {
  /** Pose ce que le résultat `r`, reçu dans la partie de la source, y a changé. */
  recevoir(r: CoupJoue['resultats'][number]): void;
  /** Dit au-dessus de la main le refus `texte` du dernier geste. */
  refuser(texte: string): void;
  /** Dit `texte` en haut de l'écran, suivi de `gestes` ; `null` le retire. */
  aviser(texte: string | null, gestes: readonly Bouton[]): void;
  /** Retire l'écran, sans fin. */
  fermer(): void;
}

/** Ce que le projet donne à l'écran de combat : sa source, et ce qu'il surcharge des défauts de l'hôte (`DEFAUTS_DE_L_ECRAN`) :
 *  la `vie` de l'écran, dont la fin en retire les écoutes et ce qu'il tient de la partie ; `gloser`, ses bulles sur une ligne du journal, le `stockage` où persistent les préférences que l'écran règle (le son,
 *  la cadence ; `null` sans). */
export type CombatDuProjet = (SourceFigee | SourceVivante) & {
  vie: AbortSignal;
  gloser?: (el: HTMLElement) => void;
  stockage?: Stockage | null;
};

/** Les défauts de l'écran de combat : le glossaire du livre (`gloserLeLivre`), le stockage de la page. */
const DEFAUTS_DE_L_ECRAN: Required<Pick<CombatDuProjet, 'gloser' | 'stockage'>> = {
  gloser: gloserLeLivre,
  stockage: STOCKAGE_DE_LA_PAGE,
};

/** Un coup joué dans la partie, mené reprise par reprise de l'horloge. */
type CoupEnTrain = Generator<void, CoupJoue>;

/** La source vivante ouverte : la partie, le coup qui s'y joue encore (`enTrain`, mené par `menerLaPartie`), le relevé de son combat, le témoin de sa rencontre et la rencontre close qu'il a
 *  rendue (`null` avant), le panneau tenu et le refus du dernier geste ; les clés des valeurs que la fenêtre retient avant de
 *  les jouer (`clesARetenir`) et celle que le joueur a retenue ; celui des siens qu'il tient au déploiement (`tenu`) ; ce que la barre de l'actif `actif` tient ouvert (`barre`) :
 *  l'onglet pressé, et la liste d'une offre par candidat ou l'emplacement rapide qu'on garnit, jusqu'au geste suivant. */
interface Vivant extends SourceVivante {
  enTrain: CoupEnTrain | null;
  releve: ReturnType<typeof releveDuCombat>;
  clore: ReturnType<typeof temoinDeLaRencontre>;
  close: RencontreClose | null;
  panneau: PanneauDeLHote;
  refus: string | null;
  aRetenir: ReadonlySet<string>;
  retenue: string | null;
  tenu: string | null;
  barre: { actif: string | null; onglet: string | null; liste: string | null; garnie: string | null };
  /** Où la fiche ouverte (`panneau`) se lit. */
  page: PageDeLaFiche;
}

/** Ce que l'écran de combat a posé du pas `pas` : ses longueurs de lignes du journal, de coups et d'effets (`poserDeLaFile`). */
interface Vus { pas: Pas | null; journal: number; coups: number; effets: number }

/** Rien n'est encore posé. */
const RIEN_DE_VU: Vus = { pas: null, journal: 0, coups: 0, effets: 0 };

/** L'écran de combat ouvert : ses défauts surchargés, sa file de pas et sa source, figée ou vivante, le rang du pas posé et ce
 *  qui en est posé, le journal ouvert en entier (`journalOuvert`), la pause (`pause` : le menu de la partie, ou les options qu'il ouvre, telles qu'il les tient) et celle d'un jeu en scène (`pauseDeScene`), le minuteur du pas suivant, celui qui rend la vue tenue sur un impact (`tenirLaVue`, 0 sans), tous ses minuteurs en vol (`differer`), que
 *  `arreterLesEffets` annule ensemble, l'avis posé tant que le sol se dresse (`attente`, `dresserLeSol`), les calques qui peignent les effets sur le plateau, par leur rang, l'instant du coup que chaque pion attend pour montrer ce qu'il lui fait (`poserLesRetenus`), les animations des pions arrêtées
 *  sur image, l'arrêt du son en boucle de chaque marque qui dure, par sa clé (`bouclerLesMarques`) ; au sol d'un combat sans
 *  cases, ses dessins en train (`dessinerParACoups`), ce que l'actif du joueur peut en faire (`porterLeTour`) et le point visé
 *  (`viserLeSol`) ; si le joueur `regarde` ailleurs que son actif, la vue menée par lui ; où finit le défilement qui l'a amenée (`amenerEnVue`), `null` quand le joueur ou le zoom l'a reprise ; l'instant où la main a été posée (ms). */
let enCours: (Required<Pick<CombatDuProjet, 'gloser' | 'stockage'>> & {
  scene: HTMLElement; pas: Pas[]; fige: SourceFigee | null; vivant: Vivant | null; i: number; vus: Vus; journalOuvert: boolean; pause: 'menu' | OptionsTenues | null; pauseDeScene: ReturnType<typeof ouvrirLaPauseDeScene> | null; minuteur: number; impact: number;
  minuteurs: Echeances; attente: HTMLElement | null; calques: Map<number, CalqueDEffets>; figees: Animation[]; boucles: Map<string, () => void>;
  travaux: Map<string, Iterator<void, void>>; tour: SolDuTourEnVue | null; vise: { x: number; y: number } | null; regarde: boolean; mainPosee: number; retenus: Map<string, number>;
}) | null = null;
/** La scène et le plateau du dernier écran de combat, que `mettreALEchelle` cadre encore après sa fermeture. */
let scene: HTMLElement | null = null;
let plateau: SolDuCombat | null = null;
/** Le zoom du champ du dernier écran de combat (`zoomDuChamp`) : son cran, gardé quand l'écran se recadre
 *  (`mettreALEchelle`), naît à 1 avec chaque combat. */
let zoom: ReturnType<typeof zoomDuChamp> | null = null;

/** Les zones de la scène ouverte, par sélecteur : le gabarit de `ouvrirLeCombat` les pose une fois, et `poserLePas` le
 *  calque des pions à sa première pose ; aucune n'est remplacée tant que la scène reste ouverte. */
let zones = new Map<string, HTMLElement>();
const $ = <T extends HTMLElement>(sel: string): T => {
  const zone = zones.get(sel) ?? scene!.querySelector<HTMLElement>(sel);
  if (zone) zones.set(sel, zone);
  return zone as T;
};

/** Les dessins des ronds du zoom de l'écran de combat. */
const DESSINS_DU_ZOOM = { zoomAvant: dessinDeLIcone('interface/zoom-avant'), zoomArriere: dessinDeLIcone('interface/zoom-arriere') };
/** La place des ronds du zoom sur la scène fixe du kit (1280 × 720), au bord droit entre le journal (`CADRES.journal`)
 *  et la fin du tour (`CADRES['fin-du-tour']`), hors de tout rect du chrome. */
const PLACE_DU_ZOOM: Rect = [1208, 460, 48, 108];

/** L'échelle du plateau de l'écran de combat (`cadrerLePlateau`). */
export function mettreALEchelle() {
  const cadrePlateau = scene?.querySelector<HTMLElement>('.plateau-cadre');
  if (cadrePlateau && plateau && zoom) {
    placerLeChamp();
    cadrerLePlateau(cadrePlateau, plateau, zoom, scene);
    garderLActifEnVue();
  }
}

const placerLeChamp = () => poserLeChampSousLOrdre($('.champ-de-bataille'), scene, recitPose());
/** Ce que la main laisse voir du plateau, là où défile le champ pour montrer des pieds, et si l'un d'eux s'y voit (`champDegage.ts`). */
const fenetreDuChamp = (): Fenetre => ({ champ: $('.champ-de-bataille'), cadre: $('.plateau-cadre'), scene, k: echelleDuCadre(), coin: plateau!.cadrage });
const defilementVers = (pieds: readonly Point[]) => defilementPour(fenetreDuChamp(), pieds);
const enVue = (pied: Point, marge = 0): boolean => seVoit(fenetreDuChamp(), pied, marge);
/** Ce qui se dit encore se tait quand la vue part ailleurs. */
function quitterLaVue() {
  taire($('.pions'), 140 / vitesseDuCombat());
  for (const q of figuresDuCalque($('.pions')).values()) tues.set(q, performance.now());
}
/** Amène les pieds `pieds` en vue (`defilementVers`) ; trop loin pour s'y voir tous deux, qui agit à son bord, sa cible du côté qui s'ouvre (`auBordDuChamp`). */
function amenerEnVue(pieds: readonly Point[], anime: boolean, vise = false) {
  const la = vise ? auBordDuChamp(fenetreDuChamp(), pieds[0], pieds[1], MARGE_D_UNE_ACTION, MARGE_D_UN_DUO) : defilementVers(pieds);
  if (la) glisserVers($('.champ-de-bataille'), la, anime && !mouvementReduit() ? LE_CHAMP_SE_POSE_MS / vitesseDuCombat() : 0, quitterLaVue);
}

/** À quelle distance des bords du champ se joue une action, en part de lui, celle d'un groupe qu'un même mal prend, celle de deux qui vont s'affronter, et celle de qui prend son tour. */
const MARGE_D_UNE_ACTION = 0.22, MARGE_D_UN_GROUPE = 0.05, MARGE_D_UN_DUO = 0.16, MARGE_D_UN_TOUR = 0.2;
/** De combien une figure mord sur le chrome sans qu'on la perde. */
const AU_BORD = -0.04;

const pionActif = () => scene?.querySelector<HTMLElement>('.pion.actif') ?? null;

function garderLActifEnVue(anime = false) {
  const actif = pionActif();
  if (!actif || !plateau) return;
  const eux = anime ? cadreDuTour() : [], duo = anime && !eux.length ? duDepart(actif) : null, cadre = duo ?? eux;
  if (cadre.length > 1 ? !cadre.every((p) => enVue(p, MARGE_D_UN_GROUPE)) : !(anime && enVue(piedDe(actif), MARGE_D_UN_TOUR))) amenerEnVue(cadre.length ? cadre : [piedDe(actif)], anime, !!duo);
}
/** Le pied du pion `el` et celui de qui il va frapper au bout de sa marche, quand on le sait déjà : son départ se cadre vers lui, la vue ne revient pas sur ses pas. */
function duDepart(el: HTMLElement): Point[] | null { const cible = viseDeLaMarche(enCours!.pas, enCours!.i, el.dataset.id!), vise = cible === null ? null : figureDe(cible); return vise && [piedDe(el), piedDe(vise)]; }
/** Ceux que montre l'effet de rang `i` qui brise des courages, avec qui les brise, ou dont l'auteur rugit, avec ceux qui lui font face ; aucun pour un autre. */
function cadreDe(effets: readonly Effet[], i: number): Point[] {
  const e = effets[i], approche = approcheDe(effets, i), la = approche && figureDe(approche.qui), lui = rugitSurEux(e) && figureDe(e.de), pris = impactAuPlateau(e, prisEnsemble(effets, i)) ?? [];
  /** Sous qui se brise, la place de son mot ; au-dessus de qui le brise, là d'où il part, celle de sa rage. */
  return la ? [...pris.flatMap((p): Point[] => [p, [p[0], p[1] + 40]]), ...deSesPiedsASaRage(la, plateau!.centre(approche.cases[0].x, approche.cases[0].y, 1, approche.cases[0].z ?? 0))] : lui ? [...pris, ...adversairesDe(lui, figuresDuCalque($('.pions')).values())] : [];
}
/** Qui prend son tour se montre d'emblée avec ceux que prendra ce qu'il fait ensuite, quand on le sait déjà : la vue ne part qu'une fois. */
function cadreDuTour(): Point[] {
  const { pas, i } = enCours!, actif = pas[i].actif, effets = pas.slice(i + 1, i + 3).find((q) => q.actif === actif && q.effets.length)?.effets ?? [];
  const rang = effets.findIndex((e, j) => (rugitSurEux(e) && e.de === actif) || approcheDe(effets, j)?.qui === actif);
  return rang < 0 ? [] : rugitSurEux(effets[rang]) ? cadreDe(effets, rang) : cadreDe(effets, rang).reverse();
}

/** Un geste de l'actif attend-il sa cible, ou l'endroit où il se joue (ce que `desarmerLeMode` désarme) ? */
const gesteArme = (v: Vivant): boolean => { const { battle, localIntent } = v.partie.partie.etat(); return localIntent !== null || !!battle?.action; };

/** Garde en vue ce que la barre demande : l'actif, ou les cibles du geste armé (`gesteArme`), la plus
 *  proche de lui en premier, amenés quand le champ n'en montre aucun, l'actif tant que le joueur ne regarde pas ailleurs. La fenêtre
 *  d'un jet montre ses `jeteurs` et l'actif ; toute autre fenêtre, ou un impact, laisse la vue où elle est. */
function suivreLaMain(anime = false, jeteurs: readonly string[] = []) {
  if (enCours!.impact) return;
  if (!scene!.querySelector('.main [data-piece="socle"]')) {
    const duel = [...$('.pions').querySelectorAll<HTMLElement>('.pion')].filter((e) => jeteurs.includes(e.dataset.id ?? '')).concat(pionActif() ?? []).map(piedDe);
    return jeteurs.length && $('.main').querySelector('.gs-fenetre') && !duel.every(enVue) ? amenerEnVue(duel, anime) : undefined;
  }
  const cibles = gesteArme(enCours!.vivant!) ? [...$('.pions').querySelectorAll<HTMLElement>('.pion.ciblable')].map(piedDe) : [];
  const actif = pionActif();
  if (!cibles.length) return enCours!.regarde || (actif && enVue(piedDe(actif))) ? undefined : garderLActifEnVue(anime);
  if (cibles.some((c) => enVue(c))) return;
  const [ax, ay] = actif ? piedDe(actif) : cibles[0];
  const loin = ([x, y]: Point) => Math.hypot(x - ax, y - ay);
  amenerEnVue(cibles.sort((a, b) => loin(a) - loin(b)), true);
}

/** Rend la vue tenue sur un impact, là où elle est. */
function lacherLaVue() {
  const r = enCours!;
  r.minuteurs.lever(r.impact);
  r.impact = 0;
}

/** Laisse la vue au joueur jusqu'à ce que l'actif change ou bouge. */
function menerLaVue() {
  lacherLaVue();
  enCours!.regarde = true;
  arreterLaVue();
}

/** Tient la vue aux impacts d'un pas pendant `ms` millisecondes de l'écran de combat, puis la rend à la main. */
function tenirLaVue(ms: number) {
  lacherLaVue();
  enCours!.impact = differer(() => {
    enCours!.impact = 0;
    suivreLaMain(true);
  }, ms / vitesseDuCombat());
}

/** L'échelle du plateau à l'écran. */
const echelleDuCadre = () => Number($('.plateau-cadre').style.getPropertyValue('--k')) || 1;

/** Dit au sol ce que le champ en montre (`SolDuCombat.montrer`). */
function montrerLeChamp() {
  const [champ, cadre, k] = [$('.champ-de-bataille'), $('.plateau-cadre'), echelleDuCadre()];
  const { x, y } = plateau!.cadrage;
  plateau!.montrer?.({ x: x + (champ.scrollLeft - cadre.offsetLeft) / k, y: y + (champ.scrollTop - cadre.offsetTop) / k, largeur: champ.clientWidth / k, hauteur: champ.clientHeight / k });
}

/** Recadre le plateau dont la fenêtre était `avant`, sans bouger ce que le champ montre ; le calque des effets renaît à la
 *  fenêtre neuve. */
function suivreLaFenetre(avant: Boite) {
  const [champ, k, { x, y }] = [$('.champ-de-bataille'), echelleDuCadre(), plateau!.cadrage];
  poserALEchelle($('.plateau-cadre'), $('.plateau'), plateau!.cadrage, k);
  champ.scrollLeft += (avant.x - x) * k;
  champ.scrollTop += (avant.y - y) * k;
  enCours!.calques.forEach((c) => c.toile.remove());
}

/** Dresse le sol `sol` derrière le champ s'il ne se dessine pas d'un coup (`SolDuCombat.monter`) : la file attend sous l'avis
 *  de la part faite, puis le pas posé joue ses effets et la file repart ; un sol qui échoue laisse le combat se jouer, et le dit. */
function dresserLeSol(sol: SolDuCombat) {
  const r = enCours!;
  const avis = document.createElement('div');
  const dressee = sol.monter?.($('.champ-de-bataille'), (part) => {
    avis.innerHTML = glose({ texte: 'Chargement de la ville…' }) + jauge(part, { teinte: 'or', taille: 'forte' });
  });
  if (!dressee) return;
  avis.className = 'avis-du-sol';
  avis.setAttribute('role', 'status');
  avis.innerHTML = glose({ texte: 'Chargement de la ville…' });
  r.attente?.remove();
  r.attente = avis;
  $('.combat-ecran').append(avis);
  void dressee.then(() => avis.remove(), (erreur: unknown) => {
    console.error('Impossible de montrer la ville en 3D.', erreur);
    avis.setAttribute('role', 'alert');
    avis.innerHTML = glose({ texte: 'Impossible de montrer la ville en 3D. Le combat se joue sans elle.', variante: 'avertissement' });
  }).then(() => {
    if (enCours !== r || r.attente !== avis) return;
    r.attente = null;
    r.vus = RIEN_DE_VU;
    poserDeLaFile();
    planifier();
  });
}

/** Pose un minuteur tenu par l'écran de combat ouvert : `f` jouée dans `ms` millisecondes, sauf si `arreterLesEffets` passe
 *  avant. */
const differer = (f: () => void, ms: number): number => enCours!.minuteurs.poser(f, ms);

/** Ce qu'il faut au joueur pour voir la main qui vient de se poser (ms). */
const TEMPS_DE_VOIR_MS = 350;

/** Les éléments où l'écran de combat a branché ses clics (`brancherLesClics`). */
const branches = new WeakSet<HTMLElement>();

/** Branche une fois sur `ecran` les clics de l'écran de combat qui s'y ouvre : ses commandes (`cliquer`), le jeu de chaque
 *  élément de la main, du récit et de la pause (`brancherLesElements`) : les options que le menu ouvre et que leur croix
 *  referme, la demande de quitter le combat (`demanderDeQuitter`), un réglage pressé dans les options (`regler`), la fin du combat qui le ferme ou le passe (`fermerLeCombat`), tout autre
 *  joué dans la partie de la source vivante ; aucun clic ni changement n'en remonte. Au redimensionnement, les scènes fixes
 *  suivent (`ajusterLaScene`), le récit posé avec elles (`ajusterLeRecit`), jusqu'à la fin de `vie`, qui retire l'écran et
 *  oublie sa scène. */
function brancherLesClics(ecran: HTMLElement, vie: AbortSignal) {
  if (branches.has(ecran)) return;
  branches.add(ecran);
  // Un second toucher parti trop vite ne joue pas ce que la main vient de poser sous le doigt.
  ecran.addEventListener('click', (ev) => {
    if (ev.detail > 0 && enCours?.scene === ecran && (ev.target as Element).closest(':is(.main, .pastilles-entite) [data-jeu]') && performance.now() - enCours.mainPosee < TEMPS_DE_VOIR_MS) ev.stopPropagation();
  }, { capture: true });
  ecran.addEventListener('click', (ev) => {
    if (enCours?.scene === ecran) cliquer(ev);
  });
  ecran.addEventListener('contextmenu', (ev) => {
    if (enCours?.scene !== ecran || enCours.pause !== null) return;
    const rapide = (ev.target as Element).closest<HTMLElement>('.main [data-menu]')?.dataset.menu;
    const porteur = porteurDuClicDroit(ev.target as Element), v = enCours.vivant;
    if (rapide) garnir(rapide);
    else if (porteur && v && !v.enTrain && enScene()) jouerDansLaPartie(() => jouerLeJeu(v.partie, { fiche: { porteur } }, v.panneau, v.releve.relever));
    else return;
    ev.preventDefault();
  });
  addEventListener('keydown', (ev) => { if (enCours?.scene === ecran && combatOuvert()) auClavier(ev); }, { signal: vie });
  brancherLesElements(ecran, (jeu) => {
    if (enCours?.scene !== ecran) return;
    if ('reglages' in jeu) return tenirLaPause(jeu.reglages ? { rangs: [0] } : null);
    if ('quitter' in jeu) return demanderDeQuitter(true);
    if (enCours.pause !== null) return 'type' in jeu ? regler(jeu) : undefined;
    if ('finDuCombat' in jeu) return fermerLeCombat();
    const v = enCours.vivant;
    if ('table' in jeu) return v?.aLaTable?.(jeu);
    if (v?.aRetenir.has(cleDuJeu(jeu)) && v.retenue !== cleDuJeu(jeu)) {
      v.retenue = cleDuJeu(jeu);
      return rattraper();
    }
    if (v) jouerDansLaPartie(() => ('type' in jeu && !v.panneau ? suivreLeResultat(v, jouerLAppel(v.partie.partie, jeu)) : jouerLeJeu(v.partie, jeu, v.panneau, v.releve.relever)));
  });
  for (const type of ['click', 'change']) ecran.addEventListener(type, (ev) => ev.stopPropagation());
  addEventListener('resize', () => {
    // Retiré, l'écran laisse son échelle à celui qui le remplace.
    if (!ecran.isConnected) return;
    if (scene === ecran) mettreALEchelle();
    if (enCours?.scene !== ecran) return;
    ajusterLaScene(HAUTEUR_DE_LA_SCENE);
    defilerAuPied(ecran);
    ajusterLeRecit();
  }, { signal: vie });
  vie.addEventListener('abort', () => {
    if (scene !== ecran) return;
    if (enCours) retirerLEcran();
    [scene, plateau, zoom, zones] = [null, null, null, new Map()];
  }, { once: true });
}

/** Ouvre dans `ecran` l'écran de combat que le projet donne (`CombatDuProjet`), à la place de l'écran de combat encore ouvert ;
 *  rend, d'une source vivante, ce qui la met à jour du dehors. */
export function ouvrirLeCombat(ecran: HTMLElement, projet: CombatDuProjet & SourceVivante): EcranDuReflet;
export function ouvrirLeCombat(ecran: HTMLElement, projet: CombatDuProjet): void;
export function ouvrirLeCombat(ecran: HTMLElement, projet: CombatDuProjet): EcranDuReflet | void {
  const { gloser, stockage, vie, ...source } = { ...DEFAUTS_DE_L_ECRAN, ...projet };
  if (enCours) retirerLEcran();
  scene = ecran;
  zones = new Map();
  brancherLesClics(ecran, vie);
  ecran.hidden = false;
  const vivante = 'partie' in source;
  ecran.innerHTML = `<div class="combat-ecran">
    <header class="combat-tete"></header>
    <div class="annonce-du-coup" aria-live="polite"></div>
    <div class="champ-de-bataille"><div class="plateau-cadre"><div class="plateau"></div></div></div>
    <div class="zoom-du-combat"><div class="scene-fixe"><div ${place(PLACE_DU_ZOOM)}>${rondsDuZoom(DESSINS_DU_ZOOM)}</div></div></div>
    <div class="chrome-du-combat"></div>
    ${vivante ? '<div class="main"></div><div class="attente-du-tour"></div>' : ''}
    <div class="avis-de-la-table" role="status" hidden></div>
    <div class="pause" hidden></div>
    <div class="dialogues"></div>
  </div>`;
  const champ = ecran.querySelector<HTMLElement>('.champ-de-bataille')!;
  const cadrePlateau = champ.querySelector<HTMLElement>('.plateau-cadre')!;
  // Chaque pose (`poserALEchelle`, `--k`) repeint le calque des effets et les marques du pas posé à la finesse de l'échelle neuve (`finesseDuCalque`, `finesseDesMarques`).
  zoom = zoomDuChamp(champ, {
    bornes: { get loin() { return bornesDuZoom(plateau!.recul).loin; }, pres: PLUS_PRES },
    ronds: DESSINS_DU_ZOOM,
    poser: (k) => {
      cadrePlateau.style.setProperty('--k', String(k));
      poserALEchelle(cadrePlateau, cadrePlateau.querySelector<HTMLElement>('.plateau')!, plateau!.cadrage, k);
      montrerLeChamp();
      const r = enCours;
      if (r?.scene !== scene || !r.vus.pas) return;
      r.calques.forEach((c) => { c.finesse = finesseDuCalque(); });
      poserLesMarquesDuPas(r.vus.pas, pionsDuPlateau(r.vus.pas));
    },
  });
  champ.addEventListener('scroll', montrerLeChamp);
  // Un doigt qui glisse : le navigateur défile et reprend le pointeur.
  champ.addEventListener('pointercancel', menerLaVue);
  suivreLeCurseur(champ);
  reconnaitreLesGestes(champ, {
    glisser: (dx, dy) => {
      menerLaVue();
      champ.scrollLeft -= dx;
      champ.scrollTop -= dy;
    },
    zoomer: zoom.zoomer,
  });
  plateau = null;
  const etat = { scene: ecran, gloser: gloserUneFois(gloser), stockage, i: 0, vus: RIEN_DE_VU, journalOuvert: false, pause: null, pauseDeScene: null, minuteur: 0, impact: 0, minuteurs: tenirLesEcheances(), attente: null, calques: new Map(), retenus: new Map(), figees: [], boucles: new Map(), travaux: new Map(), tour: null, vise: null, regarde: false, mainPosee: -Infinity };
  if (!vivante) {
    enCours = { ...etat, pas: source.issue.pas, fige: source, vivant: null };
    tenirLeCombat(ecran);
    poserLeRondDuMenu();
    poserDeLaFile();
    mettreALEchelle();
    return planifier();
  }
  const releve = releveDuCombat(source.partie);
  const v: Vivant = { ...source, enTrain: null, releve, clore: temoinDeLaRencontre(source.partie.partie.etat()), close: null, panneau: null, page: FICHE_NEUVE, refus: null, retenue: null, tenu: null, aRetenir: new Set(), barre: { actif: null, onglet: null, liste: null, garnie: null } };
  enCours = { ...etat, i: -1, pas: releve.pas, fige: null, vivant: v };
  tenirLeCombat(ecran);
  poserLeRondDuMenu();
  for (const r of source.recus.length ? source.recus : [v.partie.partie.relever()]) jouerDansLaPartie(() => suivreLeResultat(v, r));
  mettreALEchelle();
  const siMontre = (agir: () => void): void => { if (enCours?.vivant === v) agir(); };
  return {
    recevoir: (r) => siMontre(() => jouerDansLaPartie(() => suivreLeResultat(v, r))),
    refuser: (texte) => siMontre(() => jouerDansLaPartie(() => { throw new Error(texte); })),
    aviser: (texte, gestes) => siMontre(() => {
      const avis = $('.avis-de-la-table');
      avis.hidden = texte === null;
      avis.innerHTML = texte === null ? '' : glose({ texte: esc(texte) }) + dessinerLesElements(gestes, v.dessins);
    }),
    fermer: () => siMontre(retirerLEcran),
  };
}

/** Le résultat `r` d'un appel joué dans la partie de `v` et ses reprises de l'horloge ; ses
 *  résultats relevés à mesure qu'ils tombent (`releveDuCombat`). */
function* suivreLeResultat(v: Vivant, r: CoupJoue['resultats'][number]): CoupEnTrain {
  return yield* resultatParReprise(v.partie, r, v.panneau, v.releve.relever);
}

/** Le coup `avant` de la partie de `v`, puis `coup`. */
function* aLaSuite(v: Vivant, avant: CoupEnTrain, coup: CoupEnTrain): CoupEnTrain {
  v.panneau = (yield* avant).panneau;
  return yield* coup;
}

/** Mène d'une reprise le coup en train : à sa fin, son panneau tenu et le témoin de la rencontre nourri ; sa faute, retenue
 *  pour la main. */
function reprendreLeCoup(v: Vivant) {
  try {
    const { done, value } = v.enTrain!.next();
    if (!done) return;
    v.panneau = value.panneau;
  } catch (e) {
    v.refus = e instanceof Error ? e.message : String(e);
  }
  v.enTrain = null;
  v.close = v.clore(v.partie.partie.etat());
}

/** Mène le coup en train jusqu'au pas qui suit celui posé, ou à sa fin : la partie n'a qu'un pas d'avance sur l'écran, ce que
 *  le joueur y règle vaut dès le pas suivant ; la queue que le relevé a fusionnée dans le pas posé se joue. MyEdO/game#7945 */
function menerLaPartie() {
  const r = enCours!, v = r.vivant;
  while (v?.enTrain && r.i >= r.pas.length - 1) reprendreLeCoup(v);
  const p = r.pas[r.i];
  if (p && r.vus.pas === p && (p['journal.lignes'].length > r.vus.journal || p.coups.length > r.vus.coups || p.effets.length > r.vus.effets)) poserDeLaFile();
}

/** Joue `coup` dans la partie de la source vivante, sauf rencontre close, à la suite de celui qui s'y joue encore : mené
 *  jusqu'au premier pas neuf (`menerLaPartie`), le refus d'un geste retenu pour la main, la main retirée ; ce pas posé si la
 *  file était rattrapée, et la file reprise. */
function jouerDansLaPartie(coup: () => CoupEnTrain | CoupJoue) {
  const r = enCours!;
  const v = r.vivant!;
  if (v.close) return;
  const avant = v.enTrain;
  const rattrapee = !avant && r.i >= r.pas.length - 1;
  v.refus = null;
  v.retenue = null;
  v.barre.liste = null;
  v.barre.garnie = null;
  try {
    const c = coup();
    if ('panneau' in c) {
      if (c.panneau !== v.panneau) v.page = { ...v.page, deroule: '' };
      v.panneau = c.panneau;
      v.close = v.clore(v.partie.partie.etat());
    } else v.enTrain = avant ? aLaSuite(v, avant, c) : c;
  } catch (e) {
    v.refus = e instanceof Error ? e.message : String(e);
  }
  menerLaPartie();
  retirerLaMain($('.plateau'), $('.chrome-du-combat'), $('.main'));
  if (r.tour) porterLeTour(null);
  ajusterLeRecit();
  if (rattrapee && r.i < r.pas.length - 1) {
    r.i++;
    poserDeLaFile();
  }
  planifier();
}

/** Les dessins de la pause : ceux de la main de la source vivante, ceux de la page pour une issue figée. */
const dessinsDeLaPause = (): DessinsDeLHote => enCours!.vivant?.dessins ?? DESSINS_DE_L_ISSUE;

/** Le menu de la partie pendant le combat ouvert (`menuDeLaPage`) : les options seules, aucune sauvegarde ne s'y lit ;
 *  l'instant de la partie de la source vivante sous « Reprendre », rien pour un combat rejoué hors d'elle ; « Quitter le
 *  combat » quand la source l'offre (`SourceVivante.quitter`). */
const menuDuCombat = () => {
  const { stockage, vivant } = enCours!;
  const etat = vivant?.partie.partie.etat() ?? null;
  const menu = menuDeLaPage(stockage, null, etat, (jeu) => 'quitter' in jeu && !!vivant?.quitter, [], etat && vivant?.enScene ? {
    sous: t('ecran.combat.enCours'), niveau: null, bourse: null, garde: null, reglesDuJeu: vivant.enScene, catalogue: etat.catalogue,
    sortie: vivant.quitter ? { nom: t('ecran.combat.quitter'), precision: null, touche: 'Q', attrs: joue({ quitter: true }) } : null,
  } : undefined);
  return { ...menu, zones: { ...menu.zones, 'partie.gestes': menu.zones['partie.gestes']?.map((b) => ('quitter' in b.jeu ? { ...b, libelle: t('ecran.combat.quitter') } : b)) } };
};

/** Pose à la tête de l'écran de combat le rond qui ouvre le menu de la partie (`rondDuMenu`). */
function poserLeRondDuMenu() {
  $('.combat-tete').innerHTML = rondDuMenu(menuDuCombat().zones, dessinsDeLaPause());
}

/** Tient la pause de l'écran de combat ouvert à `pause` et la pose sur lui : le menu de la partie, « Reprendre » en
 *  focus, ou les options qu'il ouvre ; `null` la retire. Tant qu'elle est posée, le reste de l'écran est inerte et la
 *  file n'avance pas ; retirée, la file reprend (`planifier`). */
function tenirLaPause(pause: NonNullable<typeof enCours>['pause']) {
  const r = enCours!;
  r.pause = pause;
  const place = $('.pause');
  place.hidden = pause === null;
  for (const el of $('.combat-ecran').children) if (el !== place && el !== $('.dialogues')) (el as HTMLElement).inert = pause !== null;
  if (pause === null) {
    r.pauseDeScene?.clore();
    r.pauseDeScene = null;
    place.replaceChildren();
  }
  planifier();
  if (pause === null) return;
  if (r.pauseDeScene) return r.pauseDeScene.rendre();
  if (r.vivant?.enScene) {
    r.pauseDeScene = ouvrirLaPauseDeScene(place, 'menu', { menu: () => menuDuCombat().enScene!, dessins: dessinsDeLaPause(), regler, fermer: () => tenirLaPause(null) });
    return;
  }
  const ajuster = () => ajusterLaScene(HAUTEUR_DE_LA_SCENE);
  if (pause !== 'menu') return poserLesOptions(place, menuDuCombat(), pause, dessinsDeLaPause(), ajuster);
  poserLeMenu(place, menuDuCombat(), dessinsDeLaPause());
  ajuster();
  repriseDuMenu(place)?.focus();
}

/** Les gestes de la confirmation : rester au combat, le quitter. */
const RESTER = 'rester', QUITTER = 'quitterLeCombat';

/** Demande devant la pause s'il faut quitter le combat, ou, `ouverte` fausse, referme la demande. */
function demanderDeQuitter(ouverte: boolean) {
  const rester = `data-geste="${RESTER}"`;
  poserLeDialogue($('.dialogues'), ouverte ? {
    titre: t('ecran.combat.quitter.titre'), fermer: rester, corps: `<p>${t('ecran.combat.quitter.perte')}</p>`,
    pied: plaque(t('verbe.annuler'), rester) + plaque(t('ecran.combat.quitter'), `data-geste="${QUITTER}"`, { armee: true }),
  } : undefined, $('.pause'));
}

/** Joue le réglage `reglage` pressé dans les options de la pause, persisté au stockage de l'écran (`jouerUnReglage`), un
 *  geste refusé restant sans effet : la cadence changée reprend la rencontre de la source vivante, sa reprise jouée dans
 *  la partie ; le mixage et la vitesse du calque suivent, les options se redessinent. */
function regler(reglage: Appel) {
  const r = enCours!, v = r.vivant;
  try {
    const reprise = jouerUnReglage(r.stockage, reglesDuStockage(r.stockage), reglage, v?.partie.partie ?? null).reprise;
    if (v && reprise) jouerDansLaPartie(() => suivreLeResultat(v, reprise));
  } catch (e) {
    if (!(e instanceof ErreurDeGeste)) throw e;
  }
  if (enCours !== r) return;
  sons.reaccorder();
  musique.reaccorder();
  r.calques.forEach((c) => { c.vitesse = vitesseDuCombat(); });
  tenirLaPause(r.pause);
}

/** Le temps d'un pas après ses effets. */
const SUITE_DES_EFFETS_MS = 80;

/** La durée d'un pas : le temps de ses effets, un mouvement, ou un battement bref, le même pour tous ceux d'un tour qui se suivent sans rien montrer. */
function dureeDuPas(p: Pas, avant: Pas | null, apres?: Pas): number {
  const bouge = !!avant && pionsDuPlateau(p).some((q) => { const a = pionsDuPlateau(avant).find((x) => x.id === q.id); return a && (a.x !== q.x || a.y !== q.y || a.z !== q.z); });
  const effets = dureeDesEffets(p.effets, !!p.terrain.libre);
  /** Qui charge, court encore ou frappe au pas `apres` le fait sur son élan ; qui sort une arme s'en sert aussitôt. */
  const enchaine = (qui: string) => !!apres?.effets.some((f) => (f.quoi === 'coup' && f.de === qui) || (f.quoi === 'deplacement' && f.qui === qui));
  const suite = p.effets.some((e) => (e.quoi === 'deplacement' && court(e, JOUES) && (e.allure === 'charge' || enchaine(e.qui))) || (e.quoi === 'geste' && e.entite.id === 'panoplie' && enchaine(e.de))) ? 0 : SUITE_DES_EFFETS_MS;
  return (effets ? suite + effets : bouge ? 520 : apres && !apres.effets.length && apres.actif === p.actif ? 0 : 160) / vitesseDuCombat();
}

/** Pose le pas suivant de la file à la fin de la durée du pas posé ; la file rattrapée, la rattrape (`rattraper`), le combat
 *  fini une fois joués les effets de son dernier pas ; rien
 *  tant que la pause est posée ou que le sol se dresse. */
function planifier() {
  const r = enCours!;
  r.minuteurs.lever(r.minuteur);
  if (r.pause !== null || r.attente) return;
  menerLaPartie();
  const p = r.pas[r.i];
  if (r.i >= r.pas.length - 1) {
    if ((r.vivant && !r.vivant.close) || !r.minuteurs.nombre) return rattraper();
    r.minuteur = differer(rattraper, dureeDuPas(p, r.pas[r.i - 1] ?? null));
    return;
  }
  r.minuteur = differer(() => {
    r.i++;
    poserDeLaFile();
    planifier();
  }, dureeDuPas(p, r.pas[r.i - 1] ?? null, r.pas[r.i + 1]));
}

/** Ce que dure au moins (ms) un à-coup d'un dessin fait par parts ; la moitié de l'attente qui le précède, si l'image fut plus
 *  longue. */
const A_COUP_MS = 10;

/** Mène le dessin `travail` par à-coups, à la place de celui de même `nom`. */
function dessinerParACoups(nom: string, travail: Iterator<void, void>) {
  const r = enCours!;
  r.travaux.set(nom, travail);
  let repos = performance.now();
  const suivre = () => {
    if (enCours !== r || r.travaux.get(nom) !== travail) return;
    const debut = performance.now(), fin = debut + Math.max(A_COUP_MS, (debut - repos) / 2);
    do if (travail.next().done) return void r.travaux.delete(nom);
    while (performance.now() < fin);
    repos = performance.now();
    setTimeout(suivre);
  };
  suivre();
}

/** Porte au sol d'un combat sans cases ce que l'actif du joueur peut en faire ; `null` l'efface. */
function porterLeTour(tour: SolDuTourEnVue | null) {
  if (!plateau!.libre) return;
  enCours!.tour = tour;
  viserLeSol(null);
  dessinerParACoups('portees', plateau!.libre.porter($('.plateau'), tour));
}

/** Le point du sol sous l'événement `ev`, au plan de la scène. */
function pointSous(ev: MouseEvent): { x: number; y: number } {
  const { left, top } = $('.plateau-cadre').getBoundingClientRect(), k = echelleDuCadre(), { x, y } = plateau!.cadrage;
  return plateau!.libre!.point(x + (ev.clientX - left) / k, y + (ev.clientY - top) / k);
}

/** Montre ce que vise `ev` au sol du tour : le chemin, la zone, ou l'approche de l'adversaire sous lui ; son clic le joue. */
function viserLeSol(ev: MouseEvent | null) {
  const r = enCours!, champ = $('.champ-de-bataille'), libre = plateau!.libre!;
  const pion = ev && (ev.target as Element).closest<HTMLElement>('.pion.camp-ennemis:not(.gisant)');
  let visee: ViseeDuSol | null = null;
  r.vise = ev && pointSous(ev);
  if (r.tour && r.vise && !(ev!.target as Element).closest('.porte-du-tour, .pastilles-entite')) visee = r.tour.viser(r.vise, libre.coupe());
  if (pion && visee?.genre !== 'zone') visee = r.tour?.approcher(pion.dataset.id!) ?? null;
  libre.viser($('.plateau'), visee?.genre === 'chemin' && visee.jeu && !pion && ev && auDoigt(ev) ? { ...visee, mots: encore(visee.mots) } : visee);
  if (visee?.jeu && !pion) champ.dataset.jeu = JSON.stringify(visee.jeu);
  else delete champ.dataset.jeu;
}

/** À combien d'unités du plan du point déjà montré un toucher le joue. */
const PRES_DU_POINT = 0.4;

/** Suit au champ `champ` le curseur sur le sol du tour, une visée par image ; un toucher montre ce qu'il vise, le suivant au
 *  même point le joue. Sur un sol en cases, la case se dit au survol, la zone en pose s'y montre
 *  (`montrerLaZone`), et le clic la joue ; un premier toucher la montre (`montrerLaCase`), le second la joue, et celui d'une case hors d'atteinte le dit. */
function suivreLeCurseur(champ: HTMLElement) {
  let dernier: PointerEvent | null = null, touchee: Element | null = null, doigt = false;
  const auSol = () => enCours?.scene === scene && !!enCours?.tour && !!plateau?.libre;
  champ.addEventListener('pointermove', (ev) => {
    if (auDoigt(ev) || ev.buttons || !auSol()) return;
    if (!dernier) requestAnimationFrame(() => {
      const ici = dernier;
      dernier = null;
      if (ici && auSol()) viserLeSol(ici);
    });
    dernier = ev;
  });
  // Un doigt fait naître un survol après son toucher : il n'efface pas ce que le toucher montre.
  champ.addEventListener('pointerdown', (ev) => { doigt = auDoigt(ev); });
  champ.addEventListener('mouseover', (ev) => {
    const partie = !doigt && enCours?.scene === scene && !plateau?.libre ? enCours.vivant?.partie : undefined;
    if (partie) montrerLaZone($('.plateau'), partie.partie.etat(), (ev.target as Element).closest<HTMLElement | SVGElement>('.plateau [data-jeu]'));
  });
  champ.addEventListener('pointerleave', (ev) => {
    dernier = null;
    if (auSol() && !auDoigt(ev)) viserLeSol(null);
  });
  // un combattant qui ne se vise pas laisse le clic à la cible qu'il recouvre
  champ.addEventListener('click', (ev) => {
    if (!(ev.target as Element).closest('.pion:not(.ciblable)') || !champ.querySelector('.pion.ciblable')) return;
    const recouverte = document.elementsFromPoint(ev.clientX, ev.clientY).find((el) => el.closest('.pion.ciblable'));
    if (!recouverte) return;
    ev.stopPropagation();
    recouverte.dispatchEvent(new MouseEvent('click', ev));
  }, { capture: true });
  champ.addEventListener('click', (ev) => {
    const enCases = auDoigt(ev) && enCours?.scene === scene && !plateau?.libre, dejaTouchee = touchee;
    const laCase = enCases ? (ev.target as Element).closest<SVGElement>('.plateau .case') : null, jouable = !!laCase?.dataset.jeu;
    touchee = laCase;
    if (enCases && (!jouable || laCase !== dejaTouchee || !laCase!.classList.contains('touchee'))) {
      const auTour = !!$('.plateau').querySelector('.case.jouable');
      montrerLaCase(enCours!.vivant?.partie, $('.plateau'), plateau!, echelleDuCadre(), auTour ? laCase : null, jouable ? encore(laCase!.dataset.bulle ?? '') : t('ecran.sol.impossible'));
      if (jouable) ev.stopPropagation();
      return;
    }
    if (!auSol() || (ev.target as Element).closest('.plateau [data-jeu]')) return;
    const [avant, ici] = [enCours!.vise, pointSous(ev)];
    const montre = !!avant && Math.hypot(avant.x - ici.x, avant.y - ici.y) <= PRES_DU_POINT;
    if (!auDoigt(ev) || !montre) viserLeSol(ev);
    if (auDoigt(ev) && !montre) ev.stopPropagation();
  });
}

/** Offre au clic du plateau, le temps du déploiement (`deploiementEnVue`), ceux que le joueur place et les cases de celui qu'il tient. */
function offrirLeDeploiement(v: Vivant) {
  const enVue = deploiementEnVue(v.partie.partie.etat(), v.tenu);
  v.tenu = enVue?.tenu ?? null;
  if (!enVue) return;
  for (const el of $('.pions').querySelectorAll<HTMLElement>('.pion')) {
    el.classList.toggle('a-placer', enVue.siens.includes(el.dataset.id!));
    el.classList.toggle('en-main', el.dataset.id === enVue.tenu);
  }
  for (const el of $('.plateau').querySelectorAll<SVGElement>('.case')) {
    const geste = enVue.cases.get(el.dataset.cle!);
    el.classList.toggle('jouable', !!geste);
    if (geste) el.dataset.jeu = JSON.stringify({ type: geste.verbe, args: geste.args });
    else delete el.dataset.jeu;
  }
}

/** Le temps laissé à l'issue d'un jet que rien ne suit : au moins `LECTURE_MS`, plus `PAR_SIGNE_MS` par signe écrit, `LECTURE_MAX_MS` au plus. */
const LECTURE_MS = 900, PAR_SIGNE_MS = 14, LECTURE_MAX_MS = 4000;

/** Joue le seul geste d'une pause que rien n'occupe (`.fenetre-nue`, `.gs-fenetre.nue`) quand nul autre siège ne l'attend ; celui d'une
 *  issue à lire (`.gs-fenetre.lue`), une fois lue et sans pointeur dessus. MyEdO/game#7827 ; MyEdO/game#7875 */
function passerLaPauseNue() {
  const seul = scene?.querySelector<HTMLButtonElement>('.main :is(.fenetre-nue [data-jeu], .gs-fenetre:is(.nue, .lue) .gs-appel[data-jeu]):enabled');
  if (!seul || enCours!.vivant!.partie.partie.etat().net.mode !== 'local') return;
  const issue = seul.closest<HTMLElement>('.gs-fenetre.lue'), jouer = () => { if (seul.isConnected) seul.click(); };
  if (!issue) return void differer(jouer, 0);
  const lecture = Math.min(LECTURE_MAX_MS, LECTURE_MS + PAR_SIGNE_MS * issue.textContent!.trim().length) / vitesseDuCombat();
  issue.style.setProperty('--lecture', `${lecture}ms`);
  const passer = () => { if (issue.matches(':hover')) differer(passer, LECTURE_MS); else jouer(); };
  differer(passer, lecture);
}

/** La file rattrapée : la source figée termine (`terminerLeCombat`) ; la vivante pose la main du joueur tant que la
 *  rencontre est ouverte, et close, cache l'écran et rend au projet l'issue du combat (`releveDuCombat`). */
function rattraper() {
  const r = enCours!;
  const v = r.vivant;
  if (!v) return terminerLeCombat();
  if (!v.close) {
    $('.attente-du-tour').replaceChildren();
    const actif = r.pas[r.i]?.actif ?? null;
    if (v.barre.actif !== actif) v.barre = { actif, onglet: null, liste: null, garnie: null };
    if (!$('.main').querySelector('[data-jeu]')) r.mainPosee = performance.now();
    const { jeteurs, aRetenir } = poserLaMain($('.plateau'), $('.chrome-du-combat'), $('.main'), v.partie, v.panneau, v.refus, v.dessins, v.retenue, v.barre.liste ?? v.barre.onglet ?? undefined, v.barre.garnie, v.page);
    v.aRetenir = aRetenir;
    offrirLesPortes($('.pions'), plateau!, v.partie.partie.etat());
    offrirLesAretes($('.pions'), plateau!, v.partie.partie.etat(), v.dessins);
    porterLesOffresDuChamp($('.main'), $('.pions'), plateau!, v.partie.partie.etat(), pionsDu(r.vus.pas!));
    offrirLeDeploiement(v);
    if (plateau!.libre) porterLeTour(solDuTourEnVue(v.partie.partie.etat()));
    // Lors d'une réaction, le héros qui se défend n'est pas le personnage qui joue son tour.
    for (const rang of $('.chrome-du-combat').querySelectorAll<HTMLElement>(RANGS_A_JOUER)) {
      rang.classList.toggle('au-jet', jeteurs.includes(idDuRang(rang)));
    }
    poserLesInsecables($('.main'));
    ajusterLaScene(HAUTEUR_DE_LA_SCENE);
    if ($('.plateau').querySelector('.pion.actif')) suivreLaMain(false, jeteurs);
    else cadrerLePlateau($('.plateau-cadre'), plateau!, zoom!, scene);
    passerLaPauseNue();
    return ajusterLeRecit();
  }
  retirerLEcran();
  v.fin(v.releve.issue(v.close));
}

/** Pose le pas de rang `i` de la file (`poserLePasALEcran`), ou, déjà posé, la queue de coups et d'effets que le relevé y a
 *  fusionnée depuis (`releveDesPas`) ; `anime` faux le pose sans jouer ses effets ni ses sons. */
function poserDeLaFile(anime = true) {
  const r = enCours!, p = r.pas[r.i], v = r.vus;
  poserLePasALEcran(v.pas === p ? { ...p, coups: p.coups.slice(v.coups), effets: p.effets.slice(v.effets) } : p, anime);
  r.vus = { pas: p, journal: p['journal.lignes'].length, coups: p.coups.length, effets: p.effets.length };
}

const figureDe = (id: string) => figuresDuCalque($('.pions')).get(id) ?? null;

/** La vie d'un texte flottant ; le temps qu'on voie qui prend son tour. */
const VIE_DU_FLOTTANT_MS = 1500, PREND_SON_TOUR_MS = 1500;

/** Le pion `el` porte un texte pendant `ms` millisecondes de l'écran : les noms d'États du plateau se taisent, et rien ne le cache. */
const parler = (el: HTMLElement, ms: number) => { decouvrir($('.pions'), el, ms, differer); for (const q of [el, $('.pions')]) dire(q, ms, differer); };

/** Fait monter `texte` du pion ou de la case `sur`. */
function flotter(sur: HTMLElement | CaseDEffet | null, texte: string, genre: string, couleur = '') {
  if (!sur) return;
  const mot = genre === 'horsDeCombat', ou = sur instanceof HTMLElement && (mot || (/\d/.test(texte) && genre !== 'soin')) ? placeDuChiffre(sur, figuresDuCalque($('.pions')).values(), partentDe($('.pions'), sur), mot ? texte.length * 4 : undefined) : null;
  const retirer = flotterSur($('.pions'), sur instanceof HTMLElement ? sur : placeDuPion(plateau!, sur.x, sur.y, 1, sur.z ?? 0), texte, genre, couleur, ou);
  differer(retirer, VIE_DU_FLOTTANT_MS);
  if (sur instanceof HTMLElement) { parler(sur, VIE_DU_FLOTTANT_MS); if (genre === 'rate') tues.set(sur, performance.now()); }
}

// ─── Les effets d'un pas ──────────────────────────────────────────────────────────────────────────────────────

/** La poussière que soulève un coup lourd, et de combien son éclat passe plus vite : on voit qui le prend. */
const TERRE_BATTUE = '#8a7452', BREF = 1.7, CLAQUE = 3, ROUGE_DE_RAGE = '#c0392b';
/** Ce que le studio joue des pions du plateau ouvert. */
const JOUES: Joues = { joue: (id) => !!plateau && estJoue(figureDe(id)), rampe: (id) => !!plateau && !!figureDe(id)?.matches('.couche'), avantLeTir: (id) => (plateau ? avantLeTir(figureDe(id)) : 0), sElance: (id) => !!plateau && sElance(figureDe(id)), loin: (id, de, pris) => partDuChemin(id, typeof de === 'string' ? de : plateau?.centre(de.x, de.y, 1, de.z ?? 0), pris, (q) => (plateau ? figureDe(q) : null)) };
/** Les millisecondes des effets d'un pas, à la vitesse 1. */
export const dureeDesEffets = (effets: readonly Effet[], libre = false): number => fileDesEffets(effets, libre, JOUES).duree;

/** L'échelle d'un projectile en vol, à celle de sa figurine ; autour de son choc, le temps où une arme passe devant qui elle frappe ; la tête d'un corps debout, en hauteurs de son cœur ; le flanc d'un géant, où porte le coup d'un plus petit. */
const EN_VOL = 1.15, PASSE_DEVANT_MS = 200, SE_DEGAGE_MS = 620, SUR_LA_TETE = 1.4, LE_FLANC = 20;
/** Un trait éclate au pied `p` à `ms` : ce qu'il déchaîne vient après lui. */
const eclater = (p: Point, couleur: string, ms: number, graine: number) => visuel('eclat-magique', p, couleur, 0.3 * aLaMesure(ECHELLE_DES_FIGURINES), ms, graine, 1, p[1], undefined, undefined, { vite: 3 });
/** L'auteur `de` d'un tir ou d'un sort, un arc levé vers le haut de sa cloche, l'envoie à `t0` vers le pied `vers`, et son projectile vole de ses mains à `haut` au-dessus, où il arrive `avant` ce qu'il y déchaîne. */
function envoyer(de: HTMLElement, { trajet, couleur }: { trajet: Trajet | null; couleur: string }, vers: Point, haut: number, t0: number, graine: number, visuel?: VisuelDuRendu | null, plante?: HTMLElement) {
  const s = echelleDe(de), [x, y] = piedDe(de), lance = trajet && (trajet.projectile === 'pierre' || trajet.projectile === 'objet-lance'), arc = estJoue(de) ? tirer(de, trajet?.projectile ?? null, [vers[0] - x, vers[1] - y - (trajet?.projectile === 'fleche' ? 4 * clocheDe(trajet, 0) : 0)], t0, vitesseDuCombat()) : null, vol = trajet && PROJECTILES[trajet.projectile](arc ? [x + arc[0] * s, y + arc[1] * s] : [x + Math.sign(vers[0] - x) * 24 * s, y - (lance ? 72 : 54) * s], [vers[0], vers[1] - haut], { couleur, echelle: EN_VOL * s, graine, dureeMs: dureeDuVol(trajet, visuel) - avantDeFrapper(visuel), cloche: clocheDe(trajet, lance ? Math.hypot(vers[0] - x, vers[1] - y) : 0) });
  if (vol) { peindre(vol, t0); if (plante) peindre(planter(vol, plante), t0 + vol.dureeMs); }
  if (trajet && avantDeFrapper(visuel)) eclater(vers, couleur, t0 + dureeDuVol(trajet, visuel) - avantDeFrapper(visuel), graine);
  if (!estJoue(de)) plusTard(t0, () => animer(de, 'tire'));
}
/** La finesse des marques de l'écran de combat ouvert : l'échelle du plateau à l'écran, fois la densité de l'écran. */
function finesseDesMarques(): number {
  return Math.min(4096 / plateau!.cadrage.largeur, echelleDuCadre() * densiteDeLEcran(window.devicePixelRatio));
}

/** La finesse du calque des effets, qui couvre tout le plateau : celle des marques, bornée aux pixels d'une image. */
function finesseDuCalque(): number {
  const { largeur, hauteur } = plateau!.cadrage;
  return Math.min(finesseDesMarques(), densiteDeLEcran(Infinity, largeur * hauteur));
}

/** Le rang d'un calque des effets : par-dessus les pions, ou au sol, dessous. */
const DESSUS = 3000, AU_SOL = 0, TENDRE_MS = 600;
/** Le calque des effets de rang `rang` de l'écran de combat ouvert, posé sur le plateau à la finesse de son échelle à l'écran. */
function calque(rang: number): CalqueDEffets {
  const r = enCours!, pose = r.calques.get(rang);
  if (pose?.toile.isConnected) return pose;
  const neuf = calqueDEffets($('.plateau'), plateau!.cadrage, finesseDuCalque(), rang);
  neuf.vitesse = vitesseDuCombat();
  r.calques.set(rang, neuf);
  return neuf;
}

/** Pose `dessin` sur le calque dans `ms` millisecondes de l'écran de combat (à la vitesse 1) ; sa toile se tend assez tôt pour ne pas retenir l'image du choc. */
const peindre = (dessin: Dessin, ms: number, rang = DESSUS) => { if (ms > 0) plusTard(Math.max(0, ms - TENDRE_MS), () => calque(rang).poser({ dureeMs: TENDRE_MS + 40, peindre() {} })); plusTard(ms, () => calque(rang).poser(dessin)); };

/** Joue `faire` dans `ms` millisecondes de l'écran de combat (à la vitesse 1) ; « Passer » et la fermeture l'annulent. */
function plusTard(ms: number, faire: () => void) {
  differer(faire, ms / vitesseDuCombat());
}

/** Arrête sur image, `ms` millisecondes de l'écran de combat, le calque et les animations des pions du plateau, pas celles des textes, ni un fondu, qui repartirait de zéro. */
function arreterSurImage(ms: number) {
  const r = enCours!; r.calques.forEach((c) => c.figer(ms / vitesseDuCombat()));
  r.figees.push(...figer($('.plateau'))); plusTard(ms, () => relancer(r.figees));
}

/** Joue le son `son` (aucun : rien) dans `ms` millisecondes de l'écran de combat (à la vitesse 1). */
const sonner = (son: Son | null | undefined, ms: number) => {
  if (son) plusTard(ms, () => sons.jouer(son));
};

/** Le visuel `nom` du rendu, peint au pied `p`, teint de `couleur`, à l'échelle `k`, pour frapper dans `ms`, son sol à la hauteur `sol`, allant `vers` ce pied, `vite`, et moins `avant` qu'il touche, parti d'`ou` est sa source : ce qui passe derrière la figure, sous les pions. */
function visuel(nom: VisuelDuRendu, [x, y]: Point, couleur: string, k: number, frappe: number, graine: number, sens = 1, sol = y, vers?: Point, el?: HTMLElement, { vite = 1, avant = vite, ou }: { vite?: number; avant?: number; ou?: () => Point | null } = {}) {
  const joue: Dessin = VISUELS[nom](x, y, { couleur, echelle: k, graine, sens, sol, vers }), arme = joue.frappeMs ?? 0, touche = arme / avant, ms = frappe - touche;
  const dessin = vite === 1 && avant === 1 ? joue : { ...joue, dureeMs: touche + (joue.dureeMs - arme) / vite, peindre: (ctx: CanvasRenderingContext2D, t: number) => { const la = t < touche ? ou?.() : null, reste = 1 - (t / touche) ** 2; ctx.save(); if (la) ctx.translate((la[0] - x) * reste, (la[1] - y) * reste); joue.peindre(ctx, t < touche ? t * avant : arme + (t - touche) * vite); ctx.restore(); } };
  if (dessin.derriere) peindre({ dureeMs: dessin.dureeMs, peindre: (ctx, t) => dessin.derriere!(ctx, t) }, ms, AU_SOL);
  peindre(dessin, ms); if (el) plusTard(ms, () => teindre(el, dessin, vitesseDuCombat()));
}

/** Les flottants d'un effet sur la figure ou la case `sur`, l'un après l'autre, dans `ms` ; elle se dit hors de combat une fois, quand elle vient de tomber sans pouvoir agir (`gisant`). */
function flottants(sur: HTMLElement | CaseDEffet | null, fs: Extract<Effet, { flottants: unknown }>['flottants'], ms: number) {
  const el = sur instanceof HTMLElement ? sur : null, tombe = !estJoue(el) ? 2 * ECLAIR_MS : el!.matches('.couche') ? DEJA_A_TERRE_MS : TOUCHE_LE_SOL_MS, gisait = !!el?.matches('.gisant, .sorti');
  const tu = (genre: string) => !!el && (genre === 'etat' ? el.matches('.gisant') : genre === 'horsDeCombat' && (gisait || !el.matches('.gisant, .sorti')));
  fs.forEach((f, i) => plusTard(ms + i * ECART_DES_FLOTTANTS_MS + (f.genre === 'horsDeCombat' ? tombe : 0), () => tu(f.genre) || flotter(sur, f.texte, `${f.genre}${f.critique ? ' critique' : ''}`, f.couleur)));
}

/** Un coup : le départ et la fente ou le tir de l'attaquant, le vol, puis l'arrivée sur la cible (son visuel), la cible frappée ou qui se dérobe à l'opposé de l'attaquant, ses
 *  flottants ; une touche arrête le plateau sur image, sauf ceux qu'un même éclat prend d'un coup, un Critique plus longtemps, et l'ébranle. Il ne gagne de terrain qu'une fois son premier coup porté. */
function jouerLeCoup(e: DuCoup, rang: number, t0: number, graine: number) {
  const vers = figureDe(e.vers);
  if (!vers) return;
  const de = e.de === null ? null : figureDe(e.de), pas = enCours!.pas[enCours!.i], apres = pas.effets.slice(rang + 1).find((a): a is DuCoup => a.quoi === 'coup' && a.de === e.de && !a.trajet), suivant = apres ? figureDe(apres.vers) : null;
  const touche = e.issue === 'touche' || e.issue === 'critique', cible = piedDe(vers), s = echelleDe(vers), k = aLaMesure(s), coeur = coeurDe(vers), joues = sansElan(pas.effets, rang, JOUES), vol = volDe(e, joues), elance = !e.trajet && e.de !== null && joues.sElance(e.de), impact = t0 + vol, part = e.trajet ? t0 : t0 + vol - CONTACT_MS, devant = PASSE_DEVANT_MS + ARRET_MS[e.issue] + SE_DEGAGE_MS;
  const sens = orienterLeCoup(de, vers, e.issue);
  let contact: Point = [cible[0], cible[1] - coeur * s];
  if (de) {
    const [px, py] = joues === JOUES ? piedEnRoute(de) : piedDe(de), feu = e.depart?.visuel === 'eclair-de-bouche', cote = sens[0] < 0 ? -1 : 1;
    if (e.depart?.visuel) visuel(e.depart.visuel, feu ? [px + cote * AU_CANON[0] * echelleDe(de), py + AU_CANON[1] * echelleDe(de)] : [px, py], e.couleur, k, part - (e.depart.visuel === 'canalisation' ? prepareDe(e, JOUES) : 0), graine, cote);
    sonner(e.depart?.son, part);
    if (!e.trajet && estJoue(de)) {
      const deHaut = echelleDe(de) > 1.25 * s, main = frapper(de, vers, corpsDe(de, vers, [px, py]), (coeur * s * (deHaut && !vers.matches('.couche') ? SUR_LA_TETE : 1)) / echelleDe(de), t0 + vol, graine, vitesseDuCombat(), { pare: e.issue === 'pare', encore: !!suivant && Math.sign(ecartDe(de, suivant)[0]) === Math.sign(ecartDe(de, vers)[0]), mord: e.arrivee?.visuel === 'machoires', deHaut, ecrase: deHaut && e.issue === 'critique' });
      if (vers.matches('.couche')) contact = surLeGisant(vers);
      else if (main) { if (e.arrivee?.visuel !== 'machoires' && !aCote(de, vers) && Number(de.style.zIndex) < Number(vers.style.zIndex)) peindre(armePardevant(de, () => piedEnRoute(de), echelleDe(de), devant, [cible[0] - 22 * s, cible[1] - hautDe(vers) - 3, 44 * s, 11]), impact - PASSE_DEVANT_MS); const [x, y] = [px + main[0] * echelleDe(de), py + main[1] * echelleDe(de)]; contact = e.arrivee?.visuel === 'machoires' ? [(x + contact[0]) / 2, (y + contact[1]) / 2] : [x, y]; }
    } else if (e.trajet) envoyer(de, e, cible, coeur * s, t0, graine, e.arrivee?.visuel, touche && (e.trajet.projectile === 'fleche' || e.trajet.projectile === 'carreau') && vers.matches('.couche') ? vers : undefined);
    else plusTard(t0, () => fendre(de.querySelector('.figurine')!, sens, CONTACT_MS, vitesseDuCombat()));
  }
  recevoir(vers, e.issue, de ? ecartDe(vers, de)[0] : 0, impact, vitesseDuCombat(), !pas.effets.slice(rang + 1).some((a) => a.quoi === 'coup' && a.vers === e.vers) && pas.plateau.some((c) => c.id === e.vers && seCouche(c, pas.marques[c.id])));
  const croise = e.issue === 'pare' && de ? ouIlPare(vers, impact) : null; if (croise) contact = [(contact[0] + cible[0] + croise[0] * s) / 2, (contact[1] + cible[1] + croise[1] * s) / 2]; else if (de && !e.trajet && s > 1.25 * echelleDe(de)) contact = [cible[0] + Math.max(-LE_FLANC * s, Math.min(LE_FLANC * s, contact[0] - cible[0])), contact[1]];
  /** Un coup sans auteur en suit un autre : on laisse voir ce que celui-ci a fait. */ plusTard(t0 - prepareDe(e, JOUES) + (de ? 0 : 170), () => { const ms = (vol + prepareDe(e, JOUES) + (de ? 1500 : 700)) / vitesseDuCombat(); seRetirer(quiCachent($('.pions'), de, vers, contact), ms, differer); tenirLaScene($('.pions'), [de, vers], ms, differer); });
  plusTard(t0 - prepareDe(e, JOUES), () => { if (de) tues.set(de, performance.now()); vers.classList.add('cible'); if (de && !e.trajet && vers.matches('.couche')) surplomber(de, vers, (vol + prepareDe(e, JOUES) + 500) / vitesseDuCombat()); });
  if (de && !e.trajet && aCote(de, vers)) plusTard(impact - PASSE_DEVANT_MS, () => surplomber(de, vers, devant / vitesseDuCombat()));
  plusTard(impact + 500, () => vers.classList.remove('cible'));
  /** Un caillou, une lame, la massue d'un troll : l'éclat dit la force du coup. */
  const lourd = touche && !!de && !e.trajet && echelleDe(de) > 1.25 * s, mord = e.arrivee?.visuel === 'machoires', force = mord && lourd ? 0.3 : e.trajet && (e.trajet.projectile === 'pierre' || e.trajet.projectile === 'objet-lance') ? 0.55 : de && vers.matches('.couche') ? (e.trajet ? (e.issue === 'critique' ? 0.62 : 0.38) : e.issue === 'critique' && lourd ? 1 : 0.5) : lourd ? 0.5 : e.trajet ? 0.7 : !de && e.issue === 'critique' ? 1.2 : 1;
  if (lourd || (touche && vers.matches('.couche'))) peindre(VISUELS.poussiere(...cible, { couleur: TERRE_BATTUE, echelle: k * (lourd && e.issue === 'critique' ? 1.9 : e.trajet ? 0.95 : 1.35), graine: graine + 2, sens: 1 }), lourd ? impact : impact + ECLAIR_MS, AU_SOL);
  if (lourd || (touche && (de || vers.matches('.couche')))) plusTard(impact + ECLAIR_MS + ARRET_MS[e.issue] + ((lourd || !de) && vers.matches('.couche') ? 100 : 0), () => soulever(vers, 420 / vitesseDuCombat(), vers.matches('.couche') ? (lourd ? 26 : 17) : lourd ? 14 : elance ? 4 : 2, Math.sign(sens[0]) * (vers.matches('.couche') ? (e.trajet ? 13 : 3) : lourd ? 52 : elance ? 30 : e.trajet ? 9 : 17)));
  if (e.arrivee?.visuel) visuel(e.arrivee.visuel, [contact[0], contact[1] + COEUR * s * force], e.couleur, k * force, impact, graine + 1, sens[0] < 0 ? -1 : 1, cible[1], undefined, vers, mord && lourd ? { vite: CLAQUE, avant: 1.2, ou: () => { const g = gueuleDe(de!), [px, py] = piedDe(de!); return g && [px + g[0] * echelleDe(de!), py + g[1] * echelleDe(de!) + COEUR * s * force]; } } : { vite: lourd ? BREF : 1 });
  sonner(e.arrivee?.son, impact);
  plusTard(impact, () => {
    auChoc(de); auChoc(vers); if (de) tues.set(de, performance.now());
    if (touche || !estJoue(vers)) animer(vers, touche ? 'frappe' : 'esquive');
    if (e.issue === 'critique' || lourd) secouer($('.plateau-cadre'), e.issue === 'critique' && lourd ? 12 : 7);
    if (touche) { entamer(vers, resteApres(pas, e)); if (vers.matches('.couche')) { vers.classList.add('emu'); plusTard(900, () => vers.classList.remove('emu')); } }
    if (touche && (de || avantDeFrapper(e.arrivee?.visuel))) plusTard(ECLAIR_MS, () => arreterSurImage(ARRET_MS[e.issue]));
  });
  flottants(vers, e.flottants, impact);
}

/** Une incantation : la canalisation du lanceur, puis, réussie, son arrivée sur la cible ; ses flottants. */
function jouerLIncantation(e: Extract<Effet, { quoi: 'incantation' }>, t0: number, graine: number) {
  const vers = figureDe(e.vers);
  if (!vers) return;
  const de = e.de === null ? null : figureDe(e.de), k = aLaMesure(echelleDe(vers));
  if (de && e.depart?.visuel) visuel(e.depart.visuel, piedDe(de), e.couleur, k, t0 - prepareDe(e, JOUES), graine);
  if (de) {
    sonner(e.depart?.son, t0);
    envoyer(de, { trajet: null, couleur: e.couleur }, piedDe(vers), 0, t0, graine);
  }
  const arrivee = t0 + CRENEAU_MS / 2;
  if (e.arrivee?.visuel) visuel(e.arrivee.visuel, piedDe(vers), e.couleur, k, arrivee, graine + 1, 1, piedDe(vers)[1], undefined, vers);
  sonner(e.arrivee?.son, arrivee);
  flottants(vers, e.flottants, arrivee);
}

/** Quand le coup de chaque pion, son échec, ou la vue qui s'en va, fait taire sa vignette ; celle qui vient de paraître est celle que la vue vient montrer. */
const tues = new WeakMap<HTMLElement, number>(), VIENT_DE_PARAITRE_MS = 250;
/** La vignette que montre chaque pion : une neuve prend sa place. */
const vignettes = new WeakMap<HTMLElement, object>();
/** La peur `e` prend `pris` à `t0` : celui qui la cause se dresse et crie vers eux ; rend le pion, de ceux qu'on voit, au-dessus duquel se dit leur mot, et le milieu où il se dit. */
function faireCrier(e: DuGeste, pris: readonly HTMLElement[], t0: number, graine: number): { au: HTMLElement; ou: Point } {
  const vus = pris.filter((q) => enVue(piedDe(q), AU_BORD)), { milieu, au } = milieuDe(vus.length ? vus : pris), cause = e.cause === null ? null : figureDe(e.cause);
  if (cause) {
    const [x, pied] = piedDe(cause), sens = milieu[0] < x ? -1 : 1, part = t0 - passageDuCri(JOUES.loin(e.de, e.cause!, pris.map((q) => q.dataset.id!))) - LE_CRI_PART_MS;
    plusTard(part, () => { rugir(cause, 0, vitesseDuCombat(), sens); seDresser(cause, 1150 / vitesseDuCombat()); });
    visuel(e.rendu!.visuel!, [x, pied], e.couleur, (aLaMesure(echelleDe(cause)) * (hautDe(cause) + 60)) / 158, part + LE_CRI_PART_MS, graine, sens, pied, milieu);
  }
  return { au, ou: [milieu[0], piedDe(au)[1]] };
}
/** Un geste : sa vignette au-dessus de son auteur, au nom de l'entité qui le cause, et le visuel de son rendu sur lui ; une peur, un mot pour tous ceux qu'elle prend `ensemble`. */
function jouerLeGeste(e: DuGeste, t: number, graine: number, tous: readonly string[], reponse: ReponseAuCri | null = null) {
  const de = figureDe(e.de), t0 = t + (de && e.entite.kind === 'action' && !rugitSurEux(e) && !enVue(piedDe(de), MARGE_D_UNE_ACTION) ? LE_CHAMP_SE_POSE_MS / 2 : 0), peur = e.rendu?.visuel === 'effroi', emeut = peur || e.rendu?.visuel === 'deroute';
  if (emeut && de) { de.classList.add('emu'); plusTard(t0 + 1150, () => de.classList.remove('emu')); }
  /** Qui gît ne sursaute ni ne s'effondre plus : sa marque le dit. */
  const pris = (peur ? tous : [e.de]).flatMap((id) => { const q = figureDe(id); return q && !(emeut && q.matches('.couche')) ? [q] : []; }), dit = peur && pris.length ? faireCrier(e, pris, t0, graine + 1) : null;
  if (!de || (peur ? !dit : !pris.length)) return;
  const k = aLaMesure(echelleDe(de));
  const [x, pied] = piedDe(de), vignette = vignetteDuGeste(0, 0, motDuGeste(e, enCours!.pas[enCours!.i]), { couleur: e.couleur, echelle: k / aLaMesure(1), graine });
  /** Elle suit son auteur qui se déplace, au-dessus de ce qu'il montre encore quand elle paraît. */
  const debut = performance.now() + t0 / vitesseDuCombat();
  let rang: number | null = null, monte = 0, tue: number | null = null;
  /** Qu'un autre se tienne juste derrière, et l'écu qui se fend descend sur son corps. */
  const harangue = e.rendu?.visuel === 'harangue', taille = harangue ? k * hautDe(de) / 98 : k * (hautDe(de) + 60) / 158, crie = harangue || e.rendu?.visuel === 'fureur', serre = emeut && hautDuMot(de, figuresDuCalque($('.pions')).values()) < -100;
  if (e.rendu?.visuel && !peur) visuel(e.rendu.visuel, [x - (crie && de.matches('.couche') ? 12 * regardDe(de) * echelleDe(de) : 0), pied + (serre ? 30 * taille : 0)], e.couleur, crie && de.matches('.couche') ? 0.62 * taille : taille, t0 + (crie ? RUGIT_MS[0] : 0), graine + 1, regardDe(de), pied);
  plusTard(t0, () => { vignettes.set(de, vignette); taire($('.pions'), 140 / vitesseDuCombat(), `[data-de="${CSS.escape(e.de)}"]`); });
  peindre({ ...vignette, peindre(ctx, ms) { if (tue === null && (tues.get(de) ?? 0) > debut + VIENT_DE_PARAITRE_MS) tue = tues.get(de)!; ms = tue === null ? ms : Math.max(ms, 1250 + 2.4 * (performance.now() - tue)); if (rang === null) { rang = flottantsSur($('.pions'), de); monte = dit ? auDessusDe(dit.au) : emeut ? hautDuMot(de, figuresDuCalque($('.pions')).values()) : auDessusDe(de) + (harangue ? L_ARME_LEVEE : 0); } if (vignettes.get(de) !== vignette) return; const [la, pose] = dit?.ou ?? piedEnRoute(de), haut = pose - (rang * 24 + monte + (monte < -100 || !emeut ? 0 : peur ? 14 : 34)) * echelleDe(de); ctx.save(); ctx.translate(la, haut); vignette.peindre(ctx, ms); ctx.restore(); } }, t0);
  plusTard(t0, () => parler(de, vignette.dureeMs / vitesseDuCombat()));
  const cible = e.vers === null ? null : figureDe(e.vers), gite = de.matches('.couche'), tient = mimer(e, de, reponse ? figureDe(reponse.qui) : cible, reponse, t0, vitesseDuCombat()); if (tient) peindre(tient, t0);
  if (e.rendu?.visuel === 'fureur') plusTard(t0, () => { const ms = (gite ? 1900 : 2300) / vitesseDuCombat(), eux = enCours!.pas[enCours!.i].effets.flatMap((a) => (a.quoi === 'geste' && a.cause === e.de ? [figureDe(a.de)] : [])); tenirLaScene($('.pions'), [de, cible, ...eux], ms, differer); seRetirer([...devant($('.pions'), de, cible), ...(cible ? devant($('.pions'), cible, de) : []), ...(gite ? auDessusDuCorps($('.pions'), de, cible) : [])].filter((q) => !eux.includes(q)), (gite ? 1250 : 1700) / vitesseDuCombat(), differer); });
  sonner(e.rendu?.son, t0);
}

/** Une zone : le départ de son auteur, le vol jusqu'à son centre, puis sa nappe sur chacune de ses `cases` où aucun de ses coups ne la peint déjà. */
function jouerLaZone(e: Extract<Effet, { quoi: 'zone' }>, t0: number, graine: number) {
  const de = e.de === null ? null : figureDe(e.de), k = aLaMesure(de ? echelleDe(de) : ECHELLE_DES_FIGURINES), centre = plateau!.centre(e.centre.x, e.centre.y, 1, e.centre.z ?? 0);
  let arrivee = t0;
  if (de) {
    if (e.depart?.visuel) visuel(e.depart.visuel, piedDe(de), e.couleur, k, t0 - prepareDe(e, JOUES), graine);
    sonner(e.depart?.son, t0);
    envoyer(de, e, centre, 0, t0, graine, e.nappe?.visuel);
    if (e.trajet) arrivee += dureeDuVol(e.trajet, e.nappe?.visuel);
  }
  const nappe = e.nappe?.visuel, pas = enCours!.pas[enCours!.i], pris = pas.plateau.filter((p) => pas.effets.some((c) => c.quoi === 'coup' && c.de === e.de && c.vers === p.id && c.arrivee?.visuel === nappe));
  if (nappe) e.cases.filter((c) => !pris.some((p) => p.pos?.[0] === c.x && p.pos[1] === c.y)).forEach((c, i) => visuel(nappe, plateau!.centre(c.x, c.y, 1, c.z ?? 0), e.couleur, k * 0.8, arrivee + (i % 5) * 40, graine + 2 + i));
  sonner(e.nappe?.son, arrivee);
}

/** La traînée d'un déplacement : son son à son départ, et son visuel peint le long des cases de son chemin, de pied en
 *  pied, pendant `dureeMs`, le temps que son pion les parcourt ; aucun sans pion posé. */
function jouerLaTrainee(e: DuDeplacement, t0: number, graine: number, dureeMs: number) {
  sonner(e.trainee?.son, t0);
  const qui = figureDe(e.qui), nom = e.trainee?.visuel;
  if (!qui || !nom) return;
  peindre(TRAINEES[nom](e.cases.map((c): Point => plateau!.centre(c.x, c.y, 1, c.z ?? 0)), { couleur: e.trainee!.couleur, echelle: aLaMesure(echelleDe(qui)), graine, dureeMs }), t0, AU_SOL);
}

/** De combien de cases le pion `el` tient le côté. */
const empreinteDe = (el: HTMLElement): number => enCours!.pas[enCours!.i].plateau.find(({ id }) => id === el.dataset.id)?.empreinte ?? 1;
/** Mène le pion d'un déplacement point par point le long de son chemin, à partir de `t0`, posé d'emblée à son départ s'il
 *  est le premier du pas (`depuisLeDepart`) ; l'étage montré est celui que l'actif gagne, et le
 *  champ le suit ; en retard d'une case, il se rattrape sur la suivante. Sans effet sous `prefers-reduced-motion`. */
function suivreLeChemin(e: DuDeplacement, t0: number, depuisLeDepart: boolean) {
  const el = figureDe(e.qui);
  if (!el || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const sol = plateau!, large = empreinteDe(el);
  const aller = ({ x, y, z = 0 }: CaseDEffet, ms: number) => {
    el.style.transition = ms ? `left ${ms}ms linear, top ${ms}ms linear` : 'none';
    poserALaPlace(el, placeDuPion(sol, x, y, large, z), z);
    if (el.classList.contains('actif') && Number.isInteger(z)) sol.suivre?.([], [x, y, z]);
    for (const pion of figuresDuCalque($('.pions')).values()) poserAuPlan(sol, pion);
  };
  if (depuisLeDepart) { aller(e.cases[0], 0); void el.offsetWidth; }
  const pieds = e.cases.map((c) => placeDuPion(sol, c.x, c.y, large, c.z ?? 0)), volte = deLuiMeme(e) && e.allure !== 'charge' ? seRetourne(el, pieds.map(({ px }) => px)) : 0;
  const elan = elanDe(e, JOUES), duree = dureeDeLaMarche(e, JOUES) - volte, metres = metresDuChemin(e) || 1, debut = performance.now();
  if (elan) plusTard(t0, () => { const duo = duDepart(el); if (!duo) montrerLImpact([piedDe(el)]); else if (enCours!.impact && !duo.every((p) => enVue(p, MARGE_D_UN_GROUPE))) amenerEnVue(duo, true, true); }); t0 += elan + volte;
  /** L'instant où il a couru `m` mètres : une charge part de l'arrêt et accélère. */
  const charge = e.allure === 'charge', au = (m: number) => duree * (m / metres) ** (charge ? 0.78 : 1);
  let m = 0, parcourus = 0;
  if (deLuiMeme(e)) {
    courir(el, e.cases.slice(1).map((c, i) => [au(m += c.metres) - au(m - c.metres), c.metres, pieds[i + 1].px - pieds[i].px]), t0, vitesseDuCombat(), charge);
    for (const { q, i, dx, ecart } of bouscules(el, e.cases.map((c) => plateau!.centre(c.x, c.y, large, c.z ?? 0)), figuresDuCalque($('.pions')).values())) {
      const ms = t0 + au(e.cases.slice(1, i + 1).reduce((d, c) => d + c.metres, 0));
      recevoir(q, 'manque', dx, ms, vitesseDuCombat(), false);
      plusTard(ms - 280, () => ecarter(q, ecart, 1000 / vitesseDuCombat())); plusTard(ms, () => auChoc(q));
    }
  }
  if (el.classList.contains('actif')) plusTard(t0, () => { const suivre = accompagner(el, finDuChemin(enCours!.pas, enCours!.i, e.qui)!, (charge ? 0.75 : 1) * duree / vitesseDuCombat()); plusTard(duree, () => suivre(true)); decouvrir($('.pions'), el, (duree + 1300) / vitesseDuCombat(), differer); });
  /** Qui il va frapper tient la scène avec lui dès son départ. */
  const vise = enCours!.pas.slice(enCours!.i, enCours!.i + 3).flatMap((p) => p.effets).find((a): a is DuCoup => a.quoi === 'coup' && a.de === e.qui);
  if (vise) plusTard(t0 - elan, () => tenirLaScene($('.pions'), [el, figureDe(vise.vers)], (elan + duree + 900) / vitesseDuCombat(), differer));
  for (const c of e.cases.slice(1)) {
    const de = au(parcourus), la = debut + (t0 + au(parcourus + c.metres)) / vitesseDuCombat();
    plusTard(t0 + de, () => aller(c, Math.max(1, la - performance.now())));
    parcourus += c.metres;
  }
}

/** Le champ glisse vers l'arrivée `la` du pion `el`, et vers qui il y frappe, pendant les `dureeMs` de l'écran de sa marche, dès qu'il ne montre plus l'un et
 *  l'autre ; il ne bouge pas tant qu'il les montre, et s'arrête quand le joueur regarde ailleurs. Rend de quoi l'y mettre d'un coup. */
function accompagner(el: HTMLElement, { x, y, z = 0 }: CaseDEffet, dureeMs: number): (arrive: boolean) => void {
  const r = enCours!, champ = $('.champ-de-bataille'), vers = plateau!.centre(x, y, empreinteDe(el), z), debut = performance.now();
  const frappe = r.pas[r.i + 1]?.effets.find((e): e is DuCoup => e.quoi === 'coup' && e.de === el.dataset.id), cible = frappe && figureDe(frappe.vers), eux = cible ? [vers, piedDe(cible)] : [vers];
  let parti: { left: number; top: number; ms: number; tenu: ReturnType<typeof tenirEnVue> } | null = null, court = true;
  const suivre = (arrive: boolean) => {
    if (enCours !== r || r.regarde || !champ.isConnected) return;
    const ms = arrive ? dureeMs : Math.min(dureeMs, performance.now() - debut); court &&= !arrive;
    if (!parti && !(enVue(piedEnRoute(el), MARGE_D_UN_GROUPE) && eux.every((p) => enVue(p, MARGE_D_UNE_ACTION)))) { arreterLaVue(); parti = { left: champ.scrollLeft, top: champ.scrollTop, ms, tenu: tenirEnVue(fenetreDuChamp(), MARGE_D_UN_TOUR, piedEnRoute(el)) }; }
    const la = parti && defilementVers(eux);
    if (parti && la) {
      const u = ms < dureeMs ? adoucie((ms - parti.ms) / (dureeMs - parti.ms)) : 1;
      champ.scrollTo({ ...parti.tenu({ left: parti.left + (la.left - parti.left) * u, top: parti.top + (la.top - parti.top) * u }, piedEnRoute(el)), behavior: 'instant' });
    }
    if (court && (parti || ms < dureeMs)) requestAnimationFrame(() => court && suivre(false));
  };
  suivre(false);
  return suivre;
}

/** Où porte l'effet `e` au plateau ouvert (`impactDe`). */
const impactAuPlateau = (e: Effet, tous?: readonly string[]) => impactDe(e, figureDe, plateau!.centre, tous);

/** Un impact, son auteur devant ceux qu'il prend : le dernier pris sort le premier d'une vue trop étroite pour eux tous. */
const auteurDAbord = (impact: readonly Point[]): Point[] => [...impact.slice(-1), ...impact.slice(0, -1)];
/** Amène l'impact `impact` (`impactDe`) en vue s'il n'y est pas, tant que la vue est tenue : son premier pied, à la marge d'une action ; `tous`, chacun, à la `marge` d'un groupe. */
function montrerLImpact(impact: readonly Point[] | null, tous = false, marge = MARGE_D_UN_GROUPE) {
  if (impact?.length && enCours!.impact && !(tous && impact.length > 1 ? impact.every((p) => enVue(p, marge)) : enVue(impact[0], MARGE_D_UNE_ACTION))) amenerEnVue(impact, true);
}

/** Le pion `el` rugit à `t0` d'où il part, tourné vers `sur`, assez fort pour ébranler le plateau ; son cri passe sur eux et le lance à `elan`. */
function seRuer(el: HTMLElement, { x, y, z = 0 }: CaseDEffet, sur: HTMLElement, t0: number, elan: number, graine: number) {
  const pied = plateau!.centre(x, y, empreinteDe(el), z), sens = piedDe(sur)[0] < pied[0] ? -1 : 1;
  rugir(el, t0, vitesseDuCombat(), sens, elan - t0);
  const taille = (aLaMesure(echelleDe(el)) * (hautDe(el) + 60)) / 158, part = t0 + RUGIT_MS[0];
  visuel('fureur', pied, ROUGE_DE_RAGE, 1.2 * taille, part, graine + 3, sens); visuel('effroi', pied, ROUGE_DE_RAGE, taille, part, graine + 4, sens, pied[1], piedDe(sur)); plusTard(part, () => secouer($('.plateau-cadre'), 4));
}
/** Joue les effets d'un pas, chacun dans son créneau, à la suite ; rend quand chacun commence. */
function jouerLesEffets(effets: readonly Effet[]): readonly number[] {
  const libre = !!plateau!.terrain.libre, { debuts, duree } = fileDesEffets(effets, libre, JOUES), partis = new Set<string>(); let frappe = false;
  if (effets.some((e) => impactAuPlateau(e))) { tenirLaVue(duree + SUITE_DES_EFFETS_MS); dire($('.pions'), duree / vitesseDuCombat() + 900, differer); }
  dUnSeulJet(effets).forEach((e, i) => {
    const t = debuts[i], graine = (enCours!.i + 1) * 101 + i * 7;
    const pris = prisEnsemble(effets, i), approche = approcheDe(effets, i), cadre = cadreDe(effets, i), deZone = zoneDuCoup(effets, i) >= 0;
    if (deZone && e.quoi === 'coup') plusTard(t, () => { const vers = figureDe(e.vers); $('.pions').querySelectorAll('.cible').forEach((q) => q.classList.remove('cible')); vers?.classList.add('cible'); });
    /** Un cri qui vise au-delà de la vue l'y mène, le temps d'y voir son effet. */
    const reponse = reponseAuCri(effets, i), lui = reponse && figureDe(reponse.qui);
    if (lui) plusTard(t + prepareDe(e, JOUES) + LE_CRI_PART_MS, () => montrerLImpact([piedDe(lui)]));
    if (cadre.length || deZone) { if (pris.length) plusTard(deZone ? t - LE_CHAMP_SE_POSE_MS : t, () => montrerLImpact(deZone ? impactAuPlateau(e, pris) : cadre, true)); }
    else if (impactAuPlateau(e) && !(e.quoi === 'geste' && partis.has(e.de)) && !ensemble(e, effets[i - 1]) && !approche) {
      /** Qui tire, lance un sort ou fait peur se voit d'abord, sa cible avec lui : la vue ne bouge plus quand cela part, sauf pour suivre un cri vers ceux qu'elle ne peut montrer avec lui. */
      const prepare = prepareDe(e, JOUES), crie = e.quoi === 'geste' && !!e.cause, deLoin = prepare > 0 && (e.quoi !== 'geste' || crie);
      if (deLoin && !effets.some((_, j) => peurDuCri(effets, j) === i)) plusTard(t, () => montrerLImpact(auteurDAbord(impactAuPlateau(e, pris) ?? []), true, crie ? AU_BORD : e.quoi === 'zone' ? MARGE_D_UN_TOUR : undefined));
      /** Pendant qu'il vise, la vue s'ouvre vers sa cible, lui à son bord. */
      if (e.quoi === 'coup' && deLoin) plusTard(t + prepare - LE_CHAMP_SE_POSE_MS - 60, () => { const vise = figureDe(e.de!), visee = figureDe(e.vers); if (vise && visee && !enVue(piedDe(visee), MARGE_D_UN_DUO)) amenerEnVue([piedDe(vise), piedDe(visee)], true, true); });
      plusTard(e.quoi === 'geste' && !crie ? t : t + prepare + (e.quoi === 'zone' ? 100 : e.quoi === 'coup' ? 20 : 0), () => { const tout = impactAuPlateau(e, pris), zone = e.quoi === 'zone', ou = zone && e.de !== null ? tout!.slice(0, -1) : tout; if (crie) { if (ou && !ou.slice(0, -1).some((p) => enVue(p, MARGE_D_UN_GROUPE))) montrerLImpact(ou.slice(0, -1), true, 0); } else if (!deLoin || !ou || ou.slice(0, zone ? undefined : 1).some((p) => !enVue(p, e.quoi === 'coup' ? MARGE_D_UN_DUO : MARGE_D_UN_GROUPE))) montrerLImpact(ou, zone || e.quoi === 'geste'); });
    }
    if (e.quoi === 'deplacement') {
      const mene = libre || court(e, JOUES), lui = figureDe(e.qui), cede = effets.findIndex((_, j) => approcheDe(effets, j) === e);
      /** Il rugit sur ceux dont le courage cède, s'il ne vient pas de le faire : on le voit prendre son souffle, puis la vue suit son cri. */
      if (cede > i && lui) { const eux = cadreDe(effets, cede), souffle = debuts[cede] - LE_CRI_ARRIVE_MS; plusTard(souffle, () => montrerLImpact([...eux].reverse(), true)); plusTard(debuts[cede], () => montrerLImpact(eux, true)); if (!enCours!.pas[enCours!.i - 1]?.effets.some((a) => rugitSurEux(a) && a.de === e.qui)) seRuer(lui, e.cases[0], figureDe((effets[cede] as DuGeste).de) ?? lui, souffle, t, graine); }
      if (mene) suivreLeChemin(e, t, !partis.has(e.qui));
      partis.add(e.qui);
      return jouerLaTrainee(e, t + elanDe(e, JOUES), graine, mene ? dureeDeLaMarche(e, JOUES) : GLISSE_DU_PION_MS * vitesseDuCombat());
    }
    if ((deZone || e.quoi === 'zone') && pris.length) { const premier = deZone ? i : effets.findIndex((c) => c.quoi === 'coup' && c.vers === pris[0]); rebondir(effets, premier, pris, debuts, graine); }
    /** Ce qui suit la marche de l'un des siens part d'où elle l'a mené ; ce qui suit un coup, à l'heure des horloges que son choc a retenues. */
    const de = 'de' in e ? e.de : null, vers = 'vers' in e ? e.vers : null;
    if (frappe || (e.quoi !== 'geste' && [de, vers].some((id) => id !== null && partis.has(id)))) plusTard(t, () => jouerLEffet(e, i, 0, graine, pris));
    else jouerLEffet(e, i, t, graine, pris);
    frappe ||= e.quoi === 'coup';
  });
  return debuts;
}
/** Le trait de la zone qui prend les `pris` à l'effet de rang `i` y touche à son heure, l'un des `debuts` : ailleurs que là où il a éclaté, son lanceur en envoie un autre vers chacun ; quand ce qu'il déchaîne s'arme avant de frapper, il file de l'un à l'autre. L'arrêt sur image des coups qui tombent pendant qu'il s'arme retient aussi le lanceur : son geste en tient compte. */
function rebondir(effets: readonly Effet[], i: number, pris: readonly string[], debuts: readonly number[], graine: number) {
  const ms = debuts[i] + CONTACT_MS, z = zoneDuCoup(effets, i), zone = effets[z], coup = effets[i];
  if (zone.quoi !== 'zone' || coup.quoi !== 'coup') return;
  const centre = plateau!.centre(zone.centre.x, zone.centre.y, 1, zone.centre.z ?? 0), loin = ailleurs(effets, i, z), sArme = avantDeFrapper(coup.arrivee?.visuel), entre = dUnEclatALAutre(coup.arrivee?.visuel);
  pris.forEach((id, j) => { const q = figureDe(id), avant = j > 0 && sArme ? figureDe(pris[j - 1]) : null, lanceur = zone.de === null ? null : figureDe(zone.de), part = avant ?? lanceur, de = part ? piedDe(part) : centre, vol = avant ? 110 : VOL_AU_LOIN_MS, arrive = ms + j * entre - sArme, arme = avantLeTir(lanceur), leve = arrive - vol - arme; if (q && (avant || loin)) { const [x, y] = piedDe(q), s = echelleDe(q); if (!avant && lanceur) { plusTard(leve, () => tirer(lanceur, zone.trajet!.projectile, [x - de[0], y - de[1]], arme - effets.reduce((d, c, k) => d + (c.quoi === 'coup' && debuts[k] + CONTACT_MS > leve && debuts[k] + CONTACT_MS < leve + arme ? ARRET_MS[c.issue] : 0), 0), vitesseDuCombat())); eclater([de[0], de[1] - 54 * echelleDe(lanceur)], zone.couleur, arrive - vol, graine); } peindre(PROJECTILES[zone.trajet!.projectile]([de[0], de[1] - 54 * s], [x, y - coeurDe(q) * s], { couleur: zone.couleur, echelle: EN_VOL * s, graine: graine + j, dureeMs: vol, cloche: (avant ? 22 : 70) * s }), arrive - vol); } });
}
/** Joue à partir de `t` l'effet `e` de rang `rang` d'un pas, hors un déplacement. */
function jouerLEffet(e: Exclude<Effet, DuDeplacement>, rang: number, t: number, graine: number, tous: readonly string[]) {
  /** Un sort dit son nom dès qu'il s'incante, une Psychologie le sien dès qu'elle emporte l'un des siens contre un autre. */
  const sort = 'depart' in e && e.depart && e.de !== null ? enCours!.pas[enCours!.i].coups.find((c) => c.de === e.de && c.sort)?.sort : undefined;
  const dit: DuGeste | null = sort && 'depart' in e && e.de !== null ? { quoi: 'geste', de: e.de, entite: { kind: 'sort', id: sort }, couleur: e.couleur, rendu: null, cause: null, vers: null } : e.quoi === 'coup' && !e.trajet && e.de !== null ? emporteContreLesSiens(e.de, e.vers, enCours!.pas[enCours!.i]) : null;
  if (dit) jouerLeGeste(dit, t, graine + 3, []);
  if (e.quoi === 'coup') jouerLeCoup(e, rang, t + prepareDe(e, JOUES), graine); else if (e.quoi === 'incantation') jouerLIncantation(e, t + prepareDe(e, JOUES), graine);
  else if (e.quoi === 'zone') jouerLaZone(e, t + prepareDe(e, JOUES), graine);
  else if (e.quoi === 'geste') jouerLeGeste(e, t + prepareDe(e, JOUES), graine, tous, reponseAuCri(enCours!.pas[enCours!.i].effets, rang));
  else if (e.quoi === 'flottant') {
    const figure = e.sur === null ? null : figureDe(e.sur);
    flottants(figure ?? e.case, [e.flottant], t);
    if (e.flottant.genre === 'rate') plusTard(t, () => depiter(figure, vitesseDuCombat()));
  }
  else for (let n = 0; n < e.fois; n++) sonner(e.son, t + n * e.ecartS * 1000);
}

/** Annonce les coups d'arme portés sur une figure de leur propre camp : le fait sur l'attaquant, la cause en ruban. */
function annoncerLesCoupsSurUnAllie(coups: readonly Coup[], quand: ReadonlyMap<string, number>) {
  for (const c of coups) {
    const de = figureDe(c.de), vers = figureDe(c.vers), annonce = de && vers && annonceDuCoupSurUnAllie(c);
    if (annonce) plusTard(quand.get(c.vers) ?? 0, () => { if (annonce.flash) flotter(de, annonce.flash, 'sur-allie'); $('.annonce-du-coup').innerHTML = ruban(esc(annonce.ruban)); });
  }
}

/** Joue en boucle le son de chaque marque des pions `pions` du pas `p` tant qu'elle dure : celui d'une marque neuve
 *  part, celui d'une marque perdue s'arrête. */
function bouclerLesMarques(p: Pas, pions: readonly PionDuPlateau[]) {
  const boucles = enCours!.boucles;
  const voulues = new Map<string, Son>(pions.flatMap((q) => p.marques[q.id].flatMap((m) => (m.son ? [[`${q.id}/${m.id.kind}/${m.id.id}/${m.perte ?? ''}`, m.son] as const] : []))));
  for (const [cle, arreter] of boucles) {
    if (voulues.has(cle)) continue;
    arreter();
    boucles.delete(cle);
  }
  for (const [cle, son] of voulues) if (!boucles.has(cle)) boucles.set(cle, sons.boucler(son));
}

/** Pose sur chacun des `poses`, des pions `pions` du pas `p`, ses marques durables, chacune nommée (`texteDeLaMarque`), à leur finesse
 *  (`finesseDesMarques`), les noms d'un pion écartés de ceux des autres (`ecarterLesNoms`) à la place où il va, voilés quand le champ les coupe
 *  (`voilerLesNomsCoupes`). */
function poserLesMarquesDuPas(p: Pas, pions: readonly PionDuPlateau[], poses = pions, joue = false) {
  for (const q of poses) {
    const el = figureDe(q.id)!, marques = p.marques[q.id];
    const cause = p.effets.flatMap((e) => (e.quoi === 'geste' && e.de === q.id && e.cause ? [figureDe(e.cause)] : []))[0];
    eprouver(el, emoiDe(marques), joue, vitesseDuCombat(), cause ? piedDe(cause)[0] - piedDe(el)[0] : 0);
    poserLesMarques(el, marques.map((m) => ({ texte: texteDeLaMarque(m), couleur: m.couleur, visuel: m.visuel })), { ...piedEtTete(q), jauge: q.couche ? undefined : PIED_DU_PION[1] - hauteurDeLaFigurine(q) - JAUGE_AU_DESSUS, echelle: q.forme?.echelle ?? 1, graine: grainePar(q.id), finesse: finesseDesMarques() });
  }
  ecarterLesNoms(pions.map((q) => {
    const hote = figureDe(q.id)!;
    const echelle = Number(hote.style.getPropertyValue('--s'));
    return { hote, echelle, tete: piedEtTete(q).tete, origine: [Number(hote.dataset.px) - PIED_DU_PION[0] * echelle, Number(hote.dataset.py) - PIED_DU_PION[1] * echelle] };
  }));
  voilerLesNomsCoupes($('.champ-de-bataille'));
}

/** Pose un pas de l'écran de combat ouvert (`poserLePas`), les marques durables de chaque pion (`poserLesMarquesDuPas`) et
 *  le chrome du combat (`poserLeChrome`), l'actif amené en vue quand il change ou change de case, l'impact à sa place (`montrerLImpact`) ; `anime` faux le pose sans jouer ses effets ni ses sons (« Passer »). */
function poserLePasALEcran(p: Pas, anime = true) {
  const r = enCours!, pions = pionsDuPlateau(p);
  const retenus = anime && !r.attente ? impactsDe(p.effets, !!p.terrain.libre, JOUES) : new Map<string, number>();
  r.retenus = retenus;
  const [avant, fenetre] = [plateau, plateau?.cadrage], places = placesDe(anime && plateau ? figuresDuCalque($('.pions')).values() : []);
  plateau = poserLePas($('.plateau'), p, { enJeu: true, retenus });
  if (plateau !== avant) dresserLeSol(plateau);
  else if (plateau.cadrage !== fenetre) suivreLaFenetre(fenetre!);
  const joue = anime && !r.attente; if (joue && !plateau.libre) laisserLaPlace(places, new Set(p.effets.flatMap((e) => (e.quoi === 'deplacement' ? [e.qui] : []))), viseDeLaMarche(r.pas, r.i, p.actif ?? '') === null ? null : p.actif, plateau, p.terrain.metresParCase, vitesseDuCombat(), (bougent) => quandIlsCedent(p.effets, bougent, false, JOUES), plusTard);
  if (plateau.libre) dessinerParACoups('sol', plateau.libre.peindre($('.plateau')));
  poserLesMarquesDuPas(p, pions, pions.filter((q) => !retenus.has(q.id)), joue);
  const actif = pions.find((q) => q.id === p.actif);
  lacherLaVue();
  const bouge = placeDeLActif(p) !== placeDeLActif(r.vus.pas);
  if (bouge) { const lui = pionActif(); r.regarde = false; if (anime && lui) decouvrir($('.pions'), lui, PREND_SON_TOUR_MS / vitesseDuCombat(), differer); }
  if (actif && bouge && !(joue && p.effets.some((e) => impactAuPlateau(e) || e.quoi === 'deplacement' && e.qui === p.actif && court(e, JOUES)))) garderLActifEnVue(anime);
  $('.annonce-du-coup').replaceChildren();
  if (r.vivant) {
    const rang = p['combat.ordre'].find((e): e is Entite => e.type === 'entite' && e.id === `ordre/${p.actif}`);
    const annonce = actif ? `${actif.camp === 'groupe' ? 'Au tour de' : 'Tour adverse :'} ${actif.label}` : '';
    const offres = offresDuDeroule();
    const zonesDuTour = {
      'combat.actif': rang ? [rang] : [],
      'combat.offres': offres.length ? offres : [choix('deroule', t('raccourci.finDeTour'), [{ ...bouton('fin-de-tour', t('raccourci.finDeTour'), { suite: [] }, false, annonce), icone: 'interface/attendre', place: 'fin' }])],
    };
    $('.attente-du-tour').innerHTML = !rang && !offres.length ? '' : enScene() ? tourDeScene(zonesDuTour, dessinsDuPas(p)) : `<div class="scene-fixe">${tourDeCombat(zonesDuTour, dessinsDuPas(p))}</div>`;
  }
  if (joue) {
    bouclerLesMarques(p, pions);
    const debuts = jouerLesEffets(p.effets);
    annoncerLesCoupsSurUnAllie(p.coups, retenus);
    for (const ms of new Set(retenus.values())) { const debut = Math.max(0, ...debuts.filter((t) => t <= ms)); plusTard(debut, () => plusTard(ms - debut + ECLAIR_MS, () => { if (r.retenus === retenus) poserLesRetenus(p, ms); })); }
  }
  if (!retenus.size || !$('.chrome-du-combat').childElementCount) poserLeChrome();
}

/** Montre du pas `p` ce que font à leurs cibles les coups qui arrivent à `ms`, l'éclair du contact déjà peint ; le chrome le dit aussi. */
function poserLesRetenus(p: Pas, ms: number) {
  const { retenus } = enCours!, pions = pionsDuPlateau(p), touches = pions.filter((q) => retenus.get(q.id) === ms);
  for (const q of touches) { retenus.delete(q.id); const el = figureDe(q.id)!, c = p.plateau.find(({ id }) => id === q.id)!; poserLaFigurine(el, c, p.terrain.parLeMonde.includes(c.id), true); poserLEtat(el, c, p, vitesseDuCombat()); }
  poserLesMarquesDuPas(p, pions, touches, true);
  plusTard(ECLAIR_MS, () => { if (enCours!.retenus === retenus) poserLeChrome(retenus); });
}

/** La hauteur de vue où se posent les scènes fixes de l'écran, le chrome du combat, le tour de l'actif et le récit de la
 *  fin : celle des maquettes (`ajusterLaScene`). */
const HAUTEUR_DE_LA_SCENE = 720;

/** Ce que le combat ouvert offre à la place de la fin du tour quand il se déroule sans que le joueur y joue, des pas
 *  restant à poser (l'issue figée d'un combat rejoué, la rencontre vivante en cadence automatique, `combatAutomatique`) :
 *  « Passer » (`offreDePasser`) ; rien sinon. */
const offresDuDeroule = (): Choix[] => {
  const r = enCours!;
  return (!r.vivant || combatAutomatique()) && (r.vivant?.enTrain || r.i < r.pas.length - 1) ? [offreDePasser()] : [];
};

/** Les dessins du pas `p` : ceux de la page, les portraits tirés de ses pions. */
function dessinsDuPas(p: Pas): DessinsDeLHote {
  const pions = new Map(pionsDuPlateau(p).map((q) => [q.id, q]));
  return {
    ...DESSINS_DE_L_ISSUE,
    portrait: (id, taille, choisi) => {
      const q = pions.get(id);
      return q ? portrait(busteDuPion(q), q.camp, { taille, choisi, sien: q.sien }) : '';
    },
  };
}

/** Pose le chrome du combat (`chromeDuCombat` dans sa scène fixe, en scène `teteDeScene`) du pas posé : son round, son ordre du tour, le journal de
 *  la file jusqu'à lui, entier quand le joueur l'ouvre (`journalOuvert`), « Passer » à la place de la fin du tour tant que l'issue figée se déroule (`offresDuDeroule` ; la source vivante le porte au tour de l'actif qu'elle pose sans main), les portraits tirés des pions du pas (`dessinsDuPas`) ; chaque
 *  ligne du journal glosée (`gloser`), la scène ajustée (`ajusterLaScene`), le journal et l'ordre du tour lus de leur pied (`defilerAuPied`), le journal entier
 *  amené en vue là où le chrome défile (au téléphone) ; ceux qui `attendent` leur coup y sont encore comme au pas d'avant, et le journal n'en dit rien. */
function poserLeChrome(attendent: ReadonlyMap<string, number> = new Map()) {
  const r = enCours!, p = r.pas[r.i], avant = attendent.size ? r.pas[r.i - 1] : undefined;
  const lignes = r.pas.slice(0, r.i + (avant ? 0 : 1)).flatMap((q) => q['journal.lignes']), ordre = avant ? p['combat.ordre'].map((e) => (attendent.has(e.id.slice('ordre/'.length)) && avant['combat.ordre'].find(({ id }) => id === e.id)) || e) : p['combat.ordre'];
  const chrome = $('.chrome-du-combat'), montage = [{ ...p, 'combat.ordre': ordre, 'journal.lignes': lignes, 'combat.offres': r.vivant ? [] : offresDuDeroule() }, dessinsDuPas(p), { pressee: r.journalOuvert ? 'journal' : undefined }] as const;
  chrome.innerHTML = enScene() ? teteDeScene(...montage) : `<div class="scene-fixe">${chromeDuCombat(...montage)}</div>`;
  chrome.querySelectorAll<HTMLElement>('[data-piece^="journal"] p').forEach(r.gloser);
  ajusterLaScene(HAUTEUR_DE_LA_SCENE);
  placerLeChamp();
  defilerAuPied(chrome);
  if (r.journalOuvert) chrome.querySelector('[data-piece="journal-entier"]')?.scrollIntoView?.({ block: 'nearest' });
}

/** Le combat ouvert se joue-t-il à la section d'une grande scène (`.en-scene`) ? */
const enScene = (): boolean => !!scene!.closest('.en-scene');

/** Une page tient-elle l'écran de combat ouvert : le récit de sa fin (`GABARITS.recit`), ou la fiche d'un combattant ? */
const recitPose = (): boolean => !!enCours && [...$('.combat-ecran').children].some((e) => (e.classList.contains('main') ? [...e.children] : [e]).some((x) => x.matches('.ecran-plein, .gs-recit, .gs-fiche')));

/** Dit sur l'écran de combat ouvert si une page le tient (`recitPose`), par la classe `recit-pose` de
 *  `.combat-ecran` que lit `pions.css` (un `:has()` y ferait recalculer le style du plateau entier à chaque pas), et pose
 *  alors à l'écran la scène du récit (`ajusterLaScene`). */
function ajusterLeRecit() {
  const pose = $('.combat-ecran').classList.toggle('recit-pose', recitPose());
  placerLeChamp();
  if (pose) ajusterLaScene(HAUTEUR_DE_LA_SCENE);
}

/** Les dessins du récit d'une issue figée (`recitDeLIssue`) : ceux de la page, sans partie dont tirer un portrait. */
const DESSINS_DE_L_ISSUE = dessinsDeLaPage(() => {
  throw new Error('issue figée : aucune partie dont tirer un portrait');
});

/** L'issue de la source figée : son récit (`recitDeLIssue`), sa suite sous la bannière, et le geste qui le ferme, en focus. */
function terminerLeCombat() {
  const f = enCours?.fige;
  if (!f || recitPose()) return;
  $('.combat-ecran').insertAdjacentHTML('beforeend', monterLeGabarit('recit', recitDeLIssue(f.issue, f.suite || null), DESSINS_DE_L_ISSUE));
  ajusterLeRecit();
  scene!.querySelector<HTMLElement>('.combat-ecran .ecran-plein [data-jeu]')!.focus();
}

/** Annule tous les minuteurs de l'écran de combat ouvert, pas suivant et effets, coupe ses sons, relance ce qu'il arrêtait sur
 *  image, retire ses flottants, la marque de ses cibles et son calque. */
function arreterLesEffets() {
  const r = enCours!;
  r.minuteurs.vider();
  r.impact = 0;
  sons.couper();
  r.boucles.clear();
  relancer(r.figees);
  r.scene.querySelectorAll<HTMLElement>('.pion.en-jeu').forEach(immobiliser);
  r.scene.querySelectorAll('.flottant, .repere').forEach((el) => el.remove());
  r.scene.querySelectorAll('.cible, .dit, .en-retrait, .en-vedette, .emu').forEach((el) => el.classList.remove('cible', 'dit', 'en-retrait', 'en-vedette', 'emu'));
  r.calques.forEach((c) => c.toile.remove());
  r.calques.clear();
}

/** Pose le dernier pas de la file sans jouer les effets de ceux qu'il saute, puis la rattrape (`rattraper`) : l'issue de
 *  la source figée, la main de la vivante. */
function passer() {
  const r = enCours!;
  arreterLesEffets();
  while (r.vivant?.enTrain) reprendreLeCoup(r.vivant);
  if (r.i < r.pas.length - 1 || r.retenus.size) {
    r.i = r.pas.length - 1;
    poserDeLaFile(false);
  }
  planifier();
}

/** Ferme l'écran de combat de source figée depuis son issue ; avant elle, ou en source vivante, passe (`passer`). */
export function fermerLeCombat() {
  if (!enCours) return;
  const f = enCours.fige;
  if (!f || !recitPose()) return passer();
  retirerLEcran();
  f.fin();
}

/** Retire l'écran de combat ouvert, laissé sans issue. */
export const laisserLeCombat = (): void => { if (enCours) retirerLEcran(); };

/** Le plateau reste disponible pour le recadrage, sa ville 3D démontée. Un seul écran doit porter le menu du combat. */
function retirerLEcran() {
  arreterLesEffets();
  enCours!.pauseDeScene?.clore();
  plateau?.demonter?.();
  const ecran = enCours!.scene;
  ecran.querySelector('.coin-de-partie')?.remove();
  ecran.hidden = true;
  enCours = null;
  tenirLeCombat(null);
}

/** Les clics des commandes de l'écran de combat ouvert : le rond qui ouvre le menu de la partie, « Reprendre » qui le
 *  referme, la réponse à la demande de quitter (`demanderDeQuitter`), ce qu'un clic change aux options tenues (`clicAuxOptions`), le zoom, l'onglet et la liste de la barre de l'actif
 *  (`barre`), le combattant d'un rang de l'ordre du tour, amené en vue, l'emplacement rapide qu'on garnit (`garnir`), le journal ouvert en entier ou refermé (`poserLeChrome`). */
function cliquer(ev: MouseEvent) {
  const r = enCours!;
  const cible = ev.target as Element;
  const geste = cible.closest<HTMLButtonElement>('[data-geste]:enabled')?.dataset.geste;
  if (geste === OUVRIR_LE_MENU) return tenirLaPause('menu');
  if (refermeLeMenu(geste)) return tenirLaPause(null);
  if (geste === RESTER || cible.classList.contains('voile-du-dialogue')) return demanderDeQuitter(false);
  if (geste === QUITTER) {
    retirerLEcran();
    return r.vivant!.quitter!(r.vivant!.releve.faits);
  }
  if (r.pause !== null) {
    const suite = r.pause === 'menu' ? null : clicAuxOptions(r.pause, ev);
    if (suite) tenirLaPause(suite);
    return;
  }
  const rond = cible.closest<HTMLElement>('[data-zoom]');
  if (rond) return zoom!.zoomer(Number(rond.dataset.zoom));
  const enOrdre = cible.closest<HTMLElement>(RANGS_A_JOUER), sien = enOrdre && figureDe(idDuRang(enOrdre));
  if (sien) {
    menerLaVue();
    amenerEnVue([piedDe(sien)], !enOrdre.dataset.jeu);
  }
  const page = r.vivant && pageAuClic(cible, r.vivant.page);
  if (page) {
    r.vivant!.page = page;
    return rattraper();
  }
  const pris = cible.closest<HTMLElement>('.pion.a-placer')?.dataset.id;
  if (pris) {
    r.vivant!.tenu = pris;
    return offrirLeDeploiement(r.vivant!);
  }
  const presse = cible.closest<HTMLElement>(':is(.main :is([data-piece="socle"], [data-piece="liste"]), .pastilles-entite) :is([data-a="onglet"], [data-element="choix"], [data-element="liste"]):not([aria-disabled="true"])');
  if (presse) {
    const { barre } = r.vivant!;
    const { k, id } = presse.dataset;
    if (k) barre.onglet = `onglet/${k}`;
    barre.liste = k || barre.liste === id ? null : id!;
    barre.garnie = null;
    r.vivant!.refus = null;
    return montrerLaListe();
  }
  const rang = cible.closest<HTMLElement>('.main [data-a="garnir"]')?.dataset.id;
  if (rang) return garnir(r.vivant!.barre.garnie === rang ? null : rang);
  if (!cible.closest('.chrome-du-combat [data-element="entite"][data-id="journal"]')) return;
  r.journalOuvert = !r.journalOuvert;
  poserLeChrome();
}

/** « Échap » : referme ce qui est posé par-dessus le combat, la demande de quitter, la pause, puis la liste ouverte ; désarme le
 *  geste armé ; ferme l'issue lue ; sinon ouvre le menu. */
function echapper() {
  const r = enCours!, v = r.vivant;
  if ($('.dialogues').firstChild) return demanderDeQuitter(false);
  if (r.pause !== null) return tenirLaPause(null);
  if (v && !v.enTrain && v.panneau) return jouerDansLaPartie(() => jouerLeJeu(v.partie, { fiche: null }, v.panneau, v.releve.relever));
  if (v && (v.barre.liste !== null || v.barre.garnie !== null)) return garnir(null);
  if (v && !v.enTrain && gesteArme(v)) return jouerDansLaPartie(() => suivreLeResultat(v, jouerLAppel(v.partie.partie, { type: 'desarmerLeMode', args: [] })));
  return r.fige && recitPose() ? fermerLeCombat() : tenirLaPause('menu');
}

/** Les touches de l'écran de combat ouvert : Échap (`echapper`) ; 1 à 6 pressent la case de ce rang (`TOUCHES_RAPIDES`), à sa place au clavier quelle
 *  que soit la langue, une lettre le geste qui la porte (`data-touche`). MyEdO/game#7796 */
function auClavier(ev: KeyboardEvent) {
  const r = enCours!;
  if (ev.repeat || ev.ctrlKey || ev.altKey || ev.metaKey) return;
  if (ev.key === 'Escape') return echapper();
  if ((ev.target as Element).closest?.('input, select, textarea')) return;
  if (r.pause === null && presserDevant($('.main'), ev)) return;
  const rang = r.pause === null ? /^(?:Digit|Numpad)([1-6])$/.exec(ev.code)?.[1] : undefined;
  if (rang) $('.main').querySelector<HTMLElement>(`.case-r:nth-child(${rang}) button`)?.click();
  else if (r.pause === null) gesteALaTouche($('.main'), nomDeLaTouche(ev))?.click();
}

/** Ouvre l'emplacement rapide `rapide` de l'actif sur ce qu'on y range, à la place de la liste ouverte, ou le referme (`null`). */
function garnir(rapide: string | null) {
  Object.assign(enCours!.vivant!.barre, { liste: null, garnie: rapide });
  montrerLaListe();
}

/** Pose la main, la liste ou la garniture qu'elle ouvre amenée en vue, là où la main défile (au téléphone). */
function montrerLaListe() {
  rattraper();
  $('.main').querySelector('[data-piece="liste"]')?.scrollIntoView?.({ block: 'nearest' });
}
