import type { Emprise } from '../scene';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import { couleur } from './lot';
import visage from './visageDAncetre.json';

type Mascaron = Extract<NonNullable<Emprise['ajouts']>[number], { type: 'mascaron' }>;
type Profil = [number, number, number, number, number, number, number, number, number];
const abscisses: Profil = [0, 0.115, 0.22, 0.33, 0.46, 0.6, 0.74, 0.9, 1];

type Point3 = readonly number[];
/** La demi-face d'un ancêtre taillée à grands plans (`visageDAncetre.json`, que lit aussi le modeleur des décors), en demi-largeur, demi-hauteur et saillie : chaque facette
 *  du front, des sourcils, du nez, de la moustache et de la barbe dans le sens direct vu de la rue, et l'ombre de son creux. */
const { facettes: FACETTES } = visage;

/** Le visage d'ancêtre taillé dans sa dalle en mitre : ses deux moitiés de part et d'autre du nez, la barbe en mèches qui se rejoignent en pointe. */
function poserAncetre({ face, sculpture }: AtelierDeBati, { x, y, z, w, h, couleur: pierre }: Mascaron) {
  const calcaire = couleur(pierre), e = w * 0.24, au = (g: number, [u, v, s]: Point3): PointDeBati => [x + (g * u * w) / 2, y + (v * h) / 2, z + s * e];
  const mitre = (r: number, s: number): Point3[] => [[0, -r, s], [r, -r, s], [r, 0.52 * r, s], [0, r, s]];
  sculpture(() => {
    for (const g of [-1, 1]) {
      const facette = (k: number, points: readonly Point3[]) => { const p = points.map((q) => au(g, q)); face('stone', patine(calcaire, k), g < 0 ? p.reverse() : p, 0.4, 0.4); };
      const [dehors, listel, dedans, champ] = [mitre(1, -0.1), mitre(0.99, 0.3), mitre(0.88, 0.3), mitre(0.85, 0.06)];
      facette(0.7, champ);
      for (const [a, b, k] of [[dehors, listel, 0.9], [listel, dedans, 1.04], [dedans, champ, 0.62]] as const) for (let i = 0; i < 3; i++) facette(k, [a[i], a[i + 1], b[i + 1], b[i]]);
      for (const { ombre, points } of FACETTES) facette(ombre, points);
    }
  });
}

