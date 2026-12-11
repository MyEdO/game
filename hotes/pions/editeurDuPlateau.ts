/**
 * L'ÉDITEUR DE SCÈNE SUR LE PLATEAU DES PIONS (MyEdO/game#6548) : la session d'édition (`SessionDEdition`,
 * `src/hote/editeur.ts`) jouée par la même porte que le pont (`jouerDansLEdition`) : les zones que la page nomme,
 * dessinées par les éléments du kit, le plateau de la scène éditée (`terrainDeLEdition`, `dessinerLePlateau`) et, par-dessus,
 * la surcouche de l'édition (`surcoucheDeLEdition`) ; le pointeur sur le plateau devient le point de la carte que le
 * noyau attend (`PointDeCarte`, `src/noyau/edition/pointeur.ts`). Aucune règle d'édition n'y entre.
 */
import {
  jouerDansLEdition,
  surcoucheDeLEdition,
  terrainDeLEdition,
  zonesDeLEditeur,
  type SorteDeZone,
  type ZonesDeLEditeur,
} from '../../src/hote/editeur';
import { ErreurDeGeste } from '../../src/hote/partie';
import { diamondPath, screenToTileF, type Dims } from '../../src/geometry/iso';
import { brancherLesElements, dessinerLesElements, type DessinsDeLHote } from '../kit/elements';
import { esc } from '../kit/kit';
import { glose } from '../kit/textes';
import { dessinerLePlateau, type Plateau } from './plateau';

/** La session d'édition du noyau, telle que la porte de l'édition la joue. */
type SessionDEdition = Parameters<typeof jouerDansLEdition>[0];

/** Ce que la page donne à l'éditeur : les zones de l'éditeur qu'elle montre, dans leur ordre, les dessins de l'hôte,
 *  et ce qu'elle fait de la session à l'ouverture et après chaque geste retenu. */
export interface OptionsDeLEditeurDuPlateau {
  zones: readonly (keyof ZonesDeLEditeur)[];
  dessins: DessinsDeLHote;
  quandEdite: (s: SessionDEdition) => void;
}

/** Le point de la carte qu'un geste du pointeur vise : sa case, et le point en cases continues. */
type Point = { case: { x: number; y: number }; f: { x: number; y: number } };

/** La teinte de chaque sorte de zone de la surcouche, et du défaut de plan suivi. */
const TEINTES_DES_ZONES: Record<SorteDeZone | 'defaut', string> = {
  declencheur: '#e0b04a', repos: '#7fb87a', piece: '#8fa8d8', zone: '#c98ad8', partie: '#d8c48f', masse: '#a0a0a0', defaut: '#e0553a',
};
/** Le trait de ce que la surcouche désigne, et celui de ce qui est choisi. */
const TRAIT = '#efe2bd';
const CHOISI = '#ffe2a6';

/** Monte dans `racine` l'éditeur de la session `depart` : les zones `zones` (`data-zone`, branchées par
 *  `brancherLesElements` du kit), le refus du dernier geste en glose d'avertissement, le plateau de la scène éditée,
 *  redessiné quand son terrain change hors d'un geste du pointeur, et sa surcouche. Le pointeur sur le plateau joue
 *  `appui`, `glisse` à chaque case neuve bouton tenu, puis `relache`, même hors du plateau, au point que vise le losange
 *  de sol touché, la case d'un décor touché, ou sinon le plan du sol. Un jeu refusé (`ErreurDeGeste`) laisse la session
 *  telle quelle et, refusé par une règle (`regle`), dit sa raison ; un jeu retenu la remet à `quandEdite`, comme
 *  l'ouverture la session `depart`. Rend `jouer`, qui joue un jeu de la page par la même porte que les boutons. */
