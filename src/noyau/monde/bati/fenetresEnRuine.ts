/** Ce que la misère fait des fenêtres d'une maison délabrée, au repère d'un côté, la rue en +z : clouées de planches, crevées, bouchées, ou rapiécées et éclairées. MyEdO/game#7949 */
import { hash32, seedStream } from '../../../lib/hash';
import { BRIS, patine, type AtelierDeBati, type PointDeBati } from './atelier';
import type { MaisonMarchande } from './comble';
import { poseDesPlaies } from './delabrement';
import type { ModeleDePorte } from '../../../data/schemas/grammaire/bati';
import { LINGES, poseDesLoques } from './loques';

export type Delabrement = NonNullable<MaisonMarchande['delabrement']>;
const { cos, max, PI, round, sin } = Math;
const PLANCHE = 0x7d6c5a;
/** Les états d'une fenêtre, chacun à sa part du tirage : le premier dont la borne dépasse le dé. */
const ETATS = { legere: { barricadee: 0.1, crevee: 0.24, bouchee: 0.34, eclairee: 0.62 }, forte: { barricadee: 0.22, crevee: 0.38, bouchee: 0.5, eclairee: 0.88 } } as const;
type EtatDeFenetre = keyof typeof ETATS['forte'] | 'ternie';
/** Du nu d'une fenêtre jusque devant son verre, son cadre et son meneau (m). */
const VERRE_M = 0.118, CADRE_M = 0.25;

/** L'état de la fenêtre `x`, `y` d'une maison délabrée. */
export function etatDeFenetre(degre: Delabrement, emprise: string, x: number, y: number, seed: number): { etat: EtatDeFenetre; graine: number } {
  const graine = hash32('fenetre', emprise, round(x * 20), round(y * 20), seed), t = seedStream(graine)();
  const etat = (Object.keys(ETATS[degre]) as (keyof typeof ETATS['forte'])[]).find((k) => t < ETATS[degre][k]) ?? 'ternie';
  return { etat, graine };
}

/** Une chandelle brûle-t-elle derrière la fenêtre de graine `seed`, dans son `etat` si sa maison est délabrée ? Une sur quatre ailleurs. */
export const estVeillee = (etat: EtatDeFenetre | undefined, seed: number) => (etat ? etat === 'eclairee' : seed % 4 === 0);

