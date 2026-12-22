import { z } from 'zod';
import { listeSansCle } from './liste-sans-cle';
import { passifsDe } from './mecanique';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { qualityRefSchema } from './reference';

/** Ce qu'une Qualité donne, sans condition ou à un type d'arme (`selonLArme`). ADE II 04 l.216, l.224, l.228, l.233, l.239 */
export const donsDeLaQualite = () => ({
  passive: passifsDe().optional(),
  confere: listeSansCle(z.array(qualityRefSchema).min(1)).optional(),
});

export const LIBELLES_DES_DONS = {
  passive: { label: 'Effets passifs' },
  confere: { label: 'Qualités conférées', inverseCodex: { detail: 'Conférée' }, hint: 'Les Atouts et Défauts que cette Qualité donne à l’objet' },
} as const;

const donsAUnTypeDArme = () => structureDuDomaine(nommerChamps(z.strictObject(donsDeLaQualite()), LIBELLES_DES_DONS), {
  raison: 'les dons d’une Qualité à un type d’arme : seul `qualities.json` les déclare', ticket: 739,
}).optional();

/** Les dons d'une Qualité selon le type de l'arme qui la porte. ADE II 04 l.224, l.228, l.233 */
export const donsSelonLArmeSchema = structureDuDomaine(nommerChamps(z.strictObject({ melee: donsAUnTypeDArme(), distance: donsAUnTypeDArme() }), {
  melee: { label: 'Arme de corps à corps' }, distance: { label: 'Arme à distance' },
}), { raison: 'les dons d’une Qualité selon le type d’arme : seul `qualities.json` les déclare', ticket: 739 });
