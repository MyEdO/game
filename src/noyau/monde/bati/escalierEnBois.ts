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
  if (e.droite) {
    const { demiLargeur, debutTremie, trajet: [, pied, haut] } = e.droite;
    const c = Math.cos(e.angle), s = Math.sin(e.angle);
    const coin = (p: PointDeBati, u: number, v: number): Plan => [p[0] + c * u - s * v, p[2] + s * u + c * v];
    return [coin(pied, debutTremie, -demiLargeur), coin(haut, 0, -demiLargeur),
      coin(haut, 0, demiLargeur), coin(pied, debutTremie, demiLargeur)];
  }
  const contour: Plan[] = [[e.x, e.z]];
  const bord = e.rayon - RETRAIT_DU_BORD;
  for (let i = 0; i <= e.marches; i++) {
    const angle = angleDeMarche(e, i);
    contour.push([e.x + bord * Math.cos(angle), e.z + bord * Math.sin(angle)]);
  }
  return contour;
}

function voleeDroite(a: AtelierDeBati, droite: NonNullable<EscalierDuBati['droite']>, marches: number, sol: number) {
  const { demiLargeur: bord, debutTremie: debut, trajet: [, pied, arrivee] } = droite;
  const longueur = Math.hypot(arrivee[0] - pied[0], arrivee[2] - pied[2]);
  const haut = arrivee[1], giron = longueur / marches, pas = (haut - sol) / marches;
  const pente = (x: number) => sol + x * pas / giron;
  const sommet = haut + HAUTEUR_RAMPE, rive = bord - 0.04;
  const potelet = (x: number, z: number, bas: number, fin: number, ep: number) =>
    a.box(x, (bas + fin) / 2, z, ep, fin - bas, ep, 'oak', NOYAU);

  for (let i = 0; i < marches; i++) {
    const x = (i + 0.5) * giron, y = sol + (i + 1) * pas;
    const largeur = 2 * (bord - (i === marches - 1 ? 0.076 : 0.084));
    a.box(x, y - 0.037, 0, giron, 0.074, largeur, 'oak', i % 2 ? 0xbb8556 : 0xb47c4c);
    a.face('oak', CHENE, [[x - giron / 2, y - 0.074, -largeur / 2], [x + giron / 2, y - 0.074, -largeur / 2],
      [x + giron / 2, y - 0.074, largeur / 2], [x - giron / 2, y - 0.074, largeur / 2]], giron / 2, largeur / 2);
  }

  const premier = debut + 0.04, dernier = longueur - 0.04;
  const dessous = 0.035 + 0.085 * Math.hypot(1, pas / giron);
  for (const sens of [-1, 1]) {
    const z = sens * rive, rampe = sens * (bord - 0.115);
    const limon = sens * (bord - 0.14);
    a.rod([0.075, pente(0.075) - dessous, limon], [longueur - 0.075, pente(longueur - 0.075) - dessous, limon],
      0.17, 0.096, NOYAU, 'oak');
    a.rod([0.04, pente(0.04) + HAUTEUR_RAMPE, rampe], [dernier, sommet, rampe], 0.064, 0.058, MAIN_COURANTE, 'oak');
    for (let i = 0; i < marches; i++) {
      const x = i * giron + 0.04;
      const y = sol + (i + 1) * pas;
      const appui = Math.max(sol, pente(x) - 0.065);
      a.box(x + 0.034, (appui + y - 0.07) / 2, limon, 0.11, y - 0.07 - appui, 0.075, 'oak', CHENE);
      if (i % 2 === 0) potelet(x, rampe, y - 0.035, pente(x) + HAUTEUR_RAMPE, i ? 0.045 : 0.068);
    }
    potelet(dernier, rampe, haut - 0.05, sommet, 0.064);
    a.rod([dernier, sommet, rampe], [dernier, sommet, z], 0.056, 0.054, MAIN_COURANTE, 'oak');
    a.box((debut + longueur) / 2, haut - 0.074, z, longueur - debut, 0.14, 0.08, 'oak', NOYAU);
    a.rod([premier, sommet, z], [dernier, sommet, z], 0.062, 0.066, MAIN_COURANTE, 'oak');
    const intervalles = Math.max(1, Math.ceil((dernier - premier) / 0.43));
    for (let i = 0; i <= intervalles; i++) {
      const x = premier + (dernier - premier) * i / intervalles;
      potelet(x, z, haut - 0.045, sommet, i === 0 || i === intervalles ? 0.066 : 0.043);
    }
  }
  a.box(premier, haut - 0.074, 0, 0.08, 0.14, 2 * bord - 0.16, 'oak', NOYAU);
  a.rod([premier, sommet, -rive], [premier, sommet, rive], 0.066, 0.064, MAIN_COURANTE, 'oak');
  const intervalles = Math.ceil(2 * rive / 0.43);
  for (let i = 1; i < intervalles; i++) potelet(premier, rive * (2 * i / intervalles - 1), haut - 0.045, sommet, 0.043);
}

export function escalierEnBois(a: AtelierDeBati, e: EscalierDuBati, sol: number) {
  a.rattacher(e.emprise, null, 'habillage');
  if (e.droite) {
    a.base(e.x, e.z, e.angle);
    return voleeDroite(a, e.droite, e.marches, sol);
  }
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