export function poseDesRuines(atelier: AtelierDeBati) {
  const { face, rod } = atelier, { clouer } = poseDesPlaies(atelier), loque = poseDesLoques(atelier);
  /** Ce que l'`etat` ajoute à la fenêtre de centre (`x`, `y`) au plan `z`, et ce qu'il ôte à son verre. */
  return function ruiner(etat: EtatDeFenetre, graine: number, x: number, y: number, z: number, w: number, h: number) {
    const de = seedStream(hash32('ruine', graine));
    const oter = (contour: readonly (readonly [number, number])[]) => face(BRIS, 0, contour.map(([u, v]): PointDeBati => [x + u, y + v, z + VERRE_M]));
    const toutOter = () => oter([[-w / 2 - 0.02, -h / 2 - 0.02], [w / 2 + 0.02, -h / 2 - 0.02], [w / 2 + 0.02, h / 2 + 0.02], [-w / 2 - 0.02, h / 2 + 0.02]]);
    /** Le verre éclaté : une étoile, dont les pointes tiennent au plomb. */
    const eclater = (rayon: number) => {
      const n = 13, etoile = Array.from({ length: n }, (_, i): [number, number] => { const t = (2 * PI * i) / n, r = rayon * (i % 2 ? 0.55 + 0.25 * de() : 0.95 + 0.3 * de()); return [(w / 2) * r * cos(t), (h / 2) * r * sin(t)]; });
      etoile.forEach((p, i) => oter([[0, 0], p, etoile[(i + 1) % n]]));
    };
    const planche = () => patine(PLANCHE, 0.5 + 0.7 * de());
    if (etat === 'barricadee') {
      if (de() < 0.6) toutOter(); else eclater(0.8);
      const n = max(2, round(h / 0.34)), l = w / 2 + 0.12;
      for (let i = 0; i < n; i++) {
        const v = y + h * ((i + 0.5) / n - 0.5) + 0.05 * (de() - 0.5), biais = 0.2 * (de() - 0.5) * w, e = z + CADRE_M + 0.008 * (i % 2);
        // Une planche arrachée, qui tient d'un côté.
        if (i && de() < 0.22) clouer([x - l, v, e], [x - l + w * 0.62, v - w * 0.5, e + 0.05], 0.16, planche());
        else clouer([x - l * (0.8 + 0.3 * de()), v - biais, e], [x + l * (0.8 + 0.3 * de()), v + biais, e], 0.15 + 0.08 * de(), planche());
      }
      if (de() < 0.7) { const s = de() < 0.5 ? 1 : -1; clouer([x - s * l * 0.75, y - h * 0.5, z + CADRE_M + 0.045], [x + s * l * 0.8, y + h * 0.46, z + CADRE_M + 0.045], 0.15, planche()); }
    } else if (etat === 'crevee') {
      eclater(0.85 + 0.25 * de());
      if (de() < 0.6) {
        const s = de() < 0.5 ? 1 : -1, L = w * (0.55 + 0.5 * de());
        loque({ a: [x - s * (w / 2 + 0.04), y + h / 2 + 0.02, z + CADRE_M], b: [x - s * (w / 2 + 0.04 - L), y + h / 2 - 0.04, z + CADRE_M], chute: h * (0.6 + 0.6 * de()), teinte: LINGES[Math.floor(LINGES.length * de())], graine: hash32('loque', graine) });
      }
    } else if (etat === 'bouchee') {
      toutOter();
      const n = max(3, round(w / 0.17)), pas = w / n, garde = de() < 0.4 ? -1 : Math.floor(n * de());
      for (let i = 0; i < n; i++) {
        if (i === garde) continue;
        const u = x + pas * (i + 0.5) - w / 2, bas = y - h / 2 - 0.03 + 0.1 * de() * h, haut = y + h / 2 - 0.12 * de() * h;
        rod([u + 0.02 * (de() - 0.5), bas, z + 0.16], [u + 0.04 * (de() - 0.5), haut, z + 0.165], pas - 0.012, 0.03, planche(), 'worn');
      }
      if (garde >= 0) loque({ a: [x + pas * garde - w / 2, y + h * 0.3, z + 0.17], b: [x + pas * (garde + 1.6) - w / 2, y + h * 0.26, z + 0.19], chute: h * 0.7, teinte: LINGES[graine % LINGES.length], graine });
      clouer([x - w / 2 - 0.1, y - h * 0.2 * de(), z + CADRE_M], [x + w / 2 + 0.1, y + h * 0.25 * de(), z + CADRE_M], 0.17, planche());
    } else {
      // Des carreaux manquent, un autre est bouché d'un chiffon.
      for (let k = etat === 'ternie' ? 2 : 1; k > 0; k--) if (de() < 0.7) {
        const [a, b] = [0.22 * w, 0.17 * h], [u, v] = [(w / 2 - a / 2) * (2 * de() - 1), (h / 2 - b / 2) * (2 * de() - 1)];
        oter([[u - a / 2, v], [u, v - b / 2], [u + a / 2, v], [u, v + b / 2]]);
        if (de() < 0.4) loque({ a: [x + u - a / 2, y + v + b / 2, z + 0.15], b: [x + u + a / 2, y + v + b / 2, z + 0.15], chute: b * 1.6, teinte: LINGES[Math.floor(LINGES.length * de())], graine: hash32('chiffon', graine, k) });
      }
      if (de() < 0.3) clouer([x - w * 0.55, y - h * 0.3 * de(), z + CADRE_M], [x + w * 0.55, y + h * 0.3 * de(), z + CADRE_M], 0.15, planche());
    }
  };
}

/** La porte qu'une maison délabrée a gardée au lieu de `modele` : de planches de récupération, ou défoncée. */
export function porteEnRuine(degre: Delabrement, modele: ModeleDePorte, graine: number): ModeleDePorte {
  const t = seedStream(hash32('porte', graine))();
  return degre === 'forte' ? (t < 0.24 ? 'defoncee' : t < 0.7 ? 'fortune' : 'linteau') : t < 0.35 ? 'fortune' : modele;
}

/** Ce qu'il advient d'un volet d'une maison délabrée : absent, ou l'angle (radians) dont il pend à son gond. */
export function voletEnRuine(degre: Delabrement, graine: number, s: number): { absent: boolean; pend: number } {
  const de = seedStream(hash32('volet', graine, s)), t = de(), rare = degre === 'forte' ? 1 : 0.4;
  return { absent: t < 0.35 * rare, pend: t < 0.35 * rare || t > 0.35 * rare + 0.4 * rare ? 0 : 0.12 + 0.3 * de() };
}
