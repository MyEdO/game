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
import { chromeDuCombat, tourDeCombat } from '../kit/tour';
import { defilerAuPied } from '../kit/listes';
import { poserLesInsecables } from '../kit/survols';
import { combatAutomatique } from './cadence';
import { tenirLeCombat } from './combatALEcran';
import { idDuRang, montrerLaZone, poserLaMain, RANGS_A_JOUER, retirerLaMain } from './mainDuJoueur';
import { offrirLesAretes, offrirLesPortes, porterLesOffresDuChamp } from './offresDuChamp';
import { auDoigt, encore, montrerLaCase } from './toucherDesCases';
import { cleDuJeu } from '../../src/hote/fenetreDeCombat';
import { libelleDeLaSource } from '../../src/hote/desAuJournal';
import { redigerLEntree, texteDeLaMarque } from '../../src/hote/journal';
import { deploiementEnVue, solDuTourEnVue, type CombattantProjete, type SolDuTourEnVue, type ViseeDuSol } from '../../src/hote/projection';
import { esc, jauge, plaque, portrait, rondsDuZoom, ruban } from '../kit/kit';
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
} from '../kit/effets';
import { ecarterLesNoms, poserLesMarques, voilerLesNomsCoupes } from '../kit/etats';
import { glose } from '../kit/textes';
import { OUVRIR_LE_MENU, rondDuMenu } from '../kit/ouverture';
import {
  auxIdsPropres,
  bornesDuZoom,
  CALQUES_DU_SOL,
  dessinerLePlateau,
  ECHELLE_DES_FIGURINES,
  ouvertureDuPlateau,
  PIED_DU_PION,
  placeDuPion,
  PLUS_PRES,
  poserALEchelle,
  TETE,
  villeVueDeHaut,
  type SolDuCombat,
} from './plateau';
import { buste, CADRE, empriseDeLaFigurine, figurine, hauteurDeLaFigurine, jeton, teteDeLaFigurine } from './figures';
import { dessinDeLIcone } from '../../src/hote/icones';
import { dessinsDeLaPage, gloserLeLivre, STOCKAGE_DE_LA_PAGE } from './page';
import { gainDuSon, vitesseDuCombat } from '../../src/hote/preferences';
import { ErreurDeGeste } from '../../src/hote/partie';
import { jouerUnReglage } from '../../src/hote/reglages';
import { reglesDuStockage } from '../../src/hote/reglesMaison';
import { lecteurDeSons, type Son } from '../kit/sons';
import { musique } from './musique';
import { clicAuxOptions, menuDeLaPage, poserLeMenu, poserLesOptions, refermeLeMenu, repriseDuMenu, type OptionsTenues } from './pause';
import { ouvrirLaPauseDeScene, type PartieEnPause } from './pauseDeScene';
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

/** Les pions d'un pas : chaque combattant posé, sauf la monture que son cavalier chevauche encore. */
export const pionsDu = (p: Pick<Pas, 'plateau'>): CombattantProjete[] => p.plateau.filter((c) => c.pos && !p.plateau.some((r) => r.id === c.cavalier && !r.horsCombat));

/** Un pion couché : sa figure tourne de `angle` degrés autour de son pied, vers l'arrière de son camp, puis recule de
 *  `recul` px et se lève de `levee` px (`.couche .corps`, `pions.css`). */
const GISANT = { angle: 84, recul: 28, levee: 6 };
/** La pose couchée d'une figure tournée vers `sens` (1 : vers la droite), sa transformation CSS. */
const poseGisante = (sens: number) => `translate(${-sens * GISANT.recul}px, ${-GISANT.levee}px) rotate(${sens * GISANT.angle}deg)`;
/** Le point `[x, y]` d'une figure (repère de son pied) une fois couchée vers `sens` (`poseGisante`). */
const coucher = ([x, y]: Point, sens: number): Point => {
  const a = (sens * GISANT.angle * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a) - sens * GISANT.recul, x * Math.sin(a) + y * Math.cos(a) - GISANT.levee];
};

/** Le pion gît-il, éteint : resté dans la rencontre (pas `sorti`), il est hors de combat (`horsDAction`). */
export const gisant = (c: CombattantProjete): boolean => !c.sorti && c.horsDAction;

/** La figure du pion est-elle couchée : resté dans la rencontre (pas `sorti`), il gît ou il porte une marque qui couche
 *  son porteur (`MarqueDEtat.couche`) ? */
export const seCouche = (c: CombattantProjete, marques: Pas['marques'][string] = []): boolean => !c.sorti && (gisant(c) || marques.some((m) => m.couche));

/** Pose sur le pion `el` la figurine de `c`, ou son jeton si le monde le porte, redessinée quand change ce dont elle se dessine. */
function poserLaFigurine(el: HTMLElement, c: CombattantProjete, parLeMonde: boolean): void {
  const source = parLeMonde ? jeton(c) : JSON.stringify([c.camp, c.portee, c.forme, c.vue]);
  if (sourcesDesFigurines.get(el) === source) return;
  const dessin = parLeMonde ? source : figurine(c, c.camp === 'heros' ? 'heros' : 'ennemi');
  const svg = el.querySelector(':scope > svg.figurine');
  if (svg) svg.outerHTML = dessin;
  else el.insertAdjacentHTML('afterbegin', dessin);
  sourcesDesFigurines.set(el, source);
}

/** Où un lanceur tient sa ligne, dans le repère de son pied : ses mains, devant lui. */
const MAINS_DU_LANCEUR: Point = [0, -46];
/** Ce dont fléchit une corde tendue, en part de sa longueur. */
const FLECHE_DE_LA_CORDE = 0.06;

/** La corde tendue du grappin `c`, de son anneau (`teteDeLaFigurine`) aux mains de son lanceur, à `[dx, dy]` de son pied
 *  dans son repère : dessinée derrière sa figure (`.corde`), retirée quand personne ne la tient. MyEdO/game#7418 */
