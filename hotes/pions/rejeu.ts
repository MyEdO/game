/**
 * LE PAS D'UN COMBAT SUR LE PLATEAU (#5200) : chaque pion du pas (`Pas`, `src/hote/combat.ts`) à sa case, avec
 * son apparence projetée, gisant s'il est hors du combat ou Inconscient ; le plateau se redessine quand le terrain du
 * pas change d'objet (`Pas.terrain`).
 */
import type { Pas } from '../../src/hote/combat';
import type { CombattantProjete } from '../../src/hote/projection';
import { dessinerLePlateau, placeDuPion, type Habillage, type Plateau } from './plateau';
import { figurine } from './figures';

/** Le plateau dessiné dans chaque conteneur. */
const dessines = new WeakMap<HTMLElement, Plateau>();
const sourcesDesFigurines = new WeakMap<HTMLElement, string>();

/** Les pions d'un pas : chaque combattant posé, sauf la monture que son cavalier chevauche encore. */
export const pionsDu = (p: Pas): CombattantProjete[] => p.plateau.filter((c) => c.pos && !p.plateau.some((r) => r.id === c.cavalier && !r.horsCombat));

/** Le pion gît-il : hors du combat, ou Inconscient ? */
export const gisant = (c: CombattantProjete): boolean => c.horsCombat || c.etats.some((e) => e.id === 'inconscient');

function poserLaFigurine(el: HTMLElement, c: CombattantProjete): void {
  const dessin = figurine(c, c.camp === 'heros' ? 'heros' : 'ennemi');
  if (sourcesDesFigurines.get(el) === dessin) return;
  const svg = el.querySelector(':scope > svg.figurine');
  if (svg) svg.outerHTML = dessin;
  else el.insertAdjacentHTML('afterbegin', dessin);
  sourcesDesFigurines.set(el, dessin);
}

/** Pose le pas `pas` dans le conteneur `conteneur` (un `.plateau`), habillé de `habillage` : son plateau, redessiné si
 *  le terrain a changé, puis chaque pion à sa case (`data-id`, `data-px`/`data-py` : son centre au sol), créé à sa
 *  première pose, retiré quand le pas ne le montre plus ; rend le plateau posé. */
export function poserLePas(conteneur: HTMLElement, pas: Pas, habillage?: Habillage): Plateau {
  let plateau = dessines.get(conteneur);
  if (plateau?.terrain !== pas.terrain) {
    plateau = dessinerLePlateau(pas.terrain, habillage);
    dessines.set(conteneur, plateau);
    const sol = conteneur.querySelector(':scope > .plateau-sol');
    if (sol) sol.outerHTML = plateau.svg;
    else conteneur.innerHTML = `${plateau.svg}<div class="pions"></div>`;
  }
  const calque = conteneur.querySelector<HTMLElement>(':scope > .pions')!;
  const pions = pionsDu(pas);
  for (const el of calque.querySelectorAll<HTMLElement>(':scope > .pion')) if (!pions.some((c) => c.id === el.dataset.id)) el.remove();
  for (const c of pions) {
    let el = calque.querySelector<HTMLElement>(`:scope > .pion[data-id="${CSS.escape(c.id)}"]`);
    if (!el) {
      el = document.createElement('div');
      el.dataset.id = c.id;
      el.className = `pion camp-${c.camp}`;
      calque.append(el);
    }
    poserLaFigurine(el, c);
    const [x, y] = c.pos!;
    const place = placeDuPion(plateau, x, y, c.empreinte);
    el.dataset.px = String(place.px);
    el.dataset.py = String(place.py);
    el.style.left = `${place.gauche}px`;
    el.style.top = `${place.haut}px`;
    el.style.zIndex = String(place.rang);
    el.style.setProperty('--s', String(place.echelle));
    el.classList.toggle('gisant', gisant(c));
  }
  return plateau;
}
