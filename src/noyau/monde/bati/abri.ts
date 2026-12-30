/** Un logis sans mur, sous une avancée ou sous son appentis de planches : ses poteaux, et le drap qui le ferme à demi. MyEdO/game#7949 */
import { hash32, seedStream } from '../../../lib/hash';
import type { Emprise } from '../scene';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import { LINGES, poseDesLoques } from './loques';

type Abri = Extract<NonNullable<Emprise['ajouts']>[number], { type: 'abri' }>;
const { max, PI, round, sin } = Math;
const POUTRE = 0x5d4a38, PLANCHE = 0x857361;
/** Ce qu'un appentis monte contre le mur, et ce qu'il avance devant ses poteaux (m). */
const PENTE_M = 0.55, EGOUT_M = 0.3;

export function poserAbri(atelier: AtelierDeBati, { x, largeurM: largeur, profondeur, hauteurM: hauteur, drap, sansToit, graine }: Abri) {
  const { rod } = atelier, de = seedStream(graine), loque = poseDesLoques(atelier), r = largeur / 2, vers = drap === 'gauche' ? -1 : 1;
  const bois = (a: PointDeBati, b: PointDeBati, w: number, d: number) => rod(a, b, w, d, patine(POUTRE, 0.7 + 0.45 * de()), 'oak');
  const tete = (s: number): PointDeBati => [x + s * r, hauteur - (s > 0 ? 0.07 : 0), profondeur];
  for (const s of [-1, 1]) {
    bois([x + s * (r + 0.06 * (de() - 0.5)), -0.1, profondeur + 0.08 * (de() - 0.5)], tete(s), 0.15, 0.15);
    bois([x + s * r, hauteur - 0.6, profondeur], [x + s * (r - 0.5), hauteur - 0.02, profondeur], 0.09, 0.09);
    // Sa sablière contre le mur, et la panne qui la joint au poteau.
    bois([x + s * r, hauteur + (sansToit ? 0 : PENTE_M - 0.08), 0.03], [x + s * r, hauteur - 0.05, profondeur + 0.1], 0.12, 0.13);
  }
  bois([tete(-1)[0] - 0.2, hauteur + 0.02, profondeur], [tete(1)[0] + 0.24, hauteur - 0.06, profondeur], 0.16, 0.15);
  if (!sansToit) {
    // L'appentis : des planches de toutes les longueurs, une qui manque, une qui glisse, d'autres clouées en travers.
    const n = max(4, round((largeur + 0.5) / 0.21)), manque = 1 + Math.floor((n - 2) * de()), glisse = 1 + Math.floor((n - 2) * de());
    for (let i = 0; i < n; i++) {
      if (i === manque) continue;
      const u = x + (largeur + 0.5) * ((i + 0.5) / n - 0.5), biais = 0.05 * (de() - 0.5) + (i === glisse ? 0.12 : 0), bout = 0.24 * de() + (i === glisse ? 0.25 : 0), pente = PENTE_M / profondeur;
      const [z0, z1] = [i === glisse ? 0.25 : 0.02, profondeur + EGOUT_M - 0.24 + bout], au = (z: number) => hauteur + PENTE_M + 0.05 - pente * z + 0.02 * (i % 2);
      rod([u, au(z0), z0], [u + biais, au(z1), z1], ((largeur + 0.5) / n) * (0.88 + 0.12 * de()), 0.03, patine(PLANCHE, 0.55 + 0.55 * de()), 'worn');
    }
    for (const t of [0.35, 0.75]) { const z = t * profondeur, y = hauteur + PENTE_M * (1 - t) + 0.1; rod([x - r * (0.6 + 0.5 * de()), y, z], [x + r * (0.6 + 0.5 * de()), y - 0.02, z + 0.12 * (de() - 0.5)], 0.03, 0.15, patine(PLANCHE, 0.7 + 0.4 * de()), 'worn'); }
  }
  // Une demi-cloison de planches du côté que le drap laisse ouvert.
  const m = max(3, round(profondeur / 0.22));
  for (let i = 0; i < m; i++) { const z = (profondeur * (i + 0.4)) / m; if (de() < 0.85) rod([x - vers * r, 0.02, z], [x - vers * (r + 0.03 * (de() - 0.5)), 0.6 + 0.35 * de(), z + 0.03 * (de() - 0.5)], 0.035, (profondeur / m) * 0.9, patine(PLANCHE, 0.55 + 0.5 * de()), 'worn'); }
  // Le fond, de planches de rebut clouées contre le mur.
  const nf = max(4, round(largeur / 0.19));
  for (let i = 0; i < nf; i++) { const u = x - r + (largeur * (i + 0.5)) / nf; rod([u + 0.03 * (de() - 0.5), 0.03 + 0.1 * de(), 0.05 + 0.02 * (i % 2)], [u + 0.05 * (de() - 0.5), hauteur - 0.08 - 0.2 * de(), 0.05 + 0.02 * (i % 2)], (largeur / nf) * (0.86 + 0.14 * de()), 0.03, patine(PLANCHE, 0.4 + 0.45 * de()), 'worn'); }
  // Le drap : un pan étroit qui tombe du poteau, le reste relevé en feston jusqu'à l'autre, et ce qui ferme le côté.
  const teinte = LINGES[graine % LINGES.length], y = hauteur - 0.1, z = profondeur + 0.1, tombe = largeur * (0.2 + 0.08 * de()), g = (k: string) => hash32('abri', graine, k);
  loque({ a: [x + vers * (r + 0.05), y, z], b: [x + vers * (r - tombe), y + 0.02, z], chute: hauteur * 0.8, teinte, graine: g('pan') });
  loque({ a: [x + vers * (r - tombe + 0.1), y + 0.03, z + 0.03], b: [x - vers * (r + 0.05), y, z + 0.03], chute: hauteur * 0.34, fleche: 0.24, teinte, graine: g('feston') });
  loque({ a: [x + vers * (r + 0.03), y, z - 0.05], b: [x + vers * (r + 0.03), hauteur + (sansToit ? -0.1 : 0.25), 0.1], chute: hauteur * 0.85, teinte: patine(teinte, 0.8), graine: g('cote') });
  for (let i = 0; i < 4; i++) { const u = x + vers * (r - (tombe * i) / 3); for (let k = 0; k < 6; k++) rod([u + 0.025 * sin((k * PI) / 3), y + 0.02, z - 0.09 + 0.09 * Math.cos((k * PI) / 3)], [u + 0.025 * sin(((k + 1) * PI) / 3), y + 0.02, z - 0.09 + 0.09 * Math.cos(((k + 1) * PI) / 3)], 0.02, 0.02, 0x9c8a66, 'worn'); }
}
