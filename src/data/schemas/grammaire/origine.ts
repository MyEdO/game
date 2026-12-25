/**
 * L'ORIGINE d'un personnage (`narratif.origines`) : la façon dont sa partie commence, que sa race, sa Carrière et son
 * Statut ouvrent ou ferment. MyEdO/game#7827
 */
import { z } from 'zod';
import { nommerChamps, nommerNoeud } from './meta';
import { proseNommee } from './prose';
import { champsDAcces, META_DE_L_ACCES, refuserLAccesMuet } from './acces';
import { conditionCondCtxSchema } from './campagne';
import { structureDuDomaine } from './interne/domaine';
import { listeSansCle } from './liste-sans-cle';
import { ref } from './ref';
import { LIEUX_DU_PROJET } from './route';

/** Le sous-titre d'une origine, sa ligne dans la liste des origines. */
export const sousTitreDOrigineSchema = structureDuDomaine(
  proseNommee(nommerChamps(z.strictObject({}), {}), 'narratif.origines[].sousTitre.texte'),
  { raison: 'la ligne d’une origine dans leur liste, que seul le récit d’une campagne compose', ticket: 7827 },
);

/** Ce qu'une origine devient pour le personnage que `when` reconnaît. */
export const varianteDOrigineSchema = structureDuDomaine(
  proseNommee(nommerChamps(z.strictObject({ when: conditionCondCtxSchema }), { when: { label: 'condition' } }), 'narratif.origines[].selonLePersonnage[].texte'),
  { raison: 'le récit d’une origine selon le personnage, que seul le récit d’une campagne compose', ticket: 7827 },
);

/** Une origine : son récit, l'accès qui la réserve (`champsDAcces`), le lieu de la carte où elle commence (absent, le
 *  départ de la campagne), ce que le personnage y change (la première variante vraie), et ce qu'elle pose au départ, du
 *  schéma `flow`. Lue par `originesDuGroupe` (`src/noyau/origines.ts`). MyEdO/game#7827 */
export const origineDe = <const F extends z.ZodType>(flow: F) => nommerNoeud(structureDuDomaine(proseNommee(nommerChamps(z.strictObject({
  id: z.string().min(1, 'id vide.'),
  titre: z.string().min(1, 'titre vide.'),
  sousTitre: sousTitreDOrigineSchema.optional(),
  ...champsDAcces,
  lieu: ref(LIEUX_DU_PROJET).optional(),
  selonLePersonnage: listeSansCle(z.array(varianteDOrigineSchema).min(1)).optional(),
  flow: flow.optional(),
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } },
  titre: { label: 'titre', texte: { regime: 'designation' } },
  sousTitre: { label: 'sous-titre' },
  ...META_DE_L_ACCES,
  lieu: { label: 'lieu', hint: 'Absent, le départ de la campagne', texte: { regime: 'technique' } },
  selonLePersonnage: { label: 'selon le personnage', hint: 'La première dont la condition est vraie' },
  flow: { label: 'ce que l’origine pose' },
}), 'narratif.origines[].desc').superRefine((o, ctx) => refuserLAccesMuet(o, ctx, 'une origine')), {
  raison: 'le début qu’une campagne offre à un personnage, que seul son récit compose', ticket: 7827,
}), { element: 'origine' });
