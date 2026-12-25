/** L'ASCENSEUR NAIN d'une façade (AU1 p. 7 ; Livre d'Ubersreik, ch. 5 l. 139) : sa cage de charpente croisée et ses poulies, et ce qui y monte
 *  et descend, la cabine et son contrepoids. MyEdO/game#7264 */
import { atelierDeBati, flush, patine, type AtelierDeBati, type LotDeBati, type PointDeBati } from '../bati/atelier';
import type { Conduit } from '../bati/cheminees';
import type { AscenseurDuPlan, Point } from './plan';

const { PI, max, round, sin, cos } = Math;
const DEUX = [-1, 1] as const;
const BOIS = 0x66412c, SOMBRE = patine(BOIS, 0.6), FER = 0x343336, CUIVRE = 0xa8703f, CHANVRE = 0x9a835f;
/** Le jour (m) entre la façade et la cage, que franchit la passerelle ; la profondeur de la cage. */
const JOUR_M = 0.7, PROFONDEUR_M = 2.4;
/** Ce que la cage déborde (m) du passage qu'elle dessert, et ce qu'elle monte au-dessus de son seuil, ses poulies comprises. */
const MARGE_M = 1.1, AU_DESSUS_M = 5.4;
/** La cabine à vide au-dessus du pavé (m), et le recul (m) de qui l'attend, dans la rue et derrière le seuil. */
const GARDE_AU_SOL_M = 0.12, RECUL = { rue: 0.9, seuil: 0.95 };
const largeurDeLaCage = ({ largeur }: AscenseurDuPlan) => largeur + MARGE_M;
const versDehors = ({ seuil, dehors }: AscenseurDuPlan, m: number): Point => ({ x: seuil.x + dehors.x * m, y: seuil.y + dehors.y * m });

/** Où l'ascenseur prend et laisse son passager, et où sa cabine s'arrête, en bas puis en haut. */
export function arretsDeLAscenseur(l: AscenseurDuPlan) {
  const cabine = versDehors(l, JOUR_M + PROFONDEUR_M / 2);
  return [
    { attente: versDehors(l, JOUR_M + PROFONDEUR_M + RECUL.rue), solM: 0, cabine, cabineM: GARDE_AU_SOL_M },
    { attente: versDehors(l, -RECUL.seuil), solM: l.haut, cabine, cabineM: l.haut },
  ];
}

/** Le pied de la cage, qui arrête la marche. */
export function pleinDeLaCage(l: AscenseurDuPlan, emprise: string): Conduit {
  const r = largeurDeLaCage(l) / 2, cote = (p: Point, s: number) => ({ x: p.x + s * r * l.dehors.y, y: p.y - s * r * l.dehors.x });
  const [pres, loin] = [versDehors(l, JOUR_M), versDehors(l, JOUR_M + PROFONDEUR_M)];
  return { emprise, contour: [cote(pres, 1), cote(loin, 1), cote(loin, -1), cote(pres, -1)], bas: 0, haut: l.haut - 0.3 };
}

const auRepere = (a: AtelierDeBati, l: AscenseurDuPlan, { x, y }: Point) => a.base(x, y, Math.atan2(-l.dehors.x, l.dehors.y));

