/**
 * LES PANS DRESSÉS DU PLATEAU (#5200) : ce qui se dresse entre deux points de l'écran, au ton de son flanc, la paroi qu'on escalade et le montant d'un plancher compris.
 */
import { HAUTEUR_D_ARETE } from '../../src/geometry/iso';
import { hash32 } from '../../src/lib/hash';
import { hasard, melange } from '../kit/peinture';

/** Le trait qui cerne chaque face du plateau et de ses décors. */
export const TRAIT = 'stroke="#15131a" stroke-width=".9" stroke-linejoin="round"';

/** Le ton d'une face à la `couleur` de sa matière, comme les boîtes des décors dessinés : le dessus à sa couleur, le flanc
 *  sud-ouest éclairé assombri d'un peu plus d'un quart, le flanc sud-est à l'ombre de plus de moitié. */
export type Ton = 'dessus' | 'clair' | 'ombre';
/** La part de noir qui met un flanc à son ton. */
export const OMBRE_DU_FLANC: Record<Exclude<Ton, 'dessus'>, number> = { clair: 0.28, ombre: 0.56 };
export const TONS: Record<Ton, (couleur: string) => string> = {
  dessus: (c) => c,
  clair: (c) => melange(c, '#000000', OMBRE_DU_FLANC.clair),
  ombre: (c) => melange(c, '#000000', OMBRE_DU_FLANC.ombre),
};

/** Une définition `<balise>` du plateau, de contenu `contenu` (ses attributs, puis « > » et son corps) : son id et son
 *  élément. L'id se tire de tout ce contenu, puisque deux plateaux d'une même page (le fond d'un lieu sous l'écran de
 *  combat) partagent l'espace des ids : deux définitions de même id y sont identiques. */
export function definition(genre: string, balise: string, contenu: string): [id: string, element: string] {
  const id = `plateau-${genre}-${hash32(genre, contenu).toString(36)}`;
  return [id, `<${balise} id="${id}"${contenu}</${balise}>`];
}

export const pt = ([x, y]: readonly [number, number]) => `${x},${y}`;

/** Le pan dressé de `a` à `b`, de `hauteur` pixels : son contour. */
export const contourDuPan = (a: [number, number], b: [number, number], hauteur: number) =>
  `M${pt(a)}L${pt(b)}L${b[0]},${b[1] - hauteur}L${a[0]},${a[1] - hauteur}Z`;

/** Un pan dressé de `a` à `b`, de `hauteur` pixels, de la `couleur` de sa matière, au ton de son flanc (`TONS`) :
 *  éclairé s'il descend vers la droite (tourné vers le sud-ouest), à l'ombre sinon ; sous son `cerne`, le trait par
 *  défaut (`TRAIT`), vide pour un flanc de bloc que cerne `cerneDuBloc`. */
export const pan = (a: [number, number], b: [number, number], hauteur: number, couleur: string, cerne = TRAIT) =>
  `<path d="${contourDuPan(a, b, hauteur)}" fill="${TONS[(b[0] - a[0]) * (b[1] - a[1]) > 0 ? 'clair' : 'ombre'](couleur)}" ${cerne}/>`;

/** Le point à la part `t` de `a` à `b`. */
export const entre = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** La teinte d'une paroi qu'aucune apparence ne colore. */
export const PIERRE_DE_LA_PAROI = '#8a8478';
/** Les assises d'un pan de paroi, et ses pierres par assise. */
const ASSISES_DE_LA_PAROI = 5;
const PIERRES_PAR_ASSISE = 4;

/** Une paroi qu'on escalade, de `a` à `b`, de `hauteur` pixels : ses pierres mal jointes, de la teinte `corps` au ton de
 *  son flanc, dont une sur trois saille en prise. */
export function paroiEscaladee(a: [number, number], b: [number, number], hauteur: number, corps: string, graine: number): string {
  const r = hasard(graine);
  const ton: Ton = (b[0] - a[0]) * (b[1] - a[1]) > 0 ? 'clair' : 'ombre';
  const rangs = Math.round((hauteur / HAUTEUR_D_ARETE) * ASSISES_DE_LA_PAROI);
  const en = (u: number, v: number): [number, number] => { const [x, y] = entre(a, b, u); return [x, y - v * hauteur]; };
  const trace = (points: [number, number][]) => `M${points.map(([x, y]) => `${+x.toFixed(1)},${+y.toFixed(1)}`).join('L')}Z`;
  let pierres = '', prises = '';
  for (let rang = 0; rang < rangs; rang++) {
    const coupes = [0, ...Array.from({ length: PIERRES_PAR_ASSISE - 1 }, (_, i) => (i + 1 + (rang % 2 ? 0.3 : -0.3) + (r() - 0.5) * 0.5) / PIERRES_PAR_ASSISE), 1];
    for (let i = 0; i < PIERRES_PAR_ASSISE; i++) {
      const jeu = () => 0.012 + r() * 0.02;
      const [g, d, bas, haut] = [coupes[i] + jeu(), coupes[i + 1] - jeu(), (rang + 0.1 + r() * 0.12) / rangs, (rang + 0.88 + r() * 0.1) / rangs];
      const teinte = TONS[ton](melange(corps, r() < 0.5 ? '#000000' : '#ffffff', r() * 0.22));
      const biais = (d - g) * 0.16;
      const coins = [en(g, bas + 0.02), en(g + biais, bas), en(d - biais, bas), en(d, bas + 0.02), en(d, haut - 0.02), en(d - biais, haut), en(g + biais, haut), en(g, haut - 0.02)];
      if ((rang + i + (graine % 3)) % 3 || rang === rangs - 1) { pierres += `<path d="${trace(coins)}" fill="${teinte}"/>`; continue; }
      const [sx, sy] = ton === 'clair' ? [-SAILLIE_DE_LA_PRISE, SAILLIE_DE_LA_PRISE / 2] : [SAILLIE_DE_LA_PRISE, SAILLIE_DE_LA_PRISE / 2];
      const [hg, hd, bd, bg] = [en(g, haut), en(d, haut), en(d, bas), en(g, bas)];
      const sorti = ([x, y]: [number, number]): [number, number] => [x + sx, y + sy];
      prises += `<path d="${trace([hg, hd, sorti(hd), sorti(hg)])}" fill="${melange(corps, '#ffffff', 0.38)}" ${TRAIT}/><path d="${trace([sorti(hg), sorti(hd), sorti(bd), sorti(bg)])}" fill="${melange(corps, '#ffffff', ton === 'clair' ? 0.2 : 0.02)}" ${TRAIT}/>`;
    }
  }
  return `<path d="${contourDuPan(a, b, hauteur)}" fill="${melange(TONS[ton](corps), '#000000', 0.55)}" ${TRAIT}/>${pierres}${prises}`;
}

/** Ce dont une prise saille de sa paroi (`paroiEscaladee`), en pixels. */
const SAILLIE_DE_LA_PRISE = 4;

/** La demi-largeur à l'écran d'un montant, en pixels. */
export const DEMI_MONTANT = 6;

/** Un montant de sa tête `a` à son pied `b`, carré, ses deux flancs vus à leur ton. */
export function dessinDuMontant([x, haut]: [number, number], [, bas]: [number, number], couleur: string): string {
  const flanc = (cote: number, ton: Ton) => `<path d="M${x},${haut}L${x + cote},${haut - DEMI_MONTANT / 2}V${bas - DEMI_MONTANT / 2}L${x},${bas}Z" fill="${TONS[ton](couleur)}" ${TRAIT}/>`;
  return flanc(-DEMI_MONTANT, 'clair') + flanc(DEMI_MONTANT, 'ombre');
}
