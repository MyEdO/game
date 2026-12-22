import type { PorteDuBati } from '../../src/noyau/index';

export interface AdresseDeVille {
  id: string;
  nom: string;
  numero?: number;
  vue?: string;
  lieu?: string;
  service?: string;
  arrivee: { x: number; z: number; lacet: number; tangage: number };
  seuil?: { emprise: string; cote: number; reculM: number };
}

const RECUL_MIN_M = 0.75;
const RECUL_MAX_M = 100;
const reculValide = (m: number) => Number.isFinite(m) && m >= RECUL_MIN_M && m <= RECUL_MAX_M;

export function devantLeSeuil(
  portes: readonly PorteDuBati[], emprise: string, cote: number | undefined, reculM: number,
  libre: (x: number, z: number) => boolean,
): { x: number; z: number; lacet: number; centre: { x: number; z: number } } | undefined {
  if (!reculValide(reculM)) return;
  const porte = portes.find((p) => p.emprise === emprise && (cote === undefined || p.cote === cote)
    && !p.voisine && (p.seuil?.centre[1] ?? 0) === 0);
  if (!porte) return;
  const { x, z, nx, nz } = porte;
  const lacet = Math.atan2(-nx, nz) * 180 / Math.PI;
  let pose: { x: number; z: number; lacet: number } | undefined;
  for (let d = 0.6; ; d = Math.min(d + 0.1, d < RECUL_MIN_M ? RECUL_MIN_M : reculM)) {
    const px = x + d * nx, pz = z + d * nz;
    if (!libre(px, pz)) break;
    if (d >= RECUL_MIN_M) pose = { x: px, z: pz, lacet };
    if (d === reculM) break;
  }
  return pose && { ...pose, centre: { x, z } };
}

type Acces = { id: string; de: { x: number; y: number }; vers: { x: number; y: number } };

export function adressesDevantLesSeuils(
  sources: readonly AdresseDeVille[], portes: readonly PorteDuBati[], libre: (x: number, z: number) => boolean,
): { adresses: AdresseDeVille[]; acces: Acces[] } {
  const acces: Acces[] = [];
  const adresses = sources.map((adresse) => {
    const { seuil } = adresse;
    if (seuil === undefined) return adresse;
    if (!seuil || typeof seuil.emprise !== 'string' || !seuil.emprise.trim()
      || !Number.isSafeInteger(seuil.cote) || seuil.cote < 0 || !reculValide(seuil.reculM)) {
      throw new Error(`Seuil invalide pour l’adresse « ${adresse.id} »`);
    }
    const pose = devantLeSeuil(portes, seuil.emprise, seuil.cote, seuil.reculM, libre);
    if (!pose) return adresse;
    const { centre, x, z, lacet } = pose;
    acces.push({ id: adresse.id, de: { x, y: z }, vers: { x: centre.x, y: centre.z } });
    return { ...adresse, arrivee: { ...adresse.arrivee, x, z, lacet } };
  });
  return { adresses, acces };
}
