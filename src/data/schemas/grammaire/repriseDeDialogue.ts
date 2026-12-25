/** Où une conversation se reprend. MyEdO/game#7827 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { structureDuDomaine } from './interne/domaine';
import { conditionSchema } from './mecanique';
import { ref, type PorteeLocale } from './ref';

/** Les nœuds du dialogue, que désignent son départ, la suite d'une réponse et une reprise. */
export const NOEUDS_DU_DIALOGUE = { collection: 'nodes', catalogue: 'nœuds du dialogue' } as const satisfies PorteeLocale;

/** Une reprise : le nœud où la conversation s'ouvre quand `when` est vraie. */
export const repriseDeDialogueSchema = structureDuDomaine(
  nommerChamps(z.strictObject({ when: conditionSchema, noeud: ref(NOEUDS_DU_DIALOGUE) }), { when: { label: 'condition' }, noeud: { label: 'nœud', texte: { regime: 'technique' } } }),
  { raison: 'le nœud où se reprend une conversation, que seul le dialogue d’une scène compose', ticket: 7827 },
);
