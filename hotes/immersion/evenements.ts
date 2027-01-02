/** LES ÉVÉNEMENTS D'UNE VILLE (MyEdO/game#7266) : ce qui s'y joue chaque jour à son heure, et qui y prend part. La fiche d'un habitant y tient par `{ id, tournee }`, la sienne, ou par `{ id }` seul pour en suivre la tournée
 *  avec les autres, en file. PUR. */
import { dayIndex, MINUTES_PER_DAY, type EvenementTenu, type RefDeTenue } from '../../src/noyau/index';

/** Un événement de tous les jours : son nom, l'adresse où il se tient, ses minutes du jour, de `debut` à `fin` exclue, et la `tournee` d'une ronde, d'un cortège ou d'un jeu. */
export interface EvenementDeVille { id: string; nom: string; adresse: string; debut: number; fin: number; tournee?: RefDeTenue[] }
/** La part qu'un habitant prend à l'événement `id`, et ce qu'il y dit, si ce n'est pas ce qu'il dit d'ordinaire. */
export interface PartDEvenement { id: string; tournee?: RefDeTenue[]; repliques?: string[] }
/** Un événement de la ville, tenu en ce moment ou non. */
export type EvenementEnVue = EvenementDeVille & { enCours: boolean };

/** Lève si l'un des lieux où se tient `id` n'est pas de la ville. */
export function verifierLesLieux(id: string, refs: readonly RefDeTenue[], connu: (ref: RefDeTenue) => boolean) {
  const inconnu = refs.find((ref) => !connu(ref));
  if (inconnu) throw new Error(`Lieu inconnu pour ${id} : ${JSON.stringify(inconnu)}`);
}

/** Les événements que sert la ville, et ceux de ses `fiches` qui y prennent part ; lève ce qu'ils ont d'invalide. */
export function lireLesEvenements(bruts: readonly EvenementDeVille[], fiches: readonly { id: string; evenements?: PartDEvenement[] }[], connu: (ref: RefDeTenue) => boolean): (EvenementDeVille & EvenementTenu)[] {
  const parts = new Map(bruts.map(({ id }) => [id, new Map<string, readonly RefDeTenue[] | undefined>()]));
  const estUneMinute = (m: number, max: number) => Number.isInteger(m) && m >= 0 && m <= max;
  if (parts.size !== bruts.length) throw new Error('Événement servi deux fois.');
  for (const e of bruts) {
    if (!e.id || !e.nom || !estUneMinute(e.debut, MINUTES_PER_DAY - 1) || !estUneMinute(e.fin, MINUTES_PER_DAY) || e.debut === e.fin) throw new Error('Événement invalide : ' + JSON.stringify(e));
    verifierLesLieux(e.id, [{ adresse: e.adresse }, ...e.tournee ?? []], connu);
  }
  for (const { id, evenements = [] } of fiches) {
    for (const { id: evenement, tournee, repliques } of evenements) {
      const gens = parts.get(evenement);
      if (!gens || tournee?.length === 0 || repliques?.length === 0) throw new Error(`Événement invalide pour ${id} : ${evenement}`);
      verifierLesLieux(id, tournee ?? [], connu);
      gens.set(id, tournee);
    }
  }
  return bruts.map((e) => ({ ...e, gens: parts.get(e.id)! }));
}

/** `evenement` se tient-il à la `minute`, comptée depuis l'époque ou du jour ? */
export function seTient({ debut, fin }: Pick<EvenementDeVille, 'debut' | 'fin'>, minute: number): boolean {
  const m = minute - dayIndex(minute) * MINUTES_PER_DAY;
  return debut < fin ? m >= debut && m < fin : m >= debut || m < fin;
}
