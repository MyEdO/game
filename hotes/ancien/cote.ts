/** La vue du comptoir, dessinée à l'encre dans le cadre du kit. MyEdO/game#6503, #6508 */
import type { DomaineEnVue, EtablissementEnVue } from '../../src/hote/domaines';
import { esc } from '../kit/kit';
import { hasard } from '../kit/peinture';

const repeter = (n: number, motif: (i: number) => string) => Array.from({ length: n }, (_, i) => motif(i)).join('');
const pose = (x: number, y: number, k: number, dessin: string) => `<g transform="translate(${x} ${y}) scale(${k})">${dessin}</g>`;
const lavis = (d: string, ton: string, trait = 'none', epaisseur = 1) =>
  `<path d="${d}" fill="${ton}" stroke="${trait}" stroke-width="${epaisseur}" stroke-linejoin="round"/>`;
const encre = '#352918';
const trait = (d: string, ton = encre, epaisseur = 1) => lavis(d, 'none', ton, epaisseur);
const scene = (paysage: string) =>
  `<svg class="paysage" aria-hidden="true" viewBox="0 0 960 540" xmlns="http://www.w3.org/2000/svg">${paysage}</svg>`;
const position = (x: number, y: number) => `style="--abscisse:${x / 9.6}%;--ordonnee:${y / 9.6}cqw"`;

function palmier(ombre: string, lumiere: string) {
  const palme = (sens: number) => `<g transform="scale(${sens} 1)">`
    + lavis('M0 0Q20 -39 49 -20Q39 -22 31 -15L33 -20L19 -11L22 -17Z', ombre)
    + lavis('M0 1Q38 -18 50 16L35 6L34 10L28 1L28 7L19 2L22 7Z', lumiere)
    + lavis('M0 1Q19 -4 23 30L15 19L13 22L10 12L9 16Z', ombre) + '</g>';
  return lavis('M-16 84Q6 42 -2 0L2 0Q10 41 -5 84Z', ombre)
    + trait('M-2 17l5 2M0 29l5 2M-2 41l6 3M-5 53l6 3M-10 66l8 3', lumiere, 2)
    + palme(1) + `<g transform="rotate(-20)">${palme(-1)}</g>`;
}

function voilier() {
  return lavis('M-56 -17L-26 -12L36 -12L45 -23L59 -22L45 -1L-41 0Z', '#683c28', encre, 2)
    + trait('M-61 -25L-31 -11M-23 -9V-86M16 -9V-112M43 -13V-64', encre, 3)
    + trait('M-59 -23L-23 -80L16 -105L45 -53L58 -20M-43 -17L16 -105L32 -12', encre)
    + lavis('M-39 -68Q-29 -48 -43 -30L-7 -26Q4 -50 -6 -68ZM-8 -78Q2 -58 -13 -32L31 -29Q43 -58 31 -78ZM-1 -97L27 -97L29 -82L-5 -81ZM42 -58L34 -26L60 -32Z', '#efe1ae', encre, 1.6)
    + lavis('M8 -68H15V-60H24V-53H15V-43H8V-53H0V-60H8ZM16 -112L-12 -108L16 -104Z', '#943824')
    + trait('M-43 -8L38 -7M-9 -3H31', '#d2a35a', 2);
}

