/** La coupe de la couche éditée, vue de dessus comme dans la maquette editeur-scene. MyEdO/game#6789 */
import { calqueAffiche } from '../../src/hote/editeur/calques';
import { surcoucheDeLEdition, terrainDeLEdition } from '../../src/hote/editeur/gestes';
import { type RepereDeLEdition, type SorteDeZone } from '../../src/hote/editeur/zones';
import { t } from '../../src/i18n';
import { esc } from '../kit/kit';
import { brancherLePointeur, poserLaPlanche } from './surfaceDEdition';

type Session = Parameters<typeof terrainDeLEdition>[0];
type Terrain = ReturnType<typeof terrainDeLEdition>;
type Arete = Pick<Terrain['aretes'][number], 'milieu' | 'sens' | 'piece' | 'cle'>;
type Point = { x: number; y: number };

export const TEINTES_DES_ZONES: Record<SorteDeZone | 'defaut', string> = {
  declencheur: '#e0b04a', repos: '#7fb87a', piece: '#8fa8d8', zone: '#c98ad8', partie: '#d8c48f', masse: '#a0a0a0', defaut: '#e0553a',
};

const COTE = 30;
const OR = '#f3dc93';
const axe = (v: number) => (v + 0.5) * COTE;
const centre = ({ x, y }: Point): [number, number] => [axe(x), axe(y)];

function etiquette(nom: string) {
  const largeur = nom.length * 7.2 + 16;
  return `<g transform="translate(0,-29)"><rect x="${-largeur / 2}" y="-10" width="${largeur}" height="20" rx="2" fill="#150c07" opacity=".92" stroke="#8a6a26"/>`
    + `<text y="4" text-anchor="middle" font-family="Fell SC, serif" font-size="13" letter-spacing=".8" fill="#f0e2c2">${esc(nom)}</text></g>`;
}

function mur({ milieu, sens, piece, cle }: Arete, choisi = false) {
  const extremites = [-0.5, 0.5].map((t) => centre({ x: milieu.x + t * sens.x, y: milieu.y + t * sens.y }));
  const d = `M${extremites[0]}L${extremites[1]}`;
  const porte = piece.startsWith('porte');
  const teinte = choisi ? OR : porte ? '#b8843f' : piece.startsWith('fenetre') ? '#94a4a0' : piece === 'echelle' ? '#87643a' : '#1a100a';
  const ouvert = piece === 'porte-ouverte' || piece === 'fenetre' || piece === 'breche';
  const halo = `<path d="${d}" stroke="#fff3c8" stroke-width="13" opacity=".28"/>`;
  const nom = choisi && porte ? `<g transform="translate(${centre(milieu)})">${etiquette(t('ecran.editeur.arete.door'))}</g>` : '';
  const poignees = extremites.map(([x, y]) => `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" fill="${OR}" stroke="#2a1a08"/>`).join('');
  return `<g data-arete="${esc(cle)}" data-piece="${piece}">${choisi ? halo : ''}`
    + `<path d="${d}" stroke="${teinte}" stroke-width="${porte && !choisi ? 5 : 7}" stroke-linecap="${piece === 'mur' ? 'square' : 'butt'}"${ouvert ? ' stroke-dasharray="6 18 6"' : ''}/>`
    + `${choisi ? poignees : ''}${nom}</g>`;
}

function quadrillage(w: number, h: number) {
  const traits: string[] = [];
  const chiffres: string[] = [];
  for (let x = 0; x <= w; x++) {
    traits.push(`<path d="M${x * COTE},0V${h * COTE}" opacity="${x % 5 ? .16 : .32}"/>`);
    if (!(x % 5) && x < w) chiffres.push(`<text x="${x * COTE + 4}" y="${h * COTE - 6}">${x}</text>`);
  }
  for (let y = 0; y <= h; y++) {
    traits.push(`<path d="M0,${y * COTE}H${w * COTE}" opacity="${y % 5 ? .16 : .32}"/>`);
    if (!(y % 5) && y < h) chiffres.push(`<text x="5" y="${y * COTE + 13}">${y}</text>`);
  }
  return `<g stroke="#000">${traits.join('')}</g><g font-family="DejaVu Sans" font-size="10" fill="#e9dcc0" opacity=".65">${chiffres.join('')}</g>`;
}

