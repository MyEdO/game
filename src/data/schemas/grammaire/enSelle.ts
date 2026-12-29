/** Ce que les règles du combat monté disent du cavalier en selle. AA 65-74 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { ref, refs } from './ref';
import { enumNomme } from './valeurs/enums';
import { formulaSchema } from './valeurs/formules';

const cotes = () => z.array(enumNomme({ avant: 'Vers l’avant', main: 'Du côté de la main qui tient l’arme' })).min(1);

/** Les côtés où un cavalier tire, selon les mains de son arme. AA 67 l.25 */
export const tirEnSelleSchema = structureDuDomaine(nommerChamps(z.strictObject({ uneMain: cotes(), deuxMains: cotes() }), {
  uneMain: { label: 'Arme à une main' },
  deuxMains: { label: 'Arme à deux mains' },
}), { raison: 'les côtés où tire un cavalier, que seule la fiche du tir en selle compose', ticket: 6388 });

/** Les Augmentations du cavalier dans la Compétence Chevaucher de sa monture, au moins, qui combinent leurs élans. AA 67 l.44 */
export const elanEnSelleSchema = structureDuDomaine(nommerChamps(z.strictObject({ augmentations: z.number().int().min(1) }), {
  augmentations: { label: 'Augmentations de Chevaucher' },
}), { raison: 'ce que l’élan du couple demande au cavalier, que seule la fiche des Avantages de la monture compose', ticket: 6388 });

/** Ce qu'une Charge de cavalerie de choc fait aux créatures qu'elle renverse : les Dégâts, lus sur la monture, et le Mouvement
 *  que lui coûte chacune qui en subit. AA 68 l.23-25 */
export const renversementSchema = structureDuDomaine(nommerChamps(z.strictObject({ damage: formulaSchema, ralentissement: z.number().positive() }), {
  damage: { label: 'Dégâts', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  ralentissement: { label: 'Mouvement perdu (m)', hint: 'Par créature blessée' },
}), { raison: 'ce que subit une créature renversée par une Charge, que seule la fiche de la cavalerie de choc compose', ticket: 6388 });

/** Le cavalier tombé le pied pris : l'État qui le lie à sa monture, ceux qu'il porte tant qu'elle avance, et ses Dégâts par
 *  Round, lus sur la monture. EDOC 043 l.45-47 */
export const traineSchema = structureDuDomaine(nommerChamps(z.strictObject({
  pied: ref('etat'), enMouvement: refs('etat', { min: 1 }), degatsAuPas: formulaSchema, degatsPlusVite: formulaSchema,
}), {
  pied: { label: 'État du pied pris' },
  enMouvement: { label: 'États en mouvement', hint: 'Posés tant que la monture avance' },
  degatsAuPas: { label: 'Dégâts par Round, au pas', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  degatsPlusVite: { label: 'Dégâts par Round, plus vite', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
}), { raison: 'ce que subit le cavalier que sa monture traîne, que seule sa fiche compose', ticket: 4884 });
