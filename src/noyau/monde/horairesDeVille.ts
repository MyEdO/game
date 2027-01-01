import { dayIndex, MINUTES_PER_DAY } from '../../engine/clock';
import type { PlaceDeVille, PlacesDeVille } from './placesDeVille';

type Position = { x: number; z: number; lacet?: number };
/** Une étape de tournée : la `place` de la ville où l'on se tient, à son id, ou un lieu dont on s'approche. */
type Etape = Position & { adresse?: string } & ({ place?: never; solM?: never; assise?: never } | Omit<PlaceDeVille, 'id'> & { place: string });
export interface HoraireDeVille {
  debut: number;
  fin: number;
  tournee: Etape[];
}

function estUnePosition(valeur: unknown): valeur is Position {
  return typeof valeur === 'object' && valeur !== null
    && 'x' in valeur && Number.isFinite(valeur.x)
    && 'z' in valeur && Number.isFinite(valeur.z)
    && (!('lacet' in valeur) || Number.isFinite(valeur.lacet));
}

export function lireLesHorairesDeVille(id: string, horaires: unknown, adresses: ReadonlyMap<string, { arrivee: Position }>, places: PlacesDeVille): HoraireDeVille[] {
  if (!Array.isArray(horaires) || !horaires.length) throw new Error('Horaires absents pour ' + id);
  const occupes = new Uint8Array(MINUTES_PER_DAY);
  return horaires.map((horaire) => {
    const { debut, fin, tournee } = horaire ?? {};
    if (!Number.isInteger(debut) || debut < 0 || debut >= MINUTES_PER_DAY
      || !Number.isInteger(fin) || fin < 0 || fin > MINUTES_PER_DAY || debut === fin) {
      throw new Error('Créneau invalide pour ' + id);
    }
    const limite = fin < debut ? fin + MINUTES_PER_DAY : fin;
    for (let m = debut; m < limite; m++) {
      const minute = m % MINUTES_PER_DAY;
      if (occupes[minute]) throw new Error('Créneaux superposés pour ' + id);
      occupes[minute] = 1;
    }
    if (!Array.isArray(tournee) || !tournee.length) throw new Error('Tournée vide pour ' + id);
    return {
      debut, fin,
      tournee: tournee.map((etape: unknown): Etape => {
        if (typeof etape === 'object' && etape !== null && 'place' in etape) {
          const tenue = typeof etape.place === 'string' && Object.keys(etape).length === 1 ? places.get(etape.place) : undefined;
          if (!tenue) throw new Error('Place inconnue pour ' + id + ' : ' + JSON.stringify(etape));
          const { id: place, ...lieu } = tenue;
          return { ...lieu, place };
        }
        const adresse = typeof etape === 'string' ? etape : undefined;
        const pose = adresse === undefined ? etape : adresses.get(adresse)?.arrivee;
        if (!estUnePosition(pose)) throw new Error('Étape invalide pour ' + id + ' : ' + JSON.stringify(etape));
        return { x: pose.x, z: pose.z, lacet: pose.lacet, adresse };
      }),
    };
  });
}

export function horaireDeVilleActif(horaires: readonly HoraireDeVille[], minute: number) {
  const m = minute - dayIndex(minute) * MINUTES_PER_DAY;
  return horaires.find(({ debut, fin }) => debut < fin ? m >= debut && m < fin : m >= debut || m < fin);
}
