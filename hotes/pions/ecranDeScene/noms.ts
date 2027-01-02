/** Les noms de la scène et ses sorties : ce qui s'y lit, et ce qu'un survol ou un doigt en dit. */
import { precisionsDuDepart } from '../../../src/hote/enScene';
import type { plateauEnVue } from '../../../src/hote/figurinesEnVue';
import { garanti } from '../../../src/lib/garanti';
import type { VueDeLaGrandeScene } from '../../kit/grandeScene';
import { hauteurDeLaFigurine } from '../figures';
import { ECHELLE_DES_FIGURINES } from '../piecesDuPlateau';
import { placeDuPion, type SolDuCombat } from '../plateau';
import { recadrer } from './cadrage';
import { boite, type Etiquette, type Porteur, type SceneMontee, type Seuil } from './scene';

type Vus = ReturnType<typeof plateauEnVue>;

/** L'id de la chose, de la personne ou du lieu que montre `el`. */
export const idDe = (el: HTMLElement) => el.dataset.id ?? el.dataset.partir;

/** Dit le nom de la chose, de la personne ou du lieu `id`, et tait celui d'avant. */
export const dire = (s: SceneMontee, id: string) => {
  if (id === s.dite) return;
  s.dite = id;
  for (const el of s.racine.querySelectorAll<HTMLElement>('.gs-nom, .gs-sortie, .pion')) el.classList.toggle('vise', id !== '' && idDe(el) === id);
  recadrer(s);
};

/** Vrai quand un doigt touche ce dont le nom est caché : ce toucher le dit, et rien d'autre. */
export const ditDAbord = (s: SceneMontee, el: HTMLElement | null | undefined): boolean => {
  if (!s.auDoigt || !el || s.racine.matches('.noms') || el.matches('.vise, .pres, .cle')) return false;
  dire(s, garanti(idDe(el), el.className, 'nom de la scène'));
  return true;
};

/** Une chose où l'on entre, ou dont on s'approche : son nom se tient aux bords comme celui d'une sortie. */
const estUnePorte = (p: Porteur): boolean => !p.personne && p.role !== null;

/** Le nom d'une chose ou d'une personne se dit de lui-même quand le meneur s'en tient à ce nombre de cases, au plus. */
const TOUT_PRES = 2;
/** Ce dont le nom d'une porte se tient au-dessus d'elle, en cotes du plateau. */
const PORTE_AU_DESSUS = 88;

/** Ce qu'un nom d'une chose à la case `pos` porte tout près du meneur `chef`. */
const presDe = (chef: Vus[number] | undefined, { x, y }: { x: number; y: number }): string =>
  (chef?.pos && Math.hypot(x - chef.pos[0], y - chef.pos[1]) <= TOUT_PRES ? ' pres' : '');

const ecrit = (balise: 'b' | 'small' | 'i', textContent = '', className = ''): HTMLElement => Object.assign(document.createElement(balise), { textContent, className });

const rangDuNom = ({ el }: Etiquette): number => ['.cle', '.pres', ':not(.chose)'].findIndex((x) => el.matches(x)) >>> 0;

function etiquette(p: Porteur, sol: SolDuCombat, vus: Vus): Etiquette {
  // `cle` : c'est vers elle que mène le but.
  const el = boite(`gs-nom${p.cle ? ' cle' : ''}${p.personne ? '' : ' chose'}${presDe(vus[0], p.pos)}`);
  el.dataset.id = p.id;
  el.append(...(p.cle ? [ecrit('i', '', 'gs-marque')] : []), ecrit('b', p.nom), ...(p.role ? [ecrit('small', p.role)] : []));
  const { px, py, rang } = placeDuPion(sol, p.pos.x, p.pos.y, 1, p.pos.z);
  const pion = vus.find((c) => c.id === p.id);
  const haut = py - (pion ? hauteurDeLaFigurine(pion) + 16 : 40) * ECHELLE_DES_FIGURINES;
  Object.assign(el.style, { left: `${px}px`, top: `${haut}px`, zIndex: String(rang) });
  return { el, px, py: haut, l: 0, h: 0 };
}