function decor({ id, faces, pos }: Terrain['decors'][number]) {
  const dessin = faces?.map((f) => `<polygon points="${f.sommets.map(([x, y]) => centre({ x, y })).join(' ')}" fill="${esc(f.couleur)}"/>`).join('');
  const fut = `<g transform="translate(${axe(pos[0])},${axe(pos[1])})"><circle r="11" fill="#5d3d22"/><circle r="6" fill="none"/></g>`;
  return `<g class="decor" data-cle="${esc(id)}" stroke="#1a100a" stroke-width="1.5">${dessin || fut}</g>`;
}

function solDeLaCouche({ w, h, cases, aretes, decors }: Terrain, z: number) {
  const largeur = w * COTE;
  const hauteur = h * COTE;
  const dalles = cases.map((c, i) => {
    const x = i % w;
    const y = Math.floor(i / w);
    const dalle = `<rect class="${c ? 'case' : 'hors-zone'}" data-cle="${x},${y}" data-hauteur="${c?.hauteurM ?? 0}" x="${x * COTE}" y="${y * COTE}" width="${COTE}" height="${COTE}" fill="${c ? esc(c.teintes[0]) : 'transparent'}"/>`;
    if (!c) return dalle;
    const relief = c.hauteurM ? `<text x="${axe(x)}" y="${axe(y) + 4}" text-anchor="middle" fill="#fff3c8" font-size="11">${c.hauteurM}</text>` : '';
    const grain = !c.bati && i % 3 === 1 ? `<circle cx="${x * COTE + 4 + i * 17 % 22}" cy="${y * COTE + 4 + i * 13 % 22}" r="${1 + i % 5 / 2}" fill="${esc(c.teintes[1])}" opacity=".5"/>` : '';
    return dalle + grain + relief;
  }).join('');
  const murs = aretes.filter((a) => a.cases.some((c) => c.z === z)).map((a) => mur(a)).join('');
  return `<svg class="plateau-sol" width="${largeur}" height="${hauteur}" viewBox="0 0 ${largeur} ${hauteur}">`
    + `<rect class="penombre" width="100%" height="100%" fill="#2f3a26"/>${dalles}`
    + `<g pointer-events="none"><rect width="100%" height="100%" fill="#160f08" opacity=".22"/>${quadrillage(w, h)}${murs}</g>${decors.map(decor).join('')}</svg>`;
}

function repere(r: RepereDeLEdition) {
  const halo = `<circle r="19" fill="#fff3c8" opacity=".3"/><circle r="15" fill="none" stroke="${OR}" stroke-width="2.5"/>`;
  const dessin = {
    personnage: '<circle r="11" fill="#8f8672" stroke="#14100c" stroke-width="2"/><path d="M-5,6c0,-5 2,-7 5,-7s5,2 5,7zM-3,-4a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" fill="#14100c"/>',
    entree: '<path d="M0,-12L10,0H4V12H-4V0H-10Z" fill="#e2c06a" stroke="#14100c"/>',
    heroStart: '<rect x="-15" y="-15" width="30" height="30" fill="none" stroke="#e2c06a" stroke-dasharray="4 3"/><circle r="9" fill="#e2c06a" stroke="#14100c"/>',
    prop: '',
  }[r.sorte];
  return `<g data-repere="${esc(r.id)}"${r.choisi ? ' data-choisi' : ''} transform="translate(${centre(r)})">${r.choisi ? halo : ''}${dessin}`
    + `${r.choisi || r.sorte === 'entree' ? etiquette(r.nom) : ''}</g>`;
}

function surcouche({ cases, arete, reperes, zones, poignee, zoneJouable }: ReturnType<typeof surcoucheDeLEdition>) {
  const carres = (points: Point[]) => points.map(({ x, y }) => `<rect x="${x * COTE}" y="${y * COTE}" width="${COTE}" height="${COTE}"/>`).join('');
  const limites = zones.map((z) => {
    const teinte = TEINTES_DES_ZONES[z.sorte];
    const points = new Set(z.cases.map(({ x, y }) => `${x},${y}`));
    const bord = z.cases.map(({ x, y }) => {
      const haut = points.has(`${x},${y - 1}`) ? 'm' : 'l';
      const droite = points.has(`${x + 1},${y}`) ? 'm' : 'l';
      const bas = points.has(`${x},${y + 1}`) ? 'm' : 'l';
      const gauche = points.has(`${x - 1},${y}`) ? 'm' : 'l';
      return `M${x * COTE},${y * COTE}${haut}${COTE},0${droite}0,${COTE}${bas}-${COTE},0${gauche}0,-${COTE}`;
    }).join('');
    return `<g data-zone-de-l-edition="${esc(z.nom)}" fill="${teinte}" fill-opacity=".35">${z.choisi ? carres(z.cases) : ''}`
      + `<path d="${bord}" fill="none" stroke="${teinte}" opacity="${z.choisi || z.sorte === 'defaut' ? 1 : .35}" stroke-dasharray="6 3"/></g>`;
  }).join('');
  const prise = poignee ? `<rect x="${axe(poignee.x) - 4}" y="${axe(poignee.y) - 4}" width="8" height="8" fill="${OR}" stroke="#15131a"/>` : '';
  return `<g data-editeur="surcouche" pointer-events="none"><g fill="none" stroke="#efe2bd">${carres(zoneJouable)}</g>${limites}`
    + `<g fill="${OR}" fill-opacity=".35" stroke="${OR}">${carres(cases)}</g>${prise}${reperes.map(repere).join('')}${arete ? mur(arete, true) : ''}</g>`;
}

