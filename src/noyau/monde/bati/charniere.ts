import { carreDeLaDistanceAuSegment } from '../../../geometry/contour';
import type { PorteDuBati } from './portesDuBati';

type Point = { x: number; z: number };

export const NB_PANS_CINTRE = 15;

/** Le seuil reste entier. Chaque vantail pivote autour du montant extérieur de sa demi-baie. */
export function vantauxDePorte(p: PorteDuBati): PorteDuBati[] {
  if (!p.seuil?.deuxVantaux) return [p];
  const largeur = p.largeur / 2, dx = p.nz * largeur / 2, dz = -p.nx * largeur / 2;
  const gauche = { ...p, largeur, x: p.x - dx, z: p.z - dz };
  delete gauche.gondADroite;
  return [gauche, { ...p, largeur, x: p.x + dx, z: p.z + dz, gondADroite: true }];
}

/** Axe de la charnière et chant libre, en mètres du relevé. L'ouverture va de 0 à 1. */
export function battantDePorte(porte: PorteDuBati, ouverture: number): [Point, Point] {
  const { x, z, nx, nz, largeur } = porte;
  const sens = porte.gondADroite ? -1 : 1;
  const axe = { x: x - sens * nz * largeur / 2, z: z + sens * nx * largeur / 2 };
  if (porte.leveeM) return [axe, { x: x + nz * largeur / 2, z: z - nx * largeur / 2 }];
  const angle = ouverture * (porte.seuil?.deuxVantaux ? 90 : 95) * Math.PI / 180;
  const u = sens * largeur * Math.cos(angle), v = (porte.versDehors ? -1 : 1) * largeur * Math.sin(angle);
  return [axe, { x: axe.x + nz * u - nx * v, z: axe.z - nx * u - nz * v }];
}

/** Les vantaux de `portes` grands ouverts, là où ils se rangent, de leur seuil à leur linteau : des pleins pour un corps qui marche. */
export const battantsOuverts = (portes: readonly PorteDuBati[]) => portes.filter((p) => !p.leveeM).flatMap((p) => vantauxDePorte(p).map((v) => {
  const bas = p.baseM ?? 0;
  return { bas, haut: bas + p.hauteur, contour: battantDePorte(v, 1).map(({ x, z }) => ({ x, y: z })) };
}));

/** Distance en mètres au secteur balayé, sur le plan du relevé. */
export function distanceAuDebattement(porte: PorteDuBati) {
  const plan = ({ x, z }: Point) => ({ x, y: z });
  const [axe, fermee] = battantDePorte(porte, 0).map(plan), [, ouverte] = battantDePorte(porte, 1).map(plan);
  if (porte.leveeM) return (point: { x: number; y: number }) => Math.sqrt(carreDeLaDistanceAuSegment(point, axe, fermee));
  const sens = porte.gondADroite ? -1 : 1;
  const dedans = porte.versDehors ? -1 : 1;
  return (point: { x: number; y: number }) => {
    const x = point.x - axe.x, y = point.y - axe.y;
    if (dedans * (x * porte.nx + y * porte.nz) <= 0 && dedans * sens * ((ouverte.x - axe.x) * y - (ouverte.y - axe.y) * x) >= 0)
      return Math.max(0, Math.hypot(x, y) - porte.largeur);
    return Math.sqrt(Math.min(carreDeLaDistanceAuSegment(point, axe, fermee), carreDeLaDistanceAuSegment(point, axe, ouverte)));
  };
}
