/**
 * LA CRÉATION D'UN ARTEFACT (MyEdO/game#738) : le coût d'un genre d'artefact (`artefacts.json`) et les valeurs de la fiche
 * de règle (`regles.json`). ADE II 04 l.25-36, l.92-100
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { structureDuDomaine } from './interne/domaine';
import { ref } from './ref';
import { enumNomme } from './valeurs/enums';
import { harvestRaritySchema } from './valeurs/recolte';
import { maisonSchema } from './valeurs/source';

const admission = (raison: string) => ({ raison, ticket: 738 });

/** Ce que multiplie le coût d'un artefact. ADE II 04 l.27-34 */
export const baseDeCoutSchema = enumNomme({ prix: 'Prix de l’objet', ni: 'NI du Sort' });

/** Le coût de fabrication d'un genre d'artefact. ADE II 04 l.25-36 */
export const coutDArtefactSchema = structureDuDomaine(nommerChamps(z.strictObject({
  base: baseDeCoutSchema,
  facteur: z.number().int().positive(),
  parCapacite: z.literal(true).optional(),
  ni: z.number().int().positive().optional(),
  niMin: z.number().int().positive().optional(),
}), {
  base: { label: 'Base' },
  facteur: { label: 'Facteur' },
  parCapacite: { label: 'Par capacité', hint: 'Le coût se compte une fois par capacité magique' },
  ni: { label: 'NI sans Sort', hint: 'Le NI compté pour un objet qui ne porte aucun Sort' },
  niMin: { label: 'NI au moins', hint: 'Le NI compté pour un Sort dont le NI est plus bas' },
}), admission('le coût d’un genre d’artefact : seul `artefacts.json` le déclare'));

/** L'ingrédient exotique d'une séance. ADE II 04 l.98 ; ZI 13 l.286 */
const ingredientDArtefactSchema = structureDuDomaine(nommerChamps(z.strictObject({
  crans: z.partialRecord(harvestRaritySchema, z.number().int().positive()),
  parSeance: z.number().int().positive(),
  maison: maisonSchema,
}), {
  crans: { label: 'Crans de Difficulté', hint: 'Par rareté de récolte de la pièce, les crans dont s’allège le Test de Savoir (Magie) de la séance ; une rareté absente ne sert pas d’ingrédient' },
  parSeance: { label: 'Unités par séance', hint: 'Unités de la pièce que consomme une séance' },
  maison: { label: 'Raison' },
}), admission('l’ingrédient exotique d’une séance : seule la création d’un artefact en verse un'));

/** ADE II 04 l.94, l.98, l.102-115, l.251, l.371 ; ZI 13 l.879 */
export const creationDArtefactSchema = structureDuDomaine(nommerChamps(z.strictObject({
  dr: z.number().int().positive(),
  talent: ref('talent'),
  produitFini: ref('activity'),
  capacitesMax: z.number().int().positive(),
  ingredient: ingredientDArtefactSchema,
}), {
  dr: { label: 'DR du Test étendu' },
  talent: { label: 'Talent exigé' },
  produitFini: { label: 'Produit fini', hint: 'L’Activité dont les issues disent ce que devient l’ouvrage achevé' },
  capacitesMax: { label: 'Capacités magiques au plus' },
  ingredient: { label: 'Ingrédient exotique' },
}), admission('les valeurs de la création d’un artefact : seule sa fiche de `regles.json` les déclare'));
