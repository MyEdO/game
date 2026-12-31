/** Un perron de pierre de taille : son palier plein devant une porte cintrée, sa volée le long du mur et ses parapets, au repère d'un côté,
 *  la rue en +z (étude des Douanes). MyEdO/game#7949 */
import { escalierDePasserelle, porteDePasserelle } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import { CONTREMARCHE_M } from '../relief';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import type { Passerelle } from './passerelle';

const { ceil, cos, max, PI, round, sin } = Math, DEUX = [-1, 1] as const;
const VANTAIL = 0x4a3a2c, FER = 0x3d3c3a;
const PARAPET = { epaisseurM: 0.24, hauteurM: 0.92, tabletteM: 0.12, debordM: 0.06 } as const;
/** La naissance de l'arc sous la clé, le relief de ses claveaux et leur nombre. */
const ARC = { flecheM: 0.55, claveaux: 9, hauteurM: 0.34, saillieM: 0.12 } as const;

/** Le palier affleure `sol`, où ouvre la porte ; `pierre`, la teinte de la maison. */
export function poserPerron({ box, rod, cyl, face }: AtelierDeBati, p: Passerelle, sol: number, pierre: number) {
  const { x, portee, largeurM: largeur } = p, demi = largeur / 2, escalier = escalierDePasserelle(p, sol);
  const ton = (i: number) => patine(pierre, 0.93 + 0.035 * ((i * 7) % 5)), sombre = patine(pierre, 0.78), clair = patine(pierre, 1.06);
  const { epaisseurM: e, hauteurM: garde, tabletteM: tablette, debordM: deborde } = PARAPET;

  /** Un dé de parapet et sa boule. */
  const de = (u: number, y: number, z: number, boule: boolean) => {
    const haut = garde + tablette + 0.12, large = e + 0.14;
    box(u, y + haut / 2, z, large, haut, large, 'ashlar', clair);
    box(u, y + haut + 0.05, z, large + 0.12, 0.1, large + 0.12, 'ashlar', pierre);
    if (!boule) return;
    cyl(u, y + haut + 0.1, z, 0.08, 0.07, 'ashlar', sombre, 0.06, 10);
    [[0.06, 0.15], [0.15, 0.17], [0.17, 0.14], [0.14, 0.03]].reduce((h, [bas, tete]) => (cyl(u, h, z, bas, 0.075, 'ashlar', clair, tete, 12), h + 0.075), y + haut + 0.16);
  };
  /** Un parapet plein de `a` à `b`, points de son pied, et sa tablette. */
  const parapet = (a: PointDeBati, b: PointDeBati) => {
    const n = max(1, round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.9)), au = (t: number, h: number): PointDeBati => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < n; i++) {
      rod(au(i / n, garde / 2 - 0.1), au((i + 1) / n, garde / 2 - 0.1), garde + 0.2, e, ton(i), 'ashlar');
      rod(au((i + 0.01) / n, garde + tablette / 2), au((i + 0.99) / n, garde + tablette / 2), tablette, e + 2 * deborde, clair, 'ashlar');
    }
  };

  // Le massif du palier : son socle, ses assises et le bandeau qui porte le dallage.
  const bandeau = 0.16;
  box(x, 0.2, portee / 2, largeur + 0.16, 0.6, portee + 0.16, 'fieldstone', sombre);
  box(x, (sol - bandeau) / 2, portee / 2 - 0.02, largeur, sol - bandeau, portee, 'ashlar', pierre);
  box(x, sol - bandeau / 2, portee / 2 + 0.03, largeur + 0.12, bandeau, portee + 0.1, 'ashlar', clair);
  const front = portee - e / 2;
  parapet([x - demi, sol, front], [x + demi, sol, front]);
  for (const s of DEUX) {
    const u = x + s * (demi - e / 2), depart = escalier?.s === s ? escalier.largeurM : 0.05;
    if (front - depart > 0.5) parapet([u, sol, depart], [u, sol, front]);
    de(u, sol, front, true);
  }

  if (escalier) {
    const { s, largeurM, pied, tete } = escalier, n = ceil(sol / CONTREMARCHE_M), giron = (pied.x - tete.x) / n, pas = sol / n, loin = pied.z + largeurM / 2;
    // Chaque marche monte de fond, son nez débordant.
    for (let i = 0; i < n; i++) {
      const u = pied.x - giron * (i + 0.5), y = pas * (i + 1);
      box(u, (y - 0.05) / 2 - 0.1, loin / 2, Math.abs(giron), y + 0.15, loin, 'ashlar', ton(i));
      box(u + s * 0.02, y - 0.03, loin / 2, Math.abs(giron) + 0.04, 0.06, loin, 'ashlar', patine(clair, 0.94 + 0.03 * (i % 3)));
    }
    parapet([pied.x, 0, loin - e / 2], [tete.x, sol, loin - e / 2]);
    box((pied.x + tete.x) / 2, 0.12, loin + 0.03, Math.abs(pied.x - tete.x) + 0.1, 0.44, 0.1, 'fieldstone', sombre);
    de(pied.x + s * 0.05, 0, loin - e / 2, true);
  }

  // La porte : ses piédroits, son arc, ce qu'il cache du linteau, et les deux vantaux ferrés rabattus au mur.
  const { largeurM, hauteurM } = porteDePasserelle(p), r = largeurM / 2, naissance = sol + hauteurM - ARC.flecheM, { claveaux, hauteurM: queue, saillieM: saillie } = ARC;
  const arc = (a: number, k = 0): [number, number] => [x - (r + k) * cos(a), naissance + (ARC.flecheM + k) * sin(a)];
  for (const s of DEUX) for (let i = 0; i < 5; i++) {
    const h = (naissance - sol) / 5, l = i % 2 ? 0.3 : 0.42;
    box(x + s * (r + l / 2), sol + h * (i + 0.5), saillie / 2, l, h - 0.015, saillie, 'ashlar', ton(i + 2));
  }
  for (let i = 0; i < claveaux; i++) {
    const [a, b] = [(PI * (i + 0.02)) / claveaux, (PI * (i + 0.98)) / claveaux], cle = i === (claveaux - 1) / 2, k = queue + (cle ? 0.14 : 0), z = saillie + (cle ? 0.06 : 0), teinte = cle ? clair : ton(i);
    const coins = [arc(a), arc(b), arc(b, k), arc(a, k)] as const;
    face('ashlar', teinte, coins.map(([u, v]): PointDeBati => [u, v, z]).reverse(), 0.3, 0.3);
    coins.forEach(([u, v], j) => { const [U, V] = coins[(j + 1) % 4]; face('ashlar', patine(teinte, 0.86), [[u, v, z], [U, V, z], [U, V, -0.02], [u, v, -0.02]], 0.3, 0.1); });
  }
  const colonnes = 12;
  for (let i = 0; i < colonnes; i++) {
    const a = x - r + (largeurM * (i + 0.5)) / colonnes, bas = naissance + ARC.flecheM * Math.sqrt(max(0, 1 - ((a - x) / r) ** 2)), haut = sol + hauteurM + 0.02;
    if (haut - bas > 0.01) box(a, (haut + bas) / 2, -0.12, largeurM / colonnes, haut - bas, 0.3, 'ashlar', sombre);
  }
  for (const s of DEUX) {
    const gond = x + s * (r + 0.44), l = r, haut = naissance - sol + 0.18;
    for (let i = 0; i < 4; i++) box(gond + s * l * ((i + 0.5) / 4), sol + haut / 2 + 0.03 - 0.02 * i, 0.09, l / 4 - 0.008, haut - 0.12 * i, 0.07, 'oak', patine(VANTAIL, 0.9 + 0.08 * (i % 3)));
    for (const v of [0.3, 0.95, 1.6]) {
      box(gond + s * l * 0.46, sol + v, 0.135, l * 0.94, 0.075, 0.025, 'iron', FER);
      for (let i = 0; i < 4; i++) cyl(gond + s * l * ((i + 0.5) / 4), sol + v - 0.02, 0.15, 0.022, 0.04, 'iron', FER, 0.022, 6);
    }
  }
}