/** Le point continu porte l'écart au centre de case dont dépend le côté d'un mur. */
export function monterLePlanDeScene(contenu: HTMLElement, champ: HTMLElement, jouer: (jeu: object) => void) {
  champ.classList.add('plan-de-scene');
  let terrain: Terrain;
  let sol: SVGSVGElement;
  let debrancher: (() => void) | undefined;
  let pinceau = 0;
  let ouverture: [number, number] | undefined;
  let derniere: Point | null = null;
  const pointDe = (ev: MouseEvent) => {
    const matrice = sol.getScreenCTM();
    if (!matrice) return null;
    const { x, y } = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(matrice.inverse());
    const cible = ev.target instanceof Element && ev.target.closest<SVGElement>('g.decor[data-cle]');
    const pose = cible && terrain.decors.find((d) => d.id === cible.dataset.cle);
    const f = pose ? { x: pose.pos[0], y: pose.pos[1] } : { x: x / COTE - 0.5, y: y / COTE - 0.5 };
    return { case: { x: Math.round(f.x), y: Math.round(f.y) }, f };
  };
  const montrer = (p: Point | null) => {
    derniere = p;
    sol.querySelector('[data-pinceau]')?.remove();
    if (!p || !pinceau || p.x < 0 || p.y < 0 || p.x >= terrain.w || p.y >= terrain.h) return;
    const taille = pinceau * COTE;
    sol.insertAdjacentHTML('beforeend', `<rect data-pinceau="${pinceau}" pointer-events="none" x="${axe(p.x) - taille / 2}" y="${axe(p.y) - taille / 2}" width="${taille}" height="${taille}" fill="${OR}" fill-opacity=".15" stroke="${OR}" stroke-width="2.5"/>`);
  };
  const survol = (ev: PointerEvent) => {
    if (!pinceau) return;
    const p = pointDe(ev)?.case;
    if (p && (p.x !== derniere?.x || p.y !== derniere.y)) montrer(p);
  };
  const sortie = () => montrer(null);
  champ.addEventListener('pointermove', survol);
  champ.addEventListener('pointerleave', sortie);
  return {
    rendre(s: Session, autre: boolean, url?: string) {
      if (autre) {
        debrancher?.();
        debrancher = brancherLePointeur(champ, pointDe, jouer);
        derniere = null;
      }
      const vue = terrainDeLEdition(s, s.z);
      if (autre || vue !== terrain) {
        terrain = vue;
        contenu.innerHTML = solDeLaCouche(terrain, s.z);
        sol = contenu.querySelector<SVGSVGElement>('svg.plateau-sol')!;
      }
      sol.querySelector('[data-editeur="surcouche"]')?.remove();
      const c = url ? calqueAffiche(s) : null;
      poserLaPlanche(sol, url, c?.sur === 'scene' ? c : null, centre);
      const marques = surcoucheDeLEdition(s);
      if (autre) {
        const selection = marques.arete?.milieu ?? marques.reperes.find((r) => r.choisi);
        ouverture = selection && centre(selection);
      }
      sol.insertAdjacentHTML('beforeend', surcouche(marques));
      pinceau = s.outil.mode === 'terrain' || s.outil.mode === 'hauteur' ? s.pinceau : 0;
      montrer(derniere);
      return { terrain, ouverture, cadrage: { x: 0, y: 0, largeur: terrain.w * COTE, hauteur: terrain.h * COTE } };
    },
    fermer() {
      debrancher?.();
      champ.removeEventListener('pointermove', survol);
      champ.removeEventListener('pointerleave', sortie);
    },
  };
}
