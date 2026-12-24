/** La scène de l’éditeur et son pointeur, sous les cadres du gabarit. MyEdO/game#6548, #6789 */
import { surcoucheDeLEdition, terrainDeLEdition, type PionDuPlacement } from '../../src/hote/editeur';
import { diamondPath, screenToTileF, type Dims } from '../../src/geometry/iso';
import type { DessinsDeLHote } from '../kit/elements';
import { brancherLePointeur, monterLeZoom, planDeLEditeur } from './surfaceDEdition';
import { monterLePlanDeScene } from './planDeScene';
import { bornesDuZoom, ouvertureDuPlateau } from './ecranDeCombat';
import { pionPose } from './fondDeGroupe';
import { dessinerLePlateau, placeDuPion, poserALEchelle, type Plateau } from './plateau';

type SessionDEdition = Parameters<typeof terrainDeLEdition>[0];
type Jouer = (jeu: object) => void;

/** Le point de la carte qu'un geste du pointeur vise : sa case, et le point en cases continues. */
type Point = { case: { x: number; y: number }; f: { x: number; y: number } };

/** Le trait du bord de la zone jouable, et celui de la case du personnage choisi. */
const TRAIT = '#efe2bd';
const CHOISI = '#ffe2a6';

/** La levée en pixels de la case (x, y) à la couche `z` du plateau `p` : sa hauteur à l'écran (`Plateau.centre`
 *  au-dessus de `Plateau.pied`). */
const levee = (p: Plateau, x: number, y: number, z: number): number => p.pied(x, y, 1)[1] - p.centre(x, y, 1, z)[1];

/** Le losange de la case `c` du plateau `p`, levé à sa hauteur. */
const losange = (p: Plateau, c: { x: number; y: number; z: number }, attrs: string) =>
  `<path d="${diamondPath(c.x, c.y, { w: p.terrain.w, h: p.terrain.h })}" transform="translate(0,${-levee(p, c.x, c.y, c.z)})" ${attrs}/>`;

/** La surcouche du placement : le bord de la zone jouable et les cases du personnage choisi, pleines tant qu'on le glisse. */
function surcouche(p: Plateau, s: SessionDEdition, pions: readonly PionDuPlacement[]): string {
  const bord = surcoucheDeLEdition(s).zoneJouable.map((c) => losange(p, c, `data-bord fill="none" stroke="${TRAIT}" stroke-opacity=".35"`)).join('');
  const cases = pions.filter((x) => x.choisi).flatMap(({ x, y, z, empreinte: n }) =>
    Array.from({ length: n * n }, (_, i) => losange(p, { x: x + (i % n), y: y + Math.floor(i / n), z }, `data-visee fill="${CHOISI}" fill-opacity="${s.geste ? 0.5 : 0.15}" stroke="${CHOISI}" stroke-width="2"`)));
  return bord + cases.join('');
}

/** Combien de cases, en diagonale, une hauteur du terrain peut écarter un point de l'écran de sa case au plan du sol. */
const CASES_LEVEES = 12;

/** La case du plateau `p` que montre son point (px, py), à la couche `z` : la plus proche de l'écran dont le losange, levé
 *  à sa hauteur, le tient ; sinon celle du plan du sol. */
function caseSousLePoint(p: Plateau, px: number, py: number, z: number): { x: number; y: number } {
  const dims: Dims = { w: p.terrain.w, h: p.terrain.h };
  const sol = screenToTileF(px, py, dims);
  const [x0, y0] = [Math.round(sol.x), Math.round(sol.y)];
  for (let d = 2 * CASES_LEVEES; d >= -2 * CASES_LEVEES; d--) {
    const [x, y] = [x0 + Math.ceil(d / 2), y0 + Math.floor(d / 2)];
    for (const [cx, cy] of d % 2 ? [[x, y], [y - y0 + x0, x - x0 + y0]] : [[x, y]]) {
      if (cx < 0 || cy < 0 || cx >= dims.w || cy >= dims.h) continue;
      const f = screenToTileF(px, py + levee(p, cx, cy, z), dims);
      if (Math.round(f.x) === cx && Math.round(f.y) === cy) return { x: cx, y: cy };
    }
  }
  return { x: x0, y: y0 };
}

/** Le placement des personnages d'une rencontre : le plateau du combat, leurs figurines (`pionPose`), et leur prise au
 *  pointeur, tenue où il l'a saisie, sur sa couche. Un appui hors d'eux glisse le plateau, un clic hors d'eux ôte le choix.
 *  MyEdO/game#7507 */