export function monterLEditeurDuPlateau(racine: HTMLElement, depart: SessionDEdition, { zones, dessins, quandEdite }: OptionsDeLEditeurDuPlateau): { jouer: (jeu: object) => void } {
  racine.innerHTML = '<div data-editeur="refus"></div><div data-editeur="zones"></div><div class="plateau"></div>';
  const refusEl = racine.querySelector<HTMLElement>(':scope > [data-editeur="refus"]')!;
  const zonesEl = racine.querySelector<HTMLElement>(':scope > [data-editeur="zones"]')!;
  const plateauEl = racine.querySelector<HTMLElement>(':scope > .plateau')!;
  let s = depart;
  let plateau: Plateau | null = null;
  /** La dernière case visée bouton tenu, `null` hors d'un geste du pointeur. */
  let tenue: { x: number; y: number } | null = null;

  const rendre = () => {
    const toutes = zonesDeLEditeur(s);
    zonesEl.innerHTML = zones.flatMap((z) => (toutes[z].length ? [`<div data-zone="${z}">${dessinerLesElements(toutes[z], dessins)}</div>`] : [])).join('');
    const terrain = terrainDeLEdition(s);
    if (!plateau || (s.geste === null && plateau.terrain !== terrain)) {
      plateau = dessinerLePlateau(terrain);
      plateauEl.innerHTML = plateau.svg;
    }
    const sol = plateauEl.querySelector<SVGSVGElement>(':scope > svg.plateau-sol')!;
    sol.querySelector(':scope > g[data-editeur="surcouche"]')?.remove();
    sol.insertAdjacentHTML('beforeend', `<g data-editeur="surcouche" pointer-events="none" aria-hidden="true">${surcouche(plateau, s)}</g>`);
  };

  const jouer = (jeu: object) => {
    try {
      s = jouerDansLEdition(s, jeu);
    } catch (e) {
      if (!(e instanceof ErreurDeGeste) || e.categorie === 'permission') throw e;
      refusEl.innerHTML = e.categorie === 'regle' ? glose({ texte: esc(e.message), variante: 'avertissement' }) : '';
      rendre();
      return;
    }
    refusEl.innerHTML = '';
    rendre();
    quandEdite(s);
  };

  /** Le point de la carte sous le pointeur `ev`, à la matrice du plateau posé. */
  const pointDe = (ev: MouseEvent): Point => {
    const p = plateau!;
    const sol = plateauEl.querySelector<SVGSVGElement>(':scope > svg.plateau-sol')!;
    const { x: px, y: py } = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(sol.getScreenCTM()!.inverse());
    const dims: Dims = { w: p.terrain.w, h: p.terrain.h };
    const cible = ev.target instanceof Element ? ev.target : null;
    const losange = cible?.closest<SVGElement>('.case[data-cle], .hors-zone[data-cle]');
    if (losange) {
      const [x, y, z = 0] = losange.dataset.cle!.split(',').map(Number);
      return { case: { x, y }, f: screenToTileF(px, py + levee(p, x, y, z), dims) };
    }
    const decor = cible?.closest<SVGElement>('g.decor[data-cle]');
    const pose = decor && p.terrain.decors.find((e) => e.id === decor.dataset.cle);
    if (pose) return { case: { x: pose.pos[0], y: pose.pos[1] }, f: { x: pose.pos[0], y: pose.pos[1] } };
    const f = screenToTileF(px, py, dims);
    return { case: { x: Math.round(f.x), y: Math.round(f.y) }, f };
  };

  const relache = (ev: PointerEvent) => {
    if (!tenue) return;
    tenue = null;
    jouer({ edition: { geste: 'relache', point: pointDe(ev) } });
  };
  plateauEl.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    const point = pointDe(ev);
    tenue = point.case;
    racine.ownerDocument.addEventListener('pointerup', relache, { once: true });
    jouer({ edition: { geste: 'appui', point } });
  });
  plateauEl.addEventListener('pointermove', (ev) => {
    if (!tenue || !(ev.buttons & 1)) return;
    const point = pointDe(ev);
    if (point.case.x === tenue.x && point.case.y === tenue.y) return;
    tenue = point.case;
    jouer({ edition: { geste: 'glisse', point } });
  });
  brancherLesElements(zonesEl, jouer);
  rendre();
  quandEdite(s);
  return { jouer };
}

/** La levée en pixels de la case (x, y) à la couche `z` du plateau `p` : sa hauteur à l'écran (`Plateau.centre`
 *  au-dessus de `Plateau.pied`). */
const levee = (p: Plateau, x: number, y: number, z: number): number => p.pied(x, y, 1)[1] - p.centre(x, y, 1, z)[1];

/** Le losange de la case `c` du plateau `p`, levé à sa hauteur, de `teinte`, plein de `fond`. */
const losange = (p: Plateau, c: { x: number; y: number; z: number }, teinte: string, fond = 'none') =>
  `<path d="${diamondPath(c.x, c.y, { w: p.terrain.w, h: p.terrain.h })}" transform="translate(0,${-levee(p, c.x, c.y, c.z)})" fill="${fond}" stroke="${teinte}" stroke-width="1.5"/>`;

/** La surcouche de la session `s` sur le plateau `p` (`surcoucheDeLEdition`) : le bord de la zone jouable, les zones de
 *  la couche (la choisie pleine), les cases du geste, l'arête sélectionnée, la poignée et les repères nommés (le choisi
 *  marqué, `data-repere` son id), chacun levé à la hauteur de sa case. */
function surcouche(p: Plateau, s: SessionDEdition): string {
  const { cases, arete, reperes, zones, poignee, zoneJouable } = surcoucheDeLEdition(s);
  const bord = zoneJouable.map((c) => losange(p, c, TRAIT)).join('');
  const lesZones = zones.map((z) => {
    const teinte = TEINTES_DES_ZONES[z.sorte];
    return `<g data-zone-de-l-edition="${esc(z.nom)}" opacity="${z.choisi ? 0.9 : 0.55}">${z.cases.map((c) => losange(p, c, teinte, z.choisi ? teinte : 'none')).join('')}</g>`;
  }).join('');
  const geste = cases.map((c) => losange(p, c, CHOISI, CHOISI)).join('');
  const trait = arete && (() => {
    const [a, b] = [-0.5, 0.5].map((t) => p.pied(arete.milieu.x + t * arete.sens.x, arete.milieu.y + t * arete.sens.y, 1));
    const { x, y, z } = arete.cases[0];
    return `<path d="M${a[0]},${a[1]}L${b[0]},${b[1]}" transform="translate(0,${-levee(p, x, y, z)})" stroke="${CHOISI}" stroke-width="4" stroke-linecap="round"/>`;
  })();
  const laPoignee = poignee && (() => {
    const [px, py] = p.centre(poignee.x, poignee.y, 1, poignee.z);
    return `<rect x="${px - 4}" y="${py - 4}" width="8" height="8" fill="${CHOISI}" stroke="#15131a"/>`;
  })();
  const lesReperes = reperes.map((r) => {
    const [px, py] = p.centre(r.x, r.y, 1, r.z);
    const teinte = r.choisi ? CHOISI : TRAIT;
    return `<g data-repere="${esc(r.id)}"${r.choisi ? ' data-choisi' : ''} transform="translate(${px},${py})"><circle r="${r.choisi ? 7 : 5}" fill="none" stroke="${teinte}" stroke-width="2"/>`
      + `<text y="-10" text-anchor="middle" font-size="11" fill="${teinte}">${esc(r.nom)}</text></g>`;
  }).join('');
  return `${bord}${lesZones}${geste}${trait ?? ''}${laPoignee ?? ''}${lesReperes}`;
}