function poserLaCorde(el: HTMLElement, c: CombattantProjete, lanceur: Point | null): void {
  el.querySelector(':scope > svg.corde')?.remove();
  if (!lanceur) return;
  const [ax, ay] = teteDeLaFigurine(c, c.camp === 'heros' ? 'heros' : 'ennemi');
  const [bx, by] = [lanceur[0] + MAINS_DU_LANCEUR[0], lanceur[1] + MAINS_DU_LANCEUR[1]];
  const milieu = [(ax + bx) / 2, (ay + by) / 2 + Math.hypot(bx - ax, by - ay) * FLECHE_DE_LA_CORDE];
  const d = [`M${ax},${ay}`, `Q${milieu}`, `${bx},${by}`].join(' ');
  el.insertAdjacentHTML('afterbegin', `<svg class="corde" viewBox="${-PIED_DU_PION[0]} ${-PIED_DU_PION[1]} 100 150" aria-hidden="true"><path class="cerne" d="${d}"/><path d="${d}"/><path class="toron" d="${d}"/></svg>`);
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

/** Chaque navire du plateau `apres` du conteneur `conteneur` que le plateau `avant` dessinait ailleurs au même dessin
 *  (`TerrainEnVue.coques`, son `centre`) : chacun de ses éléments (`data-navire`) reposé d'un coup à son ancienne
 *  place, puis glissé à la nouvelle (`.glisse`, `pions.css`), comme les pions ; un navire qui a viré change de dessin et
 *  se pose à son arrivée. Rien ne glisse sous `prefers-reduced-motion`. */
function glisserLesNavires(conteneur: HTMLElement, avant: SolDuCombat, apres: SolDuCombat): void {
  if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  for (const coque of apres.terrain.coques) {
    const ancienne = avant.terrain.coques.find((c) => c.id === coque.id);
    if (!ancienne || ancienne.dessin.svg !== coque.dessin.svg || ancienne.dessin.miroir !== coque.dessin.miroir) continue;
    const [[ax, ay], [bx, by]] = [apres.pied(...ancienne.centre, 1), apres.pied(...coque.centre, 1)];
    if (ax === bx && ay === by) continue;
    const elements = conteneur.querySelectorAll<SVGGElement>(`:scope > .plateau-sol [data-navire="${CSS.escape(coque.id)}"]`);
    for (const g of elements) g.style.transform = `translate(${+(ax - bx).toFixed(2)}px, ${+(ay - by).toFixed(2)}px)`;
    void conteneur.getBoundingClientRect();
    requestAnimationFrame(() => {
      for (const g of elements) {
        g.classList.add('glisse');
        g.style.transform = '';
        g.addEventListener('transitionend', () => g.classList.remove('glisse'), { once: true });
      }
    });
  }
}

/** Les figurines du calque des pions `calque`, par id de pion : ses enfants `.pion` (`poserLePas`). */
const figuresDuCalque = (calque: HTMLElement): Map<string, HTMLElement> =>
  new Map([...calque.children].flatMap((el) => (el instanceof HTMLElement && el.classList.contains('pion') ? [[el.dataset.id!, el] as const] : [])));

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

/** Ce dont un pion hors du plan montré passe derrière les autres. */
const RANGS_DU_PLAN = 1e6;

/** Ce que le cadre d'une figurine descend sous son pied. */
const CADRE_SOUS_LE_PIED = CADRE.hauteur + CADRE.y;
/** La place de la jauge d'un pion et de sa marque d'actif au-dessus de sa tête (`.pv-fig`, `pions.css`), en unités de la figurine. */
const JAUGE = { demi: 21, dessus: 42, dessous: 6 };

/** Pose le pion `el` à sa `place`, à l'étage `z`. */
function poserALaPlace(el: HTMLElement, place: ReturnType<typeof placeDuPion>, z: number) {
  Object.assign(el.dataset, { px: String(place.px), py: String(place.py), rang: String(place.rang), z: String(z) });
  el.style.left = `${place.gauche}px`;
  el.style.top = `${place.haut}px`;
}

/** Estompe le pion `el` derrière les autres si la coupe ne montre pas son étage (`SolDuCombat.auPlan`), et le range à sa
 *  profondeur. */
function poserAuPlan(sol: SolDuCombat, el: HTMLElement) {
  const horsPlan = sol.auPlan?.(Number(el.dataset.z)) === false;
  el.classList.toggle('hors-plan', horsPlan);
  el.style.zIndex = String(Number(el.dataset.rang) - (horsPlan ? RANGS_DU_PLAN : 0));
}

/** Les cadres posés devant les pions (`poserCeQuiCache`), par pion, et le dessin de chacun. */
const devantures = new WeakMap<HTMLElement, { cadre: SVGSVGElement; dessin: string }>();

/** Repasse sur le pion `el` du calque `calque`, posé sur `sol` à la case `pos`, ce qui s'y dresse devant lui
 *  (`SolDuCombat.devant`), à demi (`.devant`, `pions.css`), sans couvrir sa jauge ni sa marque d'actif. */
function poserCeQuiCache(calque: HTMLElement, sol: SolDuCombat, el: HTMLElement, c: CombattantProjete, echelle: number, cle: string): void {
  const [x, y, z] = c.pos!;
  const { largeur, hauteur } = empriseDeLaFigurine(c);
  const [px, py] = [Number(el.dataset.px), Number(el.dataset.py)];
  const enBas = CADRE_SOUS_LE_PIED * echelle;
  const boite = { x: px - (largeur * echelle) / 2, y: py + enBas - hauteur * echelle, largeur: largeur * echelle, hauteur: hauteur * echelle };
  const dessin = sol.devant?.(x, y, c.empreinte, z, boite) ?? '';
  const avant = devantures.get(el);
  if (!dessin) {
    avant?.cadre.remove();
    devantures.delete(el);
    return;
  }
  const cadre = avant?.cadre ?? document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  if (!avant) {
    cadre.classList.add('devant');
    cadre.setAttribute('aria-hidden', 'true');
    calque.append(cadre);
  }
  if (avant?.dessin !== dessin) cadre.innerHTML = auxIdsPropres(dessin, cle);
  devantures.set(el, { cadre, dessin });
  cadre.setAttribute('viewBox', `${boite.x} ${boite.y} ${boite.largeur} ${boite.hauteur}`);
  const tete = (hauteur - CADRE_SOUS_LE_PIED - hauteurDeLaFigurine(c)) * echelle;
  const [g, d] = [boite.largeur / 2 - JAUGE.demi * echelle, boite.largeur / 2 + JAUGE.demi * echelle];
  const [h, b] = [tete - JAUGE.dessus * echelle, tete - JAUGE.dessous * echelle];
  Object.assign(cadre.style, {
    left: `${boite.x}px`, top: `${boite.y}px`, width: `${boite.largeur}px`, height: `${boite.hauteur}px`, zIndex: el.style.zIndex,
    clipPath: `path(evenodd, "M0,0H${boite.largeur}V${boite.hauteur}H0ZM${g},${h}H${d}V${b}H${g}Z")`,
  });
}

/** Pose le pas `pas` dans le conteneur `conteneur` (un `.plateau`) : son plateau, redessiné si
 *  le terrain a changé (`SolDuCombat.reprendre`), puis chaque pion à sa case (`data-id`, `data-px`/`data-py` : son centre au sol), créé à sa
 *  première pose, retiré quand le pas ne le montre plus, réduit à son jeton (`jeton`) pour un corps que le plateau
 *  montre lui-même (`TerrainEnVue.parLeMonde`), sa corde tendue s'il est une ligne tenue (`poserLaCorde`), avec son nom en bulle, sa jauge de Blessures et sa marque
 *  d'actif, sans jauge pour un corps qui n'a pas de Blessures (`pb` à 0 au plus), estompé derrière les autres à un étage que
 *  la coupe ne montre pas (`SolDuCombat.auPlan`) ; sans le dessin de la carte si `dessine` est faux ; rend le sol posé. */
export function poserLePas(conteneur: HTMLElement, pas: PlateauDuPas, { dessine = true } = {}): SolDuCombat {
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
    devantures.get(el)?.cadre.remove();
    el.remove();
  }
  for (const c of pions) {
    let el = figures.get(c.id);
    if (!el) {
      el = document.createElement('div');
      el.dataset.id = c.id;
      el.className = `pion camp-${c.camp}`;
      calque.append(el);
    }
    poserLaFigurine(el, c, pas.terrain.parLeMonde.includes(c.id));
    const [x, y, z] = c.pos!;
    const place = placeDuPion(plateau, x, y, c.empreinte, z, c.rayonM, c.avance);
    el.style.transition = '';
    poserALaPlace(el, place, z);
    poserAuPlan(plateau, el);
    const echelle = c.vue ? ECHELLE_DES_FIGURINES : place.echelle;
    el.style.setProperty('--s', String(echelle));
    if (dessine && !pas.terrain.parLeMonde.includes(c.id)) poserCeQuiCache(calque, plateau, el, c, echelle, cleDuPlateau(conteneur));
    const tenue = pions.find((l) => l.id === c.lanceur);
    const mains = tenue && placeDuPion(plateau, tenue.pos![0], tenue.pos![1], tenue.empreinte, tenue.pos![2], tenue.rayonM, tenue.avance);
    poserLaCorde(el, c, mains ? [(mains.px - place.px) / place.echelle, (mains.py - place.py) / place.echelle] : null);
    el.classList.toggle('gisant', gisant(c));
    el.classList.toggle('inapercu', c.inapercu !== null);
    el.classList.toggle('couche', seCouche(c, pas.marques[c.id]));
    el.style.setProperty('--gisant', poseGisante(c.camp === 'heros' ? 1 : -1));
    el.classList.toggle('sorti', c.sorti);
    el.classList.toggle('sans-blessures', c.pb[1] === 0 || (pas.terrain.parLeMonde.includes(c.id) && c.pb[0] === c.pb[1]));
    el.classList.toggle('actif', c.id === pas.actif);
    el.dataset.bulle = c.nom;
    el.style.setProperty('--haut', `${hauteurDeLaFigurine(c) + 14}px`);
    if (!el.querySelector('.pv-fig')) el.insertAdjacentHTML('beforeend', '<span class="pv-fig"><i></i></span>');
    el.querySelector<HTMLElement>('.pv-fig i')!.style.width = `${(100 * Math.max(0, c.pb[0])) / Math.max(1, c.pb[1])}%`;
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
}

/** Ce que l'écran de combat a posé du pas `pas` : ses longueurs de lignes du journal, de coups et d'effets (`poserDeLaFile`). */
interface Vus { pas: Pas | null; journal: number; coups: number; effets: number }

/** Rien n'est encore posé. */
const RIEN_DE_VU: Vus = { pas: null, journal: 0, coups: 0, effets: 0 };

/** L'écran de combat ouvert : ses défauts surchargés, sa file de pas et sa source, figée ou vivante, le rang du pas posé et ce
 *  qui en est posé, le journal ouvert en entier (`journalOuvert`), la pause (`pause` : le menu de la partie, ou les options qu'il ouvre, telles qu'il les tient) et celle d'un jeu en scène (`pauseDeScene`), le minuteur du pas suivant, celui qui rend la vue tenue sur un impact (`tenirLaVue`, 0 sans), tous ses minuteurs en vol (`differer`), que
 *  `arreterLesEffets` annule ensemble, l'avis posé tant que le sol se dresse (`attente`, `dresserLeSol`), le calque qui peint les effets sur le plateau, les animations des pions arrêtées
 *  sur image, l'arrêt du son en boucle de chaque marque qui dure, par sa clé (`bouclerLesMarques`) ; au sol d'un combat sans
 *  cases, ses dessins en train (`dessinerParACoups`), ce que l'actif du joueur peut en faire (`porterLeTour`) et le point visé
 *  (`viserLeSol`) ; si le joueur `regarde` ailleurs que son actif, la vue menée par lui ; où finit le défilement qui l'a amenée (`amenerEnVue`), `null` quand le joueur ou le zoom l'a reprise ; l'instant où la main a été posée (ms). */
let enCours: (Required<Pick<CombatDuProjet, 'gloser' | 'stockage'>> & {
  scene: HTMLElement; pas: Pas[]; fige: SourceFigee | null; vivant: Vivant | null; i: number; vus: Vus; journalOuvert: boolean; pause: 'menu' | OptionsTenues | null; pauseDeScene: ReturnType<typeof ouvrirLaPauseDeScene> | null; minuteur: number; impact: number;
  minuteurs: Set<number>; attente: HTMLElement | null; calque: CalqueDEffets | null; figees: Animation[]; boucles: Map<string, () => void>;
  travaux: Map<string, Iterator<void, void>>; tour: SolDuTourEnVue | null; vise: { x: number; y: number } | null; regarde: boolean; amenee: { left: number; top: number } | null; mainPosee: number;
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

/** Un pion du plateau : un combattant projeté posé sur une case (`CombattantProjete`), gisant s'il est hors de combat
 *  (`gisant`). */
interface PionDuPlateau extends Pick<CombattantProjete, 'portee' | 'forme' | 'vue'> {
  id: string;
  label: string;
  camp: 'heros' | 'ennemi';
  pv: number;
  max: number;
  x: number;
  y: number;
  z: number;
  hors: boolean;
  /** Sa figure est couchée (`seCouche`). */
  couche: boolean;
}

/** Les pions du plateau d'un pas, du camp des héros ou de leurs adversaires. */
function pionsDuPlateau(p: Pas): PionDuPlateau[] {
  return pionsDu(p).map((c) => ({
    id: c.id, label: c.nom, camp: c.camp === 'heros' ? 'heros' : 'ennemi', pv: Math.max(0, c.pb[0]), max: c.pb[1],
    x: c.pos![0], y: c.pos![1], z: c.pos![2], hors: gisant(c), couche: seCouche(c, p.marques[c.id]), portee: c.portee, forme: c.forme, vue: c.vue,
  }));
}

/** Ce que l'écran de combat annonce d'un coup d'arme porté sur une figure de son propre camp (`allie`), `null` pour tout autre
 *  coup : le fait (`flash`, s'il touche), et pour ruban la ligne rédigée de ce coup, seule à en dire la cause (tir
 *  dévié…). */
export function annonceDuCoupSurUnAllie(c: Coup, allie: boolean): { flash: string | null; ruban: string } | null {
  const ruban = c.coup && redigerLEntree(c.coup);
  if (!allie || c.genre === 'spell' || c.de === c.vers || !ruban) return null;
  return { flash: c.touche ? 'Touche un allié !' : null, ruban };
}

/** Les dessins des ronds du zoom de l'écran de combat. */
const DESSINS_DU_ZOOM = { zoomAvant: dessinDeLIcone('interface/zoom-avant'), zoomArriere: dessinDeLIcone('interface/zoom-arriere') };
/** La place des ronds du zoom sur la scène fixe du kit (1280 × 720), au bord droit entre le journal (`CADRES.journal`)
 *  et la fin du tour (`CADRES['fin-du-tour']`), hors de tout rect du chrome. */
const PLACE_DU_ZOOM: Rect = [1208, 460, 48, 108];

/** L'échelle du plateau de l'écran de combat (`cadrerLePlateau`). */
export function mettreALEchelle() {
  const cadrePlateau = scene?.querySelector<HTMLElement>('.plateau-cadre');
  if (cadrePlateau && plateau && zoom) {
    poserLeChampSousLOrdre();
    cadrerLePlateau(cadrePlateau, plateau, zoom);
    garderLActifEnVue();
  }
}

/** Pose le haut du champ sous l'ordre des tours quand il tient la largeur de l'écran, en haut de l'écran sous le récit de la
 *  fin (`recitPose`), sans bouger ce que le champ montre. */
function poserLeChampSousLOrdre() {
  const champ = $('.champ-de-bataille');
  const cadre = champ.parentElement!.getBoundingClientRect();
  const rect = (s: string) => scene?.querySelector<HTMLElement>(s)?.getBoundingClientRect();
  const ordre = rect('#ordre'), chrome = rect('.chrome-du-combat');
  const haut = ordre && chrome && !recitPose() && ordre.width > cadre.width / 2 ? Math.max(0, Math.round(Math.min(ordre.bottom, chrome.bottom) - cadre.top)) : 0;
  const avant = champ.offsetTop;
  if (haut === avant) return;
  champ.style.top = `${haut}px`;
  champ.scrollTop += haut - avant;
}

/** La droite du champ `champ` que couvre la fenêtre d'un jet posée au bord de l'écran. */
function droiteCouverte(champ: HTMLElement): number {
  const cadre = champ.getBoundingClientRect(), panneau = scene?.querySelector<HTMLElement>('.main .gs-fenetre > .gs-panneau')?.getBoundingClientRect();
  return panneau && panneau.width && panneau.left > cadre.left + cadre.width / 2 ? Math.max(0, cadre.right - panneau.left) : 0;
}

/** Le bas du champ `champ` que la main laisse voir, depuis son haut : au-dessus d'elle quand elle est au pied de l'écran,
 *  sinon de sa barre ou de sa fenêtre, tout entier quand celle-ci en tient la droite (`droiteCouverte`). */
function basDegage(champ: HTMLElement): number {
  if (droiteCouverte(champ)) return champ.clientHeight;
  const cadre = champ.getBoundingClientRect();
  const rect = (s: string) => scene?.querySelector<HTMLElement>(s)?.getBoundingClientRect();
  const main = rect(':is(.main, .attente-du-tour):has(#barre, #jet)'), barre = rect(':is(.main, .attente-du-tour) :is(#barre, #jet, .gs-fenetre > .gs-panneau)');
  return champ.clientHeight - (main && main.top > cadre.top ? cadre.bottom - main.top : barre?.height ?? 0);
}

/** La gauche du champ `champ` que l'ordre des tours couvre, quand il en tient la colonne. */
function gaucheCouverte(champ: HTMLElement): number {
  const cadre = champ.getBoundingClientRect(), ordre = scene?.querySelector<HTMLElement>('#ordre')?.getBoundingClientRect();
  return ordre && ordre.width && ordre.width < Math.min(ordre.height, cadre.width / 2) ? Math.max(0, ordre.right - cadre.left) : 0;
}

/** Amène les pieds `pieds` (`piedDe`) au milieu de ce que la main laisse voir du champ : l'ensemble s'il y tient, sinon le
 *  premier. */
function amenerEnVue(pieds: readonly Point[], anime: boolean) {
  const champ = $('.champ-de-bataille'), cadre = $('.plateau-cadre');
  if (!champ.clientWidth) return;
  const k = echelleDuCadre(), bas = basDegage(champ), couverte = gaucheCouverte(champ), largeur = champ.clientWidth - couverte - droiteCouverte(champ), { x, y } = plateau!.cadrage;
  const { emprise: e } = ouvertureDuPlateau(pieds, { largeur, hauteur: bas });
  if (pieds.length > 1 && (e.largeur * k > largeur || e.hauteur * k > bas)) return amenerEnVue([pieds[0]], anime);
  const amenee = {
    left: cadre.offsetLeft + (e.x + e.largeur / 2 - x) * k - couverte - largeur / 2,
    top: cadre.offsetTop + (e.y + e.hauteur / 2 - y) * k - bas / 2,
  };
  enCours!.amenee = amenee;
  champ.scrollTo({ ...amenee, behavior: anime && !mouvementReduit() ? 'smooth' : 'auto' });
}

/** Le milieu de la figurine de pied `pied` est-il dans ce que la main laisse voir du champ, là où il s'arrête de défiler (`amenee`) ? */
function enVue([px, py]: Point): boolean {
  const champ = $('.champ-de-bataille'), cadre = $('.plateau-cadre'), k = echelleDuCadre(), { x, y } = plateau!.cadrage;
  const { left, top } = enCours!.amenee ?? { left: champ.scrollLeft, top: champ.scrollTop };
  const gauche = cadre.offsetLeft + (px - x) * k - left, haut = cadre.offsetTop + (py - TETE / 2 - y) * k - top;
  return gauche >= gaucheCouverte(champ) && gauche <= champ.clientWidth - droiteCouverte(champ) && haut >= 0 && haut <= basDegage(champ);
}

const pionActif = () => scene?.querySelector<HTMLElement>('.pion.actif') ?? null;

function garderLActifEnVue(anime = false) {
  const actif = pionActif();
  if (actif && plateau) amenerEnVue([piedDe(actif)], anime);
}

/** Un geste de l'actif attend-il sa cible, ou l'endroit où il se joue (ce que `desarmerLeMode` désarme) ? */
const gesteArme = (v: Vivant): boolean => {
  const { battle, localIntent } = v.partie.partie.etat();
  return localIntent !== null || !!battle?.action;
};

/** Garde en vue ce que la barre demande : l'actif, ou les cibles du geste armé (`gesteArme`), la plus
 *  proche de lui en premier, amenés quand le champ n'en montre aucun, l'actif tant que le joueur ne regarde pas ailleurs. La fenêtre
 *  d'un jet montre ses `jeteurs` et l'actif ; toute autre fenêtre, ou un impact, laisse la vue où elle est. */
function suivreLaMain(anime = false, jeteurs: readonly string[] = []) {
  if (enCours!.impact) return;
  if (!scene!.querySelector('.main #barre')) {
    const duel = [...$('.pions').querySelectorAll<HTMLElement>('.pion')].filter((e) => jeteurs.includes(e.dataset.id ?? '')).concat(pionActif() ?? []).map(piedDe);
    return jeteurs.length && $('.main').querySelector('.gs-fenetre') && !duel.every(enVue) ? amenerEnVue(duel, anime) : undefined;
  }
  const cibles = gesteArme(enCours!.vivant!) ? [...$('.pions').querySelectorAll<HTMLElement>('.pion.ciblable')].map(piedDe) : [];
  const actif = pionActif();
  if (!cibles.length) return enCours!.regarde || (actif && enVue(piedDe(actif))) ? undefined : garderLActifEnVue(anime);
  if (cibles.some(enVue)) return;
  const [ax, ay] = actif ? piedDe(actif) : cibles[0];
  const loin = ([x, y]: Point) => Math.hypot(x - ax, y - ay);
  amenerEnVue(cibles.sort((a, b) => loin(a) - loin(b)), true);
}

/** Rend la vue tenue sur un impact, là où elle est. */
function lacherLaVue() {
  const r = enCours!;
  clearTimeout(r.impact);
  r.minuteurs.delete(r.impact);
  r.impact = 0;
}

/** Laisse la vue au joueur jusqu'à ce que l'actif change ou bouge. */
function menerLaVue() {
  lacherLaVue();
  enCours!.regarde = true;
  enCours!.amenee = null;
}

/** Tient la vue aux impacts d'un pas pendant `ms` millisecondes de l'écran de combat, puis la rend à la main. */
function tenirLaVue(ms: number) {
  lacherLaVue();
  enCours!.impact = differer(() => {
    enCours!.impact = 0;
    suivreLaMain(true);
  }, ms / vitesseDuCombat());
}

/** Cadre le plateau `plateau` dans son cadre `cadrePlateau` au zoom `zoom` de son champ : à l'échelle de son ouverture
 *  dans le champ (`ouvertureDuPlateau`), fois le cran du joueur, et le champ défile jusqu'au milieu de l'emprise des
 *  pions, dans la part que la main (`basDegage`) et l'ordre (`gaucheCouverte`) laissent voir ; quand elle n'y tient pas, jusqu'au milieu de celle du groupe. */
function cadrerLePlateau(cadrePlateau: HTMLElement, { cadrage: { x, y }, recul }: SolDuCombat, zoom: ReturnType<typeof zoomDuChamp>) {
  const champ = cadrePlateau.parentElement!, gauche = gaucheCouverte(champ);
  const entier = { largeur: champ.clientWidth - gauche, hauteur: champ.clientHeight }, vu = { ...entier, hauteur: basDegage(champ) }, bornes = { loin: recul.ouverture / ECHELLE_DES_FIGURINES, pres: PLUS_PRES };
  const pieds = (pions: string) => [...cadrePlateau.querySelectorAll<HTMLElement>(`.pions > ${pions}`)].map(piedDe);
  const tous = ouvertureDuPlateau(pieds('.pion'), entier, bornes), groupe = pieds('.pion.camp-heros');
  const k = zoom.cadrer(tous.k);
  const tient = tous.emprise.largeur * k <= vu.largeur && tous.emprise.hauteur * k <= vu.hauteur;
  const { emprise } = tient || !groupe.length ? tous : ouvertureDuPlateau(groupe, vu, bornes);
  champ.scrollLeft = cadrePlateau.offsetLeft + (emprise.x + emprise.largeur / 2 - x) * k - gauche - vu.largeur / 2;
  champ.scrollTop = cadrePlateau.offsetTop + (emprise.y + emprise.hauteur / 2 - y) * k - vu.hauteur / 2;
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
  enCours!.calque?.toile.remove();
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
function differer(f: () => void, ms: number): number {
  const enVol = enCours!.minuteurs;
  const id = window.setTimeout(() => {
    enVol.delete(id);
    f();
  }, ms);
  enVol.add(id);
  return id;
}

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
    const rapide = (ev.target as Element).closest<HTMLElement>('.main [data-menu]')?.dataset.menu;
    if (!rapide || enCours?.scene !== ecran || enCours.pause !== null) return;
    ev.preventDefault();
    garnir(rapide);
  });
  addEventListener('keydown', (ev) => { if (enCours?.scene === ecran) auClavier(ev); }, { signal: vie });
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
    <div class="chrome-du-combat"><div class="scene-fixe"></div></div>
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
      if (r?.scene !== scene) return;
      r.amenee = null;
      if (!r.vus.pas) return;
      if (r.calque) r.calque.finesse = finesseDuCalque();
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
  const etat = { scene: ecran, gloser, stockage, i: 0, vus: RIEN_DE_VU, journalOuvert: false, pause: null, pauseDeScene: null, minuteur: 0, impact: 0, minuteurs: new Set<number>(), attente: null, calque: null, figees: [], boucles: new Map(), travaux: new Map(), tour: null, vise: null, regarde: false, amenee: null, mainPosee: -Infinity };
  if (!vivante) {
    enCours = { ...etat, pas: source.issue.pas, fige: source, vivant: null };
    tenirLeCombat(ecran);
    poserLeRondDuMenu();
    poserDeLaFile();
    mettreALEchelle();
    return planifier();
  }
  const releve = releveDuCombat(source.partie);
  const v: Vivant = { ...source, enTrain: null, releve, clore: temoinDeLaRencontre(source.partie.partie.etat()), close: null, panneau: null, refus: null, retenue: null, tenu: null, aRetenir: new Set(), barre: { actif: null, onglet: null, liste: null, garnie: null } };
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
  const r = enCours!;
  const v = r.vivant;
  try {
    const reprise = jouerUnReglage(r.stockage, reglesDuStockage(r.stockage), reglage, v?.partie.partie ?? null).reprise;
    if (v && reprise) jouerDansLaPartie(() => suivreLeResultat(v, reprise));
  } catch (e) {
    if (!(e instanceof ErreurDeGeste)) throw e;
  }
  if (enCours !== r) return;
  sons.reaccorder();
  musique.reaccorder();
  if (r.calque) r.calque.vitesse = vitesseDuCombat();
  tenirLaPause(r.pause);
}

/** Le temps d'un pas après ses effets. */
const SUITE_DES_EFFETS_MS = 380;

/** La durée d'un pas : le temps de ses effets, un mouvement, ou un battement bref. */
function dureeDuPas(p: Pas, avant: Pas | null): number {
  const bouge = !!avant && pionsDuPlateau(p).some((q) => { const a = pionsDuPlateau(avant).find((x) => x.id === q.id); return a && (a.x !== q.x || a.y !== q.y || a.z !== q.z); });
  const effets = dureeDesEffets(p.effets, !!p.terrain.libre);
  const base = effets ? SUITE_DES_EFFETS_MS + effets : bouge ? 520 : p.actif !== avant?.actif ? 420 : 160;
  return base / vitesseDuCombat();
}

/** Pose le pas suivant de la file à la fin de la durée du pas posé ; la file rattrapée, la rattrape (`rattraper`) ; rien
 *  tant que la pause est posée ou que le sol se dresse. */
function planifier() {
  const r = enCours!;
  clearTimeout(r.minuteur);
  r.minuteurs.delete(r.minuteur);
  if (r.pause !== null || r.attente) return;
  menerLaPartie();
  if (r.i >= r.pas.length - 1) return rattraper();
  const p = r.pas[r.i];
  r.minuteur = differer(() => {
    r.i++;
    poserDeLaFile();
    planifier();
  }, dureeDuPas(p, r.pas[r.i - 1] ?? null));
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
  const pion = ev && (ev.target as Element).closest<HTMLElement>('.pion.camp-ennemi:not(.gisant)');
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
  const seul = scene?.querySelector<HTMLButtonElement>('.main :is(.fenetre-nue, .gs-fenetre:is(.nue, .lue)) [data-jeu]:enabled');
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
    const { jeteurs, aRetenir } = poserLaMain($('.plateau'), $('.chrome-du-combat'), $('.main'), v.partie, v.panneau, v.refus, v.dessins, v.retenue, v.barre.liste ?? v.barre.onglet ?? undefined, v.barre.garnie);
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
    else cadrerLePlateau($('.plateau-cadre'), plateau!, zoom!);
    passerLaPauseNue();
    return ajusterLeRecit();
  }
  retirerLEcran();
  v.fin(v.releve.issue(v.close));
}

