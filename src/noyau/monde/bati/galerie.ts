/** La galerie : un ou plusieurs niveaux d'une façade ouverts sur le dehors, entre leurs poteaux, derrière un garde-corps. MyEdO/game#7949 */
import { APPUI_DE_GALERIE_M, etagesDeLaGalerie, type Galerie } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import { JOUR_DE_GALERIE, patine, type AtelierDeBati } from './atelier';

/** La largeur visée d'une travée, et celle d'une planche du garde-corps (m). */
const TRAVEE_M = 2.3, PLANCHE_M = 0.2;
/** L'axe des poteaux et du garde-corps, dans l'épaisseur du mur (m). */
const AXE_M = -0.04;

/** Ouvre la galerie au repère de son côté, la rue en +z, et pose sa charpente dans l'ouverture. */
export function poserGalerie(atelier: AtelierDeBati, galerie: Galerie, maison: { floors: number; story: number; h: number }, bois: number) {
  const { box, face, rod } = atelier, { x, w } = galerie, travees = Math.max(1, Math.round(w / TRAVEE_M)), pas = w / travees, gauche = x - w / 2;
  for (const [etage, { bas, haut }] of etagesDeLaGalerie(galerie, maison).entries()) {
    face(JOUR_DE_GALERIE, 0, [[gauche, bas, 0.02], [gauche + w, bas, 0.02], [gauche + w, haut, 0.02], [gauche, haut, 0.02]]);
    atelier.horsDuMur(() => {
      const teinte = (k: number) => patine(bois, 0.84 + 0.08 * ((k + etage) % 3)), sol = bas - 0.06, appui = sol + APPUI_DE_GALERIE_M;
      box(x, haut + 0.1, 0.03, w + 0.24, 0.22, 0.24, 'oak', teinte(1));
      box(x, sol - 0.06, 0.04, w + 0.24, 0.22, 0.2, 'oak', teinte(2));
      for (let i = 0; i <= travees; i++) {
        const u = gauche + i * pas;
        box(u, (sol + haut) / 2, AXE_M, 0.17, haut - sol, 0.2, 'oak', teinte(i));
        for (const s of [-1, 1]) if (i + s >= 0 && i + s <= travees) rod([u + s * 0.05, haut - 0.5, AXE_M], [u + s * 0.5, haut + 0.02, AXE_M], 0.1, 0.1, teinte(i + 1), 'oak');
      }
      for (let i = 0; i < travees; i++) {
        const de = gauche + i * pas + 0.085, a = de + pas - 0.17, n = Math.round((a - de) / PLANCHE_M);
        rod([de, appui, AXE_M], [a, appui, AXE_M], 0.09, 0.15, teinte(i), 'oak');
        rod([de, sol + 0.24, AXE_M - 0.03], [a, sol + 0.24, AXE_M - 0.03], 0.07, 0.05, teinte(i + 1), 'oak');
        for (let k = 0; k < n; k++) box(de + ((k + 0.5) * (a - de)) / n, (sol + 0.08 + appui) / 2, AXE_M + 0.02, (a - de) / n - 0.018, appui - sol - 0.08, 0.035, 'worn', patine(bois, 0.95 + 0.1 * ((3 * k + 5 * i + etage) % 4)));
      }
    });
  }
}