/** Pose les noms de ce que le groupe `vus`, meneur en tête, peut aborder à la scène `scene`. */
export function nommer(s: SceneMontee, sol: SolDuCombat, scene: VueDeLaGrandeScene['scene'], vus: Vus): void {
  s.porteurs = new Map(scene.porteurs.map((p) => [p.id, p]));
  s.dite = '';
  for (const el of s.plateau.querySelectorAll<HTMLElement>('.pion')) {
    el.classList.toggle('abordable', s.porteurs.has(el.dataset.id!));
    el.classList.toggle('cle', !!s.porteurs.get(el.dataset.id!)?.cle);
    delete el.dataset.bulle;
  }
  s.etiquettes = scene.porteurs.filter((p) => !estUnePorte(p)).map((p) => etiquette(p, sol, vus)).sort((a, b) => rangDuNom(a) - rangDuNom(b));
  s.noms.replaceChildren(...s.etiquettes.map((x) => x.el));
  s.plateau.append(s.noms);
}

function pastille(nom: string, dessous: string | null, classes: string): HTMLButtonElement {
  const bouton = Object.assign(document.createElement('button'), { type: 'button', className: `gs-sortie${classes}` });
  bouton.append(ecrit('i'), ecrit('b', nom), ...(dessous ? [ecrit('small', dessous)] : []));
  bouton.setAttribute('aria-label', nom);
  return bouton;
}

function sortie(s: SceneMontee, sol: SolDuCombat, { nom, pos, depart }: VueDeLaGrandeScene['scene']['sorties'][number], classes: string): Seuil {
  const bouton = pastille(nom, precisionsDuDepart({ ...depart, vivres: null }).join(' · '), classes);
  bouton.dataset.partir = depart.lieu;
  if (depart.refus !== null) {
    bouton.setAttribute('aria-disabled', 'true');
    bouton.dataset.bulle = depart.refus;
  }
  const { px, py } = placeDuPion(sol, pos.x, pos.y, 1, pos.z);
  const seuil = boite('gs-seuil');
  Object.assign(seuil.style, { left: `${px}px`, top: `${py}px` });
  s.noms.append(seuil);
  return { bouton, pos, px, py, large: 0 };
}

function porte(s: SceneMontee, sol: SolDuCombat, { id, nom, role, pos }: Porteur, classes: string): Seuil {
  const bouton = pastille(nom, role, classes);
  bouton.dataset.id = id;
  bouton.onclick = () => s.meneur && !s.marche?.attendue && s.cliquer(pos, id);
  const { px, py } = placeDuPion(sol, pos.x, pos.y, 1, pos.z);
  return { bouton, pos, px, py: py - PORTE_AU_DESSUS, large: 0 };
}

/** Pose les sorties de la vue `v` et les portes où l'on entre, que tait une conversation ou une fenêtre. */
export function ouvrirLesSorties(s: SceneMontee, sol: SolDuCombat, { scene, fenetre }: VueDeLaGrandeScene, chef: Vus[number] | undefined): void {
  s.seuils = scene.conversation || fenetre ? [] : [
    ...scene.sorties.map((x) => sortie(s, sol, x, `${x.depart.lieu === scene.but?.depart?.lieu ? ' cle' : ''}${presDe(chef, x.pos)}`)),
    ...scene.porteurs.filter(estUnePorte).map((p) => porte(s, sol, p, ` porte${p.cle ? ' cle' : ''}${presDe(chef, p.pos)}`)),
    // Qui porte le but se nomme au bord de l'écran tant que la vue ne le montre pas.
    ...scene.porteurs.filter((p) => p.cle && !estUnePorte(p)).map((p): Seuil => ({ ...porte(s, sol, p, ' porte cle'), seulementAuBord: true })),
  ];
  // Une sortie déjà montrée part d'où elle est.
  const posees = new Map([...s.sorties.children].map((el) => [idDe(el as HTMLElement), getComputedStyle(el).transform]));
  for (const { bouton } of s.seuils) bouton.style.transform = posees.get(idDe(bouton)) ?? '';
  s.sorties.replaceChildren(...s.seuils.map((x) => x.bouton));
}
