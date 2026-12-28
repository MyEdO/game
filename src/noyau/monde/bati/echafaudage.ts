/** Un échafaudage de bois devant une façade, ses planchers où l'on travaille ; au repère d'un côté, la rue en +z. MyEdO/game#7264 */
import type { Emprise } from '../scene';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';

type Echafaudage = Extract<NonNullable<Emprise['ajouts']>[number], { type: 'echafaudage' }>;
const { PI, max, round, sin } = Math;
/** Les deux rangs de perches devant le mur, l'écart d'une perche à l'autre et d'un plancher à l'autre (m). */
const RANGS = [0.3, 1.62] as const, TRAVEE_M = 2.3, ETAGE_M = 2.2;
/** Les planches d'un plancher : leur milieu devant le mur (m) ; la dernière manque où monte l'échelle. */
const PLANCHES = [0.44, 0.68, 0.92, 1.16, 1.42] as const;
const PIN = 0xd0a26c, VIEUX_PIN = 0x8f6c48, CORDE = 0xa58c62, LIN = 0xb9a988;

export function poserEchafaudage({ box, cyl, face, rod }: AtelierDeBati, { x, largeurM: largeur, hauteurM: hauteur, graine }: Echafaudage) {
  const n = max(1, round(largeur / TRAVEE_M)), pas = largeur / n, etages = max(1, round(hauteur / ETAGE_M)), etage = hauteur / etages, milieu = (n - 1) / 2;
  const u = (i: number) => x - largeur / 2 + i * pas, de = (i: number) => sin(i * 12.9898 + graine) * 43758.5453 % 1, ton = (i: number) => patine(PIN, 0.86 + 0.14 * de(i));
  const echelleDe = (k: number) => (k % 2 ? n - 1 : 0);
  const brelage = (a: number, y: number, z: number) => { for (let j = 0; j < 3; j++) cyl(a, y - 0.07 + j * 0.045, z, 0.095, 0.035, 'worn', CORDE); };

  for (let i = 0; i <= n; i++) for (const z of RANGS) {
    box(u(i), 0.03, z, 0.36, 0.06, 0.3, 'worn', VIEUX_PIN);
    cyl(u(i), 0.06, z, 0.07, hauteur + 1.15 + 0.3 * de(i + 7 * z), 'ash', ton(i + z), 0.055);
  }
  for (let k = 1; k <= etages; k++) {
    const y = k * etage, trou = echelleDe(k - 1);
    for (const z of RANGS) rod([u(0) - 0.3, y - 0.21, z + 0.1], [u(n) + 0.3, y - 0.21, z + 0.1], 0.11, 0.11, ton(k + z), 'ash');
    for (let i = 0; i <= 2 * n; i++) rod([u(i / 2), y - 0.1, 0.02], [u(i / 2), y - 0.1, 1.86], 0.1, 0.09, ton(i + 3 * k), 'ash');
    for (let i = 0; i <= n; i++) for (const z of RANGS) brelage(u(i), y - 0.2, z);
    for (let i = 0; i < n; i++) PLANCHES.forEach((z, j) => {
      if (i === trou && j === PLANCHES.length - 1) return;
      const g = i * 31 + j * 7 + k * 13;
      box((u(i) + u(i + 1)) / 2 + 0.06 * de(g), y - 0.027 + 0.004 * (j % 2), z, pas + 0.16 + 0.14 * de(g + 1), 0.05, 0.225, 'worn', patine(j % 3 ? PIN : VIEUX_PIN, 0.88 + 0.12 * de(g + 2)));
    });
    for (const d of [0.5, 1]) rod([u(0) - 0.22, y + d, RANGS[1] + 0.09], [u(n) + 0.22, y + d + 0.03 * de(k), RANGS[1] + 0.09], 0.08, 0.06, ton(k + d), 'ash');
    box(x, y + 0.09, RANGS[1] - 0.07, largeur, 0.18, 0.03, 'worn', VIEUX_PIN);
  }
  // Les écharpes, d'un plancher à l'autre, hors de la travée du milieu au sol : une porte s'y ouvre.
  for (let k = 0; k < etages; k++) for (let i = 0; i < n; i++) {
    if ((i + k) % 2 || (!k && i === milieu)) continue;
    const [a, b] = k % 2 ? [u(i + 1), u(i)] : [u(i), u(i + 1)];
    rod([a, k * etage + 0.12, RANGS[1] + 0.17], [b, (k + 1) * etage - 0.25, RANGS[1] + 0.17], 0.09, 0.08, ton(i + 5 * k), 'ash');
  }
  // Les échelles, d'un bout à l'autre.
  for (let k = 0; k < etages; k++) {
    const i = echelleDe(k), s = i ? -1 : 1, pied = i ? u(i + 1) - 0.35 : u(i) + 0.35, y = k * etage, montee = etage + 0.85, avance = s * montee * 0.36;
    for (const z of [1.27, 1.55]) rod([pied, y + 0.02, z], [pied + avance, y + montee, z], 0.045, 0.07, VIEUX_PIN, 'ash');
    for (let j = 1; j * 0.29 < montee; j++) { const t = (j * 0.29) / montee; rod([pied + avance * t, y + montee * t, 1.25], [pied + avance * t, y + montee * t, 1.57], 0.035, 0.035, PIN, 'ash'); }
  }
  // La potence du treuil, sa corde et son panier de moellons.
  const g = u(n) - 0.45 * pas, tete = hauteur + 1.05, panier = 0.9 + 0.5 * etage;
  rod([g, tete, 0.2], [g, tete, 2.5], 0.13, 0.15, VIEUX_PIN, 'oak');
  rod([g, hauteur + 0.1, RANGS[1]], [g, tete, 2.2], 0.09, 0.09, VIEUX_PIN, 'oak');
  rod([g - 0.06, tete - 0.2, 2.36], [g + 0.06, tete - 0.2, 2.36], 0.2, 0.2, VIEUX_PIN, 'oak');
  rod([g, panier + 0.7, 2.36], [g, tete - 0.12, 2.36], 0.03, 0.03, CORDE, 'worn');
  for (const s of [-1, 1]) rod([g, panier + 0.72, 2.36], [g + s * 0.22, panier + 0.32, 2.36], 0.022, 0.022, CORDE, 'worn');
  cyl(g, panier, 2.36, 0.2, 0.34, 'worn', 0x8a6b42, 0.25, 12);
  for (let j = 0; j < 4; j++) box(g + 0.1 * sin(j * 1.6), panier + 0.36, 2.36 + 0.1 * sin(j * 1.6 + 1.5), 0.15, 0.13, 0.14, 'ashlar', patine(0xb8ad9a, 0.9 + 0.1 * de(j)));
  // Sur les planchers : les moellons, l'auge et le seau.
  for (let k = 1; k <= etages; k++) {
    const i = (k + 1) % n, y = k * etage, m = u(i) + 0.62 * pas;
    for (let j = 0; j < 5; j++) box(m + 0.27 * (j % 3) + (j > 2 ? 0.13 : 0), y + 0.09 + (j > 2 ? 0.17 : 0), 0.56, 0.25, 0.165, 0.2, 'ashlar', patine(0xb8ad9a, 0.88 + 0.12 * de(j + k)));
    box(m - 0.62, y + 0.1, 0.62, 0.5, 0.17, 0.32, 'worn', VIEUX_PIN);
    box(m - 0.62, y + 0.187, 0.62, 0.42, 0.012, 0.25, 'platre', 0xcfc6b4);
    cyl(m - 1.1, y, 0.9, 0.11, 0.24, 'worn', VIEUX_PIN, 0.14, 10);
  }
  // La bâche du dernier plancher.
  const a = u(max(0, n - 2)) + 0.1, l = pas - 0.2, PLIS = 9;
  const drap = (i: number, v: number): PointDeBati => [a + (l * i) / PLIS, hauteur + 1.02 - 1.75 * v + (v ? 0.05 * sin(i * 1.9 + graine) : -0.05 * sin((PI * i) / PLIS)), RANGS[1] + 0.2 + 0.055 * v * sin(i * 2.3 + graine)];
  for (let i = 0; i < PLIS; i++) {
    const pan = [drap(i, 1), drap(i + 1, 1), drap(i + 1, 0), drap(i, 0)], c = patine(LIN, 0.9 + 0.1 * sin(i * 2.3 + graine));
    face('lime', c, pan, l / PLIS / 1.4, 1.75 / 1.4);
    face('lime', patine(c, 0.78), [...pan].reverse(), l / PLIS / 1.4, 1.75 / 1.4);
  }
}
