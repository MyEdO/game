/** LA TÊTE D'UNE PORTE DE LA VILLE, Guide VF p. 15 : deux tourelles sous leurs flèches et une bretèche au-dessus de l'arche, où l'on entre du chemin de ronde
 *  par une ouverture du parapet. MyEdO/game#7264 */
import type { AtelierDeBati, PointDeBati } from './atelier';
import { poserUnPan } from './guerite';
import { archeDeLaTravee, DEMI_RONDE, type TraveeDeRonde } from './ronde';

export const pierre = 0xb5ab9b, chaperon = 0xd3cbbd, fer = 0x433c33;
const TUILE = 0x8a4a3a;
/** Le mur qu'il faut (m) entre l'arche et la ronde pour loger la bretèche. */
const PLACE_D_UNE_BRETECHE_M = 3.5;
export const TOURELLE = { rayonM: 0.85, dedansM: 0.69, axeM: 2.45, teteM: 2.8, flecheM: 4 };
const BRETECHE = { murM: 0.18, dosM: 2, nezM: 3.15, egoutM: 2.3 };
/** Le passage d'une guérite sous son linteau. */
const PASSAGE = { largeurM: 0.9, hauteurM: 2.1 };
type AuSol = [x: number, z: number];

/** Les axes des tourelles d'une porte : au-delà des claveaux de son arche, ou contre une tour plus proche. */
export const axesDesTourelles = ({ l, r, coupes, gauche, droite }: TraveeDeRonde) => {
  const retrait = Math.max(0.7, Math.min(1.75, l - Math.max(...coupes.map(gauche)) - 0.15, Math.min(...coupes.map(droite)) - r - 0.15));
  return [l - retrait, r + retrait];
};
export const porteUneBreteche = (travee: TraveeDeRonde) => {
  const { naissance, fleche } = archeDeLaTravee(travee);
  return travee.type === 'passage' && travee.sol - naissance - fleche >= PLACE_D_UNE_BRETECHE_M;
};
const demiDeLaBreteche = ({ l, r }: TraveeDeRonde) => Math.min(1.15, 0.28 * (r - l));

/** Un sommet de tourelle à douze pans, au rayon `rayon`, `k` pans après son devant. */
const sommet = (x: number, s: number, rayon: number, k: number): AuSol => {
  const angle = (k - 0.5) * Math.PI / 6;
  return [x + rayon * Math.sin(angle), s * (TOURELLE.axeM + rayon * Math.cos(angle))];
};

/** Les guérites d'une porte, au repère de sa travée : l'axe de leur passage, leur face et leur sol, du parapet au parapet. */
export function gueritesDeLaPorte(travee: TraveeDeRonde): { x: number; s: number; largeurM: number; sol: AuSol[] }[] {
  if (!porteUneBreteche(travee)) return [];
  const { largeurM } = PASSAGE, seuil = DEMI_RONDE - 0.1, milieu = (travee.l + travee.r) / 2, demi = demiDeLaBreteche(travee) - BRETECHE.murM, fond = BRETECHE.nezM - BRETECHE.murM;
  return [-1, 1].flatMap((s) => [
    ...axesDesTourelles(travee).map((x) => ({ x, s, largeurM, sol: [[x - largeurM / 2, s * seuil], ...Array.from({ length: 10 }, (_, k) => sommet(x, s, TOURELLE.dedansM, k - 4)), [x + largeurM / 2, s * seuil]] as AuSol[] })),
    { x: milieu, s, largeurM, sol: [[milieu - demi, s * seuil], [milieu - demi, s * fond], [milieu + demi, s * fond], [milieu + demi, s * seuil]] },
  ]);
}

