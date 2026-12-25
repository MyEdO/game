/**
 * Le lot d'une maison marchande relevée, tel que `merchantHouse` et `dressLanes` du POC d'Ubersreik (`city.js`) le lisent :
 * son anneau au repère local, sa couleur de toit et son comble ; et la palette de `city.js` (conception V2a-1 § 3.1, § 3.3).
 */
import { contourDuNiveau } from '../../../geometry/contour';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { parseHex } from '../../../lib/couleurHex';
import type { Emprise, Scene } from '../scene';
import { comble, type MaisonMarchande } from './comble';

export type Plan = [number, number];
/** Un niveau de la maison ; `mur`, le remplissage et la teinte de ses murs, quand il a les siens. */
export type NiveauDeFacade = { anneau: Plan[]; bas: number; haut: number; mur?: Pick<MaisonMarchande, 'ossatureBois' | 'enduit'> };

/** `W`, `F`, `N` et `G` de `city.js`. */
export const W = 0x5d3925, F = 0xf9dfaf, N = 0x312c29, G = 0xd4a451;

/** L'appareil des murs d'une maison de `genre`, sans valeur pour un mur d'enduit ou de bois. */
export const appareilDe = (genre: MaisonMarchande['genre']) =>
  genre === 'villas' ? 'ashlar' : genre === 'roc' || genre === 'bastion' || genre === 'dawi' ? 'stone' : undefined;

export const couleur = (hex: string) => {
  const [r, g, b] = parseHex(hex)!;
  return (r << 16) | (g << 8) | b;
};

/** Au nanomètre : l'anneau rendu par le contour en cases retombe sur les décimales du POC. */
const auNanometre = (m: number) => Math.round(m * 1e9) / 1e9;

/** Le contour de `emprise` en mètres à son repère ; aucun sans repère ou hors d'un relevé. */
export function contourAuRepere({ repere, contour }: Emprise, scene: Pick<Scene, 'metresPerTile' | 'origineDuReleve'>): Plan[] | undefined {
  const O = scene.origineDuReleve;
  if (!repere || !O) return undefined;
  const { x, z, a } = repere, mpc = sceneMetresPerTile(scene), ca = Math.cos(a), sa = Math.sin(a);
  // un sommet relevé sur l'axe du faîte (u = 0) y reste : les versants comme les pignons se décident au signe de u
  return contour.map((c): Plan => {
    const dx = O.x + mpc * c.x - x, dz = O.z + mpc * c.y - z, u = ca * dx + sa * dz;
    return [Math.abs(u) < 1e-9 ? 0 : auNanometre(u), auNanometre(-sa * dx + ca * dz)];
  });
}

/** L'entrée de `lots` (`city.js`, `merchantHouse`) d'une maison marchande relevée : son anneau au repère de l'emprise. */
export function lotDe(emprise: Emprise, scene: Pick<Scene, 'metresPerTile' | 'origineDuReleve'>) {
  const { repere, batisseur: maison } = emprise;
  if (maison?.type !== 'maisonMarchande' || !repere || !scene.origineDuReleve) throw new Error(`lot : ${emprise.id} n'est pas une maison marchande relevée`);
  const ring = contourAuRepere(emprise, scene)!;
  const murs = new Map(maison.mursDeNiveau?.map((m) => [m.niveau, { ossatureBois: m.remplissage, enduit: m.teinte }]));
  const niveaux = maison.retraitsDeNiveau?.length || murs.size ? Array.from({ length: maison.floors }, (_, niveau): NiveauDeFacade => ({
    bas: niveau * maison.story,
    haut: niveau === maison.floors - 1 ? maison.h : (niveau + 1) * maison.story,
    anneau: contourDuNiveau(ring.map(([x, y]) => ({ x, y })), maison.retraitsDeNiveau, niveau, 1).map(({ x, y }): Plan => [x, y]),
    ...(murs.has(niveau) && { mur: murs.get(niveau) }),
  })) : undefined;
  return { maison, repere, ring, niveaux, color: couleur(maison.couleurDuToit), comble: comble(ring, maison, repere.w) };
}
