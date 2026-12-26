import type { AtelierDeBati, PointDeBati } from './atelier';
import type { Comble, MaisonMarchande } from './comble';

type Section = [avance: number, bas: number, haut: number];
type Section4 = [...Section, demi: number];

const flammes: Section[][] = [
  [
    [-0.24, 0.94, 1.06], [-0.12, 0.90, 1.17], [-0.04, 0.96, 1.38],
    [0.07, 1.02, 1.56], [0.08, 1.13, 1.41], [0.19, 1.24, 1.48],
    [0.32, 1.27, 1.58], [0.45, 1.28, 1.64], [0.56, 1.37, 1.65],
    [0.61, 1.43, 1.66], [0.64, 1.55, 1.67], [0.77, 1.59, 1.69],
    [0.89, 1.67, 1.74], [0.97, 1.79, 1.80],
  ],
  [
    [-0.23, 0.53, 0.89], [-0.06, 0.64, 0.97], [0.08, 0.67, 0.99],
    [0.25, 0.64, 0.94], [0.38, 0.67, 1.07], [0.47, 0.71, 1.10],
    [0.49, 0.80, 0.98], [0.60, 0.83, 1.02], [0.69, 0.91, 1.14],
    [0.78, 1.01, 1.17], [0.84, 1.04, 1.15], [0.92, 1.07, 1.18],
    [1.01, 1.16, 1.23], [1.06, 1.31, 1.32],
  ],
];

export function girouette(atelier: AtelierDeBati, lignes: ReturnType<Comble['lignes']>, modele: NonNullable<MaisonMarchande['girouette']>, angleDuLogis: number) {
  const longueur = ({ a, b }: typeof lignes[number]) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const faite = lignes.reduce<typeof lignes[number] | undefined>((l, c) => !l || longueur(c) > longueur(l) ? c : l, undefined);
  if (!faite || longueur(faite) < 0.5) return;
  const { a, b } = faite;
  const [bout, autre] = b[2] > a[2] || (a[2] === b[2] && b[0] > a[0]) ? [b, a] : [a, b];
  const retrait = 0.25 / longueur(faite);
  const x = bout[0] + (autre[0] - bout[0]) * retrait, z = bout[2] + (autre[2] - bout[2]) * retrait;
  const doree = modele !== 'cometeBrunie', k = doree ? 1 : 2 / 3;
  const fer = 0x372c25, bord = doree ? 0x5e3916 : 0x382820;
  const metal = doree ? 0x996925 : 0x865635, clair = doree ? 0xc89849 : 0xb28257;
  const y = bout[1] + 0.13;
  const vent = modele === 'marteauDore' ? Math.atan2(bout[0] - autre[0], autre[2] - bout[2]) : Math.atan2(0.53, -0.85) - angleDuLogis;
  const u = Math.cos(vent), v = Math.sin(vent);
  const p = (s: number, h: number, d: number): PointDeBati =>
    [x + k * (u * s - v * d), y + k * h, z + k * (v * s + u * d)];
  const face = (couleur: number, points: PointDeBati[], sens = 1) =>
    atelier.face('flat', couleur, sens === 1 ? points : points.reverse());
  atelier.cyl(x, y - 0.1, z, 0.11 * k, 0.1 + 0.17 * k, 'flat', fer, 0.046 * k);
  atelier.cyl(x, y + 0.15 * k, z, 0.032 * k, 0.66 * k, 'flat', fer);
  for (const h of [0.16, 0.51, 0.58]) atelier.cyl(x, y + h * k, z, 0.055 * k, 0.04 * k, 'flat', metal);

  if (modele === 'marteauDore') {
    /** Un tronc de pyramide couché ou dressé, de la section `a` à la section `b` : abscisse, bas, haut, demi-épaisseur. */
    const troncon = (a: Section4, b: Section4, teinte: number) => {
      const coins = ([s, bas, haut, d]: Section4) => [p(s, bas, d), p(s, haut, d), p(s, haut, -d), p(s, bas, -d)];
      const g = coins(a), h = coins(b);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face(i === 1 ? clair : teinte, [g[i], g[j], h[j], h[i]]); }
      face(bord, g);
      face(clair, [...h].reverse());
    };
    troncon([-0.05, 0.3, 1.5, 0.05], [0.05, 0.3, 1.5, 0.05], metal);
    troncon([-0.075, 0.86, 0.94, 0.075], [0.075, 0.86, 0.94, 0.075], clair);
    troncon([-0.4, 1.12, 1.54, 0.17], [0.14, 1.16, 1.5, 0.14], metal);
    troncon([-0.47, 1.09, 1.57, 0.2], [-0.4, 1.09, 1.57, 0.2], clair);
    troncon([0.14, 1.18, 1.48, 0.12], [0.52, 1.3, 1.34, 0.02], metal);
    return;
  }

  for (const flamme of flammes) {
    const section = ([s, bas, haut]: Section, sens: number) => {
      const biseau = Math.min(0.032, (haut - bas) * 0.22);
      return [
        p(s, bas, sens * 0.018), p(s, bas + biseau, sens * 0.033),
        p(s, bas + (haut - bas) * 0.58, sens * 0.047),
        p(s, haut - biseau, sens * 0.033), p(s, haut, sens * 0.018),
      ];
    };
    const teintes = [bord, metal, clair, bord];
    for (let i = 1; i < flamme.length; i++) {
      const gauche = section(flamme[i - 1], 1), droite = section(flamme[i], 1);
      const dosG = section(flamme[i - 1], -1), dosD = section(flamme[i], -1);
      for (let j = 0; j < teintes.length; j++) {
        face(teintes[j], [gauche[j], droite[j], droite[j + 1], gauche[j + 1]]);
        face(teintes[j], [dosG[j + 1], dosD[j + 1], dosD[j], dosG[j]]);
      }
      face(bord, [dosG[0], dosD[0], droite[0], gauche[0]]);
      face(bord, [gauche[4], droite[4], dosD[4], dosG[4]]);
      if (i === flamme.length - 1) face(bord, [...dosD, ...droite.reverse()]);
    }
  }

  const cercle = (i: number, r: number, d: number) => {
    const t = i * Math.PI / 12;
    return p(-0.285 + r * Math.cos(t), 0.77 + r * Math.sin(t), d);
  };
  const profil: [number, number, number][] = [
    [0.365, 0.055, bord], [0.327, 0.086, clair], [0.248, 0.086, metal],
    [0.217, 0.067, bord], [0.19, 0.103, metal], [0.13, 0.131, clair],
  ];
  for (let i = 0; i < 24; i++) {
    face(bord, [cercle(i, 0.365, -0.055), cercle(i + 1, 0.365, -0.055), cercle(i + 1, 0.365, 0.055), cercle(i, 0.365, 0.055)]);
    for (const sens of [-1, 1]) {
      for (let j = 1; j < profil.length; j++) {
        const [r, h] = profil[j - 1], [ri, hi, teinte] = profil[j];
        face(teinte, [cercle(i, r, sens * h), cercle(i + 1, r, sens * h),
          cercle(i + 1, ri, sens * hi), cercle(i, ri, sens * hi)], sens);
      }
      face(metal, [cercle(i, 0.13, sens * 0.131), cercle(i + 1, 0.13, sens * 0.131), cercle(i, 0, sens * 0.15)], sens);
    }
  }
}
