/** `canvasRoof`, `awning` et `shutter` du POC : la toile, l'auvent et le volet. */
import type { AtelierDeBati, PointDeBati } from '../atelier';
import type { MaisonMarchande } from '../comble';
import { W } from '../lot';
import type { PosteDesDevantures } from './poste';

export function canvasRoof(atelier: AtelierDeBati, x: number, y: number, z: number, w: number, drop: number, reach: number, stripes: number, tint: number) {
  const { face } = atelier;
  const s = Math.sign(reach);
  const at = (u: number, v: number): PointDeBati => {
    const scallop = 0.5 + 0.5 * Math.cos(u * stripes * 2 * Math.PI);
    return [x + w * (u - 0.5), y - drop * v - 0.145 * Math.sin(Math.PI * v) - 0.125 * Math.sin(Math.PI * u) + (0.028 * scallop - 0.014) * v, z + v * reach];
  };
  const cut = (u: number): PointDeBati => {
    const p = at(u, 1);
    p[1] -= 0.139 + 0.089 * (0.5 - 0.5 * Math.cos(u * stripes * 2 * Math.PI)) + 0.017 * Math.sin(17 * u);
    p[2] += s * (0.026 * Math.sin(23 * u) + 0.033);
    return p;
  };
  for (let i = 0; i < stripes * 4; i++) {
    const u = i / (stripes * 4), v = (i + 1) / (stripes * 4);
    const c = Math.floor(i / 4) % 2 === 0 ? tint : drop > 1.5 ? 0x729686 : 0xd9c298;
    for (let j = 0; j < 5; j++) {
      const a = j / 5, b = (j + 1) / 5;
      face('lime', c, [at(u, b), at(v, b), at(v, a), at(u, a)], w * (v - u) * 0.36, 0.15, u * w * 0.36, (1 - b) * 0.75);
    }
    face('lime', c, [cut(u), cut(v), at(v, 1), at(u, 1)], w * (v - u) * 0.36, 0.09, u * w * 0.36, 0.91);
  }
}

export function shutter({ atelier, menuiserie }: PosteDesDevantures, x: number, y: number, z: number, w: number, h: number) {
  const [ox, , oz] = atelier.pt(0, 0, 0);
  menuiserie.windowAt(x, y, z, w, h, 0x76513b, Math.floor(ox + oz + x + y), undefined);
}

export function awning(poste: PosteDesDevantures, x: number, y: number, z: number, w: number, color: number, modele?: MaisonMarchande['auvents']) {
  const { atelier, menuiserie } = poste;
  const { box } = atelier;
  if (modele === 'bardeaux') return menuiserie.auvent(x, y, z, w, 0.55, 1.4);
  canvasRoof(atelier, x, y, z, w, 0.45, 1.91, 9, color);
  box(x, y - 0.54, z + 1.846, w, 0.084, 0.093, 'oak', W);
  for (const s of [-1, 1]) box(x + s * (w / 2 - 0.06), (y - 0.5) / 2, z + 1.85, 0.093, y - 0.42, 0.093, 'oak', W);
}