/** Les deux tourelles d'une porte de la ville sous leurs flèches, et sa bretèche au-dessus de l'arche. */
export function poserLesTetes(a: AtelierDeBati, travee: TraveeDeRonde) {
  const { l, r, sol } = travee, { rayonM, dedansM, axeM, teteM, flecheM } = TOURELLE, haut = sol + teteM, { naissance, fleche } = archeDeLaTravee(travee);
  const fente = { seuil: sol + 1, linteau: sol + 1.85, dehorsM: 0.07, dedansM: 0.15 };
  const flamme = (x: number, y: number, z: number) => {
    a.rod([x, y - 0.1, z], [x, y + 0.75, z], 0.05, 0.05, fer, 'iron');
    a.box(x - 0.25, y + 0.62, z, 0.5, 0.2, 0.03, 'iron', fer);
  };
  for (const s of [-1, 1]) {
    const pan = (dehors: [AuSol, AuSol], dedans: [AuSol, AuSol], bas: number, tete: number, teinte: number, perce: boolean) => {
      const vu = ([p, q]: [AuSol, AuSol]): [AuSol, AuSol] => (s > 0 ? [p, q] : [q, p]);
      poserUnPan(a, { dehors: vu(dehors), dedans: vu(dedans), bas, haut: tete, ...(perce && { fente }) }, 'stone', teinte, chaperon);
    };
    /** Un pan de fût creux, de `bas` à `tete`, percé d'une fente haute de `hauteurM` à chaque cote de `milieux`. */
    const panAjoure = (dehors: [AuSol, AuSol], dedans: [AuSol, AuSol], bas: number, tete: number, teinte: number, milieux: readonly number[], hauteurM: number) => {
      const vu = ([p, q]: [AuSol, AuSol]): [AuSol, AuSol] => (s > 0 ? [p, q] : [q, p]), joints = milieux.slice(1).map((y, k) => (y + milieux[k]) / 2);
      milieux.forEach((y, k) => poserUnPan(a, { dehors: vu(dehors), dedans: vu(dedans), bas: joints[k - 1] ?? bas, haut: joints[k] ?? tete,
        fente: { seuil: y - hauteurM / 2, linteau: y + hauteurM / 2, dehorsM: fente.dehorsM, dedansM: 1.5 * fente.dehorsM } }, 'stone', teinte, chaperon));
    };
    for (const x of axesDesTourelles(travee)) {
      const fut = 0.6 * sol;
      for (let k = -5; k <= 6; k++) {
        const cote = (rayon: number): [AuSol, AuSol] => [sommet(x, s, rayon, k), sommet(x, s, rayon, k + 1)];
        if (k === 0) panAjoure(cote(rayonM), cote(dedansM), fut, sol, 0xc2b7a4, [0.82 * sol, sol - 0.4], 0.5);
        else pan(cote(rayonM), cote(dedansM), fut, sol, 0xc2b7a4, false);
        pan(cote(rayonM), cote(dedansM), Math.abs(k) >= 5 ? sol + PASSAGE.hauteurM : sol, haut, 0xc2b7a4, k === 0 || Math.abs(k) === 2);
      }
      a.cyl(x, 0, s * axeM, rayonM + 0.12, fut, 'stone', 0xc2b7a4, rayonM + 0.12, 12);
      for (const [y, avancee] of [[fut, 0.24], [0.68 * sol, 0.1], [haut - 0.3, 0.1]]) a.cyl(x, y, s * axeM, rayonM + avancee, 0.3, 'stone', chaperon, rayonM + avancee, 12);
      a.cyl(x, haut, s * axeM, rayonM + 0.35, 0.9, 'roof', TUILE, 0.72 * rayonM, 12);
      a.cyl(x, haut + 0.9, s * axeM, 0.72 * rayonM, flecheM - 0.9, 'roof', TUILE, 0.03, 12);
      flamme(x, haut + flecheM, s * axeM);
    }
    const x = (l + r) / 2, demi = demiDeLaBreteche(travee), bas = naissance + fleche + 1.05, { dosM: dos, nezM: nez, murM: e } = BRETECHE, egout = sol + BRETECHE.egoutM, faite = egout + 2.2, milieu = (dos + nez) / 2;
    a.box(x, (bas + sol) / 2, s * milieu, 2 * demi, sol - bas, nez - dos, 'stone', 0xcac0af);
    const [g, d, G, D] = [x - demi, x + demi, x - demi + e, x + demi - e], devant = s * nez, fond = s * (nez - e);
    pan([[g, s * dos], [g, devant]], [[G, s * dos], [G, fond]], sol, egout, 0xcac0af, true);
    pan([[g, devant], [x, devant]], [[G, fond], [x, fond]], sol, egout, 0xcac0af, true);
    pan([[x, devant], [d, devant]], [[x, fond], [D, fond]], sol, egout, 0xcac0af, true);
    pan([[d, devant], [d, s * dos]], [[D, fond], [D, s * dos]], sol, egout, 0xcac0af, true);
    a.box(x, bas + 0.12, s * milieu, 2 * demi + 0.24, 0.24, nez - dos + 0.24, 'stone', chaperon);
    for (const u of [-0.7, 0, 0.7]) a.box(x + u * demi, bas - 0.35, s * (dos + 0.4), 0.28, 0.7, 0.8, 'stone', pierre);
    const versant = (mat: string, c: number, pts: PointDeBati[], w: number, h: number) => a.face(mat, c, s > 0 ? pts : pts.reverse(), w / 3, h / 3);
    /** Le demi-tour de l'échauguette devant la bretèche, du rayon `p` en `y` au rayon `q` en `Y`. */
    const demiTour = (mat: string, c: number, y: number, p: number, Y: number, q: number) => {
      const au = (k: number, rayon: number, v: number): PointDeBati => [x - rayon * Math.cos(k * Math.PI / 5), v, s * (nez + rayon * Math.sin(k * Math.PI / 5))];
      for (let k = 0; k < 5; k++) if (mat === 'roof' || k !== 2) versant(mat, c, [au(k, p, y), au(k + 1, p, y), au(k + 1, q, Y), au(k, q, Y)], 0.62 * p, Math.hypot(Y - y, q - p));
    };
    const tete = egout - 0.86;
    demiTour('stone', chaperon, bas + 0.24, 0.42, tete, 0.42);
    demiTour('roof', TUILE, tete, 0.54, egout + 0.39, 0.02);
    const face = (rayon: number): [AuSol, AuSol] => [2, 3].map((k) => [x - rayon * Math.cos(k * Math.PI / 5), s * (nez + rayon * Math.sin(k * Math.PI / 5))]) as [AuSol, AuSol];
    panAjoure(face(0.42), face(0.36), bas + 0.24, tete, chaperon, [0.3, 0.55, 0.8].map((y) => bas + y * (tete - bas - 0.24)), 0.36);
    versant('stone', 0xcac0af, [[x - demi, egout, devant], [x + demi, egout, devant], [x, faite, devant]], 2 * demi, faite - egout);
    const bord = demi + 0.55, pied = egout - 1.05, avance = nez + 0.3;
    for (const c of [-1, 1]) {
      const pts: PointDeBati[] = [[x + c * bord, pied, s * dos], [x + c * bord, pied, s * avance], [x, faite, s * avance], [x, faite, s * dos]];
      versant('roof', TUILE, c < 0 ? pts : pts.reverse(), avance - dos, Math.hypot(bord, faite - pied));
    }
    flamme(x, faite, s * avance);
  }
}