/** Les deux rives de la baie, en perspective cavalière. Les pilotis occupent l'avant-plan. */
function baie() {
  const r = hasard(6508);
  const eau = '#588c85';
  const jungle = palmier('#264435', '#476442');
  const soleil = `<circle cx="736" cy="111" r="48" fill="#ffefb3"/>`;
  const montagnes = lavis('M0 95L53 79L64 88L168 34L207 76L229 68L256 98L298 87L372 115L440 69L454 63L503 106L541 98L622 157L777 174L830 139L861 131L928 73L960 82V213H0Z', '#b49062')
    + lavis('M0 148L146 77L136 99L169 80L253 129L311 93L327 81L373 114L487 135L511 122L564 143L591 145L616 174H0ZM790 179L852 158L907 122L960 128V180Z', '#78794e')
    + trait('M78 46h199m-22 6h67m251 35h102m61 31h156m-87 5h63M378 131h132', '#efd599', 2);
  const reflets = repeter(126, () => {
    const y = 172 + Math.floor(r() * 365);
    const x = 515 + Math.floor(r() * 455);
    return trait(`M${x} ${y}h${Math.floor(4 + r() * 40)}`, Math.abs(x - 730) < 70 ? '#f5daa3' : '#9eb6a1', 1.5);
  });
  const berge = 'M0 125Q136 106 301 135L548 174L644 200L642 210L557 245L735 277L691 294L764 316L804 374L935 450L971 485V551H0Z';
  const lisiere = repeter(36, (i) => pose(i * 16, 86 + i * 2 + Math.floor(r() * 26), .48, jungle));
  const sentiers = 'M62 550Q316 449 319 362T390 196M187 548Q303 454 524 474T794 397M90 295Q350 358 681 289M275 307Q380 359 619 461';
  const sol = lavis(berge, '#9e9950', '#e3d095', 9)
    + trait(berge, '#5e6542', 2) + trait(sentiers, '#c2a265', 18) + trait(sentiers, '#d7bd77', 10)
    + repeter(150, () => trait(`M${Math.floor(r() * 540)} ${180 + Math.floor(r() * 355)}l-3 -5m4 5l2 -6m0 7l5 -3`, '#6d7038'));
  const cultures = lavis('M0 0L42 -38L190 -31L154 16Z', '#d2ab56', '#705732', 2)
    + repeter(9, (i) => trait(`M${9 + i * 17} ${i * 1.6}l40 -37`, i % 2 ? '#8b7637' : '#a08637', 8))
    + trait('M0 -9L155 7L188 -39M0 -3L155 13L188 -33', '#896344', 3)
    + repeter(6, (i) => trait(`M${i * 31} ${3 + i * 3.2}v-18`, '#654526', 5));
  return scene(soleil + montagnes + lavis('M0 168H960V540H0Z', eau) + reflets
    + pose(892, 215, .56, voilier()) + pose(677, 201, .33, voilier()) + sol + lisiere
    + pose(52, 382, 1.15, cultures) + pose(29, 439, 1.12, cultures)
    + pose(469, 382, .92, cultures) + pose(538, 424, .76, cultures)
    + pose(60, 113, 1.85, jungle) + pose(540, 185, .91, jungle)
    + pose(810, 368, 1.3, jungle) + pose(933, 337, 2.4, jungle)
    + pose(48, 390, 1.85, jungle) + pose(306, 492, 1.04, jungle)
    + trait('M545 67q8 -1 11 6q6 -10 14 -9M584 49q6 0 10 5q6 -7 11 -7M605 75q8 -2 12 4q6 -9 14 -8', '#504732', 2));
}

const fondDuComptoir = baie();

const tuiles = lavis('M-61 -40L-34 -73H28L63 -41L-17 -36Z', '#9c4330', encre, 2)
  + trait('M-36 -64L35 -63M-44 -55L45 -54M-52 -47L54 -46', '#d87946', 2);
const maison = lavis('M-52 -46H53V-4L-17 1L-52 -6Z', '#edcc88', encre, 2)
  + lavis('M-52 -46H-17V1L-52 -6Z', '#a16b40')
  + tuiles + lavis('M-60 -40L-34 -73L-13 -36Z', '#d8a767', encre, 2)
  + trait('M-34 -71V-42M-53 -41L-17 -36L51 -40M-17 1V-36M-7 -36V-1M42 -38V-5M-50 -43V-6M-49 -21L-17 -17L50 -21', '#59301a', 3)
  + lavis('M-42 -32h11v12h-11ZM2 0V-23Q9 -31 17 -23L17 -1ZM25 -31h10v13h-10Z', encre);
const drapeau = trait('M0 -46V-107', encre, 2) + lavis('M0 -105Q15 -111 36 -99L22 -96L30 -90L0 -93Z', '#a4311d', encre);
const tour = lavis('M-36 0L-31 -61L-39 -66V-83H-28V-74H-16V-83H-6V-74H6V-83H16V-74H28V-83H39V-65L31 -60L36 0Z', '#c4aa7b', encre, 2)
  + lavis('M-36 0L-31 -61L-39 -66H-16L-13 0ZM-9 0V-23Q0 -38 9 -23V0ZM-7 -55H-3V-41H-7ZM13 -55H17V-41H13Z', '#654834')
  + trait('M-35 -65H36M-31 -60H31M-29 -34H29M-29 -27H8M1 -34V-28M20 -33V-27', encre);
