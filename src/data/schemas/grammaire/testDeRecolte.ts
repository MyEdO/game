/** Le Test qui reconnaît les pièces d'une créature vaincue, ce qu'elles deviennent et le geste qui les conserve
 *  (`recolte.json`, MyEdO/game#738). ZI 13 l.314, l.387-397 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps, nommerNoeud } from './meta';
import { ref, refOuSpec, refs } from './ref';
import { difficultySchema } from './valeurs/difficulte';
import { etatDeRecolteSchema } from './valeurs/recolte';

/** La Compétence du Test ; avec un `trait`, seulement sur une créature qui le porte. ZI 13 l.314 */
export const testDeRecolteSchema = structureDuDomaine(
  refOuSpec('skill', { trait: nommerNoeud(ref('trait').optional(), { nom: 'Trait exigé' }) }),
  { raison: 'le Test de la récolte d’une créature : seul `recolte.json` le déclare', ticket: 738 },
);

/** La Compétence qui conserve des pièces et sa Difficulté ; avec un `trait`, seulement celles d'une créature qui le porte,
 *  avec `sauf`, seulement celles d'une créature qui ne le porte pas. ZI 13 l.391-393 */
const testDeConservationSchema = structureDuDomaine(
  refOuSpec('skill', {
    difficulty: nommerNoeud(difficultySchema, { nom: 'Difficulté' }),
    trait: nommerNoeud(ref('trait').optional(), { nom: 'Trait exigé' }),
    sauf: nommerNoeud(ref('trait').optional(), { nom: 'Trait exclu' }),
  }),
  { raison: 'le Test de la conservation des pièces d’une créature : seul `recolte.json` le déclare', ticket: 738 },
);

/** L'état que prend une pièce passé ce nombre de jours. ZI 13 l.391-397 */
const paliersSchema = z.array(structureDuDomaine(nommerChamps(z.strictObject({ jours: z.number().int().nonnegative(), etat: etatDeRecolteSchema }), {
  jours: { label: 'Après (jours)' }, etat: { label: 'État' },
}), { raison: 'l’évolution d’une pièce récoltée : seul `recolte.json` la déclare', ticket: 738 })).min(1)
  .refine((ps) => ps[0].jours === 0 && ps.every((p, i) => i === 0 || p.jours > ps[i - 1].jours), { message: 'évolution : un premier état à 0 jour, puis des jours croissants.' });

/** Ce que deviennent les pièces avec les jours, conservées ou non. ZI 13 l.391-397 */
export const evolutionSchema = structureDuDomaine(nommerChamps(z.strictObject({ nonConservees: paliersSchema, conservees: paliersSchema }), {
  nonConservees: { label: 'Non conservées' }, conservees: { label: 'Conservées' },
}), { raison: 'l’évolution des pièces récoltées : seul `recolte.json` la déclare', ticket: 738 });

/** Le geste qui conserve des pièces fraîches : ce qu'il consomme par point d'Encombrement, et son Test. ZI 13 l.391-393 */
export const gesteDeConservationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  materiel: refs('trapping', { min: 1 }),
  tests: z.array(testDeConservationSchema).min(1),
}), {
  materiel: { label: 'Matériel', hint: 'Une unité de chacun par point d’Encombrement' },
  tests: { label: 'Tests admis', hint: 'Au choix, parmi ceux qu’admet la créature' },
}), { raison: 'la conservation des pièces d’une créature : seul `recolte.json` la déclare', ticket: 738 });
