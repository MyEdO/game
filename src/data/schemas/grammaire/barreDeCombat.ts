/** La disposition des emplacements rapides d'un combattant (`DispositionConsole`) qu'une entité de scène porte
 *  (`SceneEntity.combat.barre`), et qu'il reçoit au combat. MyEdO/game#7796 */
import { z } from 'zod';
import { listeSansCle } from './liste-sans-cle';
import { nommerChamps, nommerNoeud } from './meta';
import { idDe } from './ref';
import { structureDuDomaine } from './interne/domaine';
import { enumNomme } from './valeurs/enums';

/** Le seul def qui compose cette disposition : l'entité de Scène. */
const DE_LA_BARRE = { raison: 'emplacements rapides du combat, que seule l’entité de scène garde d’un combat à l’autre', ticket: 7796 } as const;

const entreeSchema = structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({
  actionId: idDe('action'),
  cle: z.string().min(1),
}), { actionId: { label: 'action', texte: { regime: 'technique' } }, cle: { label: 'ce qu’elle joue', texte: { regime: 'technique' } } }), { label: 'emplacement garni' }), DE_LA_BARRE);

export const barreSchema = structureDuDomaine(nommerNoeud(nommerChamps(z.strictObject({
  rangs: z.partialRecord(enumNomme({ 0: 'première case', 1: 'deuxième case', 2: 'troisième case', 3: 'quatrième case', 4: 'cinquième case', 5: 'sixième case' }), entreeSchema.nullable()),
  connues: listeSansCle(z.array(z.string())),
}), { rangs: { label: 'emplacements' }, connues: { label: 'déjà proposés', texte: { regime: 'technique' } } }), { label: 'emplacements rapides' }), DE_LA_BARRE);