const champ = lavis('M-79 -4L-16 -32L70 -19L27 8Z', '#cf9c44', encre)
  + repeter(6, (i) => trait(`M${-63 + i * 14} ${-3 + i * 2}l45 -25`, '#79622c', 3));
const temple = lavis('M-48 0V-10H-36V-20H-22V-31H-10L-6 -90H6L10 -31H22V-20H36V-10H48V0Z', '#d9bd7a', encre, 2)
  + lavis('M0 -89L6 -89L10 -31H0ZM-10 -31H10L21 -20H-20Z', '#a96840')
  + trait('M-38 -10H38M-30 -20H30M-9 -59H8M-9 -50H8M-6 -77H6');
const ponton = lavis('M-64 -23L22 -16L83 9L40 17L-64 -8Z', '#a5784a', encre, 2)
  + repeter(6, (i) => trait(`M${10 + i * 10} ${-16 + i * 4}l-24 13`));
const architecture: Partial<Record<NonNullable<EtablissementEnVue['icone']>, string>> = {
  'voyage/ancre': ponton + pose(10, -5, .82, voilier()),
  'scenario/port': ponton + pose(-18, -12, .8, maison) + pose(53, -8, .53, voilier()),
  'marchand/grain': champ + pose(-15, -12, .7, maison) + pose(43, -15, .55, tour)
    + trait('M23 -71L63 -39M23 -39L63 -71', '#463728', 5) + trait('M23 -71L63 -39M23 -39L63 -71', '#ffe6ad', 2),
  'foi/priere': temple,
  'scenario/siege': drapeau + tour,
  'scenario/arene': pose(-25, 0, .85, maison) + pose(30, 0, .72, maison) + pose(0, -19, .67, drapeau),
  'objet/couronne': drapeau + pose(-44, 0, .65, tour) + pose(44, 0, .65, tour) + maison,
  'navigation/atelier': pose(32, -26, .6, tour) + maison,
  'journal/soin': maison + trait('M0 -53H18M9 -62V-44', '#f9ecc1', 5),
  'objet/arme': pose(-26, 0, .85, maison) + pose(30, 0, .9, tour),
  'repos/chope': pose(22, -18, .8, maison) + pose(-15, 0, .83, maison),
};

/** Chaque structure reste cliquable, y compris les fermes en plusieurs exemplaires et les bâtiments vacants.
 *  Le terrain s'allonge par rangée et garde les édifices du port du côté de l'eau. */
export function panoramaDeLaColonie(colonie: DomaineEnVue, selection?: string, ouvrirFiche?: (lieu: string, etablissement: string) => string): string {
  const quais: EtablissementEnVue[] = [];
  const quartier: EtablissementEnVue[] = [];
  for (const e of colonie.etablissements) (e.icone === 'scenario/port' || e.icone === 'voyage/ancre' ? quais : quartier).push(e);
  const rangees = Math.max(2, quais.length, Math.ceil(quartier.length / 4));
  const hauteur = 540 + (rangees - 2) * 163;
  const batiment = (e: EtablissementEnVue, x: number, y: number) => {
    const dessin = (e.icone && architecture[e.icone]) || maison;
    const nom = esc(e.nom);
    const etat = e.vacant ? 'Vacante' : 'En fonction';
    const action = ouvrirFiche ? ouvrirFiche(colonie.id, e.id) : `aria-pressed="${selection === e.id}"`;
    return `<button type="button" data-batiment="${esc(e.id)}" ${action} data-bulle="${nom} · ${etat}" ${position(x, y)}>
      <svg viewBox="-88 -116 176 136" aria-hidden="true"><ellipse cy="-2" rx="65" ry="12" fill="#362316" opacity=".37"/>${dessin}</svg>
      <span class="bois">${nom}${e.vacant ? '<small>Vacante</small>' : ''}</span></button>`;
  };
  const batis = quartier.map((e, i) => {
    const debut = i - i % 4;
    const nombre = Math.min(4, quartier.length - debut);
    const rang = debut / 4;
    return batiment(e, 358 + (i % 4 - (nombre - 1) / 2) * 171 + (rang % 2 ? 35 : 0), 249 + rang * 163);
  });
  return `<div class="vue-cotiere" data-primitive="panoramaDeLaColonie"><div class="comptoir-dessine" style="--hauteur:${hauteur}">${fondDuComptoir}${batis.join('')}${quais.map((e, i) => batiment(e, 784, 278 + i * 163)).join('')}</div></div>`;
}

