/** Les figurines, le sol et les calques du combat. */
import { type FaitDuCombat, type IssueDuCombat, type Pas } from '../../src/hote/combat';
import { type Bouton, type Jeu } from '../../src/hote/elements';
import { type CoupJoue, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { type RencontreClose } from '../../src/hote/rencontre';
import type { Stockage } from '../../src/lib/stockage';
import { type DessinsDeLHote } from '../kit/elements';
import { type CombattantProjete } from '../../src/hote/formesDeLaProjection';
import { auxIdsPropres, dessinerLePlateau, placeDuPion, type SolDuCombat } from './plateau';
import { CALQUES_DU_SOL, villeVueDeHaut } from './villeVueDeHaut';
import { figurine, jeton } from './figures';
import { gainDuSon } from '../../src/hote/preferences';
import { lecteurDeSons } from '../kit/sons';
import { type PartieEnPause } from './pauseDeScene';

/** Le lecteur des sons de l'écran de combat, au gain que les préférences du joueur donnent à chacun (`gainDuSon`). */
export const sons = lecteurDeSons(gainDuSon);

/** Le sol posé dans chaque conteneur. */
export const dessines = new WeakMap<HTMLElement, SolDuCombat>();
/** Ce dont est dessinée la figurine de chaque pion (`poserLaFigurine`). */
const sourcesDesFigurines = new WeakMap<HTMLElement, string>();

/** Ce qu'un plateau posé montre, en combat (`Pas`) ou hors de lui (`ecranDeScene.ts`) : ses pions, leurs marques, son terrain et son actif. */
export type PlateauDuPas = Pick<Pas, 'plateau' | 'marques' | 'terrain' | 'actif'>;

/** Les pions d'un pas : chaque combattant posé, sauf la monture que son cavalier chevauche encore. */
export const pionsDu = (p: Pick<Pas, 'plateau'>): CombattantProjete[] => p.plateau.filter((c) => c.pos && !p.plateau.some((r) => r.id === c.cavalier && !r.horsCombat));

/** Pose sur le pion `el` la figurine de `c`, ou son jeton si le monde le porte, redessinée quand change ce dont elle se dessine. */
export function poserLaFigurine(el: HTMLElement, c: CombattantProjete, parLeMonde: boolean): void {
  const source = parLeMonde ? jeton(c) : JSON.stringify([c.camp, c.portee, c.forme, c.vue]);
  if (sourcesDesFigurines.get(el) === source) return;
  const dessin = parLeMonde ? source : figurine(c, c.camp);
  const svg = el.querySelector(':scope > svg.figurine');
  if (svg) svg.outerHTML = dessin;
  else el.insertAdjacentHTML('afterbegin', dessin);
  sourcesDesFigurines.set(el, source);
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

/** La clé des ids de chaque plateau de la page (`auxIdsPropres`), par conteneur. */
const cles = new WeakMap<HTMLElement, string>();
let plateaux = 0;
export const cleDuPlateau = (conteneur: HTMLElement): string => {
  const cle = cles.get(conteneur) ?? `p${++plateaux}`;
  cles.set(conteneur, cle);
  return cle;
};

/** Pose dans `conteneur` ce qui porte les pions du `terrain`, à la place de ce que `avant` y montrait : la ville 3D vue de
 *  haut d'un terrain libre (`villeVueDeHaut`), sinon la carte à cases (`dessinerLePlateau`), dont l'écran peint lui-même
 *  l'image s'il n'en veut pas le dessin (`dessine`). */
export function poserLeSol(conteneur: HTMLElement, terrain: Pas['terrain'], avant: SolDuCombat | undefined, dessine: boolean): SolDuCombat {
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

/** Pose le pion `el` à sa `place`, à l'étage `z`. */
export function poserALaPlace(el: HTMLElement, place: ReturnType<typeof placeDuPion>, z: number) {
  Object.assign(el.dataset, { px: String(place.px), py: String(place.py), rang: String(place.rang), z: String(z) });
  el.style.left = `${place.gauche}px`;
  el.style.top = `${place.haut}px`;
}

/** Estompe le pion `el` derrière les autres si la coupe ne montre pas son étage (`SolDuCombat.auPlan`), et le range à sa
 *  profondeur. */
export function poserAuPlan(sol: SolDuCombat, el: HTMLElement) {
  const horsPlan = sol.auPlan?.(Number(el.dataset.z)) === false;
  el.classList.toggle('hors-plan', horsPlan);
  el.style.zIndex = String(Number(el.dataset.rang) - (horsPlan ? RANGS_DU_PLAN : 0));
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
export let plateau: SolDuCombat | null = null;
/** Tient `sol` pour plateau de l'écran de combat ; `null` le lâche. */
export function tenirLePlateau<S extends SolDuCombat | null>(sol: S): S { plateau = sol; return sol; }
