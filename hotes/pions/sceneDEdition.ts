/** La scène de l’éditeur et son pointeur, sous les cadres du gabarit. MyEdO/game#6548, #6789 */
import { calqueAffiche, pionsDuPlacement, surcoucheDeLEdition, terrainDeLEdition } from '../../src/hote/editeur';
import { diamondPath, screenToTileF, type Dims } from '../../src/geometry/iso';
import type { DessinsDeLHote } from '../kit/elements';
import { brancherLePointeur, monterLeZoom, planDeLEditeur, poserLaPlanche } from './surfaceDEdition';
import { monterLePlanDeScene, TEINTES_DES_ZONES } from './planDeScene';
import { esc } from '../kit/kit';
import { ouvertureDuPlateau } from './ecranDeCombat';
import { figurine, hauteurDeLaFigurine } from './figures';
import { cadreDuDessin, dessinerLePlateau, ECHELLE_DES_FIGURINES, poserALEchelle, type Plateau } from './plateau';

type SessionDEdition = Parameters<typeof terrainDeLEdition>[0];
type Jouer = (jeu: object) => void;

/** Le point de la carte qu'un geste du pointeur vise : sa case, et le point en cases continues. */
type Point = { case: { x: number; y: number }; f: { x: number; y: number } };

/** Le trait de ce que la surcouche désigne, et celui de ce qui est choisi. */
const TRAIT = '#efe2bd';
const CHOISI = '#ffe2a6';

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
  const pions = pionsDuPlacement(s);
  const lesReperes = reperes.sort((a, b) => Number(a.sorte !== 'personnage') - Number(b.sorte !== 'personnage') || a.x + a.y - b.x - b.y).map((r) => {
    const [px, py] = p.centre(r.x, r.y, 1, r.z);
    const teinte = r.choisi ? CHOISI : TRAIT;
    const pion = r.sorte === 'personnage' && pions.get(r.id);
    let dessin = `<circle r="${r.choisi ? 7 : 5}" fill="none" stroke="${teinte}" stroke-width="2"/>`;
    let hauteur = 12;
    if (pion) {
      const svg = figurine(pion.apparence, pion.camp);
      const [x, y, largeur, h] = cadreDuDessin(svg);
      const k = ECHELLE_DES_FIGURINES;
      dessin = `<svg data-case-pion="${r.x},${r.y}" x="${x * k}" y="${y * k}" width="${largeur * k}" height="${h * k}" overflow="visible">${svg}</svg>`;
      hauteur = hauteurDeLaFigurine(pion.apparence) * k + 6;
    }
    return `<g data-repere="${esc(r.id)}"${r.choisi ? ' data-choisi' : ''} transform="translate(${px},${py})">${dessin}`
      + `<text y="${-hauteur}" text-anchor="middle" fill="${teinte}">${esc(r.nom)}</text></g>`;
  }).join('');
  return `${bord}${lesZones}${geste}${trait ?? ''}${laPoignee ?? ''}${lesReperes}`;
}

