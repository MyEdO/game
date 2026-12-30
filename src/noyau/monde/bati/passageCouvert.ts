/** Un logis bâti par-dessus la rue, d'un mur à celui d'en face, sur un passage voûté de pierre ; au repère d'un côté, la rue en +z. MyEdO/game#7264 */
import type { Emprise } from '../scene';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import { couleur } from './lot';
import type { MaisonMarchande } from './comble';
import { panDeBois } from './maison';
import type { Menuiserie } from './menuiserie';

type PassageCouvert = Extract<NonNullable<Emprise['ajouts']>[number], { type: 'passageCouvert' }>;
const { PI, atan2, cos, hypot, max, min, round, sin } = Math;
/** Le piédroit (m), ce qu'enfoncent les murs en terre et dans les maisons voisines, et la pierre au-dessus de la clé. */
const PIEDROIT = 0.35, ENFOUI = 1, PRISE = 0.05, SUR_LA_CLE = 0.5;
/** Le débord du logis sur la voûte, celui du toit sur le logis (m), et la pente du toit. */
const DEBORD = 0.3, RIVE = 0.4, PENTE = 1.15;
const BOIS = 0x5d4632, SEGMENTS = 12;

export function poserPassageCouvert(atelier: AtelierDeBati, menuiserie: Pick<Menuiserie, 'windowAt'>, maison: MaisonMarchande, { x, portee, profondeur, hauteurM: hauteur, logis, graine }: PassageCouvert) {
  const { base, box, face, panel, pt } = atelier;
  const [o, u] = [pt(0, 0, 0), pt(1, 0, 0)], angle = atan2(u[2] - o[2], u[0] - o[0]);
  const pierre = couleur(maison.pierre), plancher = hauteur + SUR_LA_CLE, egout = plancher + logis, large = profondeur + 2 * DEBORD;
  const [z0, z1] = [-PRISE, portee + PRISE], milieu = portee / 2, rayon = milieu - PIEDROIT, naissance = max(1.5, hauteur - rayon);
  const arc = (r: number, i: number, n = SEGMENTS): [number, number] => { const t = PI * (1 - i / n), k = (hauteur - naissance + r - rayon) / r; return [milieu + r * cos(t), naissance + r * k * sin(t)]; };
  const cintre = Array.from({ length: SEGMENTS + 1 }, (_, i) => arc(rayon, i));

  // L'intrados et ses piédroits.
  const profil: [number, number][] = [[PIEDROIT, -ENFOUI], ...cintre, [portee - PIEDROIT, -ENFOUI]];
  for (let i = 1; i < profil.length; i++) {
    const [[a, b], [c, d]] = [profil[i - 1], profil[i]], g = x - profondeur / 2, r = x + profondeur / 2;
    face('fieldstone', patine(pierre, 0.8), [[g, b, a], [r, b, a], [r, d, c], [g, d, c]], profondeur / 2.4, hypot(c - a, d - b) / 2.4);
  }
  // Le toit, faîte en travers de la rue, et ses pignons.
  const faite = egout + (large / 2) * PENTE, rive = large / 2 + RIVE, bas = egout - RIVE * PENTE, pan = hypot(rive, faite - bas);
  for (const s of [-1, 1]) {
    const [e, f] = [(z: number): PointDeBati => [x + s * rive, bas + 0.1, z], (z: number): PointDeBati => [x, faite + 0.1, z]];
    const tour = [e(z1), e(z0), f(z0), f(z1)], uv: [number, number][] = [[0, 0], [(z1 - z0) / 3.3, 0], [(z1 - z0) / 3.3, pan / 3.3], [0, pan / 3.3]];
    face('roof', couleur(maison.couleurDuToit), s > 0 ? tour : [...tour].reverse(), 1, 1, 0, 0, s > 0 ? uv : [...uv].reverse());
    const sous = tour.map(([X, y, z]): PointDeBati => [X, y - 0.07, z]);
    face('worn', 0x7d624a, s > 0 ? sous.reverse() : sous, (z1 - z0) / 2.8, pan / 2.8);
    box(x + s * rive, bas + 0.05, milieu, 0.06, 0.16, z1 - z0, 'oak', BOIS);
    const bout = s > 0 ? z1 : z0, mur: PointDeBati[] = [[x - large / 2, plancher, bout], [x + large / 2, plancher, bout], [x + large / 2, egout, bout], [x, faite, bout], [x - large / 2, egout, bout]];
    face('torchis', couleur(maison.enduit), s > 0 ? mur : mur.reverse(), 1, 1, 0, 0, mur.map(([X, y]) => [X / 2.48, y / 2.48]));
  }
  box(x, faite + 0.1, milieu, 0.2, 0.14, z1 - z0, 'roof', couleur(maison.couleurDuToit));

  for (const s of [-1, 1]) {
    base(o[0], o[2], angle);
    // Au repère de la façade `s`, depuis son premier sommet : la rue du passage en +z.
    const pied = pt(x + (s * profondeur) / 2, 0, s > 0 ? z1 : z0), tete = pt(x + (s * large) / 2, 0, s > 0 ? z1 : z0), L = z1 - z0, tourne = angle - (s * PI) / 2;
    base(pied[0], pied[2], tourne);
    const pierres = (tour: [number, number][]) => face('fieldstone', pierre, tour.map(([a, y]): PointDeBati => [a + PRISE, y, 0]), 1, 1, 0, 0, tour.map(([a, y]) => [a / 2.4, y / 2.4]));
    pierres([[-PRISE, -ENFOUI], [PIEDROIT, -ENFOUI], [PIEDROIT, plancher], [-PRISE, plancher]]);
    pierres([[portee - PIEDROIT, -ENFOUI], [portee + PRISE, -ENFOUI], [portee + PRISE, plancher], [portee - PIEDROIT, plancher]]);
    for (let i = 0; i < SEGMENTS; i++) pierres([cintre[i], cintre[i + 1], [cintre[i + 1][0], plancher], [cintre[i][0], plancher]]);
    // Les claveaux, une clé au milieu.
    const claveaux = 2 * round((PI * rayon) / 0.72) + 1;
    for (let i = 0; i < claveaux; i++) {
      const cle = i === (claveaux - 1) / 2, haut = min(cle ? 0.42 : 0.32 + 0.03 * sin(i * 2.4 + graine), SUR_LA_CLE - 0.04);
      const [a, b, c, d] = [arc(rayon, i + 0.04, claveaux), arc(rayon, i + 0.96, claveaux), arc(rayon + haut, i + 0.96, claveaux), arc(rayon + haut, i + 0.04, claveaux)];
      face('stone', patine(pierre, 0.92 + 0.16 * sin(i * 3.7 + graine)), [a, b, c, d].map(([v, y]): PointDeBati => [v + PRISE, y, cle ? 0.07 : 0.04]), 0.25, 0.15);
    }
    // Le débord du logis, sur ses abouts.
    face('worn', 0x6f5540, [[0, plancher, 0], [L, plancher, 0], [L, plancher, DEBORD], [0, plancher, DEBORD]], L / 2.8, DEBORD / 2.8);
    const abouts = max(2, round(L / 0.75));
    for (let i = 0; i < abouts; i++) {
      const v = ((i + 0.5) * L) / abouts, long = DEBORD + 0.12 + 0.03 * sin(i * 2.9 + graine);
      box(v, plancher - 0.11, long / 2, 0.17, 0.2, long, 'oak', patine(BOIS, 0.85 + 0.2 * sin(i * 4.1 + graine)));
      face('oak', BOIS, [[v - 0.085, plancher - 0.21, 0], [v + 0.085, plancher - 0.21, 0], [v + 0.085, plancher - 0.21, long], [v - 0.085, plancher - 0.21, long]], 0.06, long / 3);
    }
    base(tete[0], tete[2], tourne);
    panDeBois(atelier, { ...maison, ossatureBois: maison.ossatureBois ?? 'mortar', soubassementM: 0 }, L, false, [], { bas: plancher, haut: egout });
    const baie = { x: L / 2 + 0.14 * L * sin(graine + s), y: plancher + 0.5 * logis, w: 0.76, h: 1 };
    panel('worn', 0x241c17, baie.x, baie.y - baie.h / 2, 0.02, baie.w, baie.h);
    menuiserie.windowAt(baie.x, baie.y, 0.105, baie.w, baie.h, 0x6b4a35, graine + s, undefined, 'pignon');
    panel('oak', BOIS, L / 2, plancher - 0.02, 0.09, L, 0.16);
  }
  base(o[0], o[2], angle);
}
