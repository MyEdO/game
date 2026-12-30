/**
 * Le CAMP d'une Activité de voyage (`activities.json › camp`) : ce que le camp réussi donne à répartir au-delà de ses DR
 * (`drOffert`), et la seule Compétence dont le succès soigne (`soinPar`), en rendant alors les Blessures ou l'État de son
 * Test à la place. LSS 36 l.27 ; Lustria 83 l.88
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref } from './ref';

/** Le camp d’une Étape. */
export const campDEtapeSchema = nommerChamps(z.strictObject({
  drOffert: z.number().int().min(1),
  soinPar: ref('skill'),
}), { drOffert: { label: 'DR offerts' }, soinPar: { label: 'Compétence qui soigne' } });