/** Pose le pas de rang `i` de la file (`poserLePasALEcran`), ou, déjà posé, la queue de coups et d'effets que le relevé y a
 *  fusionnée depuis (`releveDesPas`) ; `anime` faux le pose sans jouer ses effets ni ses sons. */
function poserDeLaFile(anime = true) {
  const r = enCours!;
  const p = r.pas[r.i];
  const v = r.vus;
  poserLePasALEcran(v.pas === p ? { ...p, coups: p.coups.slice(v.coups), effets: p.effets.slice(v.effets) } : p, anime);
  r.vus = { pas: p, journal: p['journal.lignes'].length, coups: p.coups.length, effets: p.effets.length };
}

/** Joue une animation de pion : efface les autres, la pose, la retire à sa fin. */
function animer(el: HTMLElement, classe: 'tire' | 'frappe' | 'esquive') {
  el.classList.remove('tire', 'frappe', 'esquive');
  void el.offsetWidth;
  el.classList.add(classe);
  el.addEventListener('animationend', () => el.classList.remove(classe), { once: true });
}

const figureDe = (id: string) => figuresDuCalque($('.pions')).get(id) ?? null;

/** La vie d'un texte flottant. */
const VIE_DU_FLOTTANT_MS = 1500;

/** Un repère sans figure à la place d'un pion sur la case `c`, d'où monte un flottant porté par une case. */
function repere(c: CaseDEffet): HTMLElement {
  const place = placeDuPion(plateau!, c.x, c.y, 1, c.z ?? 0);
  const el = document.createElement('div');
  el.className = 'repere';
  el.style.left = `${place.gauche}px`;
  el.style.top = `${place.haut}px`;
  el.style.setProperty('--s', String(place.echelle));
  $('.pions').append(el);
  return el;
}

