/**
 * LA VERSION DE TAILLE D'UNE POSSESSION (#4091) : ce que coûte et pèse une possession ordinaire faite pour une autre Taille,
 * les familles qu'aucune version ne change, le barème de l'armure par cran et les objets impossibles hors de sa Taille.
 * Lue par `engine/size.ts`. ADE II 02 l.649, l.748, l.750 ; CRB 087 l.56
 *
 * Structures du domaine (`structureDuDomaine`) : le barème des Tailles (`sizes.json`) seul les compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { refs } from './ref';
import { sizeCategorySchema } from './valeurs/profil';
import { structureDuDomaine } from './interne/domaine';

const DU_BAREME_DES_TAILLES = { raison: 'la version de Taille d’une possession, que seul le barème des Tailles compose', ticket: 4091 } as const;

/** Facteurs d'une version à la Taille : multiplicateurs d'Encombrement et de prix d'une possession, ou, pour l'armure par cran,
 *  Encombrement ajouté et prix multiplié à chaque cran au-dessus de la Moyenne. ADE II 02 l.748 ; CRB 087 l.56 */
const facteursDeVersion = structureDuDomaine(nommerChamps(z.strictObject({ enc: z.number(), price: z.number().positive() }), {
  enc: { label: 'Encombrement' },
  price: { label: 'Prix' },
}), DU_BAREME_DES_TAILLES);

/** La version d'une possession ordinaire faite pour une autre Taille. ADE II 02 l.649, l.748, l.750 ; ADE II 04 l.306 ;
 *  CRB 087 l.56 */
export const versionDePossession = structureDuDomaine(nommerChamps(z.strictObject({
  facteurs: z.partialRecord(sizeCategorySchema, facteursDeVersion),
  sauf: refs('weaponGroup'),
  armureParCran: facteursDeVersion,
  impossiblesHorsDeTaille: refs('trapping'),
  groupesImpossiblesTropPetits: refs('weaponGroup'),
}), {
  facteurs: { label: 'Facteurs par Taille', hint: 'Encombrement et prix multipliés de la version faite pour cette Taille ; une Taille absente n’a pas de version' },
  sauf: { label: 'Familles sans version', hint: 'Familles d’objets qu’aucune version de Taille ne change' },
  armureParCran: { label: 'Armure par cran (5e)', hint: 'Sous le cœur 5e, ce qu’une armure ajoute en Encombrement et multiplie en prix à chaque cran au-dessus de la Moyenne' },
  impossiblesHorsDeTaille: { label: 'Impossibles hors de sa Taille', hint: 'Objets qu’un porteur ne peut pas utiliser quand ils ne sont pas faits pour sa Taille' },
  groupesImpossiblesTropPetits: { label: 'Groupes impossibles s’ils sont trop petits', hint: 'Groupes d’armure qu’un porteur ne peut pas porter quand la pièce est faite pour une Taille plus petite que la sienne' },
}), DU_BAREME_DES_TAILLES);
