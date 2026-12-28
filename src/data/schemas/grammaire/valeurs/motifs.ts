import type { z } from 'zod';
import { LIBELLES_DES_COUCHES } from '../../paysages/index';
import { libellesDesMotifs } from '../../motifs';
import { enumNomme } from './enums';

/** Id d'une couche du registre `src/data/schemas/paysages/` (`npm run gen`) : un id hors registre se refuse au parse. */
export const idDeCoucheSchema = enumNomme(LIBELLES_DES_COUCHES);

/** L'accord d'un libellé, son genre et son nombre : ce qui s'accorde à lui à l'écran (« Porté », « Portée »). #6916 */
export const accordSchema = enumNomme({ masculin: 'Masculin', feminin: 'Féminin', masculinPluriel: 'Masculin pluriel', femininPluriel: 'Féminin pluriel' });
export type Accord = z.infer<typeof accordSchema>;

/** Id d'un motif de carte du registre `src/data/schemas/motifs/` (`npm run gen`) qui se POSE seul, semé ou symbole :
 *  celui d'un lieu (`MapPlace.motif`) ou d'une pose du décor (`Pose.motif`) ; un id hors registre ou d'une autre
 *  nature se refuse au parse. */
export const idDeMotifPoseSchema = enumNomme(libellesDesMotifs('seme', 'symbole'));

/** Id d'un motif de carte qui couvre une ZONE du décor (`Zone.motif`) : semé dans son contour, ou aplat découpé par
 *  lui. */
export const idDeMotifDeZoneSchema = enumNomme(libellesDesMotifs('seme', 'aplat'));

/** Id d'un motif de carte TRACÉ le long des points d'un tracé du décor (`Trace.motif`). */
export const idDeMotifDeTraceSchema = enumNomme(libellesDesMotifs('trace'));

/** Id d'un motif de carte qui dessine un MILIEU (`Milieu.motif`) : celui d'une zone ou d'un tracé du décor. */
export const idDeMotifDeMilieuSchema = enumNomme(libellesDesMotifs('seme', 'aplat', 'trace'));