/** Les deux moitiés partagent l'arête du nez, le philtrum et le milieu du menton. */
export function poserMascaron(atelier: AtelierDeBati, mascaron: Mascaron) {
  if (mascaron.expression === 'ancetre') return poserAncetre(atelier, mascaron);
  const { x, y, z, w, h, couleur: pierre, expression } = mascaron;
  const calcaire = couleur(pierre);
  const nuance = (k: number) => patine(calcaire, k);
  const ombre = nuance(0.52), creux = nuance(0.055), pli = nuance(0.29), lumiere = nuance(1.17);
  const rire = expression === 'comedie';
  const epaisseur = Math.min(w, h) / 2;
  for (const sens of [-1, 1]) {
    const facette = (teinte: number, a: PointDeBati, b: PointDeBati, c: PointDeBati, d: PointDeBati) => {
      const points = sens < 0 ? [a, d, c, b] : [a, b, c, d];
      atelier.face('stone', teinte, points, 1, 1, 0, 0, points.map(([u, v]) => [(u - x) / 2, (v - y) / 2]));
    };
    const fond = ([u, v]: PointDeBati): PointDeBati => [u, v, z - 0.006];
    let dessus: PointDeBati[] = [];
    function rang(largeur: number, hauteurs: Profil, saillies: Profil, ton = calcaire, debut = 0, fin = 8) {
      const ligne = abscisses.map((u, j): PointDeBati => [
        x + sens * u * largeur * w / 2, y + hauteurs[j] * h / 2, z + saillies[j] * epaisseur,
      ]);
      for (let j = 0; j < ligne.length - 1; j++) {
        const a = ligne[j], b = ligne[j + 1];
        if (!dessus.length) facette(ombre, a, b, fond(b), fond(a));
        else facette(j >= debut && j < fin ? ton : calcaire, dessus[j], a, b, dessus[j + 1]);
      }
      if (dessus.length) facette(ombre, ligne[8], fond(ligne[8]), fond(dessus[8]), dessus[8]);
      dessus = ligne;
    }

    // Front, rides glabellaires et arcades sourcilières.
    rang(0.86, [1, .997, .99, .975, .95, .9, .84, .74, .6], [.09, .09, .09, .09, .09, .08, .08, .07, .06]);
    rang(0.95, [.91, .91, .9, .88, .85, .79, .71, .59, .47], [.23, .23, .22, .21, .19, .17, .15, .12, .06], lumiere);
    rang(0.99, rire ? [.53, .54, .58, .62, .65, .63, .56, .43, .32] : [.68, .71, .69, .64, .56, .48, .42, .37, .31],
      [.25, .28, .25, .26, .25, .23, .19, .13, .06]);
    rang(1, rire ? [.4, .39, .44, .49, .53, .52, .45, .32, .23] : [.53, .6, .57, .51, .42, .35, .29, .25, .2],
      [.29, .32, .36, .37, .36, .34, .27, .16, .055], lumiere);
    rang(1, rire ? [.31, .29, .32, .37, .41, .4, .35, .26, .17] : [.42, .45, .43, .39, .32, .26, .2, .17, .13],
      [.31, .25, .19, .16, .15, .15, .17, .14, .05], pli, 1, 7);

    // Les paupières se resserrent aux deux commissures de l'orbite.
    rang(0.99, rire ? [.19, .19, .14, .21, .255, .26, .21, .16, .1] : [.29, .28, .21, .27, .25, .19, .095, .08, .05],
      [.36, .24, .16, .2, .21, .2, .14, .16, .05]);
    rang(0.98, rire ? [.13, .12, .12, .105, .13, .16, .19, .1, .03] : [.18, .16, .19, .14, .115, .09, .075, .03, -.02],
      [.4, .24, .11, .065, .055, .065, .1, .16, .05], creux, 2, 6);
    rang(0.97, rire ? [.08, .06, .1, .04, .015, .07, .17, .04, -.04] : [.09, .07, .17, .055, -.015, -.01, .055, -.04, -.09],
      [.43, .23, .16, .21, .235, .22, .15, .17, .05], creux, 2, 6);
    rang(0.96, [.01, -.015, -.01, -.045, -.07, -.05, .005, -.1, -.15],
      [.46, .26, .2, .265, .29, .28, .24, .18, .055], lumiere, 2, 6);

    // Pointe, ailes du nez et saillie des pommettes.
    rang(0.94, [-.115, -.105, -.13, -.09, -.12, -.105, -.105, -.18, -.23],
      [.55, .4, .32, .225, .31, .33, .29, .18, .055]);
    rang(0.915, [-.21, -.19, -.19, -.155, -.18, -.16, -.18, -.24, -.3],
      [.43, .23, .26, .195, .275, .315, .245, .145, .05], pli, 0, 3);
    rang(0.89, [-.27, -.26, -.245, -.21, -.22, -.205, -.25, -.31, -.38],
      [.24, .275, .25, .215, .185, .265, .22, .135, .05], ombre, 0, 2);

    // Les sillons nasogéniens encadrent la bouche évidée.
    rang(0.86, rire ? [-.42, -.395, -.4, -.37, -.31, -.245, -.305, -.39, -.47] : [-.31, -.305, -.33, -.37, -.445, -.53, -.44, -.41, -.46],
      [.345, .365, .35, .325, .28, .19, .14, .125, .05], ombre, 5, 6);
    rang(0.84, rire ? [-.49, -.48, -.475, -.44, -.37, -.275, -.36, -.46, -.54] : [-.38, -.375, -.39, -.43, -.505, -.58, -.515, -.48, -.52],
      [.23, .23, .225, .21, .19, .13, .185, .12, .045], pli, 0, 5);
    rang(0.81, rire ? [-.59, -.58, -.55, -.5, -.415, -.3, -.41, -.52, -.6] : [-.48, -.475, -.49, -.515, -.56, -.605, -.56, -.54, -.59],
      [.09, .085, .085, .095, .11, .105, .18, .115, .045], creux, 0, 5);
    rang(0.78, rire ? [-.69, -.68, -.64, -.575, -.465, -.33, -.47, -.58, -.66] : [-.575, -.57, -.575, -.585, -.605, -.635, -.61, -.6, -.65],
      [.245, .24, .225, .215, .175, .14, .165, .11, .045], creux, 0, 5);
    rang(0.735, rire ? [-.755, -.75, -.715, -.655, -.55, -.435, -.56, -.66, -.71] : [-.66, -.655, -.665, -.67, -.685, -.7, -.69, -.68, -.72],
      [.33, .325, .305, .28, .245, .195, .14, .09, .04], lumiere, 0, 5);
    rang(0.66, [-.81, -.805, -.79, -.765, -.74, -.72, -.745, -.765, -.78],
      [.23, .235, .23, .22, .185, .155, .13, .085, .04], ombre, 0, 5);
    rang(0.55, [-.895, -.89, -.885, -.87, -.85, -.825, -.8, -.795, -.805],
      [.29, .29, .28, .265, .24, .2, .16, .11, .04]);
    rang(0.5, [-1, -.995, -.99, -.98, -.96, -.94, -.91, -.865, -.84],
      [.095, .095, .095, .09, .085, .075, .065, .055, .04], ombre);
    for (let j = 0; j < dessus.length - 1; j++) {
      const a = dessus[j], b = dessus[j + 1];
      facette(ombre, a, fond(a), fond(b), b);
    }
  }
}