/** La cage du sol à ses poulies : ses montants, ses croix, son toit, ses câbles et la passerelle du seuil. */
export function batirLaCage(a: AtelierDeBati, l: AscenseurDuPlan): void {
  const w = largeurDeLaCage(l), d = PROFONDEUR_M, haut = l.haut + AU_DESSUS_M, n = max(3, round(haut / 3.6)), pas = haut / n;
  auRepere(a, l, versDehors(l, JOUR_M + d / 2));
  for (const s of DEUX) {
    for (const f of DEUX) {
      a.box(s * w / 2, haut / 2, f * d / 2, 0.3, haut, 0.3, 'oak', SOMBRE);
      for (let i = 1; i <= n; i++) a.box(s * w / 2, i * pas, f * d / 2, 0.42, 0.34, 0.42, 'iron', FER);
    }
    for (let i = 0; i < n; i++) {
      const y = i * pas, f = i % 2 ? 1 : -1;
      a.box(s * w / 2, y + pas, 0, 0.24, 0.24, d, 'oak', BOIS);
      a.rod([s * w / 2, y, -f * d / 2], [s * w / 2, y + pas, f * d / 2], 0.17, 0.17, BOIS, 'oak');
      if (i % 2) a.box(s * w / 2, y, -d / 2 - JOUR_M / 2, 0.2, 0.2, JOUR_M, 'oak', SOMBRE);
    }
    a.box(s * (w / 2 - 0.17), haut / 2, 0, 0.05, haut, 0.07, 'iron', CHANVRE);
    const roue = (k: number): PointDeBati => [s * (w / 2 - 0.17), haut + 0.35 + 0.55 * cos((k * PI) / 6), 0.55 * sin((k * PI) / 6)];
    for (let k = 0; k < 12; k++) a.rod(roue(k), roue(k + 1), 0.15, 0.13, CUIVRE, 'iron');
    a.rod([s * (w / 2 - 0.17), haut + 0.35, -0.5], [s * (w / 2 - 0.17), haut + 0.35, 0.5], 0.08, 0.08, CUIVRE, 'iron');
    for (const f of DEUX) a.box(s * w / 2, haut + 0.55, f * d / 2, 0.26, 1.1, 0.26, 'oak', SOMBRE);
    const pente: PointDeBati[] = [[s * (w / 2 + 0.5), haut + 1, d / 2 + 0.5], [s * (w / 2 + 0.5), haut + 1, -d / 2 - 0.5], [0, haut + 2.1, -d / 2 - 0.5], [0, haut + 2.1, d / 2 + 0.5]];
    a.face('roof', patine(SOMBRE, 1.2), s > 0 ? pente : [...pente].reverse(), 1, 0.6);
    a.face('oak', SOMBRE, s > 0 ? [...pente].reverse() : pente, 1, 0.6);
  }
  for (let i = 0; i < n; i++) {
    const y = i * pas, s = i % 2 ? 1 : -1;
    a.box(0, y + pas, d / 2, w, 0.24, 0.24, 'oak', BOIS);
    if (i) a.rod([(-s * w) / 2, y, d / 2], [(s * w) / 2, y + pas, d / 2], 0.17, 0.17, BOIS, 'oak');
  }
  for (const f of DEUX) a.box(0, haut, f * d / 2, w, 0.24, 0.24, 'oak', BOIS);
  a.box(0, haut + 0.35, 0, w + 0.7, 0.12, 0.12, 'iron', FER);
  a.box(0, haut + 2, 0, 0.24, 0.24, d + 1, 'oak', SOMBRE);
  a.box(0, l.haut - 0.1, -d / 2 - JOUR_M / 2 + 0.05, w - 0.5, 0.2, JOUR_M + 0.1, 'oak', BOIS);
  for (const s of DEUX) {
    a.box(s * (w / 2 - 0.3), l.haut + 0.5, -d / 2 - JOUR_M / 2, 0.1, 1, 0.1, 'oak', SOMBRE);
    a.box(s * (w / 2 - 0.3), l.haut + 1, -d / 2 - JOUR_M / 2, 0.1, 0.1, JOUR_M, 'oak', BOIS);
    a.box(w / 2 + 0.55, haut / 2, s * 0.42, 0.07, haut, 0.07, 'iron', FER);
  }
}

/** La cabine, son plancher à la cote zéro, et le contrepoids, qui monte quand elle descend : le repère de la cage, son centre à l'origine. */
export function equipageDeLAscenseur(l: AscenseurDuPlan): { cabine: LotDeBati[]; contrepoids: LotDeBati[] } {
  const w = largeurDeLaCage(l) - 0.5, d = PROFONDEUR_M - 0.45;
  const lots = (batir: (a: AtelierDeBati) => void) => {
    const a = atelierDeBati();
    auRepere(a, l, { x: 0, y: 0 });
    batir(a);
    return flush(a.pieces, { x: 0, z: 0 });
  };
  return {
    cabine: lots((a) => {
      a.box(0, -0.08, 0, w, 0.16, d, 'oak', BOIS);
      for (const f of DEUX) a.box(0, -0.2, f * (d / 2 - 0.15), w, 0.12, 0.2, 'iron', FER);
      for (const s of DEUX) {
        for (const f of DEUX) a.box(s * (w / 2 - 0.08), 1.2, f * (d / 2 - 0.08), 0.14, 2.4, 0.14, 'oak', SOMBRE);
        for (const y of [0.55, 1.05, 2.4]) a.box(s * (w / 2 - 0.08), y, 0, 0.1, 0.12, d, 'oak', BOIS);
        a.box(0, 2.4, s * (d / 2 - 0.08), w, 0.16, 0.14, 'oak', BOIS);
      }
      // Le levier de frein, à portée de main du passager.
      a.box(w / 2 - 0.2, 0.5, 0.25, 0.14, 1, 0.3, 'iron', FER);
      a.rod([w / 2 - 0.22, 0.95, 0.25], [w / 2 - 0.3, 1.45, 0.05], 0.05, 0.05, CUIVRE, 'iron');
    }),
    contrepoids: lots((a) => {
      a.box(w / 2 + 0.8, 0.8, 0, 0.42, 1.6, 0.72, 'fieldstone', 0x8d857a);
      for (const y of [0.05, 0.8, 1.55]) a.box(w / 2 + 0.8, y, 0, 0.48, 0.12, 0.78, 'iron', FER);
    }),
  };
}
