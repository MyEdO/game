/** LES ÉVÉNEMENTS D'UNE VILLE (MyEdO/game#7266) : ce qui s'y joue chaque jour à son heure, et les heures de qui y prend part. Un habitant
 *  y tient par `{ evenement, tournee }`, sans redire l'heure, ou par `{ evenement }` seul pour en suivre la tournée avec les autres, en file. PUR. */
import { horaireDeVilleActif, lireLesHorairesDeVille, MINUTES_PER_DAY, type HoraireDeVille, type PlacesDeVille } from '../../src/noyau/index';
import type { AdresseDeVille } from './adresses';

/** Un événement de tous les jours : son nom, l'adresse où il se tient, ses minutes du jour, de `debut` à `fin` exclue, et la `tournee` d'une ronde, d'un cortège ou d'un jeu. */
export interface EvenementDeVille { id: string; nom: string; adresse: string; debut: number; fin: number; tournee?: unknown[] }

/** Un événement de la ville, tenu en ce moment ou non. */
export type EvenementEnVue = EvenementDeVille & { enCours: boolean };

/** Ce qu'un habitant fait d'un moment de sa journée : ce qu'il y dit, si ce n'est pas ce qu'il dit d'ordinaire ; `enFile`, il va la tournée de
 *  l'événement dans les pas de ceux qui la vont avant lui. */
export type Moment = HoraireDeVille & { evenement?: string; repliques?: string[]; enFile?: true };

type Adresses = ReadonlyMap<string, Pick<AdresseDeVille, 'arrivee'>>;
type Evenements = ReadonlyMap<string, EvenementDeVille>;

/** Les événements que sert la ville, par leur id ; lève ce qu'ils ont d'invalide. */
export function lireLesEvenements(bruts: readonly EvenementDeVille[], adresses: Adresses, places: PlacesDeVille): Evenements {
  const lus = new Map<string, EvenementDeVille>();
  for (const e of bruts) {
    if (!e.id || !e.nom || lus.has(e.id) || !adresses.has(e.adresse)) throw new Error('Événement invalide : ' + JSON.stringify(e));
    lireLesHorairesDeVille(e.id, [{ debut: e.debut, fin: e.fin, tournee: e.tournee ?? [e.adresse] }], adresses, places);
    lus.set(e.id, e);
  }
  return lus;
}

export const seTient = ({ debut, fin }: EvenementDeVille, minute: number): boolean => horaireDeVilleActif([{ debut, fin, tournee: [] }], minute) !== undefined;

/** L'horaire `brut` de `id`, aux heures de l'événement qu'il nomme. */
export function auxHeuresDe(id: string, brut: unknown, evenements: Evenements): unknown {
  const { evenement, ...reste } = (brut ?? {}) as { evenement?: string };
  if (evenement === undefined) return brut;
  const nomme = evenements.get(evenement);
  if (!nomme || 'debut' in reste || 'fin' in reste) throw new Error(`Événement invalide pour ${id} : ${evenement}`);
  return { ...('tournee' in reste ? {} : { tournee: nomme.tournee }), ...reste, debut: nomme.debut, fin: nomme.fin };
}

/** Les moments de l'habitant `id`, chacun à son rang de `horaires`. */
export function lireLesMoments(id: string, horaires: unknown, adresses: Adresses, places: PlacesDeVille, evenements: Evenements): Moment[] {
  if (!Array.isArray(horaires) || !horaires.length) throw new Error('Horaires absents pour ' + id);
  return horaires.map((brut: Pick<Moment, 'evenement'> & { repliques?: unknown } | null): Moment => {
    const [horaire] = lireLesHorairesDeVille(id, [auxHeuresDe(id, brut, evenements)], adresses, places), { evenement, repliques } = brut!, enFile = !('tournee' in brut!);
    if (repliques !== undefined && (!Array.isArray(repliques) || !repliques.length || repliques.some((r) => typeof r !== 'string' || !r))) throw new Error('Répliques invalides pour ' + id);
    return { ...horaire, ...(evenement !== undefined && { evenement }), ...(enFile && { enFile }), ...(repliques !== undefined && { repliques: repliques as string[] }) };
  });
}

/** La journée de `id`, ses `moments` dans l'ordre du jour : un événement y prend la place de ses occupations ordinaires. Lève ceux qui se disputent une même heure. */
export function journeeDe(id: string, moments: readonly Moment[]): Moment[] {
  const minutes = Array.from<Moment | undefined>({ length: MINUTES_PER_DAY });
  for (const e of [false, true]) for (const moment of moments) {
    if ((moment.evenement !== undefined) !== e) continue;
    const duree = (moment.fin - moment.debut + MINUTES_PER_DAY) % MINUTES_PER_DAY || MINUTES_PER_DAY;
    for (let i = 0; i < duree; i++) {
      const m = (moment.debut + i) % MINUTES_PER_DAY, pris = minutes[m];
      if (pris && (pris.evenement !== undefined) === e) throw new Error('Créneaux superposés pour ' + id);
      minutes[m] = moment;
    }
  }
  const journee: Moment[] = [];
  minutes.forEach((moment, m) => {
    if (moment && moment === minutes[m - 1]) journee[journee.length - 1].fin = m + 1;
    else if (moment) journee.push({ ...moment, debut: m, fin: m + 1 });
  });
  if (journee.length > 1 && minutes[0] && minutes[0] === minutes[MINUTES_PER_DAY - 1]) journee[journee.length - 1].fin = journee.shift()!.fin;
  return journee;
}