/** Fait monter `texte` du pion `sur`, ou de la case `sur` par un repère retiré avec lui. */
function flotter(sur: HTMLElement | CaseDEffet | null, texte: string, genre: string, couleur = '') {
  if (!sur) return;
  const el = sur instanceof HTMLElement ? sur : repere(sur);
  const f = document.createElement('span');
  f.className = `flottant ${genre}${/\d/.test(texte) ? ' chiffres' : ''}`;
  f.textContent = texte;
  if (couleur) f.style.color = couleur;
  el.append(f);
  differer(() => (el === sur ? f : el).remove(), VIE_DU_FLOTTANT_MS);
}

// ─── Les effets d'un pas ──────────────────────────────────────────────────────────────────────────────────────

/** Ce qu'un pas donne à voir (`effetsDeLAppel`). */
type Effet = Pas['effets'][number];
type DuCoup = Extract<Effet, { quoi: 'coup' }>;
/** La case d'un effet. */
type CaseDEffet = NonNullable<Extract<Effet, { quoi: 'flottant' }>['case']>;
/** Le trajet d'un coup ou d'une zone. */
type Trajet = NonNullable<DuCoup['trajet']>;
/** Le visuel d'une phase, tel que le noyau le nomme (`rendus.json`) : le kit en peint chacun (`VISUELS`), comme chaque
 *  projectile d'un trajet (`PROJECTILES`) et chaque traînée d'un déplacement (`TRAINEES`). */
