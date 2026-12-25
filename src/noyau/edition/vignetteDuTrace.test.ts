/** L'image d'une emprise seule : pleine, propre à chaque modèle, et cadrée sur l'ajout qu'on y regarde. MyEdO/game#7264 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { creerEmprise } from '../monde/bati/tracerEmprise';
import type { Emprise } from '../monde/scene';
import { empriseNeuve } from './formulaireDEmprise';
import { vignetteDuTrace } from './vignetteDuTrace';

const cat = catalogueDuProcessus(), repere = { origineDuReleve: { x: 0, z: 0 }, metresPerTile: 2 };
const TAILLE = [60, 48] as const;
const maison = creerEmprise('logis', [{ x: 4, y: 4 }, { x: 9, y: 4 }, { x: 9, y: 8 }, { x: 4, y: 8 }], repere, empriseNeuve(cat));
const avec = (batisseur: object): Emprise => ({ ...maison, batisseur: { ...maison.batisseur, ...batisseur } as Emprise['batisseur'] });
const peints = (pixels: Uint8ClampedArray) => pixels.filter((_, i) => i % 4 === 3).reduce((n, a) => n + (a ? 1 : 0), 0);

describe('vignetteDuTrace', () => {
  it('montre toute la maison, sans toucher le bord', () => {
    const pixels = vignetteDuTrace(maison, repere, cat, TAILLE), [L, H] = TAILLE;
    expect(pixels).toHaveLength(4 * L * H);
    expect(peints(pixels)).toBeGreaterThan(0.2 * L * H);
    const auBord = Array.from({ length: L * H }, (_, i) => i).filter((i) => i % L === 0 || i % L === L - 1 || i < L || i >= L * (H - 1));
    expect(auBord.filter((i) => pixels[4 * i + 3])).toEqual([]);
  });
  it('dit la différence entre deux valeurs d’un même choix', () => {
    const [sans, piques] = [{}, { faitage: 'piques' }].map((b) => vignetteDuTrace(avec(b), repere, cat, TAILLE));
    expect(piques).not.toEqual(sans);
  });
  it('se cadre sur l’ajout au milieu de l’image, à tous les côtés', () => {
    for (const cote of [0, 1, 2, 3]) {
      const enseigne = { type: 'boite' as const, cote, x: 1, y: 2, z: 0.3, w: 1, h: 1, d: 0.4, matiere: 'oak' as const, couleur: '#ff0000' };
      const pixels = vignetteDuTrace({ ...maison, ajouts: [enseigne] }, repere, cat, TAILLE, 0), [L, H] = TAILLE, i = 4 * ((H / 2) * L + L / 2);
      expect([pixels[i] > 60, pixels[i + 1] < 0.4 * pixels[i]], `côté ${cote}`).toEqual([true, true]);
    }
  });
});