function monterLePlacement(plateauEl: HTMLElement, champ: HTMLElement, jouer: Jouer) {
  let plateau: Plateau | null = null;
  let session: SessionDEdition;
  let pions: readonly PionDuPlacement[] = [];
  /** L'écart du pointeur à la case du pion pris, au dernier appui ; `null` : aucun pion pris. */
  let prise: { dx: number; dy: number } | null = null;

  const auPlateau = (ev: MouseEvent) => {
    const matrice = plateauEl.querySelector<SVGSVGElement>(':scope > svg.plateau-sol')?.getScreenCTM();
    return matrice ? new DOMPoint(ev.clientX, ev.clientY).matrixTransform(matrice.inverse()) : null;
  };
  const pointDe = (ev: MouseEvent): Point | null => {
    const lu = plateau && auPlateau(ev);
    if (!plateau || !lu) return null;
    if (ev.type === 'pointerdown') {
      const id = (ev.target as Element).closest<HTMLElement>('.pion[data-id]')?.dataset.id;
      const vise = caseSousLePoint(plateau, lu.x, lu.y, session.z);
      const pion = pions.find((x) => (id === undefined ? vise.x >= x.x && vise.y >= x.y && vise.x < x.x + x.empreinte && vise.y < x.y + x.empreinte : x.id === id));
      if (!pion) return null;
      if (pion.z !== session.z) jouer({ edition: { geste: 'couche', z: pion.z } });
      const [px, py] = plateau.centre(pion.x, pion.y, 1, pion.z);
      prise = { dx: px - lu.x, dy: py - lu.y };
    }
    if (!prise) return null;
    const c = caseSousLePoint(plateau, lu.x + prise.dx, lu.y + prise.dy, session.z);
    return { case: c, f: c };
  };
  const lacher = () => { prise = null; };
  const oter = (ev: MouseEvent) => {
    const lu = plateau && auPlateau(ev);
    if (!plateau || !lu || prise || !session.sel) return;
    const c = caseSousLePoint(plateau, lu.x, lu.y, session.z);
    for (const geste of ['appui', 'relache']) jouer({ edition: { geste, point: { case: c, f: c } } });
  };
  champ.addEventListener('pointerdown', lacher, true);
  champ.addEventListener('click', oter);
  const debrancher = brancherLePointeur(champ, pointDe, jouer);

  return {
    tient: () => prise !== null,
    rendre(s: SessionDEdition, montres: readonly PionDuPlacement[]) {
      session = s;
      pions = montres;
      const terrain = terrainDeLEdition(s);
      if (!plateau || (s.geste === null && plateau.terrain !== terrain)) {
        plateau = dessinerLePlateau(terrain);
        plateauEl.innerHTML = `${plateau.svg}<div class="pions"></div>`;
      }
      const p = plateau;
      const sol = plateauEl.querySelector<SVGSVGElement>(':scope > svg.plateau-sol')!;
      sol.querySelector(':scope > g[data-editeur="surcouche"]')?.remove();
      sol.insertAdjacentHTML('beforeend', `<g data-editeur="surcouche" pointer-events="none" aria-hidden="true">${surcouche(p, s, pions)}</g>`);
      const places = pions.map((x) => placeDuPion(p, x.x, x.y, x.empreinte, x.z));
      plateauEl.querySelector(':scope > .pions')!.innerHTML = pions.map((x, i) => pionPose(places[i], { ...x, apparence: x })).join('');
      return { ...p, pieds: places.map(({ px, py }): [number, number] => [px, py]) };
    },
    fermer() {
      debrancher();
      champ.removeEventListener('pointerdown', lacher, true);
      champ.removeEventListener('click', oter);
    },
  };
}

/** Le plateau entier entre les cadres du lieu, à l'échelle de l'écran. Les marges du champ
 *  laissent glisser le dessin derrière ces cadres même quand la carte tient dans le plan. */
export function monterLaSceneDEdition(surface: HTMLElement, dessins: DessinsDeLHote, jouer: Jouer, pionsDe?: (s: SessionDEdition) => readonly PionDuPlacement[]) {
  surface.innerHTML = '<div class="champ-de-la-scene"><div class="cadre-de-la-scene"><div class="plateau"></div></div></div>';
  const champ = surface.querySelector<HTMLElement>('.champ-de-la-scene')!;
  const cadre = champ.querySelector<HTMLElement>('.cadre-de-la-scene')!;
  const contenu = cadre.querySelector<HTMLElement>('.plateau')!;
  const placement = pionsDe && monterLePlacement(contenu, champ, jouer);
  let plan: ReturnType<typeof monterLePlanDeScene> | undefined;
  const bornes = { loin: 0.01, pres: 8 };
  let plateau: ReturnType<NonNullable<typeof placement>['rendre']> | ReturnType<NonNullable<typeof plan>['rendre']> | undefined;
  let sceneId: string | undefined;
  const zoom = monterLeZoom(surface, champ, dessins, bornes, (k) => {
    if (plateau) poserALEchelle(cadre, contenu, plateau.cadrage, k);
  }, placement?.tient);
  const cadrer = () => {
    if (!plateau) return;
    const { terrain: { w, h }, cadrage: boite } = plateau;
    if (!('pieds' in plateau)) {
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
    const { pied, pieds } = plateau;
    const plan = planDeLEditeur();
    const coins = [pied(0, 0, 1), pied(w - 1, 0, 1), pied(0, h - 1, 1), pied(w - 1, h - 1, 1)];
    const { emprise, k } = pieds.length ? ouvertureDuPlateau(pieds, plan, bornesDuZoom(plateau.recul)) : ouvertureDuPlateau(coins, plan, bornes);
    const echelle = zoom.cadrer(k);
    champ.scrollLeft = champ.clientWidth + (emprise.x + emprise.largeur / 2 - boite.x) * echelle - plan.x - plan.largeur / 2;
    champ.scrollTop = champ.clientHeight + (emprise.y + emprise.hauteur / 2 - boite.y) * echelle - plan.y - plan.hauteur / 2;
  };
  window.addEventListener('resize', cadrer);
  return {
    rendre(s: SessionDEdition, url?: string) {
      const precedent = plateau;
      const autre = sceneId !== s.historique.present.sceneId;
      sceneId = s.historique.present.sceneId;
      plateau = placement ? placement.rendre(s, pionsDe(s)) : (plan ??= monterLePlanDeScene(contenu, champ, jouer)).rendre(s, autre, url);
      contenu.style.width = `${plateau.cadrage.largeur}px`;
      contenu.style.height = `${plateau.cadrage.hauteur}px`;
      if (autre || !precedent || precedent.terrain.w !== plateau.terrain.w || precedent.terrain.h !== plateau.terrain.h) cadrer();
    },
    fermer() {
      window.removeEventListener('resize', cadrer);
      placement?.fermer();
      plan?.fermer();
      zoom.fermer();
      surface.replaceChildren();
    },
  };
}
