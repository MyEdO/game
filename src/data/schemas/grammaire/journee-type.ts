/**
 * LES MOMENTS D'UNE JOURNÉE TYPE (MyEdO/game#8168) : ce que fait un habitant d'une ville à chaque heure, du lever au lendemain. Le jour de
 * la ville va de 5 h à 5 h ; un moment appartient au jour où il débute.
 */
import { z } from 'zod';
import { nommerChamps, nommerNoeud } from './meta';
import { refs } from './ref';
import { enumNomme } from './valeurs/enums';

const MINUTES_DU_JOUR = 24 * 60;

/** La minute du jour où la ville passe d'un jour au suivant : 5 h. */
export const MINUTE_DE_BASCULE = 5 * 60;

/** Le temps (minutes) dont une sortie s'écarte de la bascule : l'écart d'un habitant à sa journée type, et le chemin du retour. */
const ECART_DE_LA_BASCULE = 60;

const SORTIES = { taverne: 'Taverne', temple: 'Temple', marche: 'Marché', promenade: 'Promenade', jeu: 'Jeu' } as const;

/** Où l'on va quand on n'est ni chez soi ni à l'ouvrage. */
export const sortieSchema = nommerNoeud(enumNomme(SORTIES), { nom: 'sortie' });
export type Sortie = z.output<typeof sortieSchema>;

/** Ce qu'un moment dit de faire : une sortie, ou ce qui se tient au logis et à l'emploi. */
export const roleDeMomentSchema = nommerNoeud(enumNomme({
  dormir: 'Dormir', logis: 'Au logis', emploi: 'À l’emploi', repas: 'Repas au logis', repasALEmploi: 'Repas à l’emploi', ...SORTIES,
}), { nom: 'rôle' });
export type RoleDeMoment = z.output<typeof roleDeMomentSchema>;

export const estUneSortie = (role: RoleDeMoment): role is Sortie => role in SORTIES;

const minuteDuJourSchema = z.int().min(0).max(MINUTES_DU_JOUR - 1);

const momentDeJourneeSchema = nommerChamps(z.strictObject({
  debut: minuteDuJourSchema,
  fin: minuteDuJourSchema,
  role: roleDeMomentSchema,
  jours: refs('jourDeLaSemaine', { min: 1 }).optional(),
}), {
  debut: { label: 'Début', hint: 'Minute du jour (0-1439)' },
  fin: { label: 'Fin', hint: 'Minute du jour (0-1439), exclue' },
  role: { label: 'Rôle' },
  jours: { label: 'Jours', hint: 'Vide : tous les jours ; sinon il prime ces jours-là sur le moment de tous les jours' },
});
export type MomentDeJournee = z.output<typeof momentDeJourneeSchema>;

/** Les minutes de la bascule au début et à la fin d'un moment ; celui qui passe la bascule finit au-delà d'un jour. */
function depuisLaBascule({ debut, fin }: MomentDeJournee): [number, number] {
  const de = (debut - MINUTE_DE_BASCULE + MINUTES_DU_JOUR) % MINUTES_DU_JOUR;
  return [de, de + ((fin - debut + MINUTES_DU_JOUR) % MINUTES_DU_JOUR || MINUTES_DU_JOUR)];
}

const heure = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;

/** Une journée type entière : ceux de tous les jours la couvrent sans trou ni chevauchement ; ceux d'un même jour ne se disputent aucune
 *  heure et tiennent entre deux bascules. */
export const momentsDeJourneeSchema = z.array(momentDeJourneeSchema).min(1).superRefine((moments, ctx) => {
  const pris = new Map<string, Uint8Array>();
  const prendre = (jour: string, [de, a]: [number, number], i: number) => {
    const minutes = pris.get(jour) ?? new Uint8Array(MINUTES_DU_JOUR);
    pris.set(jour, minutes);
    let dispute = false;
    for (let m = de; m < a; m++) {
      dispute ||= minutes[m % MINUTES_DU_JOUR] === 1;
      minutes[m % MINUTES_DU_JOUR] = 1;
    }
    if (dispute) ctx.addIssue({ code: 'custom', path: [i], message: 'Deux moments se disputent la même heure.' });
  };
  moments.forEach((moment, i) => {
    const etendue = depuisLaBascule(moment);
    if (moment.jours && etendue[1] > MINUTES_DU_JOUR) ctx.addIssue({ code: 'custom', path: [i, 'fin'], message: 'Un moment propre à des jours finit au plus tard à 5 h.' });
    if (estUneSortie(moment.role) && (etendue[0] < ECART_DE_LA_BASCULE || etendue[1] > MINUTES_DU_JOUR - ECART_DE_LA_BASCULE)) {
      ctx.addIssue({ code: 'custom', path: [i, 'fin'], message: 'Une sortie se tient entre 6 h et 4 h.' });
    }
    for (const jour of moment.jours ?? ['']) prendre(jour, etendue, i);
  });
  const trou = pris.get('')?.indexOf(0) ?? 0;
  if (trou >= 0) ctx.addIssue({ code: 'custom', message: `La journée a un trou à ${heure((trou + MINUTE_DE_BASCULE) % MINUTES_DU_JOUR)}.` });
});