type VisuelDuRendu = NonNullable<NonNullable<DuCoup['arrivee']>['visuel']>;
type DuDeplacement = Extract<Effet, { quoi: 'deplacement' }>;

/** La place d'un effet qui part d'un coup, d'une incantation, d'une zone, dans son créneau. */
const CRENEAU_MS = 720;
/** L'arrivée d'un coup sans trajet : le contact, au plus fort de la fente. */
const CONTACT_MS = 300;
/** L'élan d'une fente, à rebours du coup, avant sa détente vers le contact. */
const ELAN_MS = 130;
/** Le retour d'une fente en garde, après le contact. */
const RETOUR_MS = 260;
/** L'arrêt sur image au contact d'une touche. */
const ARRET_D_UNE_TOUCHE_MS = 60;
/** L'arrêt sur image au contact d'un Critique. */
const ARRET_D_UN_CRITIQUE_MS = 180;
/** L'arrêt sur image au contact, selon l'issue du coup : aucun sans touche. */
const ARRET_MS: Record<DuCoup['issue'], number> = { touche: ARRET_D_UNE_TOUCHE_MS, critique: ARRET_D_UN_CRITIQUE_MS, pare: 0, manque: 0 };
/** Le déplacement de la cible au contact, à l'opposé de l'attaquant : repoussée par une touche, dérobée sinon. */
const REACTION_PX: Record<DuCoup['issue'], number> = { touche: 6, critique: 12, pare: 9, manque: 9 };
/** La hauteur d'un mètre sur le plateau, celle de la cloche d'un vol. */
const PIXELS_PAR_METRE = 30;
/** Le temps entre deux flottants d'un même effet. */
const ECART_DES_FLOTTANTS_MS = 150;
/** Le glissé d'un pion d'une case à l'autre (`.pion`, `pions.css`), le temps que sa traînée suit son chemin. */
const GLISSE_DU_PION_MS = 450;

/** Les millisecondes des effets d'un pas, à la vitesse 1 : un créneau par coup, incantation ou zone, le vol des plus
 *  longs compris, et le battement des flottants seuls. */
export const dureeDesEffets = (effets: readonly Effet[], libre = false): number => effets.reduce((t, e) => t + creneauDe(e, libre), 0);

/** Les millisecondes du vol d'un trajet, telles que le noyau les donne. */
const dureeDuVol = (t: Trajet) => t.dureeS * 1000;

/** Le créneau d'un effet, à la vitesse 1 : celui d'un coup ou d'une zone allongé de son vol, celui d'un coup de son arrêt
 *  sur image, celui d'une incantation ou d'un geste, le battement d'un flottant seul ; la marche d'un déplacement sur un
 *  plan sans cases (`suivreLeChemin`), rien pour un autre, que le plateau montre en posant le pas, sa traînée avec lui, ni pour un son, dont les reprises jouent sous les effets qui
 *  le suivent. */
function creneauDe(e: Effet, libre: boolean): number {
  if (e.quoi === 'deplacement' && libre) return dureeDeLaMarche(e);
  if (e.quoi === 'coup' || e.quoi === 'zone') return CRENEAU_MS + Math.max(0, (e.trajet ? dureeDuVol(e.trajet) : 0) - CONTACT_MS) + (e.quoi === 'coup' ? ARRET_MS[e.issue] : 0);
  if (e.quoi === 'incantation' || e.quoi === 'geste') return CRENEAU_MS;
  return e.quoi === 'flottant' ? ECART_DES_FLOTTANTS_MS : 0;
}

