import type { AtelierDeBati, PointDeBati } from './atelier';
import { coteDuPalier, DEMI_PALIER_RAD, HAUTEUR_RAMPE, type EscalierDuBati } from './escaliersDuBati';
import type { Plan } from './lot';

export const CHENE = 0x996038;
export const NOYAU = 0x673d24;
export const MAIN_COURANTE = 0xc88b53;
const RETRAIT_DU_BORD = 0.055;

const angleDeMarche = (e: EscalierDuBati, i: number) =>
  e.angle + DEMI_PALIER_RAD + (Math.PI * 2 - 2 * DEMI_PALIER_RAD) * i / e.marches;

/** La trémie suit le bord des marches. Le secteur de palier reste solidaire du plancher. */
export function tremie(e: EscalierDuBati): Plan[] {
  const contour: Plan[] = [[e.x, e.z]];
  const bord = e.rayon - RETRAIT_DU_BORD;
  for (let i = 0; i <= e.marches; i++) {
    const angle = angleDeMarche(e, i);
    contour.push([e.x + bord * Math.cos(angle), e.z + bord * Math.sin(angle)]);
  }
  return contour;
}

/** La trémie en deux convexes : son secteur dépasse le demi-tour. */
export function moitiesDeLaTremie(e: EscalierDuBati): Plan[][] {
  const [centre, ...bord] = tremie(e), milieu = bord.length >> 1;
  return [[centre, ...bord.slice(0, milieu + 1)], [centre, ...bord.slice(milieu)]];
}

export function escalierEnBois(a: AtelierDeBati, e: EscalierDuBati, sol: number) {
  a.rattacher(e.emprise, null, 'habillage');
  a.base(e.x, e.z);
  const { rayon, marches, niveaux } = e;
  const sommet = coteDuPalier(e, niveaux - 1) + HAUTEUR_RAMPE;
  const bord = rayon - RETRAIT_DU_BORD, rampe = rayon - 0.145;
  const giron = bord * (angleDeMarche(e, 1) - angleDeMarche(e, 0));
  const point = (i: number, r: number, y: number): PointDeBati => {
    const angle = angleDeMarche(e, i);
    return [r * Math.cos(angle), y, r * Math.sin(angle)];
  };
  a.cyl(0, sol, 0, 0.12, sommet - sol, 'oak', NOYAU, 0.105);
  a.cyl(0, sommet, 0, 0.14, 0.093, 'ash', MAIN_COURANTE, 0.088);

  function balustre(i: number, r: number, bas: number, haut: number) {
    const [x, , z] = point(i, r, bas);
    const ep = i === 0 || i === marches ? 0.068 : 0.044;
    a.box(x, (bas + haut) / 2, z, ep, haut - bas, ep, 'oak', NOYAU);
  }

  for (let etage = 1; etage < niveaux; etage++) {
    const bas = etage === 1 ? sol : coteDuPalier(e, etage - 1);
    const haut = coteDuPalier(e, etage), pas = (haut - bas) / marches;
    const main = (i: number) => point(i, rampe, bas + i * pas + HAUTEUR_RAMPE);
    const garde = (i: number) => point(i, bord, haut + HAUTEUR_RAMPE);
    a.cyl(0, bas, 0, 0.148, 0.154, 'ash', CHENE, 0.13);
    for (let i = 0; i < marches; i++) {
      const y = bas + (i + 1) * pas;
      const dessus = [point(i, 0.083, y), point(i + 1, 0.083, y), point(i + 1, bord, y), point(i, bord, y)];
      const dessous = dessus.map(([x, h, z]): PointDeBati => [x, h - 0.074, z]);
      a.face('oak', i % 2 ? 0xbb8556 : 0xb47c4c, dessus, giron / 2, rayon / 2);
      a.face('oak', CHENE, [...dessous].reverse(), giron / 2, rayon / 2);
      for (let j = 1; j <= 3; j++) {
        if (i === marches - 1 && j === 2) continue;
        const k = (j + 1) % 4;
        a.face('ash', j === 3 ? 0xd19a63 : NOYAU, [dessus[j], dessous[j], dessous[k], dessus[k]], 0.037, (j === 2 ? giron : rayon) / 2);
      }
      const p = point(i, bord, haut), q = point(i + 1, bord, haut);
      a.face('ash', NOYAU, [p, q, [q[0], haut - 0.145, q[2]], [p[0], haut - 0.145, p[2]]], giron / 2, 0.073);
      if (i % 2 === 0) {
        const suivant = Math.min(marches, i + 2);
        balustre(i, rampe, y - 0.07, main(i)[1]);
        balustre(i, bord, haut - 0.07, haut + HAUTEUR_RAMPE);
        a.rod(main(i), main(suivant), 0.071, 0.061, MAIN_COURANTE, 'oak');
        a.rod(garde(i), garde(suivant), 0.067, 0.059, CHENE, 'oak');
        a.rod(point(i, bord, haut - 0.044), point(suivant, bord, haut - 0.044), 0.081, 0.072, NOYAU, 'oak');
      }
    }
    balustre(marches, rampe, haut - 0.07, haut + HAUTEUR_RAMPE);
    balustre(marches, bord, haut - 0.07, haut + HAUTEUR_RAMPE);
    if (etage === niveaux - 1) {
      a.rod(point(0, 0.088, sommet), garde(0), 0.07, 0.062, MAIN_COURANTE, 'oak');
      balustre(0, rayon / 2, haut, sommet);
    }
  }
}
