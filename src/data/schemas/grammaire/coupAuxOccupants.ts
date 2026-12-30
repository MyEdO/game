/** Ce qu'un Critique de Structure fait à qui s'y tient ou s'y abrite. AA 10 l.116-127 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { structureDuDomaine } from './interne/domaine';
import { executeesDe, flowSchema } from './mecanique/opsRecursives';
import { noeudTest } from './mecanique/tests';
import { enumNomme } from './valeurs/enums';

/** Où se tient, au regard de la Structure frappée, qui la rangée atteint. AA 10 l.116-127 */
export const placeSurLaStructureSchema = enumNomme({ dessus: 'Sur la Structure', couvert: 'Derrière la Structure, qui le couvre' });

/** Ce que la rangée fait aux Personnages de `places`, à l'un d'eux tiré au hasard sous `auHasard` : des ops certaines, puis une épreuve.
 *  Une Formule y lit la Structure. AA 10 l.116-127 */
export const coupAuxOccupantsSchema = structureDuDomaine(nommerChamps(z.strictObject({
  places: z.array(placeSurLaStructureSchema).min(1),
  auHasard: z.literal(true).optional(),
  ops: executeesDe().optional(),
  test: noeudTest(flowSchema, { difficulteRequise: true, echecSeulServi: 'plat' }).optional(),
}).refine((v) => !!v.ops?.length || !!v.test, { message: 'un coup aux occupants porte une conséquence certaine (`ops`), une épreuve (`test`), ou les deux.' }), {
  places: { label: 'places atteintes' },
  auHasard: { label: 'un seul, au hasard' },
  ops: { label: 'opérations' },
  test: { label: 'Test' },
}), { raison: 'le coup aux occupants d’une Structure, que seul le Tableau des Critiques de Structure compose', ticket: 5770 });