function monterLeDessin(plateauEl: HTMLElement, champ: HTMLElement, jouer: Jouer) {
  let plateau: Plateau | null = null;
  let debrancher: (() => void) | undefined;
  const rendre = (s: SessionDEdition, autreScene: boolean, url?: string) => {
    if (autreScene) {
      debrancher?.();
      debrancher = brancherLePointeur(champ, pointDe, jouer);
    }
    const terrain = terrainDeLEdition(s);
    if (autreScene || !plateau || (s.geste === null && plateau.terrain !== terrain)) {
      plateau = dessinerLePlateau(terrain);
      plateauEl.innerHTML = plateau.svg;
    }
    const sol = plateauEl.querySelector<SVGSVGElement>(':scope > svg.plateau-sol')!;
    sol.querySelector(':scope > g[data-editeur="surcouche"]')?.remove();
    const c = url ? calqueAffiche(s) : null;
    const plan = c?.sur === 'scene' ? Math.max(0, c.plan) : 0;
    const { projete } = plateau;
    poserLaPlanche(sol, url, c?.sur === 'scene' ? c : null, (coin) => projete(coin.x, coin.y, plan));
    sol.insertAdjacentHTML('beforeend', `<g data-editeur="surcouche" pointer-events="none" aria-hidden="true">${surcouche(plateau, s)}</g>`);
    return plateau;
  };

  /** Le point de la carte sous le pointeur `ev`, à la matrice du plateau posé. */
  const pointDe = (ev: MouseEvent): Point | null => {
    if (!plateau) return null;
    const p = plateau;
    const sol = plateauEl.querySelector<SVGSVGElement>(':scope > svg.plateau-sol')!;
    const matrice = sol.getScreenCTM();
    if (!matrice) return null;
    const { x: px, y: py } = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(matrice.inverse());
    const dims: Dims = { w: p.terrain.w, h: p.terrain.h };
    const cible = ev.target instanceof Element && sol.contains(ev.target) ? ev.target : null;
    const pion = cible?.closest<SVGElement>('[data-case-pion]');
    if (pion) {
      const [x, y] = pion.dataset.casePion!.split(',').map(Number);
      return { case: { x, y }, f: { x, y } };
    }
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

  return { rendre, fermer: () => debrancher?.() };
}

/** Le plateau entier entre les cadres du lieu, à l'échelle de l'écran. Les marges du champ
 *  laissent glisser le dessin derrière ces cadres même quand la carte tient dans le plan. */
export function monterLaSceneDEdition(surface: HTMLElement, dessins: DessinsDeLHote, jouer: Jouer) {
  surface.innerHTML = '<div class="champ-de-la-scene"><div class="cadre-de-la-scene"><div class="plateau"></div></div></div>';
  const champ = surface.querySelector<HTMLElement>('.champ-de-la-scene')!;
  const cadre = champ.querySelector<HTMLElement>('.cadre-de-la-scene')!;
  const contenu = cadre.querySelector<HTMLElement>('.plateau')!;
  type Dessin = ReturnType<typeof monterLeDessin | typeof monterLePlanDeScene>;
  let scene: Dessin | undefined;
  const bornes = { loin: 0.01, pres: 8 };
  let plateau: ReturnType<Dessin['rendre']> | undefined;
  let sceneId: string | undefined;
  const zoom = monterLeZoom(surface, champ, dessins, bornes, (k) => {
    if (plateau) poserALEchelle(cadre, contenu, plateau.cadrage, k);
  });
  const cadrer = () => {
    if (!plateau) return;
    const { terrain: { w, h }, cadrage: boite } = plateau;
    if (!('pied' in plateau)) {
      const plan = planDeLEditeur();
      const largeur = champ.clientWidth || plan.largeur;
      const hauteur = champ.clientHeight || plan.hauteur;
      const tout = Math.min(largeur / boite.largeur, hauteur / boite.hauteur);
      const k = zoom.cadrer(plateau.ouverture ? Math.max(tout, 1) : tout);
      const defilement = (champ: number, taille: number, centre?: number) => {
        if (taille * k <= champ || centre === undefined) return (champ + taille * k) / 2;
        return champ + Math.min(taille * k - champ, Math.max(0, centre * k - champ / 2));
      };
      champ.scrollLeft = defilement(largeur, boite.largeur, plateau.ouverture?.[0]);
      champ.scrollTop = defilement(hauteur, boite.hauteur, plateau.ouverture?.[1]);
      return;
    }
    const { pied } = plateau;
    const plan = planDeLEditeur();
    const coins = [pied(0, 0, 1), pied(w - 1, 0, 1), pied(0, h - 1, 1), pied(w - 1, h - 1, 1)];
    const { emprise, k } = ouvertureDuPlateau(coins, plan, bornes);
    const echelle = zoom.cadrer(k);
    champ.scrollLeft = champ.clientWidth + (emprise.x + emprise.largeur / 2 - boite.x) * echelle - plan.x - plan.largeur / 2;
    champ.scrollTop = champ.clientHeight + (emprise.y + emprise.hauteur / 2 - boite.y) * echelle - plan.y - plan.hauteur / 2;
  };
  window.addEventListener('resize', cadrer);
  return {
    rendre(s: SessionDEdition, url?: string) {
      scene ??= (s.placementDePersonnages ? monterLeDessin : monterLePlanDeScene)(contenu, champ, jouer);
      const precedent = plateau;
      const autre = sceneId !== s.historique.present.sceneId;
      sceneId = s.historique.present.sceneId;
      plateau = scene.rendre(s, autre, url);
      contenu.style.width = `${plateau.cadrage.largeur}px`;
      contenu.style.height = `${plateau.cadrage.hauteur}px`;
      if (autre || !precedent || precedent.terrain.w !== plateau.terrain.w || precedent.terrain.h !== plateau.terrain.h) cadrer();
    },
    fermer() {
      window.removeEventListener('resize', cadrer);
      scene?.fermer();
      zoom.fermer();
      surface.replaceChildren();
    },
  };
}
