/** Ce qui porte les étages d'une façade, au repère d'un côté, la rue en +z : bouts de solives ou consoles courbes. MyEdO/game#7652 */
import { hash32, seedStream } from '../../../lib/hash';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import type { MaisonMarchande } from './comble';

const BOIS = 0x5a4130;
const { PI, cos, max, round, sin } = Math;

/** L'avance (m) des appuis d'un étage à l'aplomb du mur du dessous : ils portent alors une sablière. */
const AVANCE = { solives: 0.3, consoles: 0.55 };

/** Les appuis de l'étage de sol `y` sur un côté long de `len`, hors des abscisses que `pris` tient ; `debord`, ce dont l'étage dépasse le mur du dessous (m) ; `pierre`, la teinte de corbeaux taillés, de bois sans elle. */
export function poserLesAppuis({ face, rod }: AtelierDeBati, modele: NonNullable<MaisonMarchande['appuis']>, len: number, y: number, debord: number,
  pris: (x: number, demi: number, bas: number, haut: number) => boolean, graine: number, delabrement?: MaisonMarchande['delabrement'], pierre?: number) {
  const [mat, TON] = pierre === undefined ? ['oak', BOIS] : ['ashlar', pierre];
  const saillie = debord > 0.1 ? debord : AVANCE[modele];
  /** Une pièce de bois scellée au mur, sous le plancher : son bout, son dessous et ses joues. */
  const poutre = (x: number, l: number, milieu: number, h: number, long: number, teinte: number) => {
    const [a, b, k, j] = [x - l / 2, x + l / 2, milieu - h / 2, milieu + h / 2];
    face(mat, teinte, [[a, k, long], [b, k, long], [b, j, long], [a, j, long]], l / 3, h / 3);
    face(mat, teinte, [[a, k, 0], [b, k, 0], [b, k, long], [a, k, long]], l / 3, long / 3);
    face(mat, teinte, [[b, k, long], [b, k, 0], [b, j, 0], [b, j, long]], long / 3, h / 3);
    face(mat, teinte, [[a, k, 0], [a, k, long], [a, j, long], [a, j, 0]], long / 3, h / 3);
  };
  const solives = (pas: number, haut: number) => {
    const n = max(1, round((len - 0.3) / pas));
    const au = (i: number) => (len - 0.3) * (i / n - 0.5);
    const libre = (i: number) => !pris(au(i), 0.09, haut - 0.1, haut + 0.1);
    for (let i = 0; i <= n; i++) {
      const x = au(i);
      if (!libre(i)) continue;
      if (debord <= 0.1 && i < n && libre(i + 1) && !pris((x + au(i + 1)) / 2, pas / 2, haut + 0.08, haut + 0.26)) {
        const l = au(i + 1) - x + (i === 0 || i === n - 1 ? 0.15 : 0), m = (x + au(i + 1)) / 2 + (i === 0 ? -0.075 : i === n - 1 ? 0.075 : 0);
        poutre(m, l, haut + 0.16, 0.15, saillie - 0.06, patine(TON, 0.9));
      }
      const long = saillie + 0.02 * sin(i * 2.7 + graine);
      poutre(x, 0.15, haut, 0.17, long, patine(TON, 0.85 + 0.2 * sin(i * 4.1 + graine)));
    }
  };
  /** Les bouts de solives d'une vieille maison : aucune de la longueur ni de la grosseur de sa voisine, l'une pourrie ras le mur, l'autre reprise d'une contrefiche. */
  const solivesEnRuine = (haut: number, degre: NonNullable<MaisonMarchande['delabrement']>) => {
    const de = seedStream(hash32('solives', graine, round(100 * len))), jeu = degre === 'forte' ? 1 : 0.5, ton = () => patine(BOIS, 0.6 + 0.6 * de());
    const etendue = (x: number, X: number) => { if (debord <= 0.1 && !pris((x + X) / 2, (X - x) / 2, haut + 0.08, haut + 0.26)) rod([x - 0.12, haut + 0.16 + 0.02 * de(), saillie * 0.5], [X + 0.1, haut + 0.15 + 0.03 * de(), saillie * 0.5], 0.13 + 0.05 * de(), saillie * (0.7 + 0.35 * de()), ton(), 'worn'); };
    let coupe = -len / 2 + 0.12;
    for (let x = -len / 2 + 0.2 + 0.2 * de(); x < len / 2 - 0.12; x += 0.5 + jeu * 0.45 * de()) {
      if (x - coupe > 1.6 + 1.4 * de()) { etendue(coupe, x); coupe = x; }
      if (pris(x, 0.12, haut - 0.12, haut + 0.1) || de() < 0.09 * jeu) continue;
      const pourrie = de() < 0.16 * jeu, long = pourrie ? 0.09 : saillie + jeu * (0.32 * de() - 0.05), w = 0.13 + 0.07 * de(), pend = 0.05 * de() * jeu;
      rod([x, haut, -0.02], [x, haut - pend, long], w, w * (1 + 0.25 * de()), ton(), 'worn');
      if (!pourrie && long > 0.3 && de() < 0.3 && !pris(x, 0.12, haut - 0.75, haut)) rod([x, haut - 0.62 - 0.1 * de(), 0], [x, haut - pend - 0.06, long - 0.08], 0.1, 0.11, ton(), 'worn');
    }
    if (len / 2 - 0.12 - coupe > 0.4) etendue(coupe, len / 2 - 0.12);
  };
  if (modele === 'solives') return delabrement ? solivesEnRuine(y - 0.18, delabrement) : solives(0.7, y - 0.18);
  const chute = 0.85, n = max(1, round((len - 0.5) / 2.1)), k = 4;
  for (let i = 0; i <= n; i++) {
    const x = (len - 0.36) * (i / n - 0.5);
    if (pris(x, 0.12, y - chute - 0.1, y - 0.1)) continue;
    // Le profil : contre le mur et sous la solive, le creux en quart de rond.
    const creux = Array.from({ length: k + 1 }, (_, j): [number, number] => {
      const a = (j / k) * (PI / 2);
      return [0.12 + (saillie + 0.05 - 0.12) * (1 - cos(a)), y - 0.1 - chute + (chute - 0.14) * sin(a)];
    });
    const tour: [number, number][] = [[0, y - 0.1 - chute], ...creux, [saillie + 0.05, y - 0.1], [0, y - 0.1]];
    for (const s of [-1, 1]) {
      const flanc = tour.map(([d, v]): PointDeBati => [x + s * 0.09, v, d]);
      // Le flanc se couvre en bandes : le profil est creux.
      for (let j = 0; j < k; j++) {
        const [a, b] = [creux[j], creux[j + 1]], bande: PointDeBati[] = [[x + s * 0.09, a[1], 0], [x + s * 0.09, a[1], a[0]], [x + s * 0.09, b[1], b[0]], [x + s * 0.09, b[1], 0]];
        face(mat, TON, s > 0 ? bande.reverse() : bande, 0.3, 0.2);
      }
      const tete: PointDeBati[] = [flanc[flanc.length - 1], [x + s * 0.09, y - 0.24, 0], [x + s * 0.09, y - 0.24, saillie + 0.05], [x + s * 0.09, y - 0.1, saillie + 0.05]];
      face(mat, TON, s > 0 ? tete.reverse() : tete, 0.3, 0.1);
    }
    for (let j = 0; j < tour.length - 2; j++) {
      const [a, b] = [tour[j], tour[j + 1]];
      face(mat, patine(TON, 0.8 + 0.05 * j), [[x - 0.09, a[1], a[0]], [x + 0.09, a[1], a[0]], [x + 0.09, b[1], b[0]], [x - 0.09, b[1], b[0]]], 0.18, 0.2);
    }
  }
  solives(1.05, y - 0.06);
}