/** L'échelle d'un pion sur le plateau. */
const echelleDe = (el: HTMLElement) => Number(el.style.getPropertyValue('--s')) || 1;
/** Le pied d'un pion sur le plateau. */
const piedDe = (el: HTMLElement): Point => [Number(el.dataset.px), Number(el.dataset.py)];
/** L'échelle des effets peints sur un pion d'échelle `s` : à la mesure de sa figurine. */
const aLaMesure = (s: number) => 1.8 * s;

/** La finesse des marques de l'écran de combat ouvert : l'échelle du plateau à l'écran, fois la densité de l'écran. */
function finesseDesMarques(): number {
  return Math.min(4096 / plateau!.cadrage.largeur, echelleDuCadre() * densiteDeLEcran(window.devicePixelRatio));
}

/** La finesse du calque des effets, qui couvre tout le plateau : celle des marques, bornée aux pixels d'une image. */
function finesseDuCalque(): number {
  const { largeur, hauteur } = plateau!.cadrage;
  return Math.min(finesseDesMarques(), densiteDeLEcran(Infinity, largeur * hauteur));
}

/** Le calque des effets de l'écran de combat ouvert, posé sur le plateau à la finesse de son échelle à l'écran. */
function calque(): CalqueDEffets {
  const r = enCours!;
  if (r.calque?.toile.isConnected) return r.calque;
  r.calque = calqueDEffets($('.plateau'), plateau!.cadrage, finesseDuCalque());
  r.calque.vitesse = vitesseDuCombat();
  return r.calque;
}

/** Pose `dessin` sur le calque dans `ms` millisecondes de l'écran de combat (à la vitesse 1). */
const peindre = (dessin: Dessin, ms: number) => plusTard(ms, () => calque().poser(dessin));

/** Joue `faire` dans `ms` millisecondes de l'écran de combat (à la vitesse 1) ; « Passer » et la fermeture l'annulent. */
function plusTard(ms: number, faire: () => void) {
  differer(faire, ms / vitesseDuCombat());
}

/** Arrête sur image, `ms` millisecondes de l'écran de combat, le calque et les animations des pions du plateau. */
function arreterSurImage(ms: number) {
  const r = enCours!;
  calque().figer(ms / vitesseDuCombat());
  const prises = $('.plateau').getAnimations({ subtree: true }).filter((a) => a.playState === 'running');
  prises.forEach((a) => a.pause());
  r.figees.push(...prises);
  plusTard(ms, relancer);
}

/** Relance les animations des pions arrêtées sur image. */
function relancer() {
  const r = enCours!;
  for (const a of r.figees) if (a.playState === 'paused') a.play();
  r.figees = [];
}

/** Le sens du coup de la figure `de` sur la figure `vers` (unitaire, nul sans attaquant en vue), que la cible reçoit
 *  pour réagir à l'opposé de l'attaquant, de `reactionPx` pixels. */
function orienterLeCoup(de: HTMLElement | null, vers: HTMLElement, reactionPx: number): Point {
  const [[x0, y0], [x1, y1]] = [de ? piedDe(de) : piedDe(vers), piedDe(vers)];
  const n = Math.hypot(x1 - x0, y1 - y0) || 1;
  const sens: Point = [(x1 - x0) / n, (y1 - y0) / n];
  vers.style.setProperty('--ux', String(sens[0]));
  vers.style.setProperty('--uy', String(sens[1]));
  vers.style.setProperty('--reaction', `${reactionPx}px`);
  return sens;
}

/** La fente du pion `el` dans le sens `[ux, uy]` : l'élan à rebours, la détente jusqu'au plus fort de la pose au
 *  contact, le retour en garde ; aucune sous mouvement réduit. */
function fendre(el: HTMLElement, [ux, uy]: Point) {
  if (mouvementReduit()) return;
  const duree = CONTACT_MS + RETOUR_MS;
  const pose = (d: number, s: number) => `translate(${ux * d}px, ${uy * d}px) scale(${s})`;
  el.querySelector('.figurine')!.animate([
    { offset: 0, transform: 'none', easing: 'ease-out' },
    { offset: ELAN_MS / duree, transform: pose(-8, 0.97), easing: 'cubic-bezier(.6, 0, .9, .5)' },
    { offset: CONTACT_MS / duree, transform: pose(26, 1.06), easing: 'ease-out' },
    { offset: 1, transform: 'none' },
  ], { duration: duree / vitesseDuCombat() });
}

/** Joue le son `son` (aucun : rien) dans `ms` millisecondes de l'écran de combat (à la vitesse 1). */
const sonner = (son: Son | null | undefined, ms: number) => {
  if (son) plusTard(ms, () => sons.jouer(son));
};

/** Le visuel `nom` du rendu, peint au pied `p`, teint de `couleur`, à l'échelle `k`, dans `ms`. */
const visuel = (nom: VisuelDuRendu, [x, y]: Point, couleur: string, k: number, ms: number, graine: number) =>
  peindre(VISUELS[nom](x, y, { couleur, echelle: k, graine }), ms);

/** Les flottants d'un effet sur la figure ou la case `sur`, l'un après l'autre, dans `ms`. */
function flottants(sur: HTMLElement | CaseDEffet | null, fs: Extract<Effet, { flottants: unknown }>['flottants'], ms: number) {
  fs.forEach((f, i) => plusTard(ms + i * ECART_DES_FLOTTANTS_MS, () => flotter(sur, f.texte, `${f.genre}${f.critique ? ' critique' : ''}`, f.couleur)));
}

/** Un coup : le départ et la fente ou le tir de l'attaquant, le vol, puis l'arrivée sur la cible (son visuel), la cible
 *  frappée ou qui se dérobe à l'opposé de l'attaquant, ses flottants ; une touche arrête le plateau sur image, un
 *  Critique plus longtemps, et l'ébranle. */
function jouerLeCoup(e: DuCoup, t0: number, graine: number) {
  const vers = figureDe(e.vers);
  if (!vers) return;
  const de = e.de === null ? null : figureDe(e.de);
  const k = aLaMesure(echelleDe(vers));
  const cible = piedDe(vers);
  const vol = e.trajet && de ? dureeDuVol(e.trajet) : CONTACT_MS;
  const sens = orienterLeCoup(de, vers, REACTION_PX[e.issue]);
  if (de) {
    const pied = piedDe(de);
    if (e.depart?.visuel) visuel(e.depart.visuel, pied, e.couleur, k, t0, graine);
    sonner(e.depart?.son, t0);
    if (e.trajet) {
      peindre(PROJECTILES[e.trajet.projectile](pied, cible, { couleur: e.couleur, echelle: k, graine, dureeMs: vol, cloche: e.trajet.hauteurM * PIXELS_PAR_METRE }), t0);
    }
    plusTard(t0, () => (e.trajet ? animer(de, 'tire') : fendre(de, sens)));
  }
  const impact = t0 + vol;
  plusTard(t0, () => vers.classList.add('cible'));
  plusTard(impact + 500, () => vers.classList.remove('cible'));
  const touche = e.issue === 'touche' || e.issue === 'critique';
  if (e.arrivee?.visuel) visuel(e.arrivee.visuel, cible, e.couleur, k, impact, graine + 1);
  sonner(e.arrivee?.son, impact);
  plusTard(impact, () => {
    animer(vers, touche ? 'frappe' : 'esquive');
    if (touche) arreterSurImage(ARRET_MS[e.issue]);
    if (e.issue === 'critique') secouer($('.plateau-cadre'), 7);
  });
  flottants(vers, e.flottants, impact);
}

/** Une incantation : la canalisation du lanceur, puis, réussie, son arrivée sur la cible ; ses flottants. */
function jouerLIncantation(e: Extract<Effet, { quoi: 'incantation' }>, t0: number, graine: number) {
  const vers = figureDe(e.vers);
  if (!vers) return;
  const de = e.de === null ? null : figureDe(e.de);
  const k = aLaMesure(echelleDe(vers));
  if (de && e.depart?.visuel) visuel(e.depart.visuel, piedDe(de), e.couleur, k, t0, graine);
  if (de) {
    sonner(e.depart?.son, t0);
    plusTard(t0, () => animer(de, 'tire'));
  }
  const arrivee = t0 + CRENEAU_MS / 2;
  if (e.arrivee?.visuel) visuel(e.arrivee.visuel, piedDe(vers), e.couleur, k, arrivee, graine + 1);
  sonner(e.arrivee?.son, arrivee);
  flottants(vers, e.flottants, arrivee);
}

