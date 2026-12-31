/** Le battant d'une porte dérobée : une bibliothèque pleine du côté qu'elle trompe, ses planches et sa barre de l'autre. Vantail gauche
 *  centré, axe des gonds en −largeur/2, la pièce trompée en +Z. MyEdO/game#7949 */
import { atelierDeBati, flush, patine } from '../bati/atelier';

const CHENE = 0x6b4a30, FOND = 0x3b281b, FER = 0x4b443d, LAITON = 0xb08a4a;
const RELIURES = [0x6f2f2a, 0x35503f, 0x2f3f5a, 0x7d5a34, 0x5a3350, 0x8a7550, 0x43372c, 0x93402f] as const;
const PARCHEMIN = 0xd9c9a2, GRES = 0xa9957a;
/** L'écart (m) visé entre deux tablettes. */
const PAS_DES_TABLETTES_M = 0.34;
const MONTANT_M = 0.045, TABLETTE_M = 0.028, FOND_M = 0.03;

/** Un tirage entre 0 et 1, toujours le même au rang `n`. */
const tirage = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/** Les lots du battant large de `largeur` et haut de `hauteur` d'un mur épais de `epaisseur` : la bibliothèque affleure ce mur. */
export function vantailDerobe(largeur: number, hauteur: number, epaisseur: number) {
  const a = atelierDeBati(), { box, rod, hoop } = a;
  const l = largeur - 0.012, h = hauteur - 0.012, face = Math.max(0.2, epaisseur / 2), profondeur = face - FOND_M / 2, milieu = FOND_M / 2 + profondeur / 2;
  box(0, h / 2, 0, l, h - 0.01, FOND_M, 'worn', FOND);
  for (const s of [-1, 1]) box(s * (l - MONTANT_M) / 2, h / 2, milieu, MONTANT_M, h, profondeur, 'oak', CHENE);
  const socle = 0.1, corniche = 0.09, dedans = l - 2 * MONTANT_M;
  box(0, socle / 2, milieu, dedans, socle, profondeur - 0.015, 'oak', patine(CHENE, 0.86));
  box(0, h - corniche / 2, milieu + 0.006, l, corniche, profondeur + 0.012, 'oak', patine(CHENE, 1.1));
  const tablettes = Math.max(2, Math.round((h - socle - corniche) / PAS_DES_TABLETTES_M)), pas = (h - socle - corniche) / tablettes;
  let n = 0;
  for (let rang = 0; rang < tablettes; rang++) {
    const pied = socle + rang * pas, libre = pas - TABLETTE_M - 0.03;
    if (rang) box(0, pied - TABLETTE_M / 2, milieu - 0.006, dedans, TABLETTE_M, profondeur - 0.012, 'oak', CHENE);
    let x = -dedans / 2 + 0.01;
    while (x < dedans / 2 - 0.05) {
      n++;
      const reste = dedans / 2 - 0.01 - x, sorte = tirage(n);
      // Un pot de grès, ou trois rouleaux couchés, entre les livres.
      if (sorte > 0.93 && reste > 0.16) {
        a.cyl(x + 0.07, pied, face - 0.1, 0.058, libre * 0.5, 'platre', GRES, 0.064, 10);
        a.cyl(x + 0.07, pied + libre * 0.5, face - 0.1, 0.05, 0.03, 'oak', patine(CHENE, 1.2), 0.046, 10);
        x += 0.15;
        continue;
      }
      if (sorte > 0.86 && reste > 0.17) {
        for (const [u, v] of [[0.04, 0.034], [0.108, 0.034], [0.074, 0.093]]) rod([x + u, pied + v, FOND_M], [x + u, pied + v, face - 0.03], 0.058, 0.058, patine(PARCHEMIN, 0.86 + 0.2 * tirage(n + u)), 'linge');
        x += 0.16;
        continue;
      }
      const dos = Math.min(reste, 0.026 + 0.034 * tirage(n * 3)), haut = libre * (0.68 + 0.3 * tirage(n * 5)), creux = 0.012 + 0.03 * tirage(n * 7), long = Math.min(0.17, profondeur - creux - 0.01);
      const reliure = patine(RELIURES[Math.floor(tirage(n * 11) * RELIURES.length)], 0.8 + 0.4 * tirage(n * 13));
      box(x + dos / 2, pied + haut / 2, face - creux - long / 2, dos - 0.003, haut, long, 'linge', reliure);
      for (const v of [0.22, 0.8]) if (dos > 0.034) box(x + dos / 2, pied + haut * v, face - creux + 0.001, dos - 0.002, 0.008, 0.004, 'iron', LAITON);
      x += dos + (tirage(n * 17) > 0.9 ? 0.03 : 0.001);
    }
  }
  // L'envers : des planches sur deux barres et une écharpe, et la poignée qui tire le tout.
  const planches = 5, pl = l / planches;
  for (let i = 0; i < planches; i++) box((i - (planches - 1) / 2) * pl, h / 2, -FOND_M / 2 - 0.012, pl - 0.008, h - 0.03, 0.024, 'worn', patine(0x8a6a48, 0.85 + 0.3 * tirage(i + 60)));
  for (const y of [0.3, h - 0.32]) box(0, y, -FOND_M / 2 - 0.042, l - 0.06, 0.13, 0.036, 'oak', patine(CHENE, 1.1));
  rod([-l / 2 + 0.1, 0.38, -FOND_M / 2 - 0.042], [l / 2 - 0.1, h - 0.4, -FOND_M / 2 - 0.042], 0.11, 0.03, patine(CHENE, 1.05), 'oak');
  hoop(l / 2 - 0.13, h * 0.5, -FOND_M / 2 - 0.07, 0.07, FER, 0.013);
  return flush(a.pieces, { x: 0, z: 0 });
}
