import { dayIndex, MINUTES_PER_DAY } from '../../engine/clock';

type Position = { x: number; z: number; lacet?: number };
/** Où un poste s'assied : à cheval ou sur un siège, à la hauteur `hautM` (m) de son plancher. */
export interface Assise { sur: 'selle' | 'siege'; hautM: number }
/** Une étape de tournée ; `solM`, la cote (m) au-dessus de la rue du plancher d'un poste à l'étage ; `assise`, où il se tient assis. */
type Etape = Position & { adresse?: string } & ({ poste?: never; solM?: never; assise?: never } | { poste: true; lacet: number; solM?: number; assise?: Assise });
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

function estUneAssise(valeur: unknown): valeur is Assise {
  return typeof valeur === 'object' && valeur !== null && 'sur' in valeur && (valeur.sur === 'selle' || valeur.sur === 'siege')
    && 'hautM' in valeur && Number.isFinite(valeur.hautM);
}

export function lireLesHorairesDeVille(id: string, horaires: unknown, adresses: ReadonlyMap<string, { arrivee: Position }>): HoraireDeVille[] {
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
        const adresse = typeof etape === 'string' ? etape : undefined;
        const pose = adresse === undefined ? etape : adresses.get(adresse)?.arrivee;
        if (!estUnePosition(pose)) throw new Error('Étape invalide pour ' + id + ' : ' + JSON.stringify(etape));
        if (adresse === undefined && 'poste' in pose) {
          const lieu = 'adresse' in pose ? pose.adresse : undefined, { solM, assise } = pose as { solM?: number; assise?: unknown };
          if (pose.poste !== true || pose.lacet === undefined
            || (lieu !== undefined && (typeof lieu !== 'string' || !adresses.has(lieu)))
            || (solM !== undefined && !Number.isFinite(solM)) || (assise !== undefined && !estUneAssise(assise))) {
            throw new Error('Poste invalide pour ' + id + ' : ' + JSON.stringify(etape));
          }
          return { x: pose.x, z: pose.z, lacet: pose.lacet, poste: true, adresse: lieu, ...(solM !== undefined && { solM }), ...(assise !== undefined && { assise }) };
        }
        return { x: pose.x, z: pose.z, lacet: pose.lacet, adresse };
      }),
    };
  });
}

export function horaireDeVilleActif(horaires: readonly HoraireDeVille[], minute: number) {
  const m = minute - dayIndex(minute) * MINUTES_PER_DAY;
  return horaires.find(({ debut, fin }) => debut < fin ? m >= debut && m < fin : m >= debut || m < fin);
}
