/** Où une conversation se reprend, et l'offre qu'une réponse y prend. MyEdO/game#7827 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { structureDuDomaine } from './interne/domaine';
import { idDEtablissementSchema } from './lieu';
import { conditionSchema } from './mecanique/conditions';
import { ref, type PorteeLocale } from './ref';

/** Les nœuds du dialogue, que désignent son départ, la suite d'une réponse et une reprise. */
export const NOEUDS_DU_DIALOGUE = { collection: 'nodes', catalogue: 'nœuds du dialogue' } as const satisfies PorteeLocale;

/** Une reprise : le nœud où la conversation s'ouvre quand `when` est vraie. */
export const repriseDeDialogueSchema = structureDuDomaine(
  nommerChamps(z.strictObject({ when: conditionSchema, noeud: ref(NOEUDS_DU_DIALOGUE) }), { when: { label: 'condition' }, noeud: { label: 'nœud', texte: { regime: 'technique' } } }),
  { raison: 'le nœud où se reprend une conversation, que seul le dialogue d’une scène compose', ticket: 7827 },
);

/** L'offre d'un établissement que prend une réponse : celle du lieu où se tient le groupe. */
export const offreDiteSchema = structureDuDomaine(
  nommerChamps(z.strictObject({ etablissement: ref(idDEtablissementSchema), offre: z.string() }), { etablissement: { label: 'établissement', texte: { regime: 'technique' } }, offre: { label: 'offre', texte: { regime: 'technique' } } }),
  { raison: 'l’offre que prend une réponse, que seul le dialogue d’une scène compose', ticket: 7827 },
);