/** Un geste : sa vignette au-dessus de son auteur, au nom de l'entité qui le cause, et le visuel de son rendu sur lui. */
function jouerLeGeste(e: Extract<Effet, { quoi: 'geste' }>, t0: number, graine: number) {
  const de = figureDe(e.de);
  if (!de) return;
  const k = aLaMesure(echelleDe(de));
  const [x, pied] = piedDe(de);
  peindre(vignetteDuGeste(x, pied, libelleDeLaSource({ entite: e.entite }), { couleur: e.couleur, echelle: k / aLaMesure(1), graine }), t0);
  if (e.rendu?.visuel) visuel(e.rendu.visuel, [x, pied], e.couleur, k, t0, graine + 1);
  sonner(e.rendu?.son, t0);
}

/** Une zone : le départ de son auteur, le vol jusqu'à son centre, puis sa nappe sur chacune de ses `cases`. */
function jouerLaZone(e: Extract<Effet, { quoi: 'zone' }>, t0: number, graine: number) {
  const de = e.de === null ? null : figureDe(e.de);
  const k = aLaMesure(de ? echelleDe(de) : ECHELLE_DES_FIGURINES);
  const centre = plateau!.centre(e.centre.x, e.centre.y, 1, e.centre.z ?? 0);
  let arrivee = t0;
  if (de) {
    const pied = piedDe(de);
    if (e.depart?.visuel) visuel(e.depart.visuel, pied, e.couleur, k, t0, graine);
    sonner(e.depart?.son, t0);
    plusTard(t0, () => animer(de, 'tire'));
    if (e.trajet) {
      const vol = dureeDuVol(e.trajet);
      peindre(PROJECTILES[e.trajet.projectile](pied, centre, { couleur: e.couleur, echelle: k, graine, dureeMs: vol, cloche: e.trajet.hauteurM * PIXELS_PAR_METRE }), t0);
      arrivee += vol;
    }
  }
  const nappe = e.nappe?.visuel;
  if (nappe) e.cases.forEach((c, i) => visuel(nappe, plateau!.centre(c.x, c.y, 1, c.z ?? 0), e.couleur, k * 0.8, arrivee + (i % 5) * 40, graine + 2 + i));
  sonner(e.nappe?.son, arrivee);
}

/** La traînée d'un déplacement : son son à son départ, et son visuel peint le long des cases de son chemin, de pied en
 *  pied, pendant `dureeMs`, le temps que son pion les parcourt ; aucun sans pion posé. */
function jouerLaTrainee(e: DuDeplacement, t0: number, graine: number, dureeMs: number) {
  sonner(e.trainee?.son, t0);
  const qui = figureDe(e.qui);
  const nom = e.trainee?.visuel;
  if (!qui || !nom) return;
  const chemin = e.cases.map((c): Point => plateau!.centre(c.x, c.y, 1, c.z ?? 0));
  peindre(TRAINEES[nom](chemin, { couleur: e.trainee!.couleur, echelle: aLaMesure(echelleDe(qui)), graine, dureeMs }), t0);
}

/** La marche d'un déplacement sur un plan sans cases, à la vitesse 1, au pas de `MS_PAR_METRE`. */
const MS_PAR_METRE = 90;
const metresDuChemin = (e: DuDeplacement) => e.cases.reduce((m, c) => m + c.metres, 0);
const dureeDeLaMarche = (e: DuDeplacement) => Math.max(GLISSE_DU_PION_MS, metresDuChemin(e) * MS_PAR_METRE);

/** Mène le pion d'un déplacement point par point le long de son chemin, à partir de `t0`, posé d'emblée à son départ s'il
 *  est le premier du pas (`depuisLeDepart`) ; l'étage montré est celui que l'actif gagne, et le
 *  champ le suit. Sans effet sous `prefers-reduced-motion`. */
function suivreLeChemin(e: DuDeplacement, t0: number, depuisLeDepart: boolean) {
  const el = figureDe(e.qui);
  if (!el || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const sol = plateau!;
  const aller = ({ x, y, z = 0 }: CaseDEffet, ms: number) => {
    el.style.transition = ms ? `left ${ms}ms linear, top ${ms}ms linear` : 'none';
    poserALaPlace(el, placeDuPion(sol, x, y, 1, z), z);
    if (el.classList.contains('actif') && Number.isInteger(z)) sol.suivre?.([], [x, y, z]);
    for (const pion of figuresDuCalque($('.pions')).values()) poserAuPlan(sol, pion);
    if (ms && el.classList.contains('actif')) garderLActifEnVue(true);
  };
  if (depuisLeDepart) {
    aller(e.cases[0], 0);
    void el.offsetWidth;
  }
  const duree = dureeDeLaMarche(e), metres = metresDuChemin(e) || 1;
  let parcourus = 0;
  for (const c of e.cases.slice(1)) {
    const ms = duree * c.metres / metres;
    plusTard(t0 + duree * parcourus / metres, () => aller(c, ms / vitesseDuCombat()));
    parcourus += c.metres;
  }
}

/** Où porte l'effet `e` et d'où il part, `null` pour celui qui ne porte sur personne. */
function impactDe(e: Effet): Point[] | null {
  if (e.quoi !== 'coup' && e.quoi !== 'incantation' && e.quoi !== 'zone') return null;
  const pied = (id: string | null): Point[] => {
    const figure = id === null ? null : figureDe(id);
    return figure ? [piedDe(figure)] : [];
  };
  const sur = e.quoi === 'zone' ? [plateau!.centre(e.centre.x, e.centre.y, 1, e.centre.z ?? 0)] : pied(e.vers);
  return sur.length ? [...sur, ...pied(e.de)] : null;
}

/** Amène l'impact `impact` (`impactDe`) en vue s'il n'y est pas, tant que la vue est tenue. */
function montrerLImpact(impact: readonly Point[]) {
  if (enCours!.impact && !enVue(impact[0])) amenerEnVue(impact, true);
}

/** Joue les effets d'un pas, chacun dans son créneau, à la suite. */
function jouerLesEffets(effets: readonly Effet[]) {
  let t = 0;
  const libre = !!plateau!.terrain.libre;
  const partis = new Set<string>();
  if (effets.some((e) => impactDe(e))) tenirLaVue(dureeDesEffets(effets, libre) + SUITE_DES_EFFETS_MS);
  effets.forEach((e, i) => {
    const graine = (enCours!.i + 1) * 101 + i * 7;
    const impact = impactDe(e);
    if (impact) plusTard(t, () => montrerLImpact(impact));
    if (e.quoi === 'coup') jouerLeCoup(e, t, graine);
    else if (e.quoi === 'incantation') jouerLIncantation(e, t, graine);
    else if (e.quoi === 'zone') jouerLaZone(e, t, graine);
    else if (e.quoi === 'deplacement') {
      if (libre) suivreLeChemin(e, t, !partis.has(e.qui));
      partis.add(e.qui);
      jouerLaTrainee(e, t, graine, libre ? dureeDeLaMarche(e) : GLISSE_DU_PION_MS * vitesseDuCombat());
    }
    else if (e.quoi === 'geste') jouerLeGeste(e, t, graine);
    else if (e.quoi === 'flottant') flottants(e.sur === null ? e.case : figureDe(e.sur), [e.flottant], t);
    else for (let n = 0; n < e.fois; n++) sonner(e.son, t + n * e.ecartS * 1000);
    t += creneauDe(e, libre);
  });
}

/** Annonce les coups d'arme portés sur une figure de leur propre camp : le fait sur l'attaquant, la cause en ruban. */
function annoncerLesCoupsSurUnAllie(coups: readonly Coup[]) {
  for (const c of coups) {
    const de = figureDe(c.de);
    const vers = figureDe(c.vers);
    if (!de || !vers) continue;
    const annonce = annonceDuCoupSurUnAllie(c, de.classList.contains('camp-ennemi') === vers.classList.contains('camp-ennemi'));
    if (!annonce) continue;
    if (annonce.flash) flotter(de, annonce.flash, 'sur-allie');
    $('.annonce-du-coup').innerHTML = ruban(esc(annonce.ruban));
  }
}

/** Le pied et la tête de la figure d'un pion dans sa boîte, couchés avec elle (`coucher`) : là où se posent les marques
 *  de ses États. */
function piedEtTete(q: PionDuPlateau): { pied: Point; tete: Point } {
  const sens = q.camp === 'heros' ? 1 : -1;
  const [pied, tete] = ([[0, 0], teteDeLaFigurine(q, q.camp)] as Point[]).map((pt) => (q.couche ? coucher(pt, sens) : pt));
  return { pied: [PIED_DU_PION[0] + pied[0], PIED_DU_PION[1] + pied[1]], tete: [PIED_DU_PION[0] + tete[0], PIED_DU_PION[1] + tete[1]] };
}
/** La graine stable des marques d'un pion, tirée de son id. */
const grainePar = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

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

/** Pose sur chaque pion `pions` du pas `p` ses marques durables, chacune nommée (`texteDeLaMarque`), à leur finesse
 *  (`finesseDesMarques`), les noms d'un pion écartés de ceux des autres (`ecarterLesNoms`) à la place où il va, voilés quand le champ les coupe
 *  (`voilerLesNomsCoupes`). */
function poserLesMarquesDuPas(p: Pas, pions: readonly PionDuPlateau[]) {
  for (const q of pions) poserLesMarques(figureDe(q.id)!, p.marques[q.id].map((m) => ({ texte: texteDeLaMarque(m), couleur: m.couleur, visuel: m.visuel })), { ...piedEtTete(q), echelle: q.forme?.echelle ?? 1, graine: grainePar(q.id), finesse: finesseDesMarques() });
  ecarterLesNoms(pions.map((q) => {
    const hote = figureDe(q.id)!;
    const echelle = Number(hote.style.getPropertyValue('--s'));
    return { hote, echelle, tete: piedEtTete(q).tete, origine: [Number(hote.dataset.px) - PIED_DU_PION[0] * echelle, Number(hote.dataset.py) - PIED_DU_PION[1] * echelle] };
  }));
  voilerLesNomsCoupes($('.champ-de-bataille'));
}

/** L'actif du pas `p` et sa case. */
const placeDeLActif = (p: Pas | null): string => `${p?.actif}@${p?.plateau.find((c) => c.id === p.actif)?.pos}`;

/** Pose un pas de l'écran de combat ouvert (`poserLePas`), les marques durables de chaque pion (`poserLesMarquesDuPas`) et
 *  le chrome du combat (`poserLeChrome`), l'actif amené en vue quand il change ou change de case, l'impact à sa place (`montrerLImpact`) ; `anime` faux le pose sans jouer ses effets ni ses sons (« Passer »). */
function poserLePasALEcran(p: Pas, anime = true) {
  const r = enCours!;
  const pions = pionsDuPlateau(p);
  const [avant, fenetre] = [plateau, plateau?.cadrage];
  plateau = poserLePas($('.plateau'), p);
  if (plateau !== avant) dresserLeSol(plateau);
  else if (plateau.cadrage !== fenetre) suivreLaFenetre(fenetre!);
  if (plateau.libre) dessinerParACoups('sol', plateau.libre.peindre($('.plateau')));
  poserLesMarquesDuPas(p, pions);
  const actif = pions.find((q) => q.id === p.actif);
  const joue = anime && !r.attente;
  lacherLaVue();
  const bouge = placeDeLActif(p) !== placeDeLActif(r.vus.pas);
  if (bouge) r.regarde = false;
  if (actif && bouge && !(joue && p.effets.some((e) => impactDe(e)))) garderLActifEnVue(anime);
  $('.annonce-du-coup').replaceChildren();
  if (r.vivant) {
    const rang = p['combat.ordre'].find((e): e is Entite => e.type === 'entite' && e.id === `ordre/${p.actif}`);
    const annonce = actif ? `${actif.camp === 'heros' ? 'Au tour de' : 'Tour adverse :'} ${actif.label}` : '';
    const offres = offresDuDeroule();
    $('.attente-du-tour').innerHTML = rang || offres.length ? `<div class="scene-fixe">${tourDeCombat({
      'combat.actif': rang ? [rang] : [],
      'combat.offres': offres.length ? offres : [choix('deroule', t('raccourci.finDeTour'), [{ ...bouton('fin-de-tour', t('raccourci.finDeTour'), { suite: [] }, false, annonce), icone: 'interface/attendre', place: 'fin' }])],
    }, dessinsDuPas(p))}</div>` : '';
  }
  if (joue) {
    bouclerLesMarques(p, pions);
    jouerLesEffets(p.effets);
    annoncerLesCoupsSurUnAllie(p.coups);
  }
  poserLeChrome();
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
      return q ? portrait(buste(q, q.camp), q.camp, { taille, choisi }) : '';
    },
  };
}

/** Pose dans sa scène fixe le chrome du combat (`chromeDuCombat`) du pas posé : son round, son ordre du tour, le journal de
 *  la file jusqu'à lui, entier quand le joueur l'ouvre (`journalOuvert`), « Passer » à la place de la fin du tour tant que l'issue figée se déroule (`offresDuDeroule` ; la source vivante le porte au tour de l'actif qu'elle pose sans main), les portraits tirés des pions du pas (`dessinsDuPas`) ; chaque
 *  ligne du journal glosée (`gloser`), la scène ajustée (`ajusterLaScene`), le journal et l'ordre du tour lus de leur pied (`defilerAuPied`), le journal entier
 *  amené en vue là où le chrome défile (au téléphone). */
function poserLeChrome() {
  const r = enCours!;
  const p = r.pas[r.i];
  const lignes = r.pas.slice(0, r.i + 1).flatMap((q) => q['journal.lignes']);
  const chrome = $('.chrome-du-combat > .scene-fixe');
  chrome.innerHTML = chromeDuCombat({ ...p, 'journal.lignes': lignes, 'combat.offres': r.vivant ? [] : offresDuDeroule() }, dessinsDuPas(p), { pressee: r.journalOuvert ? 'journal' : undefined });
  chrome.querySelectorAll<HTMLElement>(':is(#journal, #journal-entier) p').forEach(r.gloser);
  ajusterLaScene(HAUTEUR_DE_LA_SCENE);
  poserLeChampSousLOrdre();
  defilerAuPied(chrome);
  if (r.journalOuvert) chrome.querySelector('#journal-entier')?.scrollIntoView?.({ block: 'nearest' });
}

/** Le récit de la fin du combat (`GABARITS.recit`) est-il posé sur l'écran de combat ouvert ? */
const recitPose = (): boolean => !!enCours && [...$('.combat-ecran').children].some((e) => (e.classList.contains('main') ? [...e.children] : [e]).some((x) => x.matches('.ecran-plein, .gs-recit')));

/** Dit sur l'écran de combat ouvert si le récit de la fin du combat y est posé, par la classe `recit-pose` de
 *  `.combat-ecran` que lit `pions.css` (un `:has()` y ferait recalculer le style du plateau entier à chaque pas), et pose
 *  alors à l'écran la scène du récit (`ajusterLaScene`). */
function ajusterLeRecit() {
  const pose = recitPose();
  $('.combat-ecran').classList.toggle('recit-pose', pose);
  poserLeChampSousLOrdre();
  if (pose) ajusterLaScene(HAUTEUR_DE_LA_SCENE);
}

/** Les dessins du récit d'une issue figée : ceux de la page, sans partie dont tirer un portrait, que le récit d'une issue
 *  ne dessine pas (`recitDeLIssue`). */
const DESSINS_DE_L_ISSUE = dessinsDeLaPage(() => {
  throw new Error('issue figée : aucune partie dont tirer un portrait');
});

/** L'issue de la source figée : son récit (`recitDeLIssue`), sa suite sous la bannière, et le geste qui le ferme, en
 *  focus. */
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
  r.minuteurs.forEach(clearTimeout);
  r.minuteurs.clear();
  r.impact = 0;
  sons.couper();
  r.boucles.clear();
  relancer();
  r.scene.querySelectorAll('.flottant, .repere').forEach((el) => el.remove());
  r.scene.querySelectorAll('.pion.cible').forEach((el) => el.classList.remove('cible'));
  r.calque?.toile.remove();
  r.calque = null;
}

/** Pose le dernier pas de la file sans jouer les effets de ceux qu'il saute, puis la rattrape (`rattraper`) : l'issue de
 *  la source figée, la main de la vivante. */
function passer() {
  const r = enCours!;
  arreterLesEffets();
  while (r.vivant?.enTrain) reprendreLeCoup(r.vivant);
  if (r.i < r.pas.length - 1) {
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
  const pris = cible.closest<HTMLElement>('.pion.a-placer')?.dataset.id;
  if (pris) {
    r.vivant!.tenu = pris;
    return offrirLeDeploiement(r.vivant!);
  }
  const presse = cible.closest<HTMLElement>(':is(.main #barre, .pastilles-entite) :is([data-a="onglet"], [data-element="choix"], [data-element="liste"])');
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
  if (rang) $('.main').querySelector<HTMLElement>(`#rapides .case-r:nth-child(${rang}) .plaque`)?.click();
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
  $('.main').querySelector('#liste')?.scrollIntoView?.({ block: 'nearest' });
}
